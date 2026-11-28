import assert from 'node:assert/strict'
import {
  AGY_MAX_ROWS, AGY_STALE_GRACE_MS, createSettlementCache, outcomeOf, parseSettlement, reduceAgyStatus,
} from '../src/client/agy-status.ts'
import { formatAgyResultHeader, isPureResultHeader, parseAgyResultHeader } from '../src/acp/result-header.ts'
import { AgyController } from '../src/client/agy-state.ts'

const external = (id, createdAt, label = id) => ({ id, createdAt, mode: 'external', label })
const settled = (senderSessionId, stopReason, body = []) => ({ senderSessionId, stopReason, body })
const NOW = 1_800_000_000_000
// The caller supplies agyBackgroundTimeoutMs from the `list` response.
const TIMEOUT = 600_000

// A discovered external row with no settlement is inferred live until the caller's deadline.
assert.deepEqual(reduceAgyStatus([external('a', NOW - 1000)], [], NOW, TIMEOUT), [
  { id: 'a', label: 'a', name: undefined, createdAt: NOW - 1000, outcome: 'running' },
])
assert.equal(outcomeOf(undefined), 'failed')
assert.equal(outcomeOf('completed'), 'completed')
assert.equal(outcomeOf('aborted'), 'cancelled')
assert.equal(outcomeOf('error'), 'failed')
assert.equal(outcomeOf('max-tokens'), 'failed')
assert.equal(outcomeOf('refusal'), 'failed')

// Settlement notices win over the timeout and map stopReason to the triad.
assert.equal(reduceAgyStatus([external('a', 100)], [settled('a', 'completed')], NOW, TIMEOUT)[0].outcome, 'completed')
assert.equal(reduceAgyStatus([external('a', 100)], [settled('a', 'aborted')], NOW, TIMEOUT)[0].outcome, 'cancelled')
assert.equal(reduceAgyStatus([external('a', 100)], [settled('a', 'error')], NOW, TIMEOUT)[0].outcome, 'failed')
assert.equal(reduceAgyStatus([external('a', 100)], [settled('a', undefined)], NOW, TIMEOUT)[0].outcome, 'failed')

// Timeout comes from the caller: the same row flips when the supplied value changes.
const staleAt = NOW - TIMEOUT - AGY_STALE_GRACE_MS - 1
assert.equal(reduceAgyStatus([external('stale', staleAt)], [], NOW, TIMEOUT)[0].outcome, 'unknown')
assert.equal(reduceAgyStatus([external('edge', staleAt + 1)], [], NOW, TIMEOUT)[0].outcome, 'running')
assert.equal(reduceAgyStatus([external('stale', staleAt)], [], NOW, 10)[0].outcome, 'unknown')
// The caller's background deadline — not the old fixed 600s default — decides
// whether an old row stays live: one age, two opposing outcomes.
const oldRow = external('long-deadline', NOW - 900_000)
assert.equal(reduceAgyStatus([oldRow], [], NOW, 3_600_000)[0].outcome, 'running')
assert.equal(reduceAgyStatus([oldRow], [], NOW, TIMEOUT)[0].outcome, 'unknown')

// Window-outside: a truncated page whose oldest message is newer than the row
// means any settlement is above the window -> unknown, not running.
const window = { truncated: true, earliestTime: NOW - 1_000 }
assert.equal(reduceAgyStatus([external('below', NOW - 5_000)], [], NOW, TIMEOUT, window)[0].outcome, 'unknown')
assert.equal(reduceAgyStatus([external('at-edge', NOW - 1_000)], [], NOW, TIMEOUT, window)[0].outcome, 'running')
assert.equal(reduceAgyStatus([external('below', NOW - 5_000)], [], NOW, TIMEOUT, { truncated: false, earliestTime: window.earliestTime })[0].outcome, 'running')
assert.equal(reduceAgyStatus([external('below', NOW - 5_000)], [], NOW, TIMEOUT, { truncated: true, earliestTime: null })[0].outcome, 'running')
// A real settlement still beats the window-outside inference.
assert.equal(reduceAgyStatus([external('below', NOW - 5_000)], [settled('below', 'completed')], NOW, TIMEOUT, window)[0].outcome, 'completed')

// A late settlement resurrects a previously stale row as terminal, not unknown.
assert.equal(reduceAgyStatus([external('stale', staleAt)], [settled('stale', 'completed')], NOW, TIMEOUT)[0].outcome, 'completed')

// Seen-settlement cache: (sessionId, senderSessionId), latest wins, page lifetime.
const cache = createSettlementCache()
cache.see('parent-1', settled('child-1', 'completed', ['first']))
cache.see('parent-1', settled('child-1', 'aborted', ['second']))
cache.see('parent-2', settled('child-1', 'error', ['other session']))
assert.deepEqual(cache.list('parent-1'), [settled('child-1', 'aborted', ['second'])])
assert.deepEqual(cache.list('parent-2'), [settled('child-1', 'error', ['other session'])])
assert.deepEqual(cache.list('parent-3'), [])
// Cache hit does not regress when a later page no longer carries the notice.
assert.equal(reduceAgyStatus([external('child-1', NOW - 1000)], [], NOW, TIMEOUT)[0].outcome, 'running')
assert.equal(reduceAgyStatus([external('child-1', NOW - 1000)], cache.list('parent-1'), NOW, TIMEOUT)[0].outcome, 'cancelled')
cache.clear('parent-1')
assert.deepEqual(cache.list('parent-1'), [])
assert.equal(cache.list('parent-2').length, 1)
cache.clear()
assert.deepEqual(cache.list('parent-2'), [])

