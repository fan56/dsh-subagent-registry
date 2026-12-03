import assert from 'node:assert/strict'
import {
  SUBAGENT_WIDGET_ENDED_LINGER_MS, SUBAGENT_WIDGET_MAX_ROWS, reduceSubagentWidget,
} from '../src/client/subagent-widget-status.ts'
import { SubagentWidgetController } from '../src/client/subagent-widget-state.ts'
import { AGY_STALE_GRACE_MS } from '../src/client/agy-status.ts'

const NOW = 1_800_000_000_000
const local = (id, createdAt = NOW - 1_000, label = id) => ({ id, createdAt, mode: 'one-shot', label })
const external = (id, createdAt = NOW - 1_000, label = id) => ({ id, createdAt, mode: 'external', label })
const settlement = (senderSessionId, settledAt, summary = 'done') => ({ senderSessionId, settledAt, summary, body: [] })
const view = rows => rows.map(row => ({
  id: row.id, status: row.status, evidenceAt: row.evidenceAt, expiresAt: row.expiresAt, detail: row.detail,
}))

// Live session status is authoritative; false without a notice is only unknown.
let reduced = reduceSubagentWidget(
  [local('running'), local('idle'), local('settled')],
  {
    running: { running: true, updatedAt: NOW - 100 },
    idle: { running: false, updatedAt: NOW - 2_000 },
    settled: { running: false, updatedAt: NOW - 4_000 },
  },
  [settlement('settled', NOW - 3_000, 'result summary')],
  NOW,
)
assert.deepEqual(reduced.rows.map(row => [row.id, row.status]), [
  ['running', 'running'], ['settled', 'ended'], ['idle', 'unknown'],
])
// The host's local settlement text is fixed boilerplate ("… finished and will do
// no further work …"), so a local ended card keeps its roster label instead.
assert.equal(reduced.rows.find(row => row.id === 'settled').detail, undefined)
assert.equal(reduced.runningCount, 1)
assert.equal(reduced.totalCount, 3)

// A newer child update after an old notice means a new activation: unknown, not ended.
reduced = reduceSubagentWidget(
  [local('child')],
  { child: { running: false, updatedAt: NOW - 1_000 } },
  [settlement('child', NOW - 4_000)],
  NOW,
)
assert.equal(reduced.rows[0].status, 'unknown')

// Every non-running card expires after the linger; running cards do not.
reduced = reduceSubagentWidget(
  [local('running'), local('settled'), local('idle')],
  {
    running: { running: true, updatedAt: NOW - 1 },
    settled: { running: false, updatedAt: NOW - 2_000 },
    idle: { running: false, updatedAt: NOW - 2_000 },
  },
  [settlement('settled', NOW - 2_000)],
  NOW + SUBAGENT_WIDGET_ENDED_LINGER_MS,
)
assert.deepEqual(reduced.rows.map(row => row.id), ['running'])

// A projected child that reports `updatedAt: 0` still gets a visible window from
// the caller's stop observation instead of expiring at creation.
reduced = reduceSubagentWidget(
  [local('projected')],
  { projected: { running: false, updatedAt: 0 } },
  [],
  NOW,
  Number.POSITIVE_INFINITY,
  new Map([['projected', NOW - 1_000]]),
)
assert.deepEqual(reduced.rows.map(row => [row.id, row.status]), [['projected', 'unknown']])
assert.equal(reduced.rows[0].expiresAt, NOW - 1_000 + SUBAGENT_WIDGET_ENDED_LINGER_MS)

// External rows use the caller deadline, then settle explicitly when a notice arrives.
const timeout = 600_000
const staleAt = NOW - 1_000
const staleCreatedAt = staleAt - timeout - AGY_STALE_GRACE_MS
reduced = reduceSubagentWidget([external('stale', staleCreatedAt), external('fresh')], {}, [], NOW, timeout)
assert.deepEqual(reduced.rows.map(row => [row.id, row.status]), [['fresh', 'running'], ['stale', 'unknown']])
reduced = reduceSubagentWidget([external('stale', staleCreatedAt)], {}, [settlement('stale', NOW - 10)], NOW, timeout)
assert.equal(reduced.rows[0].status, 'ended')
assert.equal(reduced.rows[0].detail, 'done', 'an external task keeps its notice summary')

