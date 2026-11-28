// Unit + integration verification for the interactive-subagent feature
// (continuable background dispatch + ask_agent follow-ups) — no LLM, no
// cordis runtime; the integration cases drive the real modules against fake
// ctx / session / subagent doubles.
// Run: node test/interactive.test.mjs  (after `npm run build`)
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { SubagentError } from '@deepseek-ai/dsh-subagent'
import {
  askAgentTool,
  childEventBoundary,
  decideBackgroundMode,
  getLiveSession,
  pickLatestContinuableChild,
  waitForChildReply,
} from '../lib/interactive.js'
import { parseAgentMarkdown } from '../lib/agents-dir.js'
import { runAgentTool } from '../lib/tool-run-agent.js'
import { foregroundLabel } from '../lib/resume.js'

const ev = (type, data = {}) => ({ type, data })

/** One accounted turn appended to a log array (mirrors the real loop's events). */
function appendTurn(events, n, endKind, text, messageId) {
  events.push(ev('turn/start', { turn: n }), ev('step/start', { turn: n, step: 0 }))
  if (messageId !== undefined) events.push(ev('user/message', { id: messageId, role: 'user', content: [{ type: 'text', text: 'follow-up' }] }))
  if (text !== undefined) {
    events.push({ type: 'assistant/message', data: { message: { role: 'assistant', content: [{ type: 'text', text }] }, stream: [] } })
  }
  if (endKind !== undefined) events.push(ev('turn/end', { turn: n, reason: { kind: endKind } }))
}

// ---------------------------------------------------------------------------
// decideBackgroundMode
// ---------------------------------------------------------------------------

{
  const matrix = [
    // [explicit param, frontmatter, expected]
    [undefined, undefined, false],
    [undefined, true, true],
    [undefined, false, false],
    [true, false, true],
    [false, true, false],
    [true, undefined, true],
    [false, undefined, false],
  ]
  for (const [explicit, frontmatter, expected] of matrix) {
    assert.equal(decideBackgroundMode(explicit, frontmatter), expected, `decide(${explicit}, ${frontmatter})`)
  }
  console.log('PASS decideBackgroundMode matrix')
}

// ---------------------------------------------------------------------------
// `background` frontmatter parsing (fail-loud on a bad value, like `thinking`)
// ---------------------------------------------------------------------------

{
  const ok = parseAgentMarkdown('---\nname: a\nbackground: true\n---\nBody.\n', 'a.md')
  assert.equal(ok.ok, true)
  assert.equal(ok.agent.meta.background, true, 'background: true parsed')

  const off = parseAgentMarkdown('---\nname: a\nbackground: false\n---\nBody.\n', 'a.md')
  assert.equal(off.ok, true)
  assert.equal(off.agent.meta.background, false, 'background: false parsed')

  const absent = parseAgentMarkdown('---\nname: a\n---\nBody.\n', 'a.md')
  assert.equal(absent.ok, true)
  assert.equal(absent.agent.meta.background, undefined, 'absent background stays undefined')

  const bad = parseAgentMarkdown('---\nname: a\nbackground: True\n---\nBody.\n', 'a.md')
  assert.equal(bad.ok, false, 'non-canonical boolean marks the file broken')
  assert.match(bad.error, /invalid `background`/)
  console.log('PASS background frontmatter parsing')
}

// ---------------------------------------------------------------------------
// pickLatestContinuableChild
// ---------------------------------------------------------------------------

{
  // 0.1.7 catalog row shape: { id, createdAt, mode, label? } — every row is a
  // child (no `kind`), liveness is not carried (a continuable child is
  // addressable resident OR cold), `mode: 'unknown'` exists.
  const child = (over) => ({ id: 'x', createdAt: 1, mode: 'continuable', label: 'workhorse', ...over })
  const entries = [
    child({ id: 'old', label: 'other-agent' }),
    child({ id: 'one-shot', mode: 'one-shot', label: 'workhorse' }),
    child({ id: 'unknown-mode', mode: 'unknown' }),
    child({ id: 'newest' }),
  ]
  assert.equal(pickLatestContinuableChild(entries, ['workhorse'])?.id, 'newest', 'newest matching continuable wins')
  assert.equal(pickLatestContinuableChild(entries, ['other-agent'])?.id, 'old', 'label match filters')
  assert.equal(pickLatestContinuableChild(entries, ['missing']), undefined, 'no match -> undefined')
  assert.equal(pickLatestContinuableChild([], ['workhorse']), undefined, 'empty list -> undefined')
  console.log('PASS pickLatestContinuableChild selection')
}

// ---------------------------------------------------------------------------
// getLiveSession / childEventBoundary — fake ctx doubles
// ---------------------------------------------------------------------------

function fakeSessions(map) {
  return { get(name) { return name === 'sessions' ? { get: (id) => map.get(id) } : undefined } }
}

