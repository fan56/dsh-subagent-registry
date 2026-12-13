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

// ---------------------------------------------------------------------------
// T5a host wiring (appended; T4 pure-module assertions above stay unchanged)
// ---------------------------------------------------------------------------

async function t5aAgentFixture(maxRounds = 2) {
  const { mkdtempSync, rmSync, writeFileSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')
  const dir = mkdtempSync(join(tmpdir(), 'round-cap-t5a-'))
  writeFileSync(join(dir, 'worker.md'), [
    '---',
    'name: worker',
    'description: "round cap wiring fixture"',
    `maxRounds: ${maxRounds}`,
    '---',
    'Worker body.',
    '',
  ].join('\n'))
  return { dir, cleanup: () => rmSync(dir, { recursive: true, force: true }) }
}

function t5aParent(tui = false) {
  return {
    id: 'parent-1',
    options: {},
    session: { header: {} },
    ctx: { get: name => name === 'dshTuiSurface' ? tui : undefined },
  }
}

function t5aActivation(childId) {
  return {
    childId,
    name: 'worker',
    result: Promise.resolve({ output: [{ type: 'text', text: 'done' }], stopReason: 'completed' }),
    dispose: async () => {},
  }
}

test('T5a webMounted follows the inject effect disposer', async () => {
  const { createRoundCapRuntime } = await import('../src/host-compat.ts')
  const runtime = createRoundCapRuntime({ subagents: { startActivation() {} }, on() { return () => {} } }, { pollIntervalMs: 0 })
  assert.equal(runtime.isWebMounted(), false)
  const dispose = runtime.mountWeb()
  assert.equal(runtime.isWebMounted(), true)
  dispose()
  assert.equal(runtime.isWebMounted(), false)
  dispose()
  assert.equal(runtime.isWebMounted(), false, 'disposer is idempotent')
})

test('T5a index web effect enables and disables dispatch ownership', async () => {
  const { apply } = await import('../src/index.ts')
  const fixture = await t5aAgentFixture(1)
  const listeners = []
  const rootEffects = new Map()
  const webEffects = new Map()
  const tools = []
  const agents = new Map()
  const steers = []
  let injectResult
  const ctx = {
    logger: { warn() {} },
    on(name, listener) { listeners.push({ name, listener }); return () => {} },
    effect(fn, name) {
      const disposer = fn()
      rootEffects.set(name, typeof disposer === 'function' ? disposer : () => {})
      return () => {}
    },
    inject(deps, callback) {
      if (!deps.includes('connection') || !deps.includes('webServer')) return
      const web = {
        effect(fn, name) {
          const disposer = fn()
          webEffects.set(name, typeof disposer === 'function' ? disposer : () => {})
          return () => {}
        },
        connection: { fetch: { register() {} } },
      }
      injectResult = callback(web)
    },
    subagents: {
      getProvider: () => ({ name: 'spawn' }),
      startActivation: async spec => {
        const child = {
          id: spec.childId,
          status: 'running',
          ctx: { get: () => undefined },
          cancel() {},
          steer() { steers.push(spec.childId) },
          followup() { steers.push(spec.childId) },
        }
        agents.set(spec.childId, child)
        return t5aActivation(spec.childId)
      },
    },
    agents: { get: id => agents.get(id) },
    tools: { register(tool) { tools.push(tool); return () => {} } },
    skills: { registerProvider(create) { create({ signal: new AbortController().signal, invalidate() {} }); return () => {} } },
    get(name) {
      if (name === 'settings') return { describe: () => [] }
      return undefined
    },
  }
  try {
    apply(ctx, {
      agentsDir: fixture.dir,
      provider: 'spawn',
      toolName: 'use_agent',
      askToolName: 'ask_agent',
      resume: 'off',
      roundCapGrace: 0,
    })
    const tool = tools.find(candidate => candidate.name === 'use_agent')
    assert.ok(tool)
    const parent = t5aParent(false)
    const exec = { agent: parent, signal: new AbortController().signal }
    const eventListener = listeners.find(item => item.name === 'session/event')?.listener
    assert.ok(eventListener, 'round-cap observer is installed on the plugin root ctx')

    const first = await tool.execute({ agent: 'worker', prompt: 'first', background: true }, exec)
    eventListener(first.subagentId, assistant(1))
    await Promise.resolve()
    assert.equal(steers.length, 1, 'mounted web dispatch is registered before its first event')

    webEffects.get('dsh-subagent-registry:web-mounted')()
    const second = await tool.execute({ agent: 'worker', prompt: 'second', background: true }, exec)
    eventListener(second.subagentId, assistant(1))
    await Promise.resolve()
    assert.equal(steers.length, 1, 'after web effect disposal new dispatches do not arm')
  } finally {
    for (const dispose of rootEffects.values()) await dispose()
    if (injectResult !== undefined) await injectResult.catch(() => {})
    fixture.cleanup()
  }
})

test('T5a pre-registration is visible inside startActivation and rolls back on failure', async () => {
  const { runAgentTool } = await import('../src/tool-run-agent.ts')
  const fixture = await t5aAgentFixture(2)
  const { controller, ledger } = harness()
  const agents = new Map()
  const order = []
  let fail = false
  const ctx = {
    tools: {},
    agents: { get: id => agents.get(id) },
    subagents: {
      startActivation: async spec => {
        order.push('start')
        const entry = ledger.get(spec.childId)
        assert.ok(entry, 'ledger reservation exists before host activation')
        assert.equal(entry.agent, null)
        assert.equal(entry.parentId, 'parent-1')
        assert.equal(entry.cap, 2)
        assert.equal(entry.boundarySeq, 0)
        if (fail) throw new Error('fake activation failed')
        const child = { id: spec.childId, status: 'running', ctx: { get: () => undefined } }
        agents.set(spec.childId, child)
        return t5aActivation(spec.childId)
      },
    },
  }
  try {
    const tool = runAgentTool(ctx, {
      agentsDir: fixture.dir,
      provider: 'spawn',
      toolName: 'use_agent',
      resume: 'off',
      roundCapController: controller,
      isWebMounted: () => true,
    })
    const exec = { agent: t5aParent(false), signal: new AbortController().signal }
    const started = await tool.execute({ agent: 'worker', prompt: 'ok', background: true }, exec)
    assert.equal(ledger.get(started.subagentId).agent, agents.get(started.subagentId))

    ledger.clear()
    fail = true
    await assert.rejects(tool.execute({ agent: 'worker', prompt: 'fail', background: true }, exec), /fake activation failed/)
    assert.equal(ledger.size, 0, 'failed activation removes its reservation')
    assert.deepEqual(order, ['start', 'start'])
  } finally {
    fixture.cleanup()
  }
})

test('T5a ownership excludes TUI and unmounted callers, and never registers external agy', async () => {
  const { runAgentTool } = await import('../src/tool-run-agent.ts')
  const fixture = await t5aAgentFixture(1)
  const { controller, ledger } = harness()
  const agents = new Map()
  let webMounted = true
  const ctx = {
    tools: {},
    agents: { get: id => agents.get(id) },
    subagents: {
      startActivation: async spec => {
        if (spec.childId !== undefined) {
          const child = { id: spec.childId, status: 'running', ctx: { get: () => undefined } }
          agents.set(spec.childId, child)
        }
        return t5aActivation(spec.childId ?? 'external-agy')
      },
    },
  }
  try {
    const tool = runAgentTool(ctx, {
      agentsDir: fixture.dir,
      provider: 'spawn',
      toolName: 'use_agent',
      resume: 'off',
      roundCapController: controller,
      isWebMounted: () => webMounted,
      agy: { enabled: true, resolveExecutable: () => '/fake/agy' },
    })
    const signal = new AbortController().signal
    await tool.execute({ agent: 'worker', prompt: 'tui', background: true }, { agent: t5aParent(true), signal })
    assert.equal(ledger.size, 0, 'TUI-owned caller is not registered')

    webMounted = false
    await tool.execute({ agent: 'worker', prompt: 'cli', background: true }, { agent: t5aParent(false), signal })
    assert.equal(ledger.size, 0, 'unmounted web instance is not registered')

    webMounted = true
    await tool.execute({ agent: 'worker', prompt: 'web', background: true }, { agent: t5aParent(false), signal })
    assert.equal(ledger.size, 1, 'web-owned local dispatch is registered')

    const result = await tool.execute({ agent: 'agy', prompt: 'external' }, { agent: t5aParent(false), signal })
    // Merged contract (line ①): agy dispatch defaults to background, so the
    // call resolves at handshake acceptance with the task id, not a run result.
    assert.equal(result.kind, 'agent-start')
    assert.equal(ledger.size, 1, 'external agy activation never enters the local ledger')
  } finally {
    fixture.cleanup()
  }
})

test('T5a root observers filter session.id, poll with max, route hard stop, and clean parent entries', async () => {
  const { createRoundCapRuntime } = await import('../src/host-compat.ts')
  const listeners = []
  const agents = new Map()
  const sessions = new Map()
  const timers = []
  const clearedTimers = []
  const actions = []
  const cancellations = []
  let hardStop
  const ctx = {
    subagents: { startActivation() {} },
    agents: { get: id => agents.get(id) },
    on(name, listener) { listeners.push({ name, listener }); return () => {} },
    get(name) { return name === 'sessions' ? { get: id => sessions.get(id) } : undefined },
  }
  const runtime = createRoundCapRuntime(ctx, {
    pollIntervalMs: 5000,
    setInterval(callback, delay) {
      assert.equal(delay, 5000)
      const handle = { callback }
      timers.push(handle)
      return handle
    },
    clearInterval(handle) { clearedTimers.push(handle) },
    onHardStop(entry, cause) {
      actions.push('sink')
      hardStop = { entry, cause }
    },
  })
  const dispose = runtime.install()
  try {
    const child = {
      id: 'child', status: 'running',
      cancel(...args) { actions.push('cancel'); cancellations.push(args) },
      steer() {}, followup() {},
    }
    const other = { id: 'other', status: 'running', cancel() {}, steer() {}, followup() {} }
    const hard = { id: 'hard', status: 'running', cancel(...args) { actions.push('cancel'); cancellations.push(args) }, steer() {}, followup() {} }
    agents.set(child.id, child)
    agents.set(other.id, other)
    agents.set(hard.id, hard)
    let events = [assistant(1)]
    sessions.set(child.id, { snapshotEvents: boundary => { assert.equal(boundary, 0); return events } })
    runtime.controller.register({ childId: child.id, parentId: 'p1', agent: child, cap: 10, grace: 1, boundarySeq: 0 })
    runtime.controller.register({ childId: other.id, parentId: 'p2', agent: other, cap: 10, grace: 1, boundarySeq: 0 })
    runtime.controller.register({ childId: hard.id, parentId: 'p1', agent: hard, cap: 1, grace: 1, boundarySeq: 0 })

    const onEvent = listeners.find(item => item.name === 'session/event').listener
    onEvent('other', { type: 'assistant/message', seq: 1, data: { childId: child.id } })
    assert.equal(runtime.controller.ledger.get(child.id).count, 0, 'payload childId is not ownership; first arg session.id is')
    onEvent(child.id, assistant(1))
    onEvent(child.id, assistant(2))
    assert.equal(runtime.controller.ledger.get(child.id).count, 2)

    timers[0].callback()
    assert.equal(runtime.controller.ledger.get(child.id).count, 2, 'lower poll count cannot reduce event count')
    events = [assistant(1), assistant(2), assistant(3), assistant(4)]
    timers[0].callback()
    assert.equal(runtime.controller.ledger.get(child.id).count, 4, 'higher poll count wins')

    runtime.controller.setCount(hard.id, 2)
    assert.deepEqual(actions, ['cancel', 'sink'])
    assert.equal(cancellations.length, 1)
    assert.equal(cancellations[0].length, 1, 'cancel receives no keepInbox options')
    assert.equal(cancellations[0][0].kind, 'hook')
    assert.equal(hardStop.entry, runtime.controller.ledger.get(hard.id))

    const onDisposed = listeners.find(item => item.name === 'agent/disposed').listener
    onDisposed({ agent: { id: 'p1' } })
    assert.equal(runtime.controller.ledger.get(child.id), undefined)
    assert.equal(runtime.controller.ledger.get(hard.id), undefined)
    assert.ok(runtime.controller.ledger.get(other.id), 'another parent is untouched')
    onDisposed({ agent: other })
    assert.equal(runtime.controller.ledger.get(other.id).ended, true, 'child disposal preserves routing evidence')
  } finally {
    dispose()
  }
  assert.deepEqual(clearedTimers, timers, 'effect cleanup clears the polling timer')
  assert.equal(runtime.controller.ledger.size, 0, 'effect cleanup clears the ledger')
})

// ---------------------------------------------------------------------------
// T5b host wiring (appended; T4/T5a assertions above stay unchanged)
// ---------------------------------------------------------------------------

test('T5b driveResumedRun calls onResumed after resume and before followup with session.seq', async () => {
  const { driveResumedRun } = await import('../src/resume.ts')
  const { controller, ledger } = harness()
  const order = []
  const childId = 'resumed-real'
  const continued = []
  const child = {
    id: childId,
    session: {
      header: { parentSession: 'parent-resume' },
      seq: 40,
      snapshotEvents(from) {
        assert.equal(from, 40)
        return continued
      },
    },
    followup() {
      order.push('followup')
      continued.push(
        { type: 'turn/start', seq: 41, data: { turn: 1 } },
        { type: 'step/start', seq: 42, data: { turn: 1, step: 0 } },
        { type: 'assistant/message', seq: 43, data: { message: { role: 'assistant', content: [{ type: 'text', text: 'resumed answer' }] }, stream: [] } },
        { type: 'turn/end', seq: 44, data: { turn: 1, reason: { kind: 'completed' } } },
      )
    },
    async whenIdle() { order.push('idle') },
    cancel() { assert.fail('completed resume must not cancel') },
  }
  const parent = {
    id: 'parent-resume',
    options: { subagentDepth: 0, provider: 'parent-prov', model: 'parent-model' },
    model: { current: () => ({ provider: 'parent-prov', model: 'parent-model' }) },
    session: { header: {}, requestHeader: () => undefined },
    ctx: {
      effect(fn) {
        const release = fn()
        return typeof release === 'function' ? release : () => {}
      },
      agents: {
        async resume() {
          order.push('resume')
          return { agent: child, async dispose() { order.push('dispose') } }
        },
      },
    },
  }
  const result = await driveResumedRun({
    ctx: {},
    parent,
    childId,
    persona: 'Worker body.',
    continuationPrompt: 'continue',
    noticeSummary: 'resume test',
    signal: new AbortController().signal,
    onResumed(resumed, boundary) {
      order.push('onResumed')
      assert.equal(resumed, child)
      assert.equal(boundary, 40)
      controller.register({ childId, parentId: parent.id, agent: resumed, cap: 20, grace: 1, boundarySeq: boundary })
    },
  })
  assert.deepEqual(order, ['resume', 'onResumed', 'followup', 'idle', 'dispose'])
  assert.equal(result.stopReason, 'completed')
  assert.equal(ledger.get(childId).boundarySeq, 40)
  assert.equal(controller.observeEvent(childId, assistant(40)), false)
  assert.equal(controller.observeEvent(childId, assistant(41)), true)
})

test('T5b ask_agent registers a fresh bounded budget before sendMessage accepts the follow-up', async () => {
  const { askAgentTool } = await import('../src/interactive.ts')
  const { recordRegistryChild, releaseRegistryChild } = await import('../src/caller-guard.ts')
  const fixture = await t5aAgentFixture(1)
  const { controller, ledger, calls, flush } = harness()
  const childId = 'ask-child'
  recordRegistryChild(childId)
  const previous = controller.register({ childId, parentId: 'parent-1', agent: { status: 'running' }, cap: 1, grace: 1, boundarySeq: 0 })
  controller.setCount(childId, 2)
  controller.markEnded(childId)
  assert.equal(previous.hardStopped, true)
  calls.steer.length = 0

  const child = { id: childId, status: 'running', cancel() {}, steer() {}, followup() {} }
  const order = []
  const ctx = {
    tools: {},
    agents: { get: id => id === childId ? child : undefined },
    subagents: {
      waitForTreeWork() {},
      async listDescendants() {
        return [{ kind: 'child', depth: 1, id: childId, mode: 'continuable', label: 'worker' }]
      },
      async sendMessage(_parent, id) {
        order.push('send')
        assert.equal(id, childId)
        const entry = ledger.get(childId)
        assert.ok(entry)
        assert.notEqual(entry, previous)
        assert.equal(entry.boundarySeq, 20)
        assert.equal(entry.count, 0)
        assert.equal(entry.injected, false)
        assert.equal(entry.hardStopped, false)
        assert.equal(entry.ended, false)
        return 'message-1'
      },
    },
    get(name) {
      if (name === 'sessions') return { get: () => ({ seq: 20, snapshotEvents: () => [] }) }
      return undefined
    },
  }
  try {
    const tool = askAgentTool(ctx, {
      agentsDir: fixture.dir,
      toolName: 'ask_agent',
      dispatchToolName: 'use_agent',
      pollMs: 0,
      roundCapController: controller,
      isWebMounted: () => true,
      roundCapGrace: 1,
    })
    const result = await tool.execute(
      { agent: 'worker', message: 'next', timeout: 0.001 },
      { agent: t5aParent(false), signal: new AbortController().signal },
    )
    assert.equal(result.kind, 'agent-reply')
    assert.deepEqual(order, ['send'])
    assert.equal(controller.observeEvent(childId, assistant(20)), false)
    assert.equal(controller.observeEvent(childId, assistant(21)), true)
    flush()
    assert.equal(calls.steer.length, 1, 'the follow-up received a new reminder budget')
  } finally {
    releaseRegistryChild(childId)
    fixture.cleanup()
  }
})

test('T5b foreground hard stop returns result.output with a marker instead of the legacy error', async () => {
  const { runAgentTool, isForegroundRoundCapChild } = await import('../src/tool-run-agent.ts')
  const fixture = await t5aAgentFixture(1)
  let child
  let resolveResult
  let activationStarted
  const started = new Promise(resolve => { activationStarted = resolve })
  const resultPromise = new Promise(resolve => { resolveResult = resolve })
  const cancellations = []
  let disposals = 0
  const h = harness({
    cancel(_entry, cause) { child.cancel(cause) },
  })
  const agents = new Map()
  const ctx = {
    tools: {},
    agents: { get: id => agents.get(id) },
    subagents: {
      async startActivation(spec) {
        child = {
          id: spec.childId,
          status: 'running',
          ctx: { get: () => undefined },
          cancel(cause) {
            cancellations.push(cause)
            resolveResult({ stopReason: 'aborted', output: [{ type: 'text', text: 'fresh partial' }] })
          },
          steer() {}, followup() {},
        }
        agents.set(spec.childId, child)
        activationStarted()
        return {
          childId: spec.childId,
          result: resultPromise,
          async dispose() { disposals += 1 },
        }
      },
    },
  }
  try {
    const tool = runAgentTool(ctx, {
      agentsDir: fixture.dir,
      provider: 'spawn',
      toolName: 'use_agent',
      resume: 'off',
      roundCapController: h.controller,
      isWebMounted: () => true,
      roundCapGrace: 1,
    })
    const pending = tool.execute(
      { agent: 'worker', prompt: 'work' },
      { agent: t5aParent(false), signal: new AbortController().signal },
    )
    await started
    await new Promise(resolve => setImmediate(resolve))
    const entry = h.ledger.get(child.id)
    assert.equal(entry.cap, 1)
    assert.equal(isForegroundRoundCapChild(child.id), true)
    h.controller.setCount(child.id, 2)
    const result = await pending
    assert.deepEqual(result.output, [
      { type: 'text', text: roundCapStoppedMarker(1, 1) },
      { type: 'text', text: 'fresh partial' },
    ])
    assert.equal(cancellations.length, 1)
    assert.equal(cancellations[0].kind, 'hook')
    assert.equal(disposals, 1)
    assert.equal(h.ledger.get(child.id), undefined, 'foreground finally removes the retained entry')
    assert.equal(isForegroundRoundCapChild(child.id), false)
  } finally {
    fixture.cleanup()
  }
})

test('T5b resumed hard stop uses onResumed budget and returns resumed partial output', async () => {
  const { runAgentTool } = await import('../src/tool-run-agent.ts')
  const fixture = await t5aAgentFixture(1)
  const childId = 'resume-child'
  const { recordRegistryChild, releaseRegistryChild } = await import('../src/caller-guard.ts')
  recordRegistryChild(childId)
  let child
  const own = []
  const h = harness({ cancel(_entry, cause) { child.cancel(cause) } })
  child = {
    id: childId,
    session: {
      header: { parentSession: 'parent-1' },
      seq: 10,
      snapshotEvents(from) {
        assert.equal(from, 10)
        return own
      },
    },
    followup() {
      const entry = h.ledger.get(childId)
      assert.equal(entry.boundarySeq, 10)
      own.push(
        { type: 'turn/start', seq: 11, data: { turn: 2 } },
        { type: 'step/start', seq: 12, data: { turn: 2, step: 0 } },
        { type: 'assistant/message', seq: 13, data: { message: { role: 'assistant', content: [{ type: 'text', text: 'resumed partial' }] }, stream: [] } },
      )
      h.controller.setCount(childId, 2)
    },
    cancel(cause) {
      own.push({ type: 'turn/end', seq: 14, data: { turn: 2, reason: { kind: 'aborted', reason: cause } } })
    },
    async whenIdle() {},
  }
  const prior = [
    { type: 'turn/start', data: { turn: 1 } },
    { type: 'step/start', data: { turn: 1, step: 0 } },
    { type: 'turn/end', data: { turn: 1, reason: { kind: 'error' } } },
  ]
  const parent = {
    id: 'parent-1',
    options: { subagentDepth: 0, provider: 'parent-prov', model: 'parent-model' },
    model: { current: () => ({ provider: 'parent-prov', model: 'parent-model' }) },
    session: { header: {}, requestHeader: () => undefined },
    ctx: {
      effect(fn) {
        const release = fn()
        return typeof release === 'function' ? release : () => {}
      },
      agents: {
        async resume() {
          return { agent: child, async dispose() {} }
        },
        get() { return undefined },
      },
    },
  }
  const ctx = {
    tools: {},
    agents: { get() { return undefined } },
    subagents: {
      waitForTreeWork() {},
      async listDescendants() {
        return [{ kind: 'child', depth: 1, id: childId, mode: 'continuable', label: '[fg] worker' }]
      },
    },
    get(name) {
      if (name === 'agents') return { get() { return undefined } }
      if (name === 'sessionPersistence') {
        return {
          async open() {
            return { async read() { return { events: prior } }, async close() {} }
          },
        }
      }
      return undefined
    },
  }
  try {
    const tool = runAgentTool(ctx, {
      agentsDir: fixture.dir,
      provider: 'spawn',
      toolName: 'use_agent',
      resume: 'auto',
      roundCapController: h.controller,
      isWebMounted: () => true,
      roundCapGrace: 1,
    })
    const result = await tool.execute(
      { agent: 'worker', prompt: 'continue' },
      { agent: parent, signal: new AbortController().signal },
    )
    assert.equal(result.kind, 'agent-result')
    assert.match(result.output[0].text, /^Resumed from the interrupted prior run/)
    assert.deepEqual(result.output.slice(1), [
      { type: 'text', text: roundCapStoppedMarker(1, 1) },
      { type: 'text', text: 'resumed partial' },
    ])
    assert.equal(h.ledger.get(childId), undefined)
  } finally {
    releaseRegistryChild(childId)
    fixture.cleanup()
  }
})

test('T5b background hard stop sends next-step without wakeup after end and removes the entry', async () => {
  const { apply, wasRoundCapped } = await import('../src/index.ts')
  assert.equal(typeof wasRoundCapped, 'function', 'R3 judgement is exposed from the package entry')
  assert.equal(wasRoundCapped([{
    type: 'turn/end',
    data: { reason: { kind: 'aborted', reason: { kind: 'hook', reason: roundCapStopReason(1, 1) } } },
  }]), true)

  const fixture = await t5aAgentFixture(1)
  const listeners = []
  const rootEffects = new Map()
  const webEffects = new Map()
  const tools = []
  const agents = new Map()
  const notices = []
  let injectResult
  const parent = {
    ...t5aParent(false),
    send(message, target, wakeup) { notices.push({ message, target, wakeup }) },
  }
  agents.set(parent.id, parent)
  const ctx = {
    logger: { warn() {} },
    on(name, listener) { listeners.push({ name, listener }); return () => {} },
    effect(fn, name) {
      const disposer = fn()
      rootEffects.set(name, typeof disposer === 'function' ? disposer : () => {})
      return () => {}
    },
    inject(deps, callback) {
      if (!deps.includes('connection') || !deps.includes('webServer')) return
      const web = {
        effect(fn, name) {
          const disposer = fn()
          webEffects.set(name, typeof disposer === 'function' ? disposer : () => {})
          return () => {}
        },
        connection: { fetch: { register() {} } },
      }
      injectResult = callback(web)
    },
    subagents: {
      getProvider: () => ({ name: 'spawn' }),
      async startActivation(spec) {
        const child = {
          id: spec.childId,
          status: 'running',
          ctx: { get: () => undefined },
          cancel() {}, steer() {}, followup() {},
        }
        agents.set(spec.childId, child)
        return t5aActivation(spec.childId)
      },
    },
    agents: { get: id => agents.get(id) },
    tools: { register(tool) { tools.push(tool); return () => {} } },
    skills: { registerProvider(create) { create({ signal: new AbortController().signal, invalidate() {} }); return () => {} } },
    get(name) { return name === 'settings' ? { describe: () => [] } : undefined },
  }
  const emit = (name, payload) => {
    for (const item of [...listeners]) {
      if (item.name !== name) continue
      if (name === 'session/event') item.listener(payload.session, payload.event)
      else item.listener(payload)
    }
  }
  try {
    apply(ctx, {
      agentsDir: fixture.dir,
      provider: 'spawn',
      toolName: 'use_agent',
      askToolName: 'ask_agent',
      resume: 'off',
      roundCapGrace: 1,
    })
    const tool = tools.find(candidate => candidate.name === 'use_agent')
    const exec = { agent: parent, signal: new AbortController().signal }
    const first = await tool.execute({ agent: 'worker', prompt: 'background', background: true }, exec)
    const firstChild = agents.get(first.subagentId)
    emit('session/event', { session: firstChild.id, event: assistant(1) })
    emit('session/event', { session: firstChild.id, event: assistant(2) })
    emit('agent/disposed', { agent: firstChild })
    assert.equal(notices.length, 0, 'notification waits for subagent/end payload')
    const end = {
      id: firstChild.id,
      parentSessionId: parent.id,
      stopReason: 'aborted',
      lastAssistantMessage: [{ type: 'text', text: 'background partial' }],
    }
    emit('subagent/end', end)
    assert.equal(notices.length, 1)
    assert.equal(notices[0].target, 'next-step')
    assert.equal(notices[0].wakeup, false)
    assert.match(notices[0].message.content[0].text, /^Round cap reached \(cap 1, grace 1\)/)
    assert.match(notices[0].message.content[0].text, /background partial/)
    emit('subagent/end', end)
    assert.equal(notices.length, 1, 'end cleanup prevents duplicate notices')

    const second = await tool.execute({ agent: 'worker', prompt: 'missing parent', background: true }, exec)
    const secondChild = agents.get(second.subagentId)
    emit('session/event', { session: secondChild.id, event: assistant(1) })
    emit('session/event', { session: secondChild.id, event: assistant(2) })
    emit('agent/disposed', { agent: secondChild })
    agents.delete(parent.id)
    emit('subagent/end', {
      id: secondChild.id,
      parentSessionId: parent.id,
      stopReason: 'aborted',
      lastAssistantMessage: [{ type: 'text', text: 'undeliverable' }],
    })
    assert.equal(notices.length, 1, 'missing/destroyed parent skips notice without throwing')
  } finally {
    for (const dispose of webEffects.values()) dispose()
    for (const dispose of rootEffects.values()) await dispose()
    if (injectResult !== undefined) await injectResult.catch(() => {})
    fixture.cleanup()
  }
})
