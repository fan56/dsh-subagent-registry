import assert from 'node:assert/strict'
import {
  PresetsController, CLIENT_SWITCH_KEYS, switchDisableRules, isSwitchDisabled, switchUpdatedElsewhere,
} from '../src/client/presets-state.ts'

const deferred = () => {
  let resolve, reject
  const promise = new Promise((res, rej) => { resolve = res; reject = rej })
  return { promise, resolve, reject }
}
const flush = () => new Promise(resolve => setImmediate(resolve))

const effective = (overrides = {}) => ({ dispatch: 'foreground', resume: 'off', ...overrides })
const okReply = (agent, applied, options = {}) => ({
  ok: true,
  value: {
    agent,
    applied,
    effective: options.effective ?? effective(),
    serverRevision: options.revision ?? 1,
    updatedElsewhere: options.updatedElsewhere ?? false,
  },
})

let listValue = { directory: 'isolated/agents', entries: [] }
let switchHandler = async () => okReply('agent', {})
const calls = []
const controller = new PresetsController({
  async call(endpoint, payload) {
    calls.push({ endpoint, payload })
    if (endpoint === 'list') return { ok: true, value: listValue }
    if (endpoint === 'switch-set') return switchHandler(payload)
    throw new Error(`unexpected endpoint ${endpoint}`)
  },
  async models() { return { default: { provider: 'p', model: 'm' }, groups: [], failures: [], routableProviders: [] } },
})

// --- optimistic update, authoritative replacement, rollback ------------------
const firstGate = deferred()
switchHandler = () => firstGate.promise
const first = controller.switchSet('engineer', { model: 'p/optimistic' })
const optimisticView = controller.getSnapshot().switches.engineer
assert.deepEqual(optimisticView.values, { model: 'p/optimistic' }, 'patch must land synchronously')
assert.equal(optimisticView.saving, true)
assert.equal(optimisticView.pending.length, 1)
await flush()
assert.deepEqual(calls.at(-1), { endpoint: 'switch-set', payload: { agent: 'engineer', patch: { model: 'p/optimistic' } } })
firstGate.resolve(okReply('engineer', { model: 'p/authoritative', thinking: 'high' }, {
  effective: effective({ model: 'p/authoritative', thinking: 'high' }),
  revision: 7,
  updatedElsewhere: true,
}))
await first
const settled = controller.getSnapshot().switches.engineer
assert.deepEqual(settled.values, { model: 'p/authoritative', thinking: 'high' }, 'authoritative snapshot replaces the optimistic value')
assert.equal(settled.saving, false)
assert.equal(settled.pending.length, 0)
assert.equal(settled.serverRevision, 7)
assert.equal(settled.updatedElsewhere, true, 'server flag becomes the visible hint')
assert.deepEqual(settled.effective, effective({ model: 'p/authoritative', thinking: 'high' }))

switchHandler = async () => ({ ok: false, error: 'outside whitelist', code: 'invalid_field', field: 'thinking' })
const beforeFailure = controller.getSnapshot().switches.engineer.values
const failed = controller.switchSet('engineer', { thinking: 'max' })
assert.deepEqual(controller.getSnapshot().switches.engineer.values, { ...beforeFailure, thinking: 'max' })
await failed
const rolledBack = controller.getSnapshot().switches.engineer
assert.deepEqual(rolledBack.values, beforeFailure, 'failed patch rolls back to the last confirmed value')
assert.equal(rolledBack.saving, false)
assert.equal(rolledBack.failure.field, 'thinking')

// A transport throw is also a rollback, not an unhandled rejection.
switchHandler = async () => { throw new Error('offline') }
await controller.switchSet('engineer', { resume: 'on' })
assert.deepEqual(controller.getSnapshot().switches.engineer.values, beforeFailure)
assert.equal(controller.getSnapshot().switches.engineer.failure.code, 'transport')

// --- per-agent serialization: same agent peak=1, different agents parallel ---
const agentActive = new Map()
const agentPeak = new Map()
const gates = []
let globalActive = 0
let globalPeak = 0
switchHandler = async () => {
  const agent = calls.at(-1).payload.agent
  const active = (agentActive.get(agent) ?? 0) + 1
  agentActive.set(agent, active)
  agentPeak.set(agent, Math.max(agentPeak.get(agent) ?? 0, active))
  globalActive += 1
  globalPeak = Math.max(globalPeak, globalActive)
  const gate = deferred()
  gates.push(gate)
  await gate.promise
  agentActive.set(agent, agentActive.get(agent) - 1)
  globalActive -= 1
  return okReply(agent, calls.at(-1).payload.patch)
}
const a1 = controller.switchSet('alpha', { model: 'p/a1' })
const a2 = controller.switchSet('alpha', { model: 'p/a2' })
const b1 = controller.switchSet('beta', { model: 'p/b1' })
assert.deepEqual(controller.getSnapshot().switches.alpha.values, { model: 'p/a2' }, 'both same-agent patches show optimistically')
await flush()
assert.equal(gates.length, 2, 'one alpha write plus one beta write are in flight')
assert.equal(agentPeak.get('alpha'), 1, 'same agent never overlaps')
assert.equal(globalPeak, 2, 'different agents run in parallel')
gates[0].resolve(okReply('alpha', { model: 'p/a1' }))
await a1
await flush()
assert.equal(gates.length, 3, 'the queued alpha write starts only after the first completes')
assert.equal(agentPeak.get('alpha'), 1)
gates[1].resolve(okReply('beta', { model: 'p/b1' }))
gates[2].resolve(okReply('alpha', { model: 'p/a2' }))
await Promise.all([a2, b1])
assert.deepEqual(controller.getSnapshot().switches.alpha.values, { model: 'p/a2' })

