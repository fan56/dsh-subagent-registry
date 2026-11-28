import assert from 'node:assert/strict'
import {
  AGY_LIST_TIMEOUT_FIELD, AgyController, DEFAULT_AGY_BACKGROUND_TIMEOUT_MS,
} from '../src/client/agy-state.ts'

const NOW = 1_800_000_000_000
const external = (id, createdAt = NOW - 1_000) => ({ id, createdAt, mode: 'external', label: id })
const settled = (senderSessionId, stopReason, body = []) => ({ senderSessionId, stopReason, body })
const page = (settlements = [], hasMore = false, earliestTime = NOW - 500) => ({ settlements, hasMore, earliestTime })
const noop = () => () => {}

// --- Expansion state: keyed by (sessionId, row.id), body comes from the loaded cache. ---
let currentSession = 's1'
let catalogRows = [external('r1')]
let pageCalls = 0
const expansionController = new AgyController({
  currentSessionId: () => currentSession,
  catalog: () => catalogRows,
  page: async () => { pageCalls++; return page([settled('r1', 'completed', ['head', 'detail'])]) },
  refresh: async () => {},
  interrupt: async () => ({ ok: true }),
  subscribe: noop,
}, 'en')
await expansionController.load(false)
assert.equal(pageCalls, 1)
assert.equal(expansionController.getSnapshot().rows[0].outcome, 'completed')
assert.deepEqual(expansionController.settlementBody('s1', 'r1'), ['head', 'detail'])
assert.deepEqual(expansionController.settlementBody('s2', 'r1'), [], 'other session must not see this body')
assert.equal(expansionController.isExpanded('s1', 'r1'), false)
expansionController.toggleExpanded('s1', 'r1')
assert.equal(expansionController.isExpanded('s1', 'r1'), true)
assert.equal(expansionController.isExpanded('s2', 'r1'), false)
expansionController.toggleExpanded('s2', 'r1')
assert.equal(expansionController.isExpanded('s1', 'r1'), true)
assert.equal(expansionController.isExpanded('s2', 'r1'), true)
assert.equal(Object.values(expansionController.getSnapshot().expanded).length, 2)
expansionController.toggleExpanded('s1', 'r1')
assert.equal(expansionController.isExpanded('s1', 'r1'), false)
assert.equal(expansionController.isExpanded('s2', 'r1'), true)
assert.equal(Object.values(expansionController.getSnapshot().expanded).length, 1)

// --- Stale session responses: neither refresh nor page results may publish. ---
function deferredController() {
  const state = { session: 's1', releaseRefresh: undefined, releasePage: undefined }
  const client = {
    currentSessionId: () => state.session,
    catalog: id => [external(id === 's1' ? 'old' : 'new')],
    refresh: () => new Promise(resolve => { state.releaseRefresh = resolve }),
    page: () => new Promise(resolve => { state.releasePage = resolve }),
    interrupt: async () => ({ ok: true }),
    subscribe: noop,
  }
  const controller = new AgyController(client, 'en')
  const published = []
  controller.subscribe(() => published.push(controller.getSnapshot()))
  return { state, controller, published }
}
{
  // Session changed while refresh was in flight.
  const { state, controller, published } = deferredController()
  const pending = controller.load(true)
  assert.equal(controller.getSnapshot().status, 'loading')
  state.session = 's2'
  state.releaseRefresh()
  await pending
  assert.equal(published.length, 1, 'refresh from the old session must not publish')
  assert.deepEqual(controller.getSnapshot().rows, [])
  const next = controller.load(false)
  state.releasePage(page([]))
  await next
  assert.equal(controller.getSnapshot().rows[0].id, 'new')
}
{
  // Session changed after refresh, while the page read was in flight.
  const { state, controller, published } = deferredController()
  const pending = controller.load(true)
  state.releaseRefresh()
  await new Promise(resolve => setImmediate(resolve))
  assert.ok(state.releasePage, 'page read should have started')
  state.session = 's2'
  state.releasePage(page([settled('old', 'completed')]))
  await pending
  assert.equal(published.length, 1, 'page result from the old session must not publish')
  assert.deepEqual(controller.getSnapshot().rows, [])
}

