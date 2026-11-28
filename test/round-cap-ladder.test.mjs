// Run from the package: node --experimental-strip-types test/round-cap-ladder.test.mjs
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  ROUND_CAP_NOTICE_OUTPUT_LIMIT,
  ROUND_CAP_STOP_REASON_PREFIX,
  RoundCapController,
  RoundCapLedger,
  buildCappedNotice,
  buildCappedOutput,
  roundCapReminder,
  roundCapStopReason,
  roundCapStoppedMarker,
  shouldArm,
  wasRoundCapped,
} from '../src/round-cap.ts'

function harness(overrides = {}) {
  let nowMs = 1000
  const jobs = []
  const calls = { steer: [], followup: [], cancel: [], settled: [] }
  const options = {
    now: () => nowMs,
    queueMicrotask: callback => jobs.push(callback),
    isSettled: entry => {
      calls.settled.push(entry.childId)
      return false
    },
    steer: (entry, text) => calls.steer.push({ childId: entry.childId, text }),
    followup: (entry, text) => calls.followup.push({ childId: entry.childId, text }),
    cancel: (entry, ...args) => calls.cancel.push({ childId: entry.childId, entry, args }),
    ...overrides,
  }
  const controller = new RoundCapController(options)
  return {
    controller,
    ledger: controller.ledger,
    calls,
    jobs,
    setNow: value => { nowMs = value },
    flush: () => {
      while (jobs.length > 0) jobs.shift()()
    },
  }
}

function register(controller, childId, overrides = {}) {
  return controller.register({
    childId,
    parentId: 'parent-1',
    agent: { status: 'running' },
    cap: 2,
    grace: 1,
    boundarySeq: 0,
    ...overrides,
  })
}

function assistant(seq) {
  return { type: 'assistant/message', seq, data: {} }
}

test('ownership gate requires registry dispatch, mounted web, and non-TUI caller', () => {
  assert.equal(shouldArm({ registryDispatched: true, webMounted: true, callerIsTui: false }), true)
  assert.equal(shouldArm({ registryDispatched: false, webMounted: true, callerIsTui: false }), false)
  assert.equal(shouldArm({ registryDispatched: true, webMounted: false, callerIsTui: false }), false)
  assert.equal(shouldArm({ registryDispatched: true, webMounted: true, callerIsTui: true }), false)

  for (const input of [
    { registryDispatched: true, webMounted: true, callerIsTui: true },
    { registryDispatched: true, webMounted: false, callerIsTui: false },
  ]) {
    const { ledger } = harness()
    if (shouldArm(input)) register(ledger, 'external')
    assert.equal(ledger.size, 0, 'TUI-owned and unmounted-web children never enter the ledger')
  }
})

test('counter only folds ledger assistant/message events strictly after the boundary', () => {
  const { controller } = harness()
  register(controller, 'child', { boundarySeq: 10, cap: 20 })

  assert.equal(controller.observeEvent('other', assistant(11)), false)
  assert.equal(controller.observeEvent('child', { type: 'tool/message', seq: 11 }), false)
  assert.equal(controller.observeEvent('child', assistant(10)), false)
  assert.equal(controller.observeEvent('child', assistant(9)), false)
  assert.equal(controller.observeEvent('child', assistant(11)), true)
  assert.equal(controller.observeEvent('child', assistant(11)), false, 'duplicate seq is ignored')
  assert.equal(controller.observeEvent('child', assistant(14)), true)
  assert.equal(controller.ledger.get('child').count, 2, 'sequence gaps are not rounds')
  assert.equal(controller.ledger.get('other'), undefined)
})

test('event and polling counts merge with max and never move backward', () => {
  const { controller } = harness()
  register(controller, 'child', { cap: 20 })
  assert.equal(controller.setCount('child', 5), true)
  assert.equal(controller.setCount('child', 3), true)
  assert.equal(controller.ledger.get('child').count, 5)
  assert.equal(controller.observeEvent('child', assistant(1)), true)
  assert.equal(controller.ledger.get('child').count, 6)
  assert.equal(controller.setCount('missing', 99), false)
})