{
  const log = [ev('turn/start', { turn: 1 })]
  const live = { seq: log.length, snapshotEvents: (from = 0) => log.slice(from) }
  const ctx = fakeSessions(new Map([['child-1', live]]))
  assert.equal(getLiveSession(ctx, 'child-1'), live, 'live session resolved from the store')
  assert.equal(getLiveSession({ get: () => undefined }, 'child-1'), undefined, 'no sessions service -> undefined')
  assert.equal(getLiveSession({ get: () => ({ get: () => undefined }) }, 'child-1'), undefined, 'unknown id -> undefined')

  assert.equal(await childEventBoundary(ctx, 'child-1'), 1, 'live boundary is the session seq')

  const persisted = [ev('a'), ev('b'), ev('c')]
  const coldCtx = {
    get(name) {
      if (name === 'sessionPersistence') return { open: async () => ({ read: async () => ({ events: persisted }), close: async () => {} }) }
      return undefined
    },
  }
  assert.equal(await childEventBoundary(coldCtx, 'cold-child'), 3, 'cold boundary is the persisted event count')
  assert.equal(await childEventBoundary({ get: () => undefined }, 'x'), undefined, 'no store + no persistence -> undefined')
  const brokenCtx = {
    get(name) {
      if (name === 'sessionPersistence') return { open: async () => { throw new Error("unreadable") } }
      return undefined
    },
  }
  assert.equal(await childEventBoundary(brokenCtx, 'x'), undefined, 'open failure -> undefined (deliver without waiting)')
  console.log('PASS getLiveSession / childEventBoundary')
}

// ---------------------------------------------------------------------------
// waitForChildReply — live-session poll, persistence fallback, timeout, abort
// ---------------------------------------------------------------------------

{
  // A quiet session never yields a reply: the wait times out with undefined.
  const log = [ev('turn/start', { turn: 1 }), ev('step/start', { turn: 1, step: 0 }), ev('turn/end', { turn: 1, reason: { kind: 'completed' } })]
  const live = { seq: log.length, snapshotEvents: (from = 0) => log.slice(from) }
  const ctx = fakeSessions(new Map([['c', live]]))
  const timed = await waitForChildReply({ ctx, childId: 'c', boundary: log.length, signal: new AbortController().signal, timeoutMs: 20, pollMs: 1 })
  assert.equal(timed, undefined, 'quiet session times out with undefined')

  appendTurn(log, 2, 'completed', 'here is the follow-up answer')
  const replied = await waitForChildReply({ ctx, childId: 'c', boundary: log.length - 3, signal: new AbortController().signal, pollMs: 1 })
  assert.equal(replied.stopReason, 'completed', 'completed reply turn')
  assert.deepEqual(replied.output, [{ type: 'text', text: 'here is the follow-up answer' }], 'reply output is the turn answer')

  // Boundary excludes prior turns only: a boundary of 0 sees the latest
  // accounting turn in the whole log.
  const whole = await waitForChildReply({ ctx, childId: 'c', boundary: 0, signal: new AbortController().signal, pollMs: 1 })
  assert.equal(whole.stopReason, 'completed', 'boundary 0 reads the latest accounting turn')
  console.log('PASS waitForChildReply live path (quiet timeout + reply + boundary)')
}

{
  // Abnormal turn end: the stop reason surfaces, partial output kept.
  const log = []
  const live = { seq: 0, snapshotEvents: (from = 0) => log.slice(from) }
  const ctx = fakeSessions(new Map([['c', live]]))
  appendTurn(log, 1, 'max-tokens', 'partial thoughts')
  const reply = await waitForChildReply({ ctx, childId: 'c', boundary: 0, signal: new AbortController().signal, pollMs: 1 })
  assert.equal(reply.stopReason, 'max-tokens', 'abnormal stop reason surfaces')
  assert.deepEqual(reply.output, [{ type: 'text', text: 'partial thoughts' }], 'partial output kept')
  console.log('PASS waitForChildReply abnormal turn end')
}

{
  // Persistence fallback: the child settled and left the registry mid-wait.
  const persisted = [
    ev('turn/start', { turn: 1 }), ev('step/start', { turn: 1, step: 0 }),
    { type: 'assistant/message', data: { message: { role: 'assistant', content: [{ type: 'text', text: 'settled answer' }] }, stream: [] } },
    ev('turn/end', { turn: 1, reason: { kind: 'completed' } }),
  ]
  let liveGone = false
  const live = { seq: persisted.length, snapshotEvents: () => { if (liveGone) throw new Error('gone'); return [] } }
  const ctx = {
    get(name) {
      if (name === 'sessions') return { get: () => (liveGone ? undefined : live) }
      if (name === 'sessionPersistence') return { open: async () => ({ read: async () => ({ events: persisted }), close: async () => {} }) }
      return undefined
    },
  }
  const quiet = await waitForChildReply({ ctx, childId: 'c', boundary: persisted.length, signal: new AbortController().signal, timeoutMs: 20, pollMs: 1 })
  assert.equal(quiet, undefined, 'empty post-boundary window -> no reply yet')
  liveGone = true
  const settled = await waitForChildReply({ ctx, childId: 'c', boundary: 0, signal: new AbortController().signal, pollMs: 1 })
  assert.equal(settled.stopReason, 'completed', 'persistence-backed window yields the settled turn')
  assert.deepEqual(settled.output, [{ type: 'text', text: 'settled answer' }], 'settled answer from persistence')
  console.log('PASS waitForChildReply persistence fallback')
}

{
  // Caller cancellation propagates out of the wait loop.
  const controller = new AbortController()
  const ctx = fakeSessions(new Map([['c', { seq: 0, snapshotEvents: () => [] }]]))
  const pending = waitForChildReply({ ctx, childId: 'c', boundary: 0, signal: controller.signal, pollMs: 5 })
  controller.abort()
  await assert.rejects(pending, undefined, 'abort rejects the wait')
  console.log('PASS waitForChildReply cancellation')
}