// --- Stop: busy, accepted, then polling sees aborted; failures are visible. ---
let interrupts = []
let failStop = false
let stopPage = page([])
const stopController = new AgyController({
  currentSessionId: () => 'parent',
  catalog: () => [external('child')],
  page: async () => stopPage,
  refresh: async () => {},
  interrupt: async id => { interrupts.push(id); return failStop ? { ok: false, error: 'denied' } : { ok: true } },
  subscribe: noop,
}, 'en')
await stopController.load(false)
assert.equal(stopController.getSnapshot().rows[0].outcome, 'running')
await stopController.stop('child')
assert.deepEqual(interrupts, ['child'])
assert.match(stopController.getSnapshot().notice, /Stop signal sent to child/)
assert.equal(stopController.getSnapshot().busy.child, undefined)
failStop = true
await stopController.stop('child')
assert.match(stopController.getSnapshot().notice, /Failed to stop child: denied/)
stopPage = page([settled('child', 'aborted', ['stopped'])])
await stopController.load(false)
assert.equal(stopController.getSnapshot().rows[0].outcome, 'cancelled')
assert.deepEqual(stopController.settlementBody('parent', 'child'), ['stopped'])
{
  // A second stop while one is in flight is ignored, and a thrown error is not silent.
  let release
  let thrown = true
  const calls = []
  const busyController = new AgyController({
    currentSessionId: () => 'parent',
    catalog: () => [external('child')],
    page: async () => page([]),
    refresh: async () => {},
    interrupt: () => new Promise(resolve => { calls.push(1); release = resolve }),
    subscribe: noop,
  }, 'en')
  const pending = busyController.stop('child')
  assert.equal(busyController.getSnapshot().busy.child, true)
  await busyController.stop('child')
  assert.equal(calls.length, 1)
  release({ ok: true })
  await pending
  thrown = true
  // A rejection from the Remote path surfaces as stopFailed, not an unhandled error.
  const rejectController = new AgyController({
    currentSessionId: () => 'parent',
    catalog: () => [external('child')],
    page: async () => page([]),
    refresh: async () => {},
    interrupt: async () => { if (thrown) throw new Error('remote down'); return { ok: true } },
    subscribe: noop,
  }, 'en')
  await rejectController.stop('child')
  assert.match(rejectController.getSnapshot().notice, /Failed to stop child: remote down/)
  assert.equal(rejectController.getSnapshot().busy.child, undefined)
}
{
  // Stop response arriving after a session switch is discarded, including its notice.
  let release
  let session = 's1'
  const staleStop = new AgyController({
    currentSessionId: () => session,
    catalog: () => [external('child')],
    page: async () => page([]),
    refresh: async () => {},
    interrupt: () => new Promise(resolve => { release = resolve }),
    subscribe: noop,
  }, 'en')
  const pending = staleStop.stop('child')
  session = 's2'
  release({ ok: true })
  await pending
  assert.equal(staleStop.getSnapshot().notice, undefined)
  assert.equal(staleStop.getSnapshot().busy.child, undefined)
}

// --- P2-9: skip the page read once the catalog is unchanged and all rows are terminal. ---
let skippedCalls = 0
let skipRows = [external('a')]
let skipPage = page([settled('a', 'completed')])
const skipController = new AgyController({
  currentSessionId: () => 'parent',
  catalog: () => skipRows,
  page: async () => { skippedCalls++; return skipPage },
  refresh: async () => {},
  interrupt: async () => ({ ok: true }),
  subscribe: noop,
}, 'en')
await skipController.load(false)
assert.equal(skippedCalls, 1)
assert.equal(skipController.getSnapshot().rows[0].outcome, 'completed')
await skipController.load(false)
assert.equal(skippedCalls, 1, 'unchanged catalog with all rows settled must skip the page read')
skipRows = [external('a'), external('b')]
await skipController.load(false)
assert.equal(skippedCalls, 2, 'catalog change forces a fresh page read')
await skipController.load(false)
assert.equal(skippedCalls, 3, 'a running row prevents skipping')
skipPage = page([], true, NOW - 500)
await skipController.load(false)
assert.equal(skippedCalls, 4)
assert.equal(skipController.getSnapshot().rows.find(row => row.id === 'a').outcome, 'completed', 'cached settlement beats window inference')
assert.equal(skipController.getSnapshot().rows.find(row => row.id === 'b').outcome, 'unknown')
await skipController.load(false)
assert.equal(skippedCalls, 5, 'unknown rows also prevent skipping')