// Five visible cards maximum; running rows win and the header counts include hidden rows.
const many = Array.from({ length: 8 }, (_, index) => local(`child-${index}`, NOW - index))
reduced = reduceSubagentWidget(
  many,
  Object.fromEntries(many.map((row, index) => [row.id, { running: index < 6, updatedAt: NOW - index }])),
  [], NOW,
)
assert.equal(reduced.rows.length, SUBAGENT_WIDGET_MAX_ROWS)
assert.equal(SUBAGENT_WIDGET_MAX_ROWS, 3, 'the dock defaults to three rows')
assert.equal(reduced.hiddenCount, 5)
assert.equal(reduced.totalCount, 8)
assert.equal(reduced.runningCount, 6)
assert.ok(reduced.rows.every(row => row.status === 'running'))
// The cap is a parameter, not a constant: a configured 6 shows six cards.
reduced = reduceSubagentWidget(
  many,
  Object.fromEntries(many.map((row, index) => [row.id, { running: index < 6, updatedAt: NOW - index }])),
  [], NOW, Number.POSITIVE_INFINITY, new Map(), 6,
)
assert.equal(reduced.rows.length, 6)
assert.equal(reduced.hiddenCount, 2)

// Controller: one bounded history read restores a recent settlement, then live status updates without another page.
let catalog = [local('child')]
let facts = { child: { running: false, updatedAt: NOW - 20 } }
let pageCalls = 0
const controller = new SubagentWidgetController({
  catalog: () => catalog,
  session: id => id === 'parent' ? { running: true, updatedAt: NOW } : facts[id],
  refresh: async () => {},
  projections: async () => ({}),
  page: async () => {
    pageCalls += 1
    return { settlements: [settlement('child', NOW - 10, 'finished')], hasMore: false, earliestTime: NOW - 100 }
  },
  backgroundTimeoutMs: () => timeout,
  subscribe: () => () => {},
}, 'en')
controller.setSession('parent')
await controller.load(true)
assert.equal(pageCalls, 1)
assert.equal(controller.getSnapshot().rows[0].status, 'ended')
facts = { child: { running: true, updatedAt: NOW + 1 } }
await controller.load(false)
assert.equal(pageCalls, 1)
assert.equal(controller.getSnapshot().rows[0].status, 'running')
controller.setSession('other')
assert.deepEqual(controller.getSnapshot().rows, [])
controller.dispose()

// Regression: a settlement landing inside the page throttle is not forgotten.
{
  let clock = NOW
  let pageCalls = 0
  let parentUpdatedAt = NOW
  const rows = new Map([
    ['a', { running: true, updatedAt: NOW - 100 }],
    ['b', { running: true, updatedAt: NOW - 100 }],
  ])
  const throttled = new SubagentWidgetController({
    catalog: () => [local('a'), local('b')],
    session: id => id === 'parent' ? { running: true, updatedAt: parentUpdatedAt } : rows.get(id),
    refresh: async () => {},
    projections: async () => ({}),
    page: async () => {
      pageCalls += 1
      return { settlements: pageCalls === 1 ? [] : [settlement('b', clock - 1, 'late result')], hasMore: false, earliestTime: clock - 100 }
    },
    backgroundTimeoutMs: () => timeout,
    subscribe: () => () => {},
  }, 'en', () => clock)
  throttled.setSession('parent')
  await throttled.load(true)
  assert.equal(pageCalls, 1)

  // Second update inside the 3 s window: throttled, but remembered.
  clock += 500
  parentUpdatedAt = clock
  rows.set('b', { running: false, updatedAt: clock - 1 })
  await throttled.load(false)
  assert.equal(pageCalls, 1, 'the page read stays throttled')

  // The tick retries once the window opens and picks up the late settlement.
  clock += 3_000
  await throttled.load(false)
  assert.equal(pageCalls, 2, 'the deferred page read is not dropped')
  assert.equal(throttled.getSnapshot().rows.find(row => row.id === 'b').status, 'ended')
  throttled.dispose()
}

