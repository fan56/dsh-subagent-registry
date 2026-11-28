// Run from the package: node --experimental-strip-types test/agent-switches.test.mjs
import assert from 'node:assert/strict'
import {
  AGENT_SWITCH_NOTICE_PREFIX,
  AGENT_SWITCH_THINKING_UNSUPPORTED_NOTICE,
  normalizeAgentSwitch,
  resolveAgentSwitches,
} from '../src/agent-switches.ts'
import { currentAgentSwitches, currentRoundCapGrace } from '../src/tool-run-agent.ts'

const agentName = 'worker'
const emptyInput = {
  switches: {},
  modelProfile: {},
  frontmatter: {},
  defaults: {},
}

function resolve(overrides = {}) {
  return resolveAgentSwitches(agentName, { ...emptyInput, ...overrides })
}

// ---------------------------------------------------------------------------
// Normalization: omitted fields mean follow; invalid siblings do not throw.
// ---------------------------------------------------------------------------
{
  for (const raw of [undefined, null, false, 1, 'worker', [], {}]) {
    assert.deepEqual(normalizeAgentSwitch(raw, agentName), {})
  }
  assert.deepEqual(normalizeAgentSwitch({ futureKey: true }, agentName), {})
  assert.deepEqual(
    normalizeAgentSwitch({
      model: ' vendor/model ',
      thinking: 'xhigh',
      dispatch: 'background',
      resume: 'off',
      maxRounds: 12,
      unknown: 'ignored',
    }, agentName),
    { model: 'vendor/model', thinking: 'xhigh', dispatch: 'background', resume: 'off', maxRounds: 12 },
  )
  assert.deepEqual(
    normalizeAgentSwitch({ model: 'vendor/valid', thinking: 'invalid', futureKey: true }, agentName),
    { model: 'vendor/valid' },
  )
  console.log('PASS normalization: empty, unknown, and partially valid objects degrade field-by-field')
}

{
  for (const model of ['vendor', '', '   ', '/model', 'vendor/', 'vendor/   ', 42, null]) {
    assert.equal(normalizeAgentSwitch({ model }, agentName).model, undefined, `invalid model ${String(model)} follows`)
  }
  for (const thinking of ['MAX', 'default', '', 1, null]) {
    assert.equal(normalizeAgentSwitch({ thinking }, agentName).thinking, undefined)
  }
  for (const dispatch of ['async', 'Foreground', true, null]) {
    assert.equal(normalizeAgentSwitch({ dispatch }, agentName).dispatch, undefined)
  }
  for (const resume of ['auto', 'opt-in', 'on ', false, null]) {
    assert.equal(normalizeAgentSwitch({ resume }, agentName).resume, undefined)
  }
  for (const maxRounds of [0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, '3', null]) {
    assert.equal(normalizeAgentSwitch({ maxRounds }, agentName).maxRounds, undefined)
  }
  assert.deepEqual(normalizeAgentSwitch({ model: 'agy/model', thinking: 'max' }, 'agy'), {})
  console.log('PASS normalization: invalid values and provider-only models follow; agy entry is ignored')
}

// ---------------------------------------------------------------------------
// Model priority: switch > composed profile > frontmatter > deployment default.
// ---------------------------------------------------------------------------
{
  const layers = {
    switches: { [agentName]: { model: 'switch/model' } },
    modelProfile: { model: 'profile/model' },
    frontmatter: { model: 'file/model' },
    defaults: { model: 'default/model' },
  }
  assert.equal(resolve(layers).model, 'switch/model')
  assert.equal(resolve({ ...layers, switches: {} }).model, 'profile/model')
  assert.equal(resolve({ ...layers, switches: {}, modelProfile: {} }).model, 'file/model')
  assert.equal(resolve({ ...layers, switches: {}, modelProfile: {}, frontmatter: {} }).model, 'default/model')
  assert.equal(resolve({ ...layers, switches: {}, modelProfile: {}, frontmatter: {}, defaults: {} }).model, undefined)
  assert.equal(resolve({
    switches: { [agentName]: { model: 'provider-only' } },
    modelProfile: { model: 'profile/model' },
  }).model, 'profile/model', 'an incomplete switch model follows the composed profile')
  console.log('PASS model priority: all four layers and incomplete-switch fallback')
}

