import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { runInNewContext } from 'node:vm'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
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
assert.equal(controller.getSnapshot().switches['builtin:agy'].values.enable, true)
assert.deepEqual(controller.getSnapshot().list.entries, listValue.entries)
loadGate.resolve(okReply('engineer', { model: 'p/inflight' }, { revision: 9 }))
await inflight
assert.equal(controller.getSnapshot().switches.engineer.serverRevision, 9)

// --- list echo: saved file switches + computed effective + builtin enable ---
listValue = {
  directory: 'isolated/agents',
  entries: [{
    id: 'echo', version: 'v1', fields: {}, body: '', source: '', structured: true,
    switches: { enable: false, model: 'p/from-server', resume: 'on' },
    effective: effective({ model: 'p/from-server', resume: 'auto', maxRounds: 12 }),
  }],
  builtinMembers: [{
    id: 'agy', enabled: true, switches: { model: 'gemini-4-neon' },
    effective: effective({ dispatch: 'background' }),
  }],
}
await controller.load()
assert.deepEqual(controller.getSnapshot().switches.echo.values, { enable: false, model: 'p/from-server', resume: 'on' })
assert.deepEqual(controller.getSnapshot().switches.echo.effective, effective({ model: 'p/from-server', resume: 'auto', maxRounds: 12 }))
assert.equal(controller.getSnapshot().switches['builtin:agy'].values.enable, true, 'builtinMembers[].enabled maps to the enable switch under the builtin: key')
assert.equal(controller.getSnapshot().switches['builtin:agy'].values.model, 'gemini-4-neon')
console.log('PASS list echo: switches/effective round-trip and builtin enabled mapping')

// --- issue#41-4: a user agy.md file card and the builtin card share the wire
// name `agy`, so their state must live under separate map keys and the write
// path must translate the builtin key into `kind: 'builtin'` on the wire. ---
listValue = {
  directory: 'isolated/agents',
  entries: [{
    id: 'agy', version: 'v1', fields: {}, body: '', source: '', structured: true,
    switches: { enable: true, model: 'smoke/file-agy', thinking: 'high' },
    effective: effective({ model: 'smoke/file-agy', thinking: 'high' }),
  }],
  builtinMembers: [{
    id: 'agy', enabled: false, switches: { model: 'gemini-4-neon' },
    effective: effective({ dispatch: 'background' }),
  }],
}
await controller.load()
const fileCard = controller.getSnapshot().switches.agy
assert.deepEqual(
  fileCard.values,
  { enable: true, model: 'smoke/file-agy', thinking: 'high' },
  'the builtin row must not clobber the file card confirmed values',
)
assert.deepEqual(fileCard.effective, effective({ model: 'smoke/file-agy', thinking: 'high' }), 'the builtin row must not clobber the file card effective values')
const builtinCard = controller.getSnapshot().switches['builtin:agy']
assert.equal(builtinCard.values.enable, false, 'builtinMembers[].enabled lands under the builtin: key')
assert.equal(builtinCard.values.model, 'gemini-4-neon')
assert.deepEqual(builtinCard.effective, effective({ dispatch: 'background' }))

// Wire translation: file cards keep the bare agent name without a kind;
// builtin cards strip the `builtin:` map-key prefix and attach kind.
switchHandler = async payload => okReply(payload.agent, payload.patch)
await controller.switchSet('agy', { model: 'smoke/from-file-card' })
await controller.switchSet('builtin:agy', { model: 'gemini-4-carbon' })
assert.deepEqual(
  calls.at(-2),
  { endpoint: 'switch-set', payload: { agent: 'agy', patch: { model: 'smoke/from-file-card' } } },
  'file-card writes keep the bare wire name and carry no kind',
)
assert.deepEqual(
  calls.at(-1),
  { endpoint: 'switch-set', payload: { agent: 'agy', kind: 'builtin', patch: { model: 'gemini-4-carbon' } } },
  'builtin-card writes strip the map-key prefix and attach kind: builtin',
)
console.log('PASS agy key conflict: file and builtin cards hold separate keys; wire kinds translated')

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