// A running turn may start before delivery; its reply requires this receipt.
{
  const log = []
  appendTurn(log, 1, 'completed', 'old answer', 'old-message')
  log.push(ev('turn/start', { turn: 2 }), ev('step/start', { turn: 2, step: 0 }))
  const boundary = log.length
  log.push(ev('user/message', { id: 'steer-message', role: 'user', content: [{ type: 'text', text: 'steer' }] }))
  log.push({ type: 'assistant/message', data: { message: { role: 'assistant', content: [{ type: 'text', text: 'steered answer' }] }, stream: [] } })
  log.push(ev('turn/end', { turn: 2, reason: { kind: 'completed' } }))
  // A later unrelated turn must not replace the receipt's own answer.
  appendTurn(log, 3, 'completed', 'unrelated later answer', 'other-message')
  const live = { get seq() { return log.length }, snapshotEvents: (from = 0) => log.slice(from) }
  const ctx = fakeSessions(new Map([['c', live]]))
  const reply = await waitForChildReply({ ctx, childId: 'c', boundary, messageId: 'steer-message', signal: new AbortController().signal, timeoutMs: 50, pollMs: 1 })
  assert.ok(reply, 'consumed receipt closes the turn already running before the boundary')
  assert.equal(reply.stopReason, 'completed')
  assert.deepEqual(reply.output, [{ type: 'text', text: 'steered answer' }], 'receipt returns its turn, not old or later output')

  const missing = await waitForChildReply({ ctx, childId: 'c', boundary, messageId: 'unconsumed-message', signal: new AbortController().signal, timeoutMs: 20, pollMs: 1 })
  assert.equal(missing, undefined, 'unrelated completed turns cannot acknowledge an unconsumed receipt')
  console.log('PASS running turn before boundary correlates consumption and ignores unrelated turns')
}

// Correlation reads the complete log even when consumption precedes boundary.
{
  const log = []
  appendTurn(log, 1, 'completed', 'receipt answer', 'already-consumed')
  const boundary = log.length - 1 // only turn/end lies after the observation boundary
  const ctx = fakeSessions(new Map([['c', { get seq() { return log.length }, snapshotEvents: (from = 0) => log.slice(from) }]]))
  const reply = await waitForChildReply({ ctx, childId: 'c', boundary, messageId: 'already-consumed', signal: new AbortController().signal, timeoutMs: 50, pollMs: 1 })
  assert.deepEqual(reply?.output, [{ type: 'text', text: 'receipt answer' }], 'consumption before boundary still correlates to its later turn/end')
  console.log('PASS receipt correlation searches consumption before boundary')
}

// Delivery into the inbox alone is not consumption by the current turn.
{
  const log = [ev('turn/start', { turn: 1 }), ev('step/start', { turn: 1, step: 0 })]
  const boundary = log.length
  log.push(ev('agent/inbox/spliced', { target: 'next-turn', start: 0, inserted: [{ id: 'queued-message', role: 'user', content: [{ type: 'text', text: 'queued' }] }] }))
  log.push(ev('turn/end', { turn: 1, reason: { kind: 'completed' } }))
  const live = { get seq() { return log.length }, snapshotEvents: (from = 0) => log.slice(from) }
  const ctx = fakeSessions(new Map([['c', live]]))
  const missing = await waitForChildReply({ ctx, childId: 'c', boundary, messageId: 'queued-message', signal: new AbortController().signal, timeoutMs: 20, pollMs: 1 })
  assert.equal(missing, undefined, 'inbox acceptance cannot be mistaken for consumed user input')
  appendTurn(log, 2, 'completed', 'now consumed', 'queued-message')
  const reply = await waitForChildReply({ ctx, childId: 'c', boundary, messageId: 'queued-message', signal: new AbortController().signal, timeoutMs: 50, pollMs: 1 })
  assert.deepEqual(reply?.output, [{ type: 'text', text: 'now consumed' }])
  console.log('PASS receipt waits for consumption rather than inbox delivery')
}

// Inbox claims reconstruct which turn consumed a queued delivery.
{
  for (const target of ['next-turn', 'next-step']) {
    const message = { id: `inbox-${target}`, role: 'user', content: [{ type: 'text', text: 'queued' }] }
    const log = [ev('agent/inbox/spliced', { target, start: 0, inserted: [message] }), ev('turn/start', { turn: 1 }), ev('step/start', { turn: 1, step: 0 })]
    const boundary = log.length
    log.push(ev('agent/inbox/spliced', { target, start: 0, removedCount: 1, inserted: [] }))
    log.push({ type: 'assistant/message', data: { message: { role: 'assistant', content: [{ type: 'text', text: `claimed ${target}` }] }, stream: [] } })
    log.push(ev('turn/end', { turn: 1, reason: { kind: 'completed' } }))
    const ctx = fakeSessions(new Map([['c', { get seq() { return log.length }, snapshotEvents: (from = 0) => log.slice(from) }]]))
    const reply = await waitForChildReply({ ctx, childId: 'c', boundary, messageId: message.id, signal: new AbortController().signal, timeoutMs: 50, pollMs: 1 })
    assert.deepEqual(reply?.output, [{ type: 'text', text: `claimed ${target}` }])
  }
  console.log('PASS inbox receipt correlation across next-turn and next-step claims')
}