// Regression: the host does not bump the parent's `updatedAt` when a child settles,
// so the child's own running -> stopped edge must trigger the proof read.
{
  let clock = NOW
  let pageCalls = 0
  const parentUpdatedAt = NOW
  const rows = new Map([['c', { running: true, updatedAt: NOW - 10 }]])
  const flip = new SubagentWidgetController({
    catalog: () => [local('c')],
    session: id => id === 'parent' ? { running: true, updatedAt: parentUpdatedAt } : rows.get(id),
    refresh: async () => {},
    projections: async () => ({}),
    page: async () => {
      pageCalls += 1
      return {
        settlements: pageCalls === 1 ? [] : [settlement('c', clock - 1, 'flip result')],
        hasMore: false,
        earliestTime: clock - 100,
      }
    },
    backgroundTimeoutMs: () => timeout,
    subscribe: () => () => {},
  }, 'en', () => clock)
  flip.setSession('parent')
  await flip.load(true)
  assert.equal(pageCalls, 1)
  assert.equal(flip.getSnapshot().rows[0].status, 'running')

  // Only the child's own status moved: no parent update, no catalog change.
  clock += 20_000
  rows.set('c', { running: false, updatedAt: NOW - 10 })
  await flip.load(false)
  assert.equal(pageCalls, 2, 'a stopped child re-reads the page without a parent update')
  assert.equal(flip.getSnapshot().rows[0].status, 'ended')

  flip.dispose()
}

// An unprovable stop retries inside one retention window and then stops for good.
{
  let clock = NOW
  let pageCalls = 0
  const rows = new Map([['never', { running: true, updatedAt: 0 }]])
  const blocked = new SubagentWidgetController({
    catalog: () => [local('never')],
    // The Host's session list can report 0 for a projected child: nothing here
    // may be used as the stop clock.
    session: id => id === 'parent' ? { running: true, updatedAt: NOW } : rows.get(id),
    refresh: async () => {},
    projections: async () => ({}),
    page: async () => { pageCalls += 1; return { settlements: [], hasMore: false, earliestTime: clock - 100 } },
    backgroundTimeoutMs: () => timeout,
    subscribe: () => () => {},
  }, 'en', () => clock)
  blocked.setSession('parent')
  await blocked.load(true)
  assert.equal(pageCalls, 1)

  // Stop observed at NOW+10s: the first read happens right away and misses.
  clock += 10_000
  rows.set('never', { running: false, updatedAt: 0 })
  await blocked.load(false)
  assert.equal(pageCalls, 2, 'the stop edge reads the page once')
  assert.equal(blocked.getSnapshot().rows[0]?.status, 'unknown')

  // Still inside the linger: the tick keeps asking, throttled to one page per 3 s.
  clock += 2_000
  await blocked.load(false)
  assert.equal(pageCalls, 2, 'the retry waits out the 3 s throttle')
  clock += 2_000
  await blocked.load(false)
  assert.equal(pageCalls, 3, 'the retry is armed inside the linger')

  // Linger over with no notice: the row is gone and the controller stops asking.
  clock += 2_000
  await blocked.load(false)
  assert.equal(pageCalls, 3, 'an unprovable row stops asking once its linger ends')
  assert.deepEqual(blocked.getSnapshot().rows, [])
  blocked.dispose()
}


// Child projections: the model route and the whole-log turn/step counts ride
// the row, refresh no faster than the poll window, and get one final read after
// the child stops so the ended card freezes real totals.
{
  let clock = NOW
  const reads = []
  let answer = { model: 'Hy4 flash Free', effort: 'high', turns: 1, steps: 2 }
  const state = new Map([['p', { running: true, updatedAt: NOW }]])
  const projected = new SubagentWidgetController({
    catalog: () => [local('p')],
    session: id => id === 'parent' ? { running: true, updatedAt: NOW } : state.get(id),
    projections: async id => { reads.push(id); return answer },
    refresh: async () => {},
    page: async () => ({ settlements: [], hasMore: false, earliestTime: clock - 100 }),
    backgroundTimeoutMs: () => timeout,
    subscribe: () => () => {},
  }, 'en', () => clock)
  const settle = () => new Promise(resolve => setTimeout(resolve, 0))
  projected.setSession('parent')
  await projected.load(true)
  await settle()
  assert.equal(reads.length, 1, 'a freshly visible child is read once')
  let row = projected.getSnapshot().rows[0]
  assert.equal(row.model, 'Hy4 flash Free')
  assert.equal(row.effort, 'high')
  assert.equal(row.turns, 1)
  assert.equal(row.steps, 2)

  // Inside the poll window: noisy session updates never re-read projections.
  clock += 1_000
  state.set('p', { running: true, updatedAt: clock })
  await projected.load(false)
  await settle()
  assert.equal(reads.length, 1, 'the poll window throttles a running child')

  // The window opens: a live row picks up newer counts.
  answer = { model: 'Hy4 flash Free', effort: 'high', turns: 3, steps: 9 }
  clock += 4_000
  state.set('p', { running: true, updatedAt: clock })
  await projected.load(false)
  await settle()
  assert.equal(reads.length, 2, 'a running child is re-read at the poll cadence')
  assert.equal(projected.getSnapshot().rows[0].steps, 9)

  // Stop edge: one more read freezes the final totals, then reading stops.
  answer = { model: 'Hy4 flash Free', effort: 'high', turns: 4, steps: 11 }
  clock += 1_000
  state.set('p', { running: false, updatedAt: clock })
  await projected.load(false)
  await settle()
  assert.equal(reads.length, 3, 'the stop edge reads once more')
  row = projected.getSnapshot().rows[0]
  assert.equal(row.turns, 4)
  assert.equal(row.steps, 11)
  clock += 5_000
  await projected.load(false)
  await settle()
  assert.equal(reads.length, 3, 'a stopped child is never read twice')
  projected.dispose()
}