// ---------------------------------------------------------------------------
// Thinking priority: switch > composed profile > frontmatter > deployment default.
// ---------------------------------------------------------------------------
{
  const layers = {
    switches: { [agentName]: { thinking: 'max' } },
    modelProfile: { thinking: 'xhigh' },
    frontmatter: { thinking: 'high' },
    defaults: { thinking: 'medium' },
  }
  assert.equal(resolve(layers).thinking, 'max')
  assert.equal(resolve({ ...layers, switches: {} }).thinking, 'xhigh')
  assert.equal(resolve({ ...layers, switches: {}, modelProfile: {} }).thinking, 'high')
  assert.equal(resolve({ ...layers, switches: {}, modelProfile: {}, frontmatter: {} }).thinking, 'medium')
  assert.equal(resolve({
    switches: { [agentName]: { thinking: 'invalid' } },
    modelProfile: { thinking: 'low' },
  }).thinking, 'low')
  console.log('PASS thinking priority: all four layers and invalid-switch fallback')
}

// ---------------------------------------------------------------------------
// Dispatch priority: switch > frontmatter > foreground, with source reporting.
// ---------------------------------------------------------------------------
{
  assert.deepEqual(
    { dispatch: resolve({ switches: { [agentName]: { dispatch: 'foreground' } }, frontmatter: { background: true } }).dispatch,
      source: resolve({ switches: { [agentName]: { dispatch: 'foreground' } }, frontmatter: { background: true } }).dispatchSource },
    { dispatch: 'foreground', source: 'switch' },
  )
  assert.deepEqual(
    { dispatch: resolve({ frontmatter: { background: true } }).dispatch,
      source: resolve({ frontmatter: { background: true } }).dispatchSource },
    { dispatch: 'background', source: 'frontmatter' },
  )
  assert.deepEqual(
    { dispatch: resolve({ frontmatter: { background: false } }).dispatch,
      source: resolve({ frontmatter: { background: false } }).dispatchSource },
    { dispatch: 'foreground', source: 'frontmatter' },
  )
  assert.deepEqual(
    { dispatch: resolve().dispatch, source: resolve().dispatchSource },
    { dispatch: 'foreground', source: 'default' },
  )
  assert.equal(resolve({ switches: { [agentName]: { dispatch: 'async' } }, frontmatter: { background: true } }).dispatch, 'background')
  console.log('PASS dispatch priority: switch, frontmatter, foreground default, and source')
}

// ---------------------------------------------------------------------------
// Resume priority: on -> auto, off -> off, follow -> plugin default.
// Explicit resume/fresh is intentionally merged later by the T3 call site.
// ---------------------------------------------------------------------------
{
  assert.equal(resolve({ switches: { [agentName]: { resume: 'on' } }, defaults: { resume: 'off' } }).resume, 'auto')
  assert.equal(resolve({ switches: { [agentName]: { resume: 'off' } }, defaults: { resume: 'auto' } }).resume, 'off')
  assert.equal(resolve({ defaults: { resume: 'auto' } }).resume, 'auto')
  assert.equal(resolve({ defaults: { resume: 'opt-in' } }).resume, 'opt-in')
  assert.equal(resolve({ defaults: { resume: 'off' } }).resume, 'off')
  assert.equal(resolve({ switches: { [agentName]: { resume: 'auto' } }, defaults: { resume: 'off' } }).resume, 'off')
  console.log('PASS resume priority: web switch mapping and plugin-default fallback')
}

// ---------------------------------------------------------------------------
// Round-cap priority: switch > frontmatter > unlimited.
// ---------------------------------------------------------------------------
{
  assert.equal(resolve({ switches: { [agentName]: { maxRounds: 3 } }, frontmatter: { maxRounds: 9 } }).cap, 3)
  assert.equal(resolve({ frontmatter: { maxRounds: 9 } }).cap, 9)
  assert.equal(resolve().cap, null)
  assert.equal(resolve({ switches: { [agentName]: { maxRounds: 0 } }, frontmatter: { maxRounds: 9 } }).cap, 9)
  assert.equal(resolve({ frontmatter: { maxRounds: -2 } }).cap, null)
  console.log('PASS round-cap priority: switch, frontmatter, unlimited, and invalid fallback')
}

// ---------------------------------------------------------------------------
// Orphan entries are ignored without throwing or affecting the target agent.
// ---------------------------------------------------------------------------
{
  const switches = {
    orphan: { model: 'orphan/model', thinking: 'max', dispatch: 'background', resume: 'on', maxRounds: 1 },
    [agentName]: { model: 'worker/model', thinking: 'low' },
  }
  assert.doesNotThrow(() => resolve({ switches }))
  const result = resolve({ switches })
  assert.equal(result.model, 'worker/model')
  assert.equal(result.thinking, 'low')
  assert.equal(result.dispatch, 'foreground')
  assert.equal(result.cap, null)
  assert.equal(resolve({ switches: { orphan: switches.orphan } }).model, undefined)
  console.log('PASS orphan switches: ignored without throwing or leaking into another agent')
}