// An inbox replacement preserves the pending receipt under its new identity.
{
  const original = { id: 'original-receipt', role: 'user', content: [{ type: 'text', text: 'original' }] }
  const successor = { id: 'replacement-receipt', role: 'user', content: [{ type: 'text', text: 'rewritten' }] }
  const log = [ev('agent/inbox/spliced', { target: 'next-turn', start: 0, inserted: [original] })]
  const boundary = log.length
  log.push(ev('agent/inbox/spliced', { target: 'next-turn', start: 0, removedCount: 1, inserted: [successor], outcome: 'canceled' }))
  log.push(ev('turn/start', { turn: 1 }), ev('step/start', { turn: 1, step: 0 }))
  log.push(ev('agent/inbox/spliced', { target: 'next-turn', start: 0, removedCount: 1, inserted: [] }))
  log.push({ type: 'assistant/message', data: { message: { role: 'assistant', content: [{ type: 'text', text: 'replacement answer' }] }, stream: [] } })
  log.push(ev('turn/end', { turn: 1, reason: { kind: 'completed' } }))
  const ctx = fakeSessions(new Map([['c', { get seq() { return log.length }, snapshotEvents: (from = 0) => log.slice(from) }]]))
  for (const messageId of [original.id, successor.id]) {
    const reply = await waitForChildReply({ ctx, childId: 'c', boundary, messageId, signal: new AbortController().signal, timeoutMs: 50, pollMs: 1 })
    assert.equal(reply?.stopReason, 'completed', 'canceled splice with a successor is replacement, not abort')
    assert.deepEqual(reply?.output, [{ type: 'text', text: 'replacement answer' }])
  }
  console.log('PASS replacement receipt follows its successor to the actual reply')
}

// GUI steer removes a receipt then reinserts the same id before consumption.
{
  const message = { id: 'gui-steer', role: 'user', content: [{ type: 'text', text: 'steer' }] }
  const log = [ev('agent/inbox/spliced', { target: 'next-turn', start: 0, inserted: [message] })]
  const boundary = log.length
  log.push(ev('agent/inbox/spliced', { target: 'next-turn', start: 0, removedCount: 1, inserted: [], outcome: 'canceled' }))
  log.push(ev('agent/inbox/spliced', { target: 'next-step', start: 0, inserted: [message] }))
  log.push(ev('turn/start', { turn: 1 }), ev('step/start', { turn: 1, step: 0 }))
  log.push(ev('agent/inbox/spliced', { target: 'next-step', start: 0, removedCount: 1, inserted: [] }))
  log.push({ type: 'assistant/message', data: { message: { role: 'assistant', content: [{ type: 'text', text: 'GUI steer answer' }] }, stream: [] } })
  log.push(ev('turn/end', { turn: 1, reason: { kind: 'completed' } }))
  const ctx = fakeSessions(new Map([['c', { get seq() { return log.length }, snapshotEvents: (from = 0) => log.slice(from) }]]))
  const reply = await waitForChildReply({ ctx, childId: 'c', boundary, messageId: message.id, signal: new AbortController().signal, timeoutMs: 50, pollMs: 1 })
  assert.equal(reply?.stopReason, 'completed', 'later same-id reinsertion clears earlier cancellation')
  assert.deepEqual(reply?.output, [{ type: 'text', text: 'GUI steer answer' }])
  console.log('PASS GUI steer same-id reinsertion returns its consumed reply')
}

// An unrun receipt cancelled out of the inbox settles as aborted.
{
  const log = [ev('agent/inbox/spliced', { target: 'next-turn', start: 0, inserted: [{ id: 'cancelled-inbox', role: 'user', content: [] }] })]
  const boundary = log.length
  log.push(ev('agent/inbox/spliced', { target: 'next-turn', start: 0, removedCount: 1, inserted: [], outcome: 'canceled' }))
  const ctx = fakeSessions(new Map([['c', { get seq() { return log.length }, snapshotEvents: (from = 0) => log.slice(from) }]]))
  const reply = await waitForChildReply({ ctx, childId: 'c', boundary, messageId: 'cancelled-inbox', signal: new AbortController().signal, timeoutMs: 50, pollMs: 1 })
  assert.equal(reply?.stopReason, 'aborted')
  assert.deepEqual(reply?.output, [])
  console.log('PASS cancelled unrun receipt settles as aborted')
}

// The same receipt correlation works after a settled child leaves residency.
{
  const log = []
  appendTurn(log, 1, 'completed', 'cold receipt answer', 'cold-message')
  appendTurn(log, 2, 'completed', 'later cold answer', 'other-cold-message')
  const ctx = { get(name) {
    return name === 'sessionPersistence'
      ? { open: async () => ({ read: async (from = 0) => ({ events: log.slice(from) }), close: async () => {} }) }
      : undefined
  } }
  const reply = await waitForChildReply({ ctx, childId: 'c', boundary: 0, messageId: 'cold-message', signal: new AbortController().signal, timeoutMs: 50, pollMs: 1 })
  assert.deepEqual(reply?.output, [{ type: 'text', text: 'cold receipt answer' }])
  console.log('PASS persisted receipt returns its own turn')
}

// ---------------------------------------------------------------------------
// `ask_agent` tool execute() — real tool, fake ctx doubles
// ---------------------------------------------------------------------------

const AGENTS_DIR = mkdtempSync(join(tmpdir(), 'registry-interactive-'))
writeFileSync(
  join(AGENTS_DIR, 'workhorse.md'),
  '---\nname: workhorse\ndisplay_name: 牛马狗\ndescription: "demo agent"\n---\nYou are the workhorse body.\n',
)

const PARENT = {
  id: 'session-parent',
  options: {},
  session: { header: { delegationDepth: 0 } },
}
const EXEC = { agent: PARENT, signal: new AbortController().signal }

/** Continuable child row with the display label the tool resolves by.
 * 0.1.7 catalog shape — `createdAt` must increase per row so "last match
 * wins" ordering stays exercisable. */