// A failing projection read degrades to the previous row, never a crash.
{
  const failing = new SubagentWidgetController({
    catalog: () => [local('x')],
    session: id => id === 'parent' ? { running: true, updatedAt: NOW } : { running: true, updatedAt: NOW },
    projections: async () => { throw new Error('rpc down') },
    refresh: async () => {},
    page: async () => ({ settlements: [], hasMore: false, earliestTime: NOW - 100 }),
    backgroundTimeoutMs: () => timeout,
    subscribe: () => () => {},
  }, 'en', () => NOW)
  failing.setSession('parent')
  await failing.load(true)
  await new Promise(resolve => setTimeout(resolve, 0))
  assert.equal(failing.getSnapshot().rows[0].status, 'running')
  assert.equal(failing.getSnapshot().rows[0].model, undefined)
  failing.dispose()
}


// The elapsed clock keeps moving on a running row even when no host event lands;
// a settled dock stays silent so an idle page does not re-render per second.
{
  let clock = NOW
  const state = new Map([['live', { running: true, updatedAt: NOW }]])
  const ticking = new SubagentWidgetController({
    catalog: () => [local('live')],
    session: id => id === 'parent' ? { running: true, updatedAt: NOW } : state.get(id),
    projections: async () => ({}),
    refresh: async () => {},
    page: async () => ({ settlements: [], hasMore: false, earliestTime: NOW - 100 }),
    backgroundTimeoutMs: () => timeout,
    subscribe: () => () => {},
  }, 'en', () => clock)
  ticking.setSession('parent')
  ticking.open()
  await ticking.load(true)
  let publishes = 0
  const off = ticking.subscribe(() => { publishes += 1 })
  clock += 1_000
  ticking.repaint()
  assert.equal(ticking.getSnapshot().observedAt, clock, 'a running row repaints on the tick')
  assert.ok(publishes >= 1)
  const runningPublishes = publishes

  // Stopped: the frozen clock must not repaint every second.
  state.set('live', { running: false, updatedAt: clock })
  await ticking.load(false)
  const settledPublishes = publishes
  clock += 1_000
  ticking.repaint()
  clock += 1_000
  ticking.repaint()
  assert.equal(publishes, settledPublishes, 'a settled dock does not repaint per tick')
  assert.ok(runningPublishes > 0)
  off()
  ticking.dispose()
}


// A live row-cap change re-renders the open dock without reopening the session.
{
  let clock = NOW
  const rows = Array.from({ length: 5 }, (_, index) => local(`cap-${index}`, NOW - index))
  const capped = new SubagentWidgetController({
    catalog: () => rows,
    session: id => id === 'parent' ? { running: true, updatedAt: NOW } : { running: false, updatedAt: NOW - 1_000 },
    projections: async () => ({}),
    refresh: async () => {},
    page: async () => ({ settlements: [], hasMore: false, earliestTime: NOW - 100 }),
    backgroundTimeoutMs: () => timeout,
    subscribe: () => () => {},
  }, 'en', () => clock)
  capped.setSession('parent')
  await capped.load(true)
  assert.equal(capped.getSnapshot().rows.length, 3)
  assert.equal(capped.getSnapshot().hiddenCount, 2)
  capped.setMaxRows(1)
  assert.equal(capped.getSnapshot().rows.length, 1)
  assert.equal(capped.getSnapshot().hiddenCount, 4)
  capped.setMaxRows(99)
  assert.equal(capped.getSnapshot().rows.length, 5, 'the cap clamps to the schema maximum of 10 and shows every row')
  capped.setMaxRows('junk')
  assert.equal(capped.getSnapshot().rows.length, 3, 'a junk value falls back to the default')
  capped.dispose()
}