// ---------------------------------------------------------------------------
// Effort capability downgrade happens after model + thinking composition.
// ---------------------------------------------------------------------------
{
  const passThrough = resolve({
    switches: { [agentName]: { model: 'vendor/model', thinking: 'max' } },
  })
  assert.equal(passThrough.thinking, 'max', 'missing effort information passes whitelisted values through')
  assert.equal(passThrough.notice, undefined)

  const matched = resolve({
    switches: { [agentName]: { model: 'vendor/model', thinking: 'max' } },
    efforts: new Set(['low', 'max']),
  })
  assert.equal(matched.thinking, 'max')
  assert.equal(matched.notice, undefined)

  const unmatched = resolve({
    switches: { [agentName]: { model: 'vendor/model', thinking: 'max' } },
    efforts: ['low', 'high'],
  })
  assert.equal(unmatched.thinking, undefined)
  assert.equal(
    unmatched.notice,
    AGENT_SWITCH_NOTICE_PREFIX
      + 'thinking level "max" is not supported by effective model "vendor/model"; '
      + AGENT_SWITCH_THINKING_UNSUPPORTED_NOTICE,
  )

  const composedDowngrade = resolve({
    switches: { [agentName]: { model: 'vendor/no-max' } },
    modelProfile: { model: 'vendor/with-max', thinking: 'low' },
    frontmatter: { thinking: 'max' },
    efforts: new Set(['low']),
  })
  assert.equal(composedDowngrade.model, 'vendor/no-max')
  assert.equal(composedDowngrade.thinking, 'low', 'the composed profile effort remains supported')
  assert.equal(composedDowngrade.notice, undefined)

  const fileEffortDowngrade = resolve({
    switches: { [agentName]: { model: 'vendor/no-max' } },
    frontmatter: { thinking: 'max' },
    efforts: new Set(['low']),
  })
  assert.equal(fileEffortDowngrade.thinking, undefined)
  assert.match(fileEffortDowngrade.notice, /Inline switch settings for this profile/)
  assert.match(fileEffortDowngrade.notice, /effective model "vendor\/no-max"/)
  assert.match(fileEffortDowngrade.notice, /thinking setting was ignored/)

  assert.equal(resolve({ switches: { [agentName]: { thinking: 'high' } }, efforts: new Set() }).thinking, undefined)
  console.log('PASS effort downgrade: missing info passes, matching efforts survive, mismatch emits notice')
}

// ---------------------------------------------------------------------------
// Background and opt-in UI markers.
// ---------------------------------------------------------------------------
{
  const background = resolve({
    switches: { [agentName]: { dispatch: 'background', resume: 'on' } },
    defaults: { resume: 'off' },
  })
  assert.equal(background.dispatch, 'background')
  assert.equal(background.resume, 'auto', 'the display value is resolved before the caller applies the background gate')
  assert.equal(background.disabledByBackground, true)
  assert.equal(resolve({ frontmatter: { background: true } }).disabledByBackground, true)
  assert.equal(resolve().disabledByBackground, false)

  const followsOptIn = resolve({ defaults: { resume: 'opt-in' } })
  assert.equal(followsOptIn.resume, 'opt-in')
  assert.equal(followsOptIn.resumeFollowOptIn, true)
  assert.equal(resolve({ switches: { [agentName]: { resume: 'on' } }, defaults: { resume: 'opt-in' } }).resumeFollowOptIn, false)
  assert.equal(resolve({ switches: { [agentName]: { resume: 'off' } }, defaults: { resume: 'opt-in' } }).resumeFollowOptIn, false)
  assert.equal(resolve({ defaults: { resume: 'auto' } }).resumeFollowOptIn, false)
  console.log('PASS UI markers: background disables resume; opt-in follow is explicit')
}

// ---------------------------------------------------------------------------
// Dispatch wiring reads volatile values per call and normalizes cap grace.
// ---------------------------------------------------------------------------
{
  let live = { [agentName]: { resume: 'off' } }
  const switchesRef = { get: () => live }
  assert.equal(currentAgentSwitches(switchesRef), live, 'the live dictionary is returned without a snapshot')
  live = { [agentName]: { resume: 'on', maxRounds: 4 } }
  assert.deepEqual(currentAgentSwitches(switchesRef), live, 'the next read observes the hot-swapped dictionary')
  assert.equal(currentAgentSwitches(undefined), undefined)

  const graceRef = { get: () => -3 }
  assert.equal(currentRoundCapGrace(graceRef), 0, 'negative grace clamps to zero')
  graceRef.get = () => 5
  assert.equal(currentRoundCapGrace(graceRef), 5, 'grace is read live')
  assert.equal(currentRoundCapGrace(undefined), 7, 'missing grace uses the deployment default')
  console.log('PASS dispatch wiring: volatile switches and round-cap grace are read per call')
}