let __childSeq = 0
const WORKHORSE_CHILD = (id, over = {}) => (
  { id, createdAt: ++__childSeq, mode: 'continuable', label: '牛马狗', ...over }
)

try {
  // Arg validation: exactly one of agent / agent_id; non-blank message.
  {
    const tool = askAgentTool({}, { agentsDir: AGENTS_DIR, toolName: 'ask_agent' })
    await assert.rejects(tool.execute({ message: 'x' }, EXEC), /exactly one of "agent"/, 'neither target fails')
    await assert.rejects(tool.execute({ agent: 'workhorse', agent_id: 'c1', message: 'x' }, EXEC), /exactly one of "agent"/, 'both targets fail')
    await assert.rejects(tool.execute({ agent: 'workhorse', message: '  ' }, EXEC), /"message" is required/, 'blank message fails')
    console.log('PASS ask_agent arg validation')
  }

  // By-name happy path: newest continuable child, delivery + awaited reply.
  {
    const log = []
    appendTurn(log, 1, 'completed', 'initial answer')
    const live = { seq: log.length, snapshotEvents: (from = 0) => log.slice(from) }
    const ctx = {
      sent: [],
      subagents: {
        async listChildren() {
          return [
            WORKHORSE_CHILD('old-one-shot', { mode: 'one-shot' }),
            WORKHORSE_CHILD('older'),
            WORKHORSE_CHILD('newest'),
          ]
        },
        async sendMessage(sender, targetId, content) {
          ctx.sent.push({ sender: sender.id, targetId: String(targetId), text: content[0]?.text })
          appendTurn(log, 2, 'completed', 'the follow-up reply', 'msg-9')
          live.seq = log.length
          return 'msg-9'
        },
      },
      get(name) {
        return name === 'sessions' ? { get: (id) => (String(id) === 'newest' ? live : undefined) } : undefined
      },
    }
    const tool = askAgentTool(ctx, { agentsDir: AGENTS_DIR, toolName: 'ask_agent', pollMs: 1 })
    const result = await tool.execute({ agent: 'workhorse', message: 'what is the status?' }, EXEC)
    assert.equal(result.kind, 'agent-reply', 'reply kind')
    assert.equal(ctx.sent[0]?.targetId, 'newest', 'newest continuable child addressed')
    assert.equal(ctx.sent[0]?.text, 'what is the status?', 'message delivered verbatim')
    assert.equal(ctx.sent[0]?.sender, 'session-parent', 'sender is the calling parent')
    const text = result.output.map((b) => b.text ?? '').join('')
    assert.ok(text.includes('the follow-up reply'), 'reply text returned')
    console.log('PASS ask_agent by-name happy path (newest continuable + reply)')
  }

  // agent_id targets verbatim; a one-shot id fails with the background hint.
  {
    const ctx = {
      subagents: {
        async listChildren() { return [] },
        async sendMessage() {
          throw new SubagentError('subagent "c1" has no supported continuation state and cannot be resumed; choose a different target', 'NOT_RESUMABLE')
        },
      },
      get: () => undefined,
    }
    const tool = askAgentTool(ctx, { agentsDir: AGENTS_DIR, toolName: 'ask_agent', pollMs: 1 })
    await assert.rejects(
      tool.execute({ agent_id: 'c1', message: 'x' }, EXEC),
      /only background dispatches/,
      'one-shot target explains the background requirement',
    )
    console.log('PASS ask_agent one-shot target hint')
  }

  // External task ids are rejected before sendMessage; they settle by notice.
  {
    let sent = 0
    const ctx = {
      subagents: {
        waitForTreeWork() {},
        async listDescendants() {
          return [{ kind: 'child', depth: 1, id: 'agy-external', mode: 'external' }]
        },
        async sendMessage() { sent++; return 'must-not-send' },
      },
      get: () => undefined,
    }
    const tool = askAgentTool(ctx, { agentsDir: AGENTS_DIR, toolName: 'ask_agent' })
    await assert.rejects(
      tool.execute({ agent_id: 'agy-external', message: 'continue' }, EXEC),
      /external task; it cannot receive follow-ups[\s\S]*Wait for its settlement notice/,
      'external id gets the explicit no-follow-up error',
    )
    assert.equal(sent, 0, 'external task is never delivered a follow-up')
    console.log('PASS ask_agent external id rejection before sendMessage')
  }

  // A catalog read failure falls through to the original host delivery path.
  {
    const ctx = {
      subagents: {
        async listChildren() { throw new Error('catalog unavailable') },
        async sendMessage() {
          throw new SubagentError('subagent "c1" has no supported continuation state and cannot be resumed; choose a different target', 'NOT_RESUMABLE')
        },
      },
      get: () => undefined,
    }
    const tool = askAgentTool(ctx, { agentsDir: AGENTS_DIR, toolName: 'ask_agent' })
    await assert.rejects(
      tool.execute({ agent_id: 'c1', message: 'x' }, EXEC),
      /only background dispatches/,
      'catalog failure does not misclassify the target as external',
    )
    console.log('PASS ask_agent catalog read failure falls through')
  }

  // Naming the built-in agy member keeps the stable ACP foreground-only error.
  {
    const tool = askAgentTool({}, {
      agentsDir: AGENTS_DIR,
      toolName: 'ask_agent',
      agy: { enabled: true, resolveExecutable: () => '/usr/local/bin/agy' },
    })
    await assert.rejects(
      tool.execute({ agent: 'agy', message: 'continue' }, EXEC),
      /ACP_FOREGROUND_ONLY.*Follow-up turns, resume and fresh are not supported/,
      'agy by name is still not a follow-up target',
    )
    console.log('PASS ask_agent agy by name keeps ACP_FOREGROUND_ONLY')
  }

  // No candidate: the error names the background dispatch remedy.
  {
    const ctx = {
      subagents: {
        async listChildren() { return [WORKHORSE_CHILD('x', { mode: 'one-shot' })] },
        async sendMessage() { throw new Error('must not be reached') },
      },
      get: () => undefined,
    }
    const tool = askAgentTool(ctx, { agentsDir: AGENTS_DIR, toolName: 'ask_agent', pollMs: 1 })
    await assert.rejects(
      tool.execute({ agent: 'workhorse', message: 'x' }, EXEC),
      /no background run of agent "workhorse"/,
      'missing continuable candidate fails loudly',
    )
    console.log('PASS ask_agent no-candidate error')
  }

  // Timeout: delivery confirmed, reply not awaited.
  {
    const ctx = {
      sent: [],
      subagents: {
        async listChildren() { return [WORKHORSE_CHILD('newest')] },
        async sendMessage() { ctx.sent.push(true); return 'msg-1' },
      },
      get(name) {
        return name === 'sessions' ? { get: (id) => (String(id) === 'newest' ? { seq: 0, snapshotEvents: () => [] } : undefined) } : undefined
      },
    }
    const tool = askAgentTool(ctx, { agentsDir: AGENTS_DIR, toolName: 'ask_agent', pollMs: 1 })
    const result = await tool.execute({ agent_id: 'newest', message: 'x', timeout: 0.05 }, EXEC)
    const text = result.output.map((b) => b.text ?? '').join('')
    assert.ok(text.includes('Message delivered to subagent newest'), 'delivery confirmed on timeout')
    assert.ok(text.includes('no reply turn completed'), 'timeout accounted honestly')
    console.log('PASS ask_agent timeout delivery note')
  }

  // The tool forwards the delivery receipt; unrelated turn/end is not its reply.
  {
    const log = []
    const live = { get seq() { return log.length }, snapshotEvents: (from = 0) => log.slice(from) }
    const ctx = {
      subagents: {
        async sendMessage() {
          appendTurn(log, 1, 'completed', 'unrelated answer', 'different-message')
          return 'not-consumed'
        },
      },
      get(name) { return name === 'sessions' ? { get: () => live } : undefined },
    }
    const tool = askAgentTool(ctx, { agentsDir: AGENTS_DIR, toolName: 'ask_agent', pollMs: 1 })
    const result = await tool.execute({ agent_id: 'c', message: 'x', timeout: 0.02 }, EXEC)
    const text = result.output.map((b) => b.text ?? '').join('')
    assert.match(text, /no reply turn completed/)
    assert.match(text, /not-consumed/)
    assert.equal(text.includes('unrelated answer'), false, 'sendMessage receipt reaches reply observation')
    console.log('PASS ask_agent does not return an unrelated completed turn')
  }

  // Cold child: boundary comes from persistence; the reply lands post-cold-resume.
  {
    const prior = [
      ev('turn/start', { turn: 1 }), ev('step/start', { turn: 1, step: 0 }),
      ev('turn/end', { turn: 1, reason: { kind: 'completed' } }),
    ]
    // A cold-resumed session replays the persisted prefix, so the live log
    // starts as a copy of `prior` and the reply window holds whole turns.
    const log = [...prior]
    const live = { seq: log.length, snapshotEvents: (from = 0) => log.slice(from) }
    const ctx = {
      sent: [],
      subagents: {
        async listChildren() { return [WORKHORSE_CHILD('cold')] },
        async sendMessage(sender, targetId) {
          ctx.sent.push({ targetId: String(targetId) })
          appendTurn(log, 2, 'completed', 'resumed and answered', 'msg-2')
          live.seq = log.length
          return 'msg-2'
        },
      },
      get(name) {
        if (name === 'sessions') return { get: (id) => (String(id) === 'cold' ? live : undefined) }
        if (name === 'sessionPersistence') return { open: async () => ({ read: async () => ({ events: prior }), close: async () => {} }) }
        return undefined
      },
    }
    const tool = askAgentTool(ctx, { agentsDir: AGENTS_DIR, toolName: 'ask_agent', pollMs: 1 })
    const result = await tool.execute({ agent: 'workhorse', message: 'continue please' }, EXEC)
    assert.equal(ctx.sent[0]?.targetId, 'cold', 'cold continuable child addressed')
    const text = result.output.map((b) => b.text ?? '').join('')
    assert.ok(text.includes('resumed and answered'), 'post-resume reply returned')
    console.log('PASS ask_agent cold child (persistence boundary + cold-resume reply)')
  }

  // Abnormal reply turn: status line prefixes the partial output.
  {
    const log = []
    const live = { seq: 0, snapshotEvents: (from = 0) => log.slice(from) }
    const ctx = {
      subagents: {
        async listChildren() { return [WORKHORSE_CHILD('c')] },
        async sendMessage() {
          appendTurn(log, 3, 'error', 'half a sentence', 'msg-3')
          live.seq = log.length
          return 'msg-3'
        },
      },
      get(name) { return name === 'sessions' ? { get: () => live } : undefined },
    }
    const tool = askAgentTool(ctx, { agentsDir: AGENTS_DIR, toolName: 'ask_agent', pollMs: 1 })
    const result = await tool.execute({ agent_id: 'c', message: 'x' }, EXEC)
    const text = result.output.map((b) => b.text ?? '').join('')
    assert.match(text, /follow-up to subagent c/, 'status line names the target')
    assert.match(text, /half a sentence/, 'partial output preserved')
    console.log('PASS ask_agent abnormal reply turn')
  }
} finally {
  rmSync(AGENTS_DIR, { recursive: true, force: true })
}