// Regression: an hours-old child that the dock never watched run must not come
// back as a fresh "unknown" row. First sight of an idle child is not evidence.
{
  reduced = reduceSubagentWidget(
    [local('ancient')],
    { ancient: { running: false, updatedAt: 0 } },
    [],
    NOW,
  )
  assert.deepEqual(reduced.rows, [], 'an idle projected child with no evidence is not a row')
  assert.equal(reduced.totalCount, 0)
  reduced = reduceSubagentWidget(
    [local('recent')],
    { recent: { running: false, updatedAt: NOW - 2_000 } },
    [],
    NOW,
  )
  assert.equal(reduced.rows[0]?.status, 'unknown', 'a real updatedAt inside the window still shows')
  reduced = reduceSubagentWidget(
    [local('stale')],
    { stale: { running: false, updatedAt: NOW - SUBAGENT_WIDGET_ENDED_LINGER_MS - 1 } },
    [],
    NOW,
  )
  assert.deepEqual(reduced.rows, [], 'a stale updatedAt expired long ago')
}

// A settled row leaves the dock five seconds after it ended — the dock reports
// what is running now, so the finished row only stays long enough to be read.
{
  const settledAt = NOW - 2_000
  const settledInput = { gone: { running: false, updatedAt: settledAt - 100 } }
  reduced = reduceSubagentWidget([local('gone')], settledInput, [settlement('gone', settledAt)], settledAt + SUBAGENT_WIDGET_ENDED_LINGER_MS - 1)
  assert.deepEqual(reduced.rows.map(row => [row.id, row.status]), [['gone', 'ended']], 'visible just before the linger ends')
  reduced = reduceSubagentWidget([local('gone')], settledInput, [settlement('gone', settledAt)], settledAt + SUBAGENT_WIDGET_ENDED_LINGER_MS)
  assert.deepEqual(reduced.rows, [], 'gone exactly five seconds after it ended')
  // A child that settled before the dock mounted has nothing to report.
  reduced = reduceSubagentWidget([local('earlier')], { earlier: { running: false, updatedAt: NOW - 60_000 } }, [settlement('earlier', NOW - 60_000)], NOW)
  assert.deepEqual(reduced.rows, [], 'history is not resurrected as a row')
  assert.equal(SUBAGENT_WIDGET_ENDED_LINGER_MS, 5_000, 'the dock keeps a finished row for five seconds')
}

// Controller mount: history stays hidden, but a run the dock watches still ends.
{
  let clock = NOW
  const state = new Map([['old', { running: false, updatedAt: 0 }], ['fresh', { running: true, updatedAt: NOW }]])
  const mounted = new SubagentWidgetController({
    catalog: () => [local('old', NOW - 3_600_000), local('fresh', NOW)],
    session: id => id === 'parent' ? { running: true, updatedAt: NOW } : state.get(id),
    projections: async () => ({}),
    refresh: async () => {},
    page: async () => ({ settlements: [], hasMore: false, earliestTime: NOW - 100 }),
    backgroundTimeoutMs: () => timeout,
    subscribe: () => () => {},
  }, 'en', () => clock)
  mounted.setSession('parent')
  await mounted.load(true)
  assert.deepEqual(mounted.getSnapshot().rows.map(row => row.id), ['fresh'], 'an old idle child never mounts as a row')

  // The watched child stops without a settlement: a moment of "unknown", then gone.
  state.set('fresh', { running: false, updatedAt: 0 })
  clock += 1_000
  await mounted.load(false)
  assert.equal(mounted.getSnapshot().rows[0]?.status, 'unknown')
  clock += SUBAGENT_WIDGET_ENDED_LINGER_MS + 1
  await mounted.load(false)
  assert.deepEqual(mounted.getSnapshot().rows, [], 'the unknown row expires after its short linger')
  mounted.dispose()
}