// --- UI: AgentSwitchStrip wiring (V16) -------------------------------------
const uiEntries = [
  {
    id: 'engineer', version: 'v1', fields: { display_name: 'Engineer' }, body: '', source: '', structured: true,
    switches: { enable: true, model: 'p/chosen', thinking: 'high' },
    effective: effective({ model: 'p/eff', thinking: 'medium' }),
  },
  {
    id: 'broken', version: 'v1', fields: {}, body: '', source: '', structured: false, error: 'parse fail',
    switches: {}, effective: effective(),
  },
]
const uiList = {
  directory: 'isolated/agents',
  entries: uiEntries,
  builtinMembers: [{
    id: 'agy', displayName: 'External', switches: { enable: true }, effective: effective(),
    fixed: { dispatch: true, maxRounds: true },
    modelOptions: [{ value: 'openai/gpt', name: 'GPT' }], thinkingOptions: ['low', 'high'], availability: { ok: true },
  }],
}
const uiCalls = []
let uiSwitchHandler = async payload => okReply(payload.agent, payload.patch)
const uiController = new PresetsController({
  async call(endpoint, payload) {
    uiCalls.push({ endpoint, payload })
    if (endpoint === 'list') return { ok: true, value: uiList }
    if (endpoint === 'switch-set') return uiSwitchHandler(payload)
    throw new Error(`unexpected endpoint ${endpoint}`)
  },
  async models() {
    return {
      default: { provider: 'p', model: 'm' },
      groups: [{ id: 'p', name: 'P', models: [
        { id: 'm', name: 'M' },
        { id: 'eff', name: 'Eff', reasoning: { efforts: [{ id: 'low' }, { id: 'high' }] } },
      ] }],
      failures: [], routableProviders: [],
    }
  },
})
await uiController.load()
await uiController.loadModels()

// Compile the real PresetsPage and mount it with a tiny host face, like client-presets.test.mjs.
const root = fileURLToPath(new URL('../', import.meta.url))
const bundled = await build({
  absWorkingDir: root, entryPoints: ['src/client/PresetsPage.tsx'],
  outfile: resolve(root, 'client-switches-ui-test.js'), bundle: true, write: false,
  format: 'cjs', platform: 'browser', packages: 'external', jsx: 'automatic',
  loader: { '.module.css': 'local-css' },
})
const uiJs = bundled.outputFiles.find(file => file.path.endsWith('.js')).text
const element = (type, props) => ({ type, props })
const react = {
  createElement: element,
  useEffect() {},
  useSyncExternalStore: (_subscribe, snapshot) => snapshot(),
  useId: () => 'test-field',
  useRef: () => ({ current: null }),
  useState: initial => [typeof initial === 'function' ? initial() : initial, () => {}],
}
const uiModule = { exports: {} }
runInNewContext(uiJs, {
  module: uiModule, exports: uiModule.exports,
  require(id) {
    if (id === 'react') return react
    if (id === 'react/jsx-runtime') return { jsx: element, jsxs: element, Fragment: 'Fragment' }
    if (id === '@deepseek-ai/dsh-client-ui-primitives') return { Button: 'HostButton', Input: 'HostInput', Modal: 'HostModal' }
    throw new Error(`Unexpected bundled dependency ${id}`)
  },
})
const { PresetsPage } = uiModule.exports
const descendants = node => {
  const out = []
  const walk = current => {
    if (!current || typeof current !== 'object') return
    if (Array.isArray(current)) { current.forEach(walk); return }
    out.push(current)
    // The tiny host face does not render function components for us.
    if (typeof current.type === 'function') walk(current.type(current.props ?? {}))
    walk(current.props?.children)
  }
  walk(node)
  return out
}
const renderUi = () => descendants(PresetsPage({ controller: uiController }))
const stripFor = (nodes, id) => nodes.find(node => node.props?.['data-switch-row'] === id)
const stripNodes = (nodes, id) => descendants(stripFor(nodes, id))
const controlFor = (nodes, id, key) => stripNodes(nodes, id).find(node => node.props?.['data-switch-key'] === key)
const fieldFor = (nodes, id, key) => stripNodes(nodes, id).find(node => node.props?.['data-switch-field'] === key)
const textOf = nodes => nodes.filter(node => typeof node.props?.children === 'string').map(node => node.props.children)