test('pre-registration precedes startActivation and activation failure rolls back', () => {
  const { controller, ledger } = harness()
  const reserved = register(controller, 'fresh', { agent: null })
  assert.equal(reserved.agent, null)

  const agent = { status: 'idle' }
  function startActivation() {
    assert.ok(ledger.get('fresh'), 'reservation is visible before activation starts')
    return agent
  }
  controller.bindAgent('fresh', startActivation())
  assert.equal(ledger.get('fresh').agent, agent)

  register(controller, 'failed', { agent: null })
  assert.throws(() => {
    try {
      assert.ok(ledger.get('failed'))
      throw new Error('activation failed')
    } finally {
      controller.unregister('failed')
    }
  }, /activation failed/)
  assert.equal(ledger.get('failed'), undefined)
})

test('cap queues exactly one reminder and injected prevents re-arming', () => {
  const { controller, calls, jobs, flush } = harness()
  register(controller, 'child', { grace: 3 })
  controller.setCount('child', 2)
  controller.setCount('child', 2)
  controller.setCount('child', 3)
  assert.equal(jobs.length, 1)
  assert.equal(calls.steer.length, 0)
  flush()
  assert.equal(calls.steer.length, 1)
  assert.equal(calls.cancel.length, 0, 'count 3 is still below cap 2 + grace 3')
  controller.setCount('child', 4)
  assert.equal(jobs.length, 0)
  assert.equal(calls.steer.length, 1, 'injected remains set after delivery')
})

test('reminder delivery occurs in a microtask, not inside the count observer', async () => {
  const calls = []
  const controller = new RoundCapController({
    now: () => 1,
    queueMicrotask: globalThis.queueMicrotask,
    isSettled: () => false,
    steer: (_entry, text) => calls.push(text),
    followup: () => assert.fail('running child must steer'),
    cancel: () => assert.fail('cap alone must not cancel'),
  })
  register(controller, 'child')
  controller.setCount('child', 2)
  assert.deepEqual(calls, [])
  await Promise.resolve()
  assert.equal(calls.length, 1)
  assert.match(calls[0], /Round cap reached \(cap 2, grace 1\)/)
})

test('already-ended child is not injected at the first liveness gate', () => {
  const { controller, calls, jobs } = harness()
  register(controller, 'child')
  controller.markEnded('child')
  controller.setCount('child', 2)
  assert.equal(jobs.length, 0)
  assert.equal(calls.steer.length, 0)
  assert.equal(calls.followup.length, 0)
})

test('child that ends or is replaced while queued is not injected at the second gate', () => {
  const ended = harness()
  register(ended.controller, 'child')
  ended.controller.setCount('child', 2)
  assert.equal(ended.jobs.length, 1)
  ended.controller.markEnded('child')
  ended.flush()
  assert.equal(ended.calls.steer.length, 0)

  let settled = false
  const replaced = harness({ isSettled: () => settled })
  register(replaced.controller, 'child')
  replaced.controller.setCount('child', 2)
  settled = true
  replaced.flush()
  assert.equal(replaced.calls.steer.length, 0)
  assert.equal(replaced.calls.followup.length, 0)
})

test('running child receives reminder through steer', () => {
  const { controller, calls, flush } = harness()
  register(controller, 'child', { agent: { status: 'running' } })
  controller.setCount('child', 2)
  flush()
  assert.equal(calls.steer.length, 1)
  assert.equal(calls.followup.length, 0)
  assert.match(calls.steer[0].text, /partial results/)
})

test('idle child receives reminder through followup', () => {
  const { controller, calls, flush } = harness()
  register(controller, 'child', { agent: { status: 'idle' } })
  controller.setCount('child', 2)
  flush()
  assert.equal(calls.followup.length, 1)
  assert.equal(calls.steer.length, 0)
})

test('cap+grace hard-stops with only a hook cause and never keepInbox', () => {
  const { controller, calls, flush } = harness()
  const entry = register(controller, 'child')
  controller.setCount('child', 2)
  flush()
  controller.setCount('child', 3)
  assert.equal(calls.cancel.length, 1)
  assert.equal(entry.hardStopped, true)
  assert.equal(calls.cancel[0].entry.hardStopped, true, 'marker is set before cancel')
  assert.equal(calls.cancel[0].args.length, 1, 'no options argument is supplied')
  assert.deepEqual(calls.cancel[0].args[0], {
    kind: 'hook',
    reason: roundCapStopReason(2, 1),
  })
  assert.equal(Object.hasOwn(calls.cancel[0].args[0], 'keepInbox'), false)
  controller.setCount('child', 4)
  assert.equal(calls.cancel.length, 1, 'hard stop is idempotent')
})

