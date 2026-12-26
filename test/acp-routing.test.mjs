// Built-in agy routing: the minimal external activation spec, the pre-loadAgent
// branch, ACP_FOREGROUND_ONLY for unsupported modes, shadowing and the S7 note.
// Run: node test/acp-routing.test.mjs  (after `pnpm build`)
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { activateExternal, runAgentTool, visibleBuiltinAgy } from '../lib/tool-run-agent.js'
import { builtinAgyEdition } from '../lib/builtin-agy.js'
import { ACP_CODES, AGY_THINKING_INVALID_MESSAGE, AGY_THINKING_NOT_AGY_MESSAGE } from '../lib/acp/errors.js'
import { Config } from '../lib/index.js'

const DIR = mkdtempSync(join(tmpdir(), 'acp-routing-'))

const parent = () => ({ id: 'root-1', options: {}, session: { header: {} , model: { current: () => ({}) } }, ctx: {} })
const exec = () => ({ signal: new AbortController().signal, agent: parent() })

function config(overrides = {}) {
  return {
    agentsDir: DIR,
    provider: 'spawn',
    toolName: 'use_agent',
    askToolName: 'ask_agent',
    language: 'en',
    agy: { enabled: true, resolveExecutable: (name) => (name === 'agy' ? '/usr/local/bin/agy' : undefined) },
    ...overrides,
  }
}

function fakeActivation({ result, onDispose } = {}) {
  let disposed = 0
  return {
    activation: {
      childId: 'child-1',
      name: 'agent-1',
      result: Promise.resolve(result ?? { output: [{ type: 'text', text: 'done' }], stopReason: 'completed' }),
      dispose: async () => { disposed++ },
    },
    count: () => disposed,
  }
}

// --- resolveBuiltinAgy visibility gates ------------------------------------

{
  assert.equal(visibleBuiltinAgy(DIR, { enabled: false, resolveExecutable: () => '/usr/bin/agy' }), undefined,
    'switch off hides the built-in')
  assert.equal(visibleBuiltinAgy(DIR, { enabled: true, resolveExecutable: () => undefined }), undefined,
    'unresolvable command hides the built-in')
  assert.equal(visibleBuiltinAgy(DIR, {
    enabled: true, resolveExecutable: () => '/usr/bin/agy', disabledAgents: ['agy'],
  }), undefined, 'roster toggle hides the built-in')
  const visible = visibleBuiltinAgy(DIR, { ...config().agy, language: 'en' })
  assert.equal(visible.name, 'agy')
  assert.equal(visible.displayName, builtinAgyEdition('en').displayName)
  console.log('PASS visibility gates: enabled + resolvable + not disabled')
}

// --- activateExternal: minimal spec, no reserved identity/composition ------

{
  const specs = []
  const ctx = {
    subagents: {
      startActivation: async (spec) => {
        specs.push(spec)
        return fakeActivation().activation
      },
    },
  }
  const signal = new AbortController().signal
  const prompt = [{ type: 'text', text: 'brief' }]
  await activateExternal(ctx, 'registry-acp', 'agy', prompt, signal, 'parent', parent(), 'model-x', {
    thinking: 'high', background: true, agyTimeoutMs: 123, agyBackgroundTimeoutMs: 456,
  })
  assert.equal(specs.length, 1)
  const spec = specs[0]
  assert.equal(spec.provider, 'registry-acp')
  assert.equal(spec.label, 'agy')
  assert.equal(spec.delivery, 'parent')
  assert.equal(spec.signal, signal)
  assert.equal(spec.prompt, prompt)
  assert.equal(spec.model, 'model-x')
  assert.equal(spec.thinking, 'high')
  assert.equal(spec.background, true)
  assert.equal(spec.agyTimeoutMs, 123)
  assert.equal(spec.agyBackgroundTimeoutMs, 456)
  for (const forbidden of ['childId', 'name', 'persona', 'toolFilter', 'agentOptions']) {
    assert.equal(Object.hasOwn(spec, forbidden), false, `spec must not carry ${forbidden}`)
  }
  console.log('PASS activateExternal: minimal spec + ACP fields, no childId/name/composition')
}

// --- nested caller refused before any host call -----------------------------