// A failed head write must not discard a later queued optimistic patch.
const queuedGates = []
switchHandler = async () => { const gate = deferred(); queuedGates.push(gate); await gate.promise; return { ok: false, code: 'write_failed', error: 'head failed' } }
const tailGates = []
const head = controller.switchSet('gamma', { model: 'p/head' })
const tailCall = controller.switchSet('gamma', { thinking: 'high' })
await flush()
assert.equal(queuedGates.length, 1)
queuedGates[0].resolve()
await head
switchHandler = async () => { const gate = deferred(); tailGates.push(gate); await gate.promise; return okReply('gamma', { thinking: 'high' }) }
await flush()
assert.equal(tailGates.length, 1)
assert.deepEqual(controller.getSnapshot().switches.gamma.values, { thinking: 'high' }, 'queued patch survives a failed predecessor')
tailGates[0].resolve()
await tailCall

// --- "另一方已更新" baseline is the caller's own patch ------------------------
assert.equal(switchUpdatedElsewhere({ model: 'p/a' }, { model: 'p/b' }), true)
assert.equal(switchUpdatedElsewhere({ model: 'p/a' }, { model: 'p/a', thinking: 'low' }), false, 'unrelated fields do not count')
assert.equal(switchUpdatedElsewhere({ model: null }, {}), false, 'null and absence both mean "follow"')
assert.equal(switchUpdatedElsewhere({ model: null }, { model: 'p/a' }), true)
assert.equal(switchUpdatedElsewhere({ thinking: 'high' }, { thinking: 'low' }), true)

// --- load() during an in-flight write merges, never overwrites ----------------
const loadGate = deferred()
switchHandler = () => loadGate.promise
const inflight = controller.switchSet('engineer', { model: 'p/inflight' })
listValue = {
  directory: 'isolated/agents',
  entries: [{
    id: 'engineer', version: 'v1', fields: {}, body: '', source: '', structured: true,
    switches: { model: 'p/from-list', thinking: 'medium' },
    effective: effective({ model: 'p/from-list', thinking: 'medium' }),
  }],
  builtinMembers: [{ id: 'agy', switches: { enable: true }, effective: effective() }],
}
await controller.load()
const during = controller.getSnapshot().switches.engineer
assert.equal(during.values.model, 'p/inflight', 'in-flight optimistic value survives load()')
assert.equal(during.values.thinking, 'medium', 'the fresh list snapshot is merged underneath')
assert.equal(controller.getSnapshot().switches.agy.values.enable, true)
assert.deepEqual(controller.getSnapshot().list.entries, listValue.entries)
loadGate.resolve(okReply('engineer', { model: 'p/inflight' }, { revision: 9 }))
await inflight
assert.equal(controller.getSnapshot().switches.engineer.serverRevision, 9)

// --- greying rules are pure data-in/data-out ---------------------------------
const base = { enable: false, model: false, thinking: false, dispatch: false, resume: false, maxRounds: false }
assert.deepEqual(switchDisableRules({}).disabled, base)
assert.deepEqual(switchDisableRules({}).reasons, [])
assert.deepEqual(CLIENT_SWITCH_KEYS, ['enable', 'model', 'thinking', 'dispatch', 'resume', 'maxRounds'])
const broken = switchDisableRules({ brokenFile: true })
assert.deepEqual(broken.disabled, { ...base, model: true, thinking: true, dispatch: true, resume: true, maxRounds: true })
assert.ok(broken.reasons.includes('broken'))
for (const status of ['loading', 'error']) {
  assert.equal(switchDisableRules({ catalogStatus: status }).disabled.model, true)
  assert.ok(switchDisableRules({ catalogStatus: status }).reasons.includes('catalog'))
}
for (const status of ['idle', 'ready']) assert.equal(switchDisableRules({ catalogStatus: status }).disabled.model, false)
const efforts = switchDisableRules({ effortsSupported: false })
assert.equal(efforts.thinkingFollowOnly, true)
assert.equal(efforts.disabled.thinking, false, 'unsupported efforts restrict options, not the control itself')
assert.ok(efforts.reasons.includes('efforts'))
assert.equal(switchDisableRules({ effectiveDispatch: 'background' }).disabled.resume, true)
assert.equal(switchDisableRules({ effectiveDispatch: 'foreground' }).disabled.resume, false)
assert.deepEqual(switchDisableRules({ saving: true }).disabled, Object.fromEntries(CLIENT_SWITCH_KEYS.map(key => [key, true])))
const fixed = switchDisableRules({ fixed: { dispatch: true, maxRounds: true } })
assert.equal(fixed.disabled.dispatch, true)
assert.equal(fixed.disabled.maxRounds, true)
assert.equal(fixed.disabled.model, false)
assert.ok(fixed.reasons.includes('fixed'))
assert.equal(isSwitchDisabled('resume', { effectiveDispatch: 'background' }), true)
assert.equal(isSwitchDisabled('model', { brokenFile: true }), true)
// Repeated calls with the same input are independent: no hidden mutable state.
assert.deepEqual(switchDisableRules({ saving: true }).disabled, switchDisableRules({ saving: true }).disabled)

controller.dispose()
const callsBeforeDispose = calls.length
assert.equal(await controller.switchSet('engineer', { model: 'p/after-dispose' }), undefined)
assert.equal(calls.length, callsBeforeDispose, 'disposed controller ignores the write without touching the client')
console.log('Client switch controller checks passed (optimistic writes, rollback, serialization, authoritative snapshot, load merge, greying rules).')
