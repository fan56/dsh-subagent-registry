import assert from 'node:assert/strict'
import {
  SUBAGENT_WIDGET_MAX_ROWS, SUBAGENT_WIDGET_RETENTION_MS, reduceSubagentWidget,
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
    settled: { running: false, updatedAt: NOW - 5_000 },
  },
  [settlement('settled', NOW - 5_000, 'result summary')],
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
  [settlement('child', NOW - 5_000)],
  NOW,
)
assert.equal(reduced.rows[0].status, 'unknown')

// Ended and unknown cards expire after one minute; running cards do not.
reduced = reduceSubagentWidget(
  [local('running'), local('settled'), local('idle')],
  {
    running: { running: true, updatedAt: NOW - 1 },
    settled: { running: false, updatedAt: NOW - 2_000 },
    idle: { running: false, updatedAt: NOW - 2_000 },
  },
  [settlement('settled', NOW - 2_000)],
  NOW + SUBAGENT_WIDGET_RETENTION_MS,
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
assert.equal(reduced.rows[0].expiresAt, NOW - 1_000 + SUBAGENT_WIDGET_RETENTION_MS)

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
assert.equal(reduced.hiddenCount, 3)
assert.equal(reduced.totalCount, 8)
assert.equal(reduced.runningCount, 6)
assert.ok(reduced.rows.every(row => row.status === 'running'))

// Controller: one bounded history read restores a recent settlement, then live status updates without another page.
let catalog = [local('child')]
let facts = { child: { running: false, updatedAt: NOW - 20 } }
let pageCalls = 0
const controller = new SubagentWidgetController({
  catalog: () => catalog,
  session: id => id === 'parent' ? { running: true, updatedAt: NOW } : facts[id],
  refresh: async () => {},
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

  // Still inside the window: the tick keeps asking, throttled to one page per 3 s.
  clock += 4_000
  await blocked.load(false)
  assert.equal(pageCalls, 3, 'the retry is still armed inside the window')
  clock += 3_000
  await blocked.load(false)
  assert.equal(pageCalls, 4)

  // Window over with no notice: the row has expired and the controller stops.
  clock += SUBAGENT_WIDGET_RETENTION_MS
  await blocked.load(false)
  clock += SUBAGENT_WIDGET_RETENTION_MS
  await blocked.load(false)
  assert.equal(pageCalls, 4, 'an unprovable row stops asking after the retention window')
  assert.deepEqual(blocked.getSnapshot().rows, [])
  blocked.dispose()
}

console.log('client-subagent-widget: PASS — conservative settlement, expiry, external timeout, cap, counts and controller reads')