// ---------------------------------------------------------------------------
// `use_agent` background dispatch — real tool, fake ctx doubles
// ---------------------------------------------------------------------------

const HERMETIC_HOME = mkdtempSync(join(tmpdir(), 'registry-interactive-home-'))
const PREV_DSH_HOME = process.env.DSH_HOME
process.env.DSH_HOME = HERMETIC_HOME

const BG_AGENTS_DIR = mkdtempSync(join(tmpdir(), 'registry-interactive-bg-'))
writeFileSync(
  join(BG_AGENTS_DIR, 'worker.md'),
  '---\nname: worker\ndescription: "bg agent"\nbackground: true\ndeep: 0\n---\nYou are the worker body.\n',
)
writeFileSync(
  join(BG_AGENTS_DIR, 'fg.md'),
  '---\nname: fg\ndescription: "fg agent"\n---\nYou are the foreground body.\n',
)

function bgCtx({ started = [] } = {}) {
  return {
    started,
    subagents: {
      async listChildren() { return [] },
      async startActivation(spec) {
        started.push(spec)
        return {
          childId: 'durable-child-1', messageId: 'm-1',
          // Background dispatch returns on receipt; it never waits for result.
          result: new Promise(() => {}),
          async dispose() { throw new Error('background activation belongs to its parent delivery') },
        }
      },
    },
    get() { return undefined },
  }
}