let uiNodes = renderUi()
assert.ok(stripFor(uiNodes, 'engineer'), 'every list card renders a switch strip')
assert.deepEqual(
  stripNodes(uiNodes, 'engineer').filter(node => node.props?.['data-switch-key']).map(node => node.props['data-switch-key']),
  CLIENT_SWITCH_KEYS,
  'strip renders enable, model, thinking, dispatch, resume and maxRounds in order',
)
// "跟随" shows the server-computed effective value; an explicit value shows "已指定".
const engineerTexts = textOf(stripNodes(uiNodes, 'engineer'))
for (const label of ['跟随 · 前台', '跟随 · 关', '跟随 · 不限']) assert.ok(engineerTexts.includes(label), `missing effective label ${label}`)
assert.equal(fieldFor(uiNodes, 'engineer', 'model').props['data-overridden'], 'true')
assert.equal(fieldFor(uiNodes, 'engineer', 'enable').props['data-overridden'], undefined, 'binary enable never shows the overridden mark')
assert.equal(fieldFor(uiNodes, 'engineer', 'dispatch').props['data-overridden'], undefined)
assert.ok(engineerTexts.includes('已指定'))
for (const key of CLIENT_SWITCH_KEYS) assert.ok(controlFor(uiNodes, 'engineer', key).props['aria-label'], `${key} needs an aria-label`)

// Broken file: only the enable switch stays live, and the inline reason is shown.
assert.ok(stripFor(uiNodes, 'broken'), 'broken cards still render a strip (A7)')
assert.equal(controlFor(uiNodes, 'broken', 'enable').props.disabled, false)
for (const key of CLIENT_SWITCH_KEYS.slice(1)) assert.equal(controlFor(uiNodes, 'broken', key).props.disabled, true, `${key} must be disabled on a broken file`)
assert.ok(textOf(stripNodes(uiNodes, 'broken')).includes('文件解析失败，只能切换启用'))

// Built-in row slot: fixed switches are greyed; absent builtinMembers renders no agy strip.
assert.ok(stripFor(uiNodes, 'agy'), 'builtinMembers renders a trailing built-in strip')
assert.equal(controlFor(uiNodes, 'agy', 'dispatch').props.disabled, true)
assert.equal(controlFor(uiNodes, 'agy', 'maxRounds').props.disabled, true)
assert.equal(controlFor(uiNodes, 'agy', 'model').props.disabled, false)
assert.ok(stripNodes(uiNodes, 'agy').some(node => node.props?.value === 'openai/gpt'))

// onChange emits a patch with null meaning "back to follow".
const callsBeforeChange = uiCalls.length
controlFor(uiNodes, 'engineer', 'model').props.onChange({ target: { value: '' } })
await flush()
assert.deepEqual(uiCalls.at(-1), { endpoint: 'switch-set', payload: { agent: 'engineer', patch: { model: null } } })
assert.equal(uiCalls.length, callsBeforeChange + 1)

// Saving greys the whole row and marks it busy until the write settles.
const uiGate = deferred()
uiSwitchHandler = () => uiGate.promise
void uiController.switchSet('engineer', { model: 'p/queued' })
uiNodes = renderUi()
assert.equal(stripFor(uiNodes, 'engineer').props['aria-busy'], true)
assert.equal(stripFor(uiNodes, 'engineer').props['data-saving'], 'true')
for (const key of CLIENT_SWITCH_KEYS) assert.equal(controlFor(uiNodes, 'engineer', key).props.disabled, true, `${key} must be disabled while saving`)
uiGate.resolve(okReply('engineer', { model: 'p/queued' }))
await flush()