// --- Timeout value from the list reply is forwarded (and degrades when absent). ---
assert.equal(AGY_LIST_TIMEOUT_FIELD, 'agyBackgroundTimeoutMs')
const realNow = Date.now
Date.now = () => NOW
try {
  let supplied = 10
  const timeoutController = new AgyController({
    currentSessionId: () => 'parent',
    catalog: () => [external('old', NOW - 100_000)],
    page: async () => page([]),
    backgroundTimeoutMs: () => supplied,
    refresh: async () => {},
    interrupt: async () => ({ ok: true }),
    subscribe: noop,
  }, 'en')
  await timeoutController.load(false)
  assert.equal(timeoutController.getSnapshot().backgroundTimeoutMs, 10)
  assert.equal(timeoutController.getSnapshot().rows[0].outcome, 'unknown')
  supplied = undefined
  await timeoutController.load(false)
  assert.equal(timeoutController.getSnapshot().backgroundTimeoutMs, DEFAULT_AGY_BACKGROUND_TIMEOUT_MS)
  assert.equal(timeoutController.getSnapshot().rows[0].outcome, 'running')
  supplied = 0
  await timeoutController.load(false)
  assert.equal(timeoutController.getSnapshot().backgroundTimeoutMs, DEFAULT_AGY_BACKGROUND_TIMEOUT_MS)
} finally {
  Date.now = realNow
}

// --- Window facts from the same page: truncated + oldest record time. ---
const windowController = new AgyController({
  currentSessionId: () => 'parent',
  catalog: () => [external('outside', NOW - 1_000)],
  page: async () => page([], true, NOW - 500),
  refresh: async () => {},
  interrupt: async () => ({ ok: true }),
  subscribe: noop,
}, 'en')
await windowController.load(false)
assert.equal(windowController.getSnapshot().rows[0].outcome, 'unknown')
const notTruncated = new AgyController({
  currentSessionId: () => 'parent',
  catalog: () => [external('outside', NOW - 1_000)],
  page: async () => page([], false, NOW - 500),
  refresh: async () => {},
  interrupt: async () => ({ ok: true }),
  subscribe: noop,
}, 'en')
await notTruncated.load(false)
assert.equal(notTruncated.getSnapshot().rows[0].outcome, 'running')

// --- Legacy client without page/timeout still works; settlement read errors stay visible. ---
const legacyController = new AgyController({
  currentSessionId: () => 'parent',
  catalog: () => [external('child')],
  settlements: async () => [settled('child', 'completed', ['legacy'])],
  refresh: async () => {},
  interrupt: async () => ({ ok: true }),
  subscribe: noop,
}, 'en')
await legacyController.load(false)
assert.equal(legacyController.getSnapshot().rows[0].outcome, 'completed')
assert.deepEqual(legacyController.settlementBody('parent', 'child'), ['legacy'])
assert.equal(legacyController.getSnapshot().backgroundTimeoutMs, DEFAULT_AGY_BACKGROUND_TIMEOUT_MS)
const broken = new AgyController({
  currentSessionId: () => 'parent',
  catalog: () => [external('child')],
  settlements: async () => { throw new Error('page offline') },
  refresh: async () => {},
  interrupt: async () => ({ ok: true }),
  subscribe: noop,
}, 'en')
await broken.load(false)
assert.match(broken.getSnapshot().error, /Could not read settlement notices: page offline/)
for (const controller of [expansionController, skipController, windowController, notTruncated, legacyController, broken]) controller.dispose()

console.log('Agy panel controller checks passed (expansion isolation, stale responses, stop, page skipping, timeout, window, legacy fallback).')