{
  const nested = { id: 'child-1', options: {}, session: { header: { parentSession: 'root-1' } , model: { current: () => ({}) } }, ctx: {} }
  const ctx = { subagents: { startActivation: async () => { throw new Error('should not reach the host') } } }
  await assert.rejects(
    () => activateExternal(ctx, 'registry-acp', 'agy', [], new AbortController().signal, 'caller', nested),
    (error) => {
      assert.equal(error.code, 'DSH_REGISTRY_NESTED_DELEGATION_UNSUPPORTED')
      return true
    },
  )
  console.log('PASS activateExternal: nested caller rejected before host call')
}

// --- use_agent routes agy before loadAgent; background is the live default ---

{
  const specs = []
  const { activation, count } = fakeActivation()
  let backgroundDefault = true
  const ctx = {
    subagents: { startActivation: async (spec) => { specs.push(spec); return activation } },
  }
  const tool = runAgentTool(ctx, config({
    agyBackground: { get: () => backgroundDefault },
    agyTimeoutMs: 111,
    agyBackgroundTimeoutMs: 222,
  }))
  assert.match(tool.description, /ONE AT A TIME/, 'S7: dispatch serially')
  assert.match(tool.description, /ACP_BUSY/, 'S7: name the immediate over-cap failure')
  assert.match(tool.description, /- agy \(Gemini plan · Experimental\)/, 'built-in roster line present')
  assert.match(tool.description, /defaults to background dispatch/, 'default background is documented')
  assert.match(tool.description, /settlement notice/, 'background result delivery is documented')
  // The web stop-tab hint now lives in agyStatusLine (terminal fix batch), not
  // in the use_agent description; subagents-command.test.mjs covers that copy.
  assert.doesNotMatch(tool.description, /外部任务/, 'no stale web stop-tab hint in the tool description')
  assert.match(tool.description, /same directory/, 'same-directory warning is documented')
  assert.match(tool.description, /agyThinking/, 'thinking parameter is documented')
  // T34: a stop is a user decision, not a transient failure. The description
  // must suppress the model's tendency to re-dispatch after a cancellation.
  assert.match(tool.description, /NOT a transient error/, 'cancellation is not a transient error')
  assert.match(tool.description, /ACP_ABORTED/, 'name the cancellation code')
  assert.match(tool.description, /subagent run was cancelled/, 'name the settlement text')
  assert.match(tool.description, /do NOT retry the same task on your own/, 'never auto-retry on stop')
  assert.match(tool.description, /wait for the user's instruction/, 'report and wait instead')
  assert.match(tool.description, /re-dispatch only if the user explicitly asks/, 'user may still re-dispatch')

  const started = await tool.execute({ agent: 'agy', prompt: 'do the task' }, exec())
  assert.equal(started.kind, 'agent-start', 'omitted background returns an id by default')
  assert.equal(started.subagentId, 'child-1')
  assert.equal(started.label, 'Gemini plan · Experimental')
  const startText = started.output.map((block) => block.text ?? '').join('')
  assert.match(startText, /ask_agent and send_message do not apply/, 'external follow-ups are refused')
  assert.match(startText, /settlement notice with the result/, 'host settlement returns the result')
  assert.doesNotMatch(startText, /stop button/, 'no stale web stop-button hint in the start output')
  assert.match(startText, /other faces can only wait for settlement or timeout/, 'non-web stop limit is named')
  assert.match(startText, /do not dispatch agy to modify that same directory/, 'same-directory warning is present')
  assert.equal(count(), 0, 'background activation is not disposed by the dispatch tool')
  assert.equal(specs[0].background, true)
  assert.equal(specs[0].agyTimeoutMs, 111)
  assert.equal(specs[0].agyBackgroundTimeoutMs, 222)

  backgroundDefault = false
  const foreground = await tool.execute({ agent: 'agy', prompt: 'do the task' }, exec())
  assert.equal(foreground.kind, 'agent-result', 'live config flip changes the omitted default')
  assert.deepEqual(foreground.output, [{ type: 'text', text: 'done' }], 'foreground output returned verbatim')
  assert.equal(specs[1].background, false)
  assert.equal(count(), 1, 'foreground settle disposed the activation')

  const explicitBackground = await tool.execute({ agent: 'agy', prompt: 'x', background: true }, exec())
  assert.equal(explicitBackground.kind, 'agent-start', 'explicit true overrides live false')
  const explicitForeground = await tool.execute({ agent: 'agy', prompt: 'x', background: false }, exec())
  assert.equal(explicitForeground.kind, 'agent-result', 'explicit false overrides live true')
  assert.equal(specs[2].background, true)
  assert.equal(specs[3].background, false)

  const spec = specs[0]
  assert.equal(spec.provider, 'registry-acp')
  assert.equal(spec.delivery, 'parent', 'parent delivery puts agy in the host catalog')
  assert.equal(Object.hasOwn(spec, 'childId'), false)
  assert.equal(Object.hasOwn(spec, 'name'), false, 'no fixed name — host assigns agent-N')
  assert.equal(Object.hasOwn(spec, 'persona'), false)
  const text = spec.prompt[0].text
  assert.ok(text.includes(builtinAgyEdition('en').body), 'persona is inlined into the prompt')
  assert.ok(text.includes('\n\n---\n\ndo the task'), 'task brief follows the persona')
  console.log('PASS execute: live background default, explicit overrides, start guidance, foreground settle')
}

// --- resume/fresh and disabled toggle are pre-release rejections ------------

{
  const calls = []
  const ctx = { subagents: { startActivation: async (spec) => { calls.push(spec); return fakeActivation().activation } } }
  const tool = runAgentTool(ctx, config())
  for (const args of [
    { agent: 'agy', prompt: 'x', resume: true },
    { agent: 'agy', prompt: 'x', fresh: true },
  ]) {
    await assert.rejects(() => tool.execute(args, exec()), (error) => {
      assert.match(error.message, new RegExp(`\\[${ACP_CODES.FOREGROUND_ONLY}\\]`))
      assert.match(error.message, /Follow-up turns, resume and fresh are not supported/)
      return true
    }, `${Object.keys(args)[2]} rejected with ACP_FOREGROUND_ONLY`)
  }
  const disabled = runAgentTool(ctx, config({ disabledAgents: ['agy'] }))
  await assert.rejects(
    () => disabled.execute({ agent: 'agy', prompt: 'x' }, exec()),
    /disabled by the disabledAgents plugin config/,
  )
  assert.equal(calls.length, 0, 'no activation for any refused call')
  console.log('PASS pre-release errors: resume/fresh → ACP_FOREGROUND_ONLY; toggle refuses')
}

// --- user-owned agy.md shadows the built-in ---------------------------------

{
  writeFileSync(join(DIR, 'agy.md'), '---\nname: agy\ndescription: "user agy"\n---\nBody.\n')
  try {
    const specs = []
    const ctx = {
      subagents: {
        startActivation: async (spec) => { specs.push(spec); return fakeActivation().activation },
        start: async () => { throw new Error('LEGACY_PATH') },
      },
    }
    const tool = runAgentTool(ctx, config({ resume: 'off' }))
    assert.doesNotMatch(tool.description, /- agy \(Gemini plan/, 'built-in line shadowed by the user file')
    assert.equal(Object.hasOwn(tool.parameters.properties, 'agyModel'), false, 'shadowed agy hides agyModel')
    assert.equal(Object.hasOwn(tool.parameters.properties, 'agyThinking'), false, 'shadowed agy hides agyThinking')
    const result = await tool.execute({ agent: 'agy', prompt: 'x' }, exec())
    assert.equal(result.kind, 'agent-result')
    assert.equal(specs.length, 1)
    assert.equal(specs[0].provider, 'spawn', 'user file goes through the configured in-process provider')
    assert.equal(Object.hasOwn(specs[0], 'childId'), true, 'ordinary path still reserves a childId')
    console.log('PASS shadowing: user agy.md keeps the ordinary in-process path')
  } finally {
    rmSync(join(DIR, 'agy.md'), { force: true })
  }
}

// --- switch off / hidden agy: description & parameters match a plain roster -

{
  const plain = runAgentTool({}, { agentsDir: DIR, provider: 'spawn', toolName: 'use_agent' })
  const off = runAgentTool({}, config({ agy: { enabled: false, resolveExecutable: () => '/usr/bin/agy' } }))
  const missing = runAgentTool({}, config({ agy: { enabled: true, resolveExecutable: () => undefined } }))
  const toggled = runAgentTool({}, config({ disabledAgents: ['agy'] }))
  assert.equal(off.description, plain.description, 'no agy note or roster line when the switch is off')
  assert.equal(Object.hasOwn(plain.parameters.properties, 'agyModel'), false, 'plain roster omits agyModel')
  assert.equal(Object.hasOwn(plain.parameters.properties, 'agyThinking'), false, 'plain roster omits agyThinking')
  assert.equal(Object.hasOwn(off.parameters.properties, 'agyModel'), false, 'switch off omits agyModel')
  assert.equal(Object.hasOwn(off.parameters.properties, 'agyThinking'), false, 'switch off omits agyThinking')
  assert.equal(Object.hasOwn(missing.parameters.properties, 'agyModel'), false, 'missing agy omits agyModel')
  assert.equal(Object.hasOwn(missing.parameters.properties, 'agyThinking'), false, 'missing agy omits agyThinking')
  assert.equal(Object.hasOwn(toggled.parameters.properties, 'agyModel'), false, 'disabled agy omits agyModel')
  assert.equal(Object.hasOwn(toggled.parameters.properties, 'agyThinking'), false, 'disabled agy omits agyThinking')
  assert.deepEqual(off.parameters, plain.parameters, 'switch off parameters match plain roster')
  assert.doesNotMatch(off.parameters.properties.background.description, /agyBackground/, 'background description omits agy clause when hidden')

  // Execution layer still validates direct callers passing agy params while hidden,
  // and ordinary custom agents run cleanly when agy params are omitted.
  writeFileSync(join(DIR, 'scout.md'), '---\nname: scout\ndescription: "read-only scout"\n---\nScout body.\n')
  try {
    const specs = []
    const ctx = {
      subagents: {
        startActivation: async (spec) => { specs.push(spec); return fakeActivation().activation },
        start: async () => { throw new Error('LEGACY_PATH') },
      },
    }
    const disabledTool = runAgentTool(ctx, config({
      resume: 'off',
      agy: { enabled: false, resolveExecutable: () => '/usr/bin/agy' },
    }))
    const ok = await disabledTool.execute({ agent: 'scout', prompt: 'analyze' }, exec())
    assert.equal(ok.kind, 'agent-result')
    assert.equal(specs.length, 1)
    assert.equal(specs[0].provider, 'spawn')
    await assert.rejects(
      () => disabledTool.execute({ agent: 'scout', prompt: 'analyze', agyModel: 'claude-sonnet-5-5' }, exec()),
      (error) => {
        assert.match(error.message, /agyModel only applies to the built-in agy member/)
        return true
      },
    )
    await assert.rejects(
      () => disabledTool.execute({ agent: 'scout', prompt: 'analyze', agyThinking: 'high' }, exec()),
      (error) => {
        assert.equal(error.message, AGY_THINKING_NOT_AGY_MESSAGE)
        return true
      },
    )
    assert.equal(specs.length, 1, 'no activation when direct caller passes agy params to non-agy')
  } finally {
    rmSync(join(DIR, 'scout.md'), { force: true })
  }
  console.log('PASS switch off/hidden: description and parameters omit agy fields; direct-caller validation kept')
}

// --- T38: agyModel config key (volatile) + per-call override + fail-loud ----

{
  const defaults = Config({})
  assert.equal(defaults.agyModel.get(), '', 'agyModel default is the empty string')
  assert.equal(typeof defaults.agyModel.get, 'function', 'agyModel is volatile')
  console.log('PASS Config: agyModel defaults to "" and is volatile')
}

{
  const specs = []
  const ctx = { subagents: { startActivation: async (spec) => { specs.push(spec); return fakeActivation().activation } } }
  const tool = runAgentTool(ctx, config({ agyModel: 'gemini-4-carbon' }))
  assert.ok(tool.parameters.properties.agyModel, 'use_agent declares the optional agyModel parameter')
  assert.equal(tool.parameters.required.includes('agyModel'), false, 'agyModel is not required')
  assert.match(tool.description, /Pass agyModel/, 'description teaches the per-call override')

  await tool.execute({ agent: 'agy', prompt: 'x', background: false }, exec())
  assert.equal(specs.at(-1).model, 'gemini-4-carbon', 'config value is the default for agy')
  await tool.execute({ agent: 'agy', prompt: 'x', background: false, agyModel: 'claude-sonnet-5-5' }, exec())
  assert.equal(specs.at(-1).model, 'claude-sonnet-5-5', 'per-call value overrides the config key')
  assert.equal(Object.hasOwn(specs.at(-1), 'agentOptions'), false, 'model does not ride as agentOptions')

  await assert.rejects(
    () => tool.execute({ agent: 'workhorse', prompt: 'x', agyModel: 'claude-sonnet-5-5' }, exec()),
    (error) => {
      assert.match(error.message, /agyModel only applies to the built-in agy member/)
      return true
    },
  )
  assert.equal(specs.length, 2, 'no activation for a non-agy agyModel call')
  console.log('PASS agyModel: config default, per-call override, fail-loud on non-agy')
}

// --- agyThinking schema, execution-layer validation and spec forwarding -----

{
  const defaults = Config({})
  assert.equal(defaults.agyBackground.get(), true, 'agy background defaults to true')
  assert.equal(defaults.agyThinking.get(), '', 'agy thinking defaults to unset')

  const specs = []
  const ctx = { subagents: { startActivation: async (spec) => { specs.push(spec); return fakeActivation().activation } } }
  const tool = runAgentTool(ctx, config({ agyThinking: 'medium' }))
  assert.deepEqual(tool.parameters.properties.agyThinking.enum, ['low', 'medium', 'high', 'xhigh'])
  assert.equal(tool.parameters.required.includes('agyThinking'), false, 'agyThinking is optional')

  await tool.execute({ agent: 'agy', prompt: 'x', agyThinking: 'high' }, exec())
  assert.equal(specs.at(-1).thinking, 'high', 'per-call tier overrides config')
  await tool.execute({ agent: 'agy', prompt: 'x' }, exec())
  assert.equal(specs.at(-1).thinking, 'medium', 'omission uses configured tier')

  await assert.rejects(
    () => tool.execute({ agent: 'workhorse', prompt: 'x', agyThinking: 'high' }, exec()),
    (error) => {
      assert.equal(error.message, AGY_THINKING_NOT_AGY_MESSAGE)
      return true
    },
    'non-agy target is rejected before agent-file loading',
  )
  for (const invalid of ['extreme', '', 7, null]) {
    await assert.rejects(
      () => tool.execute({ agent: 'agy', prompt: 'x', agyThinking: invalid }, exec()),
      (error) => {
        assert.equal(error.message, AGY_THINKING_INVALID_MESSAGE)
        return true
      },
      `invalid tier ${String(invalid)} is rejected in execute`,
    )
  }
  assert.equal(specs.length, 2, 'no activation for invalid agyThinking calls')
  console.log('PASS agyThinking: enum, config fallback, per-call override, execution validation')
}

// --- a bare result header is metadata, not partial output -------------------

{
  const header = '[agy · model-x · 1.0s · default · 12 tokens · 1 tool calls]'
  for (const [blocks, expectPartial] of [
    [[{ type: 'text', text: header }], false],
    [[{ type: 'text', text: header }, { type: 'text', text: 'actual partial output' }], true],
    [[{ type: 'text', text: `${header}\nactual partial output` }], true],
  ]) {
    const { activation, count } = fakeActivation({
      result: { stopReason: 'error', output: blocks },
    })
    const ctx = { subagents: { startActivation: async () => activation } }
    const tool = runAgentTool(ctx, config())
    await assert.rejects(
      () => tool.execute({ agent: 'agy', prompt: 'x', background: false }, exec()),
      (error) => {
        assert.match(error.message, /subagent run failed \(agent "agy"\)/)
        assert.equal(error.message.includes('Partial output before the run ended:'), expectPartial)
        assert.equal(error.message.includes(header), false, 'result header is not repeated as partial output')
        if (expectPartial) assert.match(error.message, /actual partial output/)
        return true
      },
    )
    assert.equal(count(), 1, 'failed foreground run is disposed')
  }
  console.log('PASS foreground failure: pure result header omitted, real partial output retained')
}

rmSync(DIR, { recursive: true, force: true })
console.log('\nAll acp-routing assertions passed.')