// parseSettlement reads the structured source and the body after the summary
// block; text blocks stay in order and diagnostic text is not special-cased.
const notice = {
  role: 'user',
  source: { kind: 'subagent-settled', form: 'notice', stopReason: 'completed', senderSessionId: 'child-1' },
  content: [
    { type: 'text', text: 'Background subagent agy-child finished.' },
    { type: 'text', text: 'Its closing message:' },
    { type: 'text', text: '[agy · gemini-3.8-flash · 1.2s · high · 128 tokens · 3 tool calls]' },
    { type: 'text', text: 'partial answer' },
    { type: 'text', text: 'ACP_TIMEOUT: task expired' },
    { type: 'thinking', thinking: 'ignored' },
  ],
}
const parsedNotice = parseSettlement(notice)
assert.equal(parsedNotice.senderSessionId, 'child-1')
assert.equal(parsedNotice.stopReason, 'completed')
assert.deepEqual(parsedNotice.body, [
  'Its closing message:',
  '[agy · gemini-3.8-flash · 1.2s · high · 128 tokens · 3 tool calls]',
  'partial answer',
  'ACP_TIMEOUT: task expired',
])
// Result head: first body line is the shared header, parsed by the shared parser.
const header = parseAgyResultHeader(parsedNotice.body[1])
assert.deepEqual(header, {
  model: 'gemini-3.8-flash', elapsedSeconds: 1.2, thinking: 'high', tokens: 128, toolCalls: 3,
})
assert.equal(isPureResultHeader(parsedNotice.body[1]), true)
assert.equal(isPureResultHeader(`${parsedNotice.body[1]}\npartial answer`), false)
// Round-trip through the same formatter the run side uses.
assert.equal(formatAgyResultHeader({ model: header.model, elapsedSeconds: header.elapsedSeconds, thinking: header.thinking, tokens: header.tokens, toolCalls: header.toolCalls }), parsedNotice.body[1])

assert.deepEqual(parseSettlement({ source: { kind: 'subagent-settled', senderSessionId: 'child-1' } }), { senderSessionId: 'child-1', stopReason: undefined, body: [] })
assert.equal(parseSettlement({ source: { kind: 'user', senderSessionId: 'child-1' } }), undefined)
assert.equal(parseSettlement({ source: { kind: 'subagent-settled' } }), undefined)
assert.equal(parseSettlement(undefined), undefined)

// De-duplicate by id (newest createdAt wins) and bound the panel to 20 rows.
const dupes = [external('same', 10, 'old'), external('same', 20, 'new'), external('other', 5)]
const deduped = reduceAgyStatus(dupes, [], NOW, TIMEOUT)
assert.equal(deduped.length, 2)
assert.equal(deduped.find(row => row.id === 'same').label, 'new')
assert.equal(deduped[0].id, 'same')

const many = Array.from({ length: 25 }, (_, index) => external(`id-${index}`, NOW - index))
const bounded = reduceAgyStatus(many, [], NOW, TIMEOUT)
assert.equal(bounded.length, AGY_MAX_ROWS)
assert.deepEqual(bounded.map(row => row.id), many.slice(0, AGY_MAX_ROWS).map(row => row.id))

// Non-external and malformed rows never reach the panel.
assert.deepEqual(reduceAgyStatus([{ id: 'local', createdAt: NOW, mode: 'one-shot' }, { id: '', createdAt: NOW, mode: 'external' }], [], NOW, TIMEOUT), [])

// Label fallback: label -> name -> id.
assert.equal(reduceAgyStatus([{ id: 'x', createdAt: NOW, mode: 'external', name: 'Named' }], [], NOW, TIMEOUT)[0].label, 'Named')
assert.equal(reduceAgyStatus([{ id: 'x', createdAt: NOW, mode: 'external' }], [], NOW, TIMEOUT)[0].label, 'x')

// Controller: Remote interrupt is called with the row id, and both outcomes are visible.
let currentSession = 'parent'
let interrupted
let failStop = false
let settlementsForTest = []
const controller = new AgyController({
  currentSessionId: () => currentSession,
  catalog: () => [external('child', NOW - 1000, 'agy-child')],
  settlements: async () => settlementsForTest,
  refresh: async () => {},
  interrupt: async id => { interrupted = id; return failStop ? { ok: false, error: 'denied' } : { ok: true } },
  subscribe: () => () => {},
}, 'en')
await controller.load(true)
assert.equal(controller.getSnapshot().rows[0].outcome, 'running')
await controller.stop('child')
assert.equal(interrupted, 'child')
assert.match(controller.getSnapshot().notice, /Stop signal sent to child/)
failStop = true
await controller.stop('child')
assert.match(controller.getSnapshot().notice, /Failed to stop child: denied/)
settlementsForTest = [settled('child', 'completed', ['Its closing message:', 'done'])]
await controller.load(false)
assert.equal(controller.getSnapshot().rows[0].outcome, 'completed')
currentSession = undefined
await controller.load(false)
assert.deepEqual(controller.getSnapshot().rows, [])
controller.close()
controller.dispose()

console.log('Agy status reducer + controller checks passed (settlement body, result head, window, cache, caller timeout, stop feedback).')