// Regression (real agy run, session a41e1b83): a settlement landed in the
// parent history while neither the parent's `updatedAt` nor the catalog moved,
// so the event-driven page triggers never fired and the dock card sat at
// "running" for minutes while the agy panel already showed completed. A live
// external row must keep asking for its settlement proof at the tick cadence.
{
  let clock = NOW
  let pageCalls = 0
  const agyRow = external('agy-1', NOW - 1_000)
  const fallback = new SubagentWidgetController({
    catalog: () => [agyRow],
    // No local session fact for an external row, and no parent update either.
    session: id => id === 'parent' ? { running: true, updatedAt: NOW } : undefined,
    refresh: async () => {},
    projections: async () => ({}),
    page: async () => {
      pageCalls += 1
      return { settlements: pageCalls === 1 ? [] : [settlement('agy-1', clock - 1, 'completed')], hasMore: false, earliestTime: clock - 100 }
    },
    backgroundTimeoutMs: () => timeout,
    subscribe: () => () => {},
  }, 'en', () => clock)
  fallback.setSession('parent')
  fallback.open()
  await fallback.load(true)
  assert.equal(pageCalls, 1)
  assert.equal(fallback.getSnapshot().rows[0].status, 'running')

  // No events at all — just the tick after the throttle window opens.
  clock += 3_500
  fallback.repaint()
  await new Promise(resolve => setTimeout(resolve, 0))
  assert.equal(pageCalls, 2, 'the tick repages for the external row without any event')
  assert.equal(fallback.getSnapshot().rows[0].status, 'ended')

  // After the short linger the settled row is gone and the dock stops asking.
  clock += SUBAGENT_WIDGET_ENDED_LINGER_MS + 1
  fallback.repaint()
  await new Promise(resolve => setTimeout(resolve, 0))
  assert.equal(pageCalls, 2, 'a settled external row stops the fallback reads')
  assert.deepEqual(fallback.getSnapshot().rows, [])
  fallback.dispose()
}

// A past-deadline external row (unknown) does not keep the fallback reading.
{
  let clock = NOW
  let pageCalls = 0
  const staleRow = external('agy-old', NOW - 1_000 - timeout - AGY_STALE_GRACE_MS)
  const quiet = new SubagentWidgetController({
    catalog: () => [staleRow],
    session: id => id === 'parent' ? { running: true, updatedAt: NOW } : undefined,
    refresh: async () => {},
    projections: async () => ({}),
    page: async () => { pageCalls += 1; return { settlements: [], hasMore: false, earliestTime: clock - 100 } },
    backgroundTimeoutMs: () => timeout,
    subscribe: () => () => {},
  }, 'en', () => clock)
  quiet.setSession('parent')
  await quiet.load(true)
  assert.equal(pageCalls, 1)
  clock += 3_500
  await quiet.load(false)
  assert.equal(pageCalls, 1, 'an unknown external row never repages')
  quiet.dispose()
}

// Host-run hint (0.27.3): the settlement notice may sit outside the 200-message
// page window while the host process has already settled the run — the dock must
// not keep the row at "running" until the deadline. The hint is the FIRST idle
// observation, so the expiry cannot be pushed away by later re-reduces.
reduced = reduceSubagentWidget(
  [external('agy-1', NOW - 1_000)],
  {},
  [],
  NOW,
  timeout,
  new Map(),
  SUBAGENT_WIDGET_MAX_ROWS,
  NOW - 500,
)
assert.deepEqual(reduced.rows.map(row => [row.id, row.status]), [['agy-1', 'unknown']], 'host says no runs alive: retire now')
assert.equal(reduced.rows[0].evidenceAt, NOW - 500, 'evidence is the idle observation, not the reduce clock')
assert.equal(reduced.rows[0].expiresAt, NOW - 500 + SUBAGENT_WIDGET_ENDED_LINGER_MS)
reduced = reduceSubagentWidget([external('agy-1', NOW - 1_000)], {}, [], NOW, timeout, new Map(), SUBAGENT_WIDGET_MAX_ROWS, undefined)
assert.equal(reduced.rows[0].status, 'running', 'no hint from the host: deadline logic unchanged')