// Failed write rolls back and reports an inline role=alert; resumed controls are live again.
uiSwitchHandler = async () => ({ ok: false, error: 'outside whitelist', code: 'invalid_field', field: 'thinking' })
await uiController.switchSet('engineer', { thinking: 'max' })
uiNodes = renderUi()
assert.equal(controlFor(uiNodes, 'engineer', 'thinking').props.disabled, false, 'controls recover after a failed write')
assert.equal(stripFor(uiNodes, 'engineer').props['aria-busy'], false)
const alert = stripNodes(uiNodes, 'engineer').find(node => node.props?.role === 'alert')
assert.ok(alert, 'a failed write shows an inline alert')
assert.match(alert.props.children, /outside whitelist/)
assert.match(alert.props.children, /Engineer/)

// The server flag surfaces the "另一方已更新" hint.
uiSwitchHandler = async payload => okReply(payload.agent, payload.patch, { updatedElsewhere: true })
await uiController.switchSet('engineer', { dispatch: 'background' })
uiNodes = renderUi()
assert.ok(textOf(stripNodes(uiNodes, 'engineer')).includes('另一方已更新'))

// Strips render only in list view, never in edit/raw mode.
uiController.start('edit', uiEntries[0])
uiNodes = renderUi()
assert.equal(stripFor(uiNodes, 'engineer'), undefined, 'no switch strip inside the edit form')
uiController.discard('list')
if (uiController.getSnapshot().confirmation) await uiController.confirm()
uiController.dispose()

controller.dispose()
const callsBeforeDispose = calls.length
assert.equal(await controller.switchSet('engineer', { model: 'p/after-dispose' }), undefined)
assert.equal(calls.length, callsBeforeDispose, 'disposed controller ignores the write without touching the client')
console.log('Client switch controller checks passed (optimistic writes, rollback, serialization, authoritative snapshot, load merge, greying rules, inline strip UI).')