test('a polling jump across both thresholds hard-stops without a stale reminder', () => {
  const { controller, calls, jobs, flush } = harness()
  register(controller, 'child')
  controller.setCount('child', 3)
  assert.equal(calls.cancel.length, 1)
  assert.equal(jobs.length, 0)
  flush()
  assert.equal(calls.steer.length, 0)
})

test('grace 0 reminds but never hard-stops', () => {
  const { controller, calls, flush } = harness()
  register(controller, 'child', { grace: 0 })
  controller.setCount('child', 2)
  flush()
  controller.setCount('child', 20)
  assert.equal(calls.steer.length, 1)
  assert.equal(calls.cancel.length, 0)
  assert.equal(controller.ledger.get('child').hardStopped, false)
})

test('self-ended child is not hard-stopped at cap+grace', () => {
  const { controller, calls } = harness()
  register(controller, 'child')
  controller.markEnded('child')
  controller.setCount('child', 3)
  assert.equal(calls.cancel.length, 0)
  assert.equal(controller.ledger.get('child').hardStopped, false)
})

test('non-ledger child events and counts are inert', () => {
  const { controller, calls, jobs } = harness()
  assert.equal(controller.observeEvent('agy-or-external', assistant(1)), false)
  assert.equal(controller.setCount('agy-or-external', 100), false)
  assert.equal(jobs.length, 0)
  assert.equal(calls.steer.length + calls.followup.length + calls.cancel.length, 0)
})

test('onResumed registration uses the resume session seq as a fresh boundary', () => {
  const { controller, calls, flush } = harness()
  const child = { session: { seq: 40 } }
  let onResumedBoundary
  function driveResumedRun(onResumed) {
    // Host resume.ts has already produced the child at this point.
    onResumedBoundary = child.session.seq
    onResumed(child, onResumedBoundary)
  }
  driveResumedRun((_child, boundary) => {
    register(controller, 'resumed', { boundarySeq: boundary, cap: 1, grace: 0 })
  })
  assert.equal(onResumedBoundary, 40)
  assert.equal(controller.ledger.get('resumed').boundarySeq, 40)
  assert.equal(controller.observeEvent('resumed', assistant(40)), false)
  assert.equal(controller.observeEvent('resumed', assistant(41)), true)
  flush()
  assert.equal(calls.steer.length, 1)
})

test('ask_agent follow-up re-registers the same child with a new budget', () => {
  const { controller, calls, flush } = harness()
  register(controller, 'child', { cap: 1, grace: 0 })
  controller.setCount('child', 1)
  flush()
  assert.equal(calls.steer.length, 1)

  controller.markEnded('child')
  const next = register(controller, 'child', { cap: 1, grace: 0, boundarySeq: 20 })
  assert.equal(next.count, 0)
  assert.equal(next.injected, false)
  assert.equal(next.hardStopped, false)
  assert.equal(next.ended, false)
  assert.equal(controller.observeEvent('child', assistant(20)), false)
  controller.setCount('child', 1)
  flush()
  assert.equal(calls.steer.length, 2)
})

test('markEnded preserves evidence and remove deletes only after routing', () => {
  const { controller } = harness()
  const entry = register(controller, 'child')
  assert.equal(controller.markEnded('child'), true)
  assert.equal(entry.ended, true)
  assert.equal(controller.ledger.get('child'), entry)
  assert.equal(controller.remove('child'), true)
  assert.equal(controller.ledger.get('child'), undefined)
  assert.equal(controller.markEnded('child'), false)
})

test('parent disposal clears all and only that parent children', () => {
  const { ledger } = harness()
  register(ledger, 'a', { parentId: 'p1' })
  register(ledger, 'b', { parentId: 'p1' })
  register(ledger, 'c', { parentId: 'p2' })
  assert.equal(ledger.clearParent('p1'), 2)
  assert.equal(ledger.get('a'), undefined)
  assert.equal(ledger.get('b'), undefined)
  assert.ok(ledger.get('c'))
})