try {
  // Frontmatter default: `background: true` dispatches continuable.
  {
    const ctx = bgCtx()
    const tool = runAgentTool(ctx, { agentsDir: BG_AGENTS_DIR, provider: 'spawn', toolName: 'use_agent', askToolName: 'ask_agent' })
    const result = await tool.execute({ agent: 'worker', prompt: 'do the long task' }, EXEC)
    assert.equal(result.kind, 'agent-start', 'background dispatch returns agent-start')
    assert.equal(result.subagentId, 'durable-child-1', 'durable id surfaced')
    assert.equal(result.label, 'worker', 'label defaulted to the agent name')
    assert.equal(ctx.started.length, 1, 'exactly one continuable start')
    const spec = ctx.started[0]
    assert.equal(spec.provider, 'spawn', 'provider passed through')
    assert.equal(spec.delivery, 'parent', 'background settlement belongs to the parent')
    assert.equal(spec.signal, EXEC.signal, 'caller signal passed to activation')
    assert.equal('signal' in spec.request, false, 'signal belongs to activation, not request')
    assert.equal(spec.label, 'worker', 'durable label = display_name ?? name')
    assert.equal(spec.request.persona, 'You are the worker body.', 'file body applied as persona')
    assert.deepEqual(spec.request.toolFilter, { deny: ['subagent', 'subagent_fork', 'subagent_codex', 'subagent_claude_code', 'workflow', 'ralph', 'use_agent'] }, 'spawn-tool deny carried onto the continuable child')
    assert.equal(spec.request.maxDepth, undefined, 'leaf carries no maxDepth (same deep semantics as one-shot)')
    assert.equal(spec.request.label, undefined, 'request-level label stripped (durable label lives on the spec)')
    const text = result.output.map((b) => b.text ?? '').join('')
    assert.ok(text.includes('durable subagent id durable-child-1'), 'id echoed in the guidance text')
    assert.ok(text.includes('ask_agent'), 'follow-up tool referenced')
    console.log('PASS use_agent background via frontmatter (persona + leaf filter + id)')
  }

  // Per-call override: explicit false on a background agent -> foreground.
  {
    const ctx = bgCtx()
    let disposed = 0
    ctx.subagents.startActivation = async (spec) => {
      ctx.started.push(spec)
      return {
        childId: 'foreground-child', messageId: 'fg-message',
        result: Promise.resolve({ stopReason: 'completed', output: [{ type: 'text', text: 'done' }] }),
        async dispose() { disposed += 1 },
      }
    }
    const tool = runAgentTool(ctx, { agentsDir: BG_AGENTS_DIR, provider: 'spawn', toolName: 'use_agent' })
    const result = await tool.execute({ agent: 'worker', prompt: 'x', background: false }, EXEC)
    assert.equal(result.kind, 'agent-result', 'explicit background:false -> foreground activation')
    assert.equal(ctx.started[0]?.delivery, 'caller', 'foreground activation delivers to caller')
    assert.equal(ctx.started[0]?.label, foregroundLabel('worker'), 'foreground label marks the managed child')
    assert.equal(ctx.started[0]?.signal, EXEC.signal)
    assert.equal('label' in ctx.started[0].request, false)
    assert.equal('signal' in ctx.started[0].request, false)
    assert.equal(disposed, 1, 'foreground activation disposed after its result')
    console.log('PASS use_agent per-call background:false overrides frontmatter')
  }

  // Per-call override: explicit true on a foreground agent -> continuable.
  {
    const ctx = bgCtx()
    const tool = runAgentTool(ctx, { agentsDir: BG_AGENTS_DIR, provider: 'spawn', toolName: 'use_agent' })
    const result = await tool.execute({ agent: 'fg', prompt: 'x', background: true }, EXEC)
    assert.equal(result.kind, 'agent-start', 'explicit background:true -> continuable')
    assert.equal(ctx.started[0].delivery, 'parent', 'background override uses parent delivery')
    assert.equal(ctx.started[0].label, 'fg', 'background override uses the ordinary label')
    assert.equal(ctx.started[0].request.persona, 'You are the foreground body.', 'persona from the right file')
    assert.deepEqual(ctx.started[0].request.toolFilter, { deny: ['subagent', 'subagent_fork', 'subagent_codex', 'subagent_claude_code', 'workflow', 'ralph', 'use_agent'] }, 'every continuable child denies spawn tools')
    assert.equal(ctx.started[0].request.maxDepth, undefined, 'no maxDepth: nested subagents are gone')
    console.log('PASS use_agent per-call background:true')
  }

  // Inline foreground overrides frontmatter; explicit background still wins.
  // The unsupported effort is dropped and the shared notice leads both outputs.
  {
    const ctx = bgCtx()
    ctx.llm = { async resolveModelInfo() { return { reasoning: { efforts: [{ id: 'low' }] } } } }
    ctx.subagents.startActivation = async (spec) => {
      ctx.started.push(spec)
      return {
        childId: 'switch-child', messageId: 'switch-message',
        result: Promise.resolve({ stopReason: 'completed', output: [{ type: 'text', text: 'switch done' }] }),
        async dispose() {},
      }
    }
    const tool = runAgentTool(ctx, {
      agentsDir: BG_AGENTS_DIR, provider: 'spawn', toolName: 'use_agent',
      agentSwitches: { worker: { dispatch: 'foreground', model: 'vendor/no-max', thinking: 'max' } },
    })
    const foreground = await tool.execute({ agent: 'worker', prompt: 'x' }, EXEC)
    assert.equal(foreground.kind, 'agent-result', 'inline foreground overrides background frontmatter')
    assert.equal(ctx.started[0].delivery, 'caller')
    assert.match(foreground.output[0]?.text ?? '', /^Inline switch settings for this profile:/)
    assert.equal(ctx.started[0].request.agentOptions.provider, 'vendor')
    assert.equal(ctx.started[0].request.agentOptions.model, 'no-max')
    assert.equal(ctx.started[0].request.agentOptions.reasoningEffort, undefined)

    const background = await tool.execute({ agent: 'worker', prompt: 'x', background: true }, EXEC)
    assert.equal(background.kind, 'agent-start', 'explicit background wins over inline foreground')
    assert.equal(ctx.started[1].delivery, 'parent')
    assert.match(background.output[0]?.text ?? '', /^Inline switch settings for this profile:/)
    console.log('PASS use_agent inline dispatch priority and foreground notice')
  }

  // Inline background reaches decideBackgroundMode and prefixes its start notice.
  {
    const ctx = bgCtx()
    ctx.llm = { async resolveModelInfo() { return { reasoning: { efforts: [{ id: 'low' }] } } } }
    const tool = runAgentTool(ctx, {
      agentsDir: BG_AGENTS_DIR, provider: 'spawn', toolName: 'use_agent',
      agentSwitches: { fg: { dispatch: 'background', model: 'vendor/no-max', thinking: 'max' } },
    })
    const result = await tool.execute({ agent: 'fg', prompt: 'x' }, EXEC)
    assert.equal(result.kind, 'agent-start', 'inline background overrides the foreground default')
    assert.equal(ctx.started[0].delivery, 'parent')
    assert.match(result.output[0]?.text ?? '', /^Inline switch settings for this profile:/)
    assert.match(result.output[1]?.text ?? '', /^Started background agent/)
    assert.equal(ctx.started[0].request.agentOptions.provider, 'vendor')
    assert.equal(ctx.started[0].request.agentOptions.model, 'no-max')
    assert.equal(ctx.started[0].request.agentOptions.reasoningEffort, undefined)
    console.log('PASS use_agent inline background path and start notice')
  }

  // A switch-selected background mode is named in the resume mutual-exclusion error.
  {
    const ctx = bgCtx()
    const tool = runAgentTool(ctx, {
      agentsDir: BG_AGENTS_DIR, provider: 'spawn', toolName: 'use_agent',
      agentSwitches: { fg: { dispatch: 'background' } },
    })
    await assert.rejects(
      tool.execute({ agent: 'fg', prompt: 'x', resume: true }, EXEC),
      /mutually exclusive.*inline switch settings/,
      'switch-selected background conflict identifies its source',
    )
    assert.equal(ctx.started.length, 0)
    console.log('PASS use_agent switch-background/resume error source')
  }

  // resume and background are mutually exclusive.
  {
    const ctx = bgCtx()
    const tool = runAgentTool(ctx, { agentsDir: BG_AGENTS_DIR, provider: 'spawn', toolName: 'use_agent' })
    await assert.rejects(
      tool.execute({ agent: 'fg', prompt: 'x', background: true, resume: true }, EXEC),
      /mutually exclusive/,
      'background+resume rejected',
    )
    assert.equal(ctx.started.length, 0, 'nothing started on the rejected call')
    console.log('PASS use_agent background/resume mutual exclusion')
  }
} finally {
  if (PREV_DSH_HOME === undefined) delete process.env.DSH_HOME
  else process.env.DSH_HOME = PREV_DSH_HOME
  rmSync(HERMETIC_HOME, { recursive: true, force: true })
  rmSync(BG_AGENTS_DIR, { recursive: true, force: true })
}

console.log('\nAll interactive tests passed.')