// --- P1-1: text/number inputs keep an edit-only draft (no RPC per keystroke) --
{
  const stripBundle = await build({
    absWorkingDir: root, entryPoints: ['src/client/AgentSwitchStrip.tsx'],
    outfile: resolve(root, 'client-switch-strip-test.js'), bundle: true, write: false,
    format: 'cjs', platform: 'browser', packages: 'external', jsx: 'automatic',
    loader: { '.module.css': 'local-css' },
  })
  const stripJs = stripBundle.outputFiles.find(file => file.path.endsWith('.js')).text
  const hookStates = []
  let hookIndex = 0
  const statefulReact = {
    ...react,
    useState(initial) {
      const at = hookIndex++
      if (!(at in hookStates)) hookStates[at] = typeof initial === 'function' ? initial() : initial
      return [hookStates[at], next => { hookStates[at] = typeof next === 'function' ? next(hookStates[at]) : next }]
    },
  }
  const stripModule = { exports: {} }
  runInNewContext(stripJs, {
    module: stripModule, exports: stripModule.exports,
    require(id) {
      if (id === 'react') return statefulReact
      if (id === 'react/jsx-runtime') return { jsx: element, jsxs: element, Fragment: 'Fragment' }
      throw new Error(`Unexpected bundled dependency ${id}`)
    },
  })
  const { AgentSwitchStrip } = stripModule.exports
  const onChangeCalls = []
  const view = {
    values: { enable: true, model: 'gemini-4-neon' }, pending: [], saving: false,
    updatedElsewhere: false, effective: effective({ model: 'gemini-4-neon' }),
  }
  const builtin = { modelOptions: [{ value: 'gemini-4-neon', name: 'Neon' }] }
  const renderStrip = () => { hookIndex = 0; return descendants(AgentSwitchStrip({ row: { id: 'agy', displayName: 'AGY' }, view, builtin, language: 'en', onChange: (...args) => onChangeCalls.push(...args) })) }
  let stripNodes = renderStrip()
  const toggle = stripNodes.find(node => node.props?.type === 'button' && node.props?.children === 'Custom input')
  assert.ok(toggle, 'built-in row renders a custom-input toggle')
  toggle.props.onClick()
  stripNodes = renderStrip()
  const textInput = stripNodes.find(node => node.props?.type === 'text' && node.props?.['data-switch-key'] === 'model')
  assert.ok(textInput, 'custom-input toggle reveals a text input')
  textInput.props.onChange({ target: { value: 'c' } })
  stripNodes = renderStrip()
  assert.equal(stripNodes.find(node => node.props?.['data-switch-key'] === 'model').props.value, 'c', 'draft shows typed text')
  assert.equal(onChangeCalls.length, 0, 'a keystroke must not submit a patch')
  stripNodes.find(node => node.props?.['data-switch-key'] === 'model').props.onChange({ target: { value: 'claude-sonnet-5-5' } })
  assert.equal(onChangeCalls.length, 0, 'more keystrokes still do not submit')
  stripNodes = renderStrip()
  stripNodes.find(node => node.props?.['data-switch-key'] === 'model').props.onBlur()
  assert.deepEqual(JSON.parse(JSON.stringify(onChangeCalls)), [{ model: 'claude-sonnet-5-5' }], 'blur commits exactly once')
  // Escape discards the draft and restores the snapshot value without a write.
  stripNodes = renderStrip()
  stripNodes.find(node => node.props?.['data-switch-key'] === 'model').props.onChange({ target: { value: 'discard-me' } })
  stripNodes = renderStrip()
  stripNodes.find(node => node.props?.['data-switch-key'] === 'model').props.onKeyDown({ key: 'Escape', preventDefault() {} })
  stripNodes = renderStrip()
  assert.equal(stripNodes.find(node => node.props?.['data-switch-key'] === 'model').props.value, 'gemini-4-neon')
  assert.equal(onChangeCalls.length, 1, 'Escape does not submit a patch')
  // Enter commits once too.
  stripNodes.find(node => node.props?.['data-switch-key'] === 'model').props.onChange({ target: { value: 'gemini-4-carbon' } })
  stripNodes = renderStrip()
  stripNodes.find(node => node.props?.['data-switch-key'] === 'model').props.onKeyDown({ key: 'Enter', preventDefault() {} })
  assert.deepEqual(JSON.parse(JSON.stringify(onChangeCalls.at(-1))), { model: 'gemini-4-carbon' })
  assert.equal(onChangeCalls.length, 2, 'Enter commits exactly once')

  // The numeric field behaves identically: draft while typing, one commit on blur.
  onChangeCalls.length = 0
  const rounds = stripNodes.find(node => node.props?.type === 'number' && node.props?.['data-switch-key'] === 'maxRounds')
  assert.ok(rounds, 'maxRounds number input exists')
  rounds.props.onChange({ target: { value: '1' } })
  stripNodes = renderStrip()
  stripNodes.find(node => node.props?.['data-switch-key'] === 'maxRounds').props.onChange({ target: { value: '12' } })
  assert.equal(onChangeCalls.length, 0, 'typing digits does not submit')
  stripNodes = renderStrip()
  stripNodes.find(node => node.props?.['data-switch-key'] === 'maxRounds').props.onBlur()
  assert.deepEqual(JSON.parse(JSON.stringify(onChangeCalls)), [{ maxRounds: 12 }], 'blur commits the parsed number once')
  console.log('PASS draft inputs: keystrokes stay local, blur/Enter commit once, Escape restores the snapshot')
}