test('ledger is bounded and evicts oldest ended before oldest live entry', () => {
  let now = 0
  const ledger = new RoundCapLedger({ now: () => ++now, maxEntries: 2 })
  const input = childId => ({ childId, cap: 2, grace: 1 })
  ledger.register(input('a'))
  ledger.register(input('b'))
  ledger.markEnded('b')
  ledger.register(input('c'))
  assert.equal(ledger.size, 2)
  assert.equal(ledger.get('b'), undefined, 'oldest ended is evicted first')
  assert.ok(ledger.get('a'))
  assert.ok(ledger.get('c'))
  ledger.register(input('d'))
  assert.equal(ledger.size, 2)
  assert.equal(ledger.get('a'), undefined, 'oldest live is evicted when no ended entry exists')
  assert.ok(ledger.get('c'))
  assert.ok(ledger.get('d'))
})

test('removed or parent-cleared entries cannot inject from an already queued microtask', () => {
  const { controller, calls, jobs, flush } = harness()
  register(controller, 'child')
  controller.setCount('child', 2)
  assert.equal(jobs.length, 1)
  controller.remove('child')
  flush()
  assert.equal(calls.steer.length, 0)

  register(controller, 'other', { parentId: 'p' })
  controller.setCount('other', 2)
  controller.clearParent('p')
  flush()
  assert.equal(calls.steer.length, 0)
})

test('injected clock is used for registration and count evaluation', () => {
  const h = harness()
  h.setNow(111)
  const entry = register(h.controller, 'child')
  assert.equal(entry.registeredAt, 111)
  h.setNow(222)
  h.controller.setCount('child', 1)
  assert.equal(entry.lastEvaluatedAt, 222)
})

test('wasRoundCapped prefers ledger hardStopped and recognizes persisted turn/end hook reason', () => {
  const { controller } = harness()
  const entry = register(controller, 'child')
  entry.hardStopped = true
  assert.equal(wasRoundCapped(entry, { kind: 'hook', reason: 'unrelated' }), true)

  const event = {
    type: 'turn/end',
    data: { reason: { kind: 'aborted', reason: { kind: 'hook', reason: roundCapStopReason(2, 1) } } },
  }
  assert.equal(wasRoundCapped([event]), true)
  assert.equal(wasRoundCapped(undefined, [event]), true)
  assert.equal(wasRoundCapped(undefined, event.data.reason), true)
  assert.equal(wasRoundCapped([{ type: 'turn/end', data: { reason: { kind: 'aborted', reason: { kind: 'user' } } } }]), false)
  assert.equal(roundCapStopReason(2, 1).startsWith(ROUND_CAP_STOP_REASON_PREFIX), true)
})

test('both foreground fresh and resumed capped routes return marker plus partial output', () => {
  const { controller } = harness()
  const entry = register(controller, 'child')
  controller.setCount('child', 3)
  const marker = roundCapStoppedMarker(2, 1)
  const fresh = buildCappedOutput(entry, [{ type: 'text', text: 'fresh partial' }])
  const resumed = buildCappedOutput(entry, [{ type: 'text', text: 'resumed partial' }])
  assert.deepEqual(fresh, [
    { type: 'text', text: marker },
    { type: 'text', text: 'fresh partial' },
  ])
  assert.deepEqual(resumed, [
    { type: 'text', text: marker },
    { type: 'text', text: 'resumed partial' },
  ])
  assert.equal(buildCappedOutput({ ...entry, hardStopped: false }, []), undefined)
})

test('background capped notice uses next-step without wakeup and truncates partial text', () => {
  const { controller } = harness()
  const entry = register(controller, 'child')
  controller.setCount('child', 3)
  const notice = buildCappedNotice(entry, [
    { type: 'text', text: 'visible partial' },
    { type: 'image', data: 'ignored' },
  ])
  assert.equal(notice.target, 'next-step')
  assert.equal(notice.wakeup, false)
  assert.match(notice.text, /^Round cap reached \(cap 2, grace 1\); partial output follows\./)
  assert.match(notice.text, /visible partial/)
  assert.doesNotMatch(notice.text, /ignored/)

  const longNotice = buildCappedNotice(entry, 'x'.repeat(ROUND_CAP_NOTICE_OUTPUT_LIMIT + 10))
  assert.match(longNotice.text, /\.\.\.\[truncated\]$/)
  assert.equal(buildCappedNotice({ ...entry, hardStopped: false }, 'none'), undefined)
})

test('reminder and stopped marker constants expose cap and grace in English', () => {
  assert.equal(
    roundCapReminder(4, 2),
    'Round cap reached (cap 4, grace 2); stop starting new work and return your partial results.',
  )
  assert.equal(
    roundCapStoppedMarker(4, 2),
    'Round cap reached (cap 4, grace 2); partial output follows.',
  )
})