// Controller regression (real incident): the page never carries the settlement
// (window slid past it) and the host flips its run count 1 → 0. The resync
// facts read must re-reduce, retire the row, stop the fallback paging, and
// the row must leave after the linger.
{
  let clock = NOW
  let pageCalls = 0
  let activeRuns = 1
  const unprovable = new SubagentWidgetController({
    catalog: () => [external('agy-1', NOW - 1_000)],
    session: id => id === 'parent' ? { running: true, updatedAt: NOW } : undefined,
    refresh: async () => {},
    projections: async () => ({}),
    page: async () => { pageCalls += 1; return { settlements: [], hasMore: false, earliestTime: clock - 100 } },
    backgroundTimeoutMs: () => timeout,
    activeExternalRuns: sessionId => sessionId === 'parent' ? activeRuns : undefined,
    subscribe: () => () => {},
  }, 'en', () => clock)
  unprovable.setSession('parent')
  await unprovable.load(true)
  assert.equal(unprovable.getSnapshot().rows[0].status, 'running', 'host still reports a live run')

  // Host settled the run; the page still shows nothing.
  clock += 3_500
  activeRuns = 0
  await unprovable.load(false)
  assert.equal(unprovable.getSnapshot().rows[0]?.status, 'unknown', 'zero in-flight runs retire the unprovable row')
  const retiredAt = unprovable.getSnapshot().rows[0].evidenceAt
  assert.equal(retiredAt, clock, 'the latch is the first idle observation')
  const pageCallsAfterRetire = pageCalls

  // Re-reducing later must not push the expiry away.
  clock += 2_000
  await unprovable.load(false)
  assert.equal(unprovable.getSnapshot().rows[0]?.evidenceAt, retiredAt, 'later re-reduces keep the latched evidence')

  // The unknown row leaves after the linger and no more page reads are spent.
  clock += 3_500
  await unprovable.load(false)
  assert.deepEqual(unprovable.getSnapshot().rows, [], 'the retired row expires after its short linger')
  assert.equal(pageCalls, pageCallsAfterRetire, 'nothing left to prove: the fallback paging stopped')
  unprovable.dispose()
}

// Cross-session regression (round 2): the run count is per parent Session. A
// run dispatched by ANOTHER session must not keep this session's finished row
// at running, and an unknown key (host has not reported this session) must
// keep the deadline logic instead of being read as "zero runs".
{
  let clock = NOW
  let activeRunsForParent = 1
  const cross = new SubagentWidgetController({
    catalog: () => [external('agy-1', NOW - 1_000)],
    session: id => id === 'parent' ? { running: true, updatedAt: NOW } : undefined,
    refresh: async () => {},
    projections: async () => ({}),
    page: async () => ({ settlements: [], hasMore: false, earliestTime: clock - 100 }),
    backgroundTimeoutMs: () => timeout,
    // The host dictionary only knows about 'parent'; every other session is
    // absent (undefined), and 'parent' itself is reported by the variable.
    activeExternalRuns: sessionId => sessionId === 'parent' ? activeRunsForParent : 0,
    subscribe: () => () => {},
  }, 'en', () => clock)
  cross.setSession('parent')
  await cross.load(true)
  assert.equal(cross.getSnapshot().rows[0].status, 'running', "another session's run keeps this row running")

  // The other session finishes: this row stays running — its own key still says 1.
  clock += 3_500
  activeRunsForParent = 1
  await cross.load(false)
  assert.equal(cross.getSnapshot().rows[0].status, 'running', "other sessions' counts do not affect this row")

  // This session's count drops to 0: the row retires.
  activeRunsForParent = 0
  await cross.load(false)
  assert.equal(cross.getSnapshot().rows[0]?.status, 'unknown', 'its own zero retires the row')
  cross.dispose()

  // Reverse: a session the host dictionary does not know (undefined, NOT 0)
  // must keep the deadline logic — the row stays running inside the deadline.
  const unreported = new SubagentWidgetController({
    catalog: () => [external('agy-2', NOW - 1_000)],
    session: id => id === 'parent' ? { running: true, updatedAt: NOW } : undefined,
    refresh: async () => {},
    projections: async () => ({}),
    page: async () => ({ settlements: [], hasMore: false, earliestTime: clock - 100 }),
    backgroundTimeoutMs: () => timeout,
    activeExternalRuns: sessionId => sessionId === 'parent' ? undefined : 0,
    subscribe: () => () => {},
  }, 'en', () => clock)
  unreported.setSession('parent')
  await unreported.load(true)
  assert.equal(unreported.getSnapshot().rows[0].status, 'running', 'an unreported session keeps the deadline logic, not an instant retire')
  unreported.dispose()
}

console.log('client-subagent-widget: PASS — conservative settlement, expiry, external timeout, cap, counts and controller reads')
