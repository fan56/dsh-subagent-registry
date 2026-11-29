// agy built-in member data layer + presets list extensions (T7a).
// Run: node test/agy-switches.test.mjs
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { PassThrough } from 'node:stream'
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  createAgyMemberReader, createAgySwitchWriter,
  STATIC_AGY_MODEL_FAMILIES, STATIC_AGY_THINKING_OPTIONS,
} from '../src/agy-switches.ts'
import { registerPresetsRpc } from '../src/presets-rpc.ts'
import { startAgyRun, lastSeenModelOptions } from '../src/acp/run.ts'

const FAKE = fileURLToPath(new URL('./fixtures/fake-acp-agent.mjs', import.meta.url))
const CWD = process.cwd()

/** Injectable seams with a state recorder; the fake persist mirrors the volatile live refs. */
function makeDeps(overrides = {}) {
  const live = {
    enabled: true, background: true, model: '', thinking: '',
    disabledAgents: [], backgroundTimeoutMs: 3_600_000, resume: 'auto',
    ...(overrides.live ?? {}),
  }
  const state = { persistOps: [], persisted: false, refreshes: 0, hooks: 0, active: overrides.state?.active ?? 0, ...(overrides.state ?? {}) }
  const commandResolved = overrides.commandResolved ?? true
  const applyOps = (ops) => {
    for (const op of ops) {
      if (op.path[0] === 'agyEnabled') live.enabled = op.value === true
      if (op.path[0] === 'agyModel') live.model = op.value ?? ''
      if (op.path[0] === 'agyThinking') live.thinking = op.value ?? ''
      if (op.path[0] === 'disabledAgents') live.disabledAgents = op.value
    }
  }
  const refreshRoster = async () => { state.refreshes++ }
  const deps = {
    language: 'zh',
    readLive: () => ({ ...live }),
    resolveAgyCommand: () => commandResolved ? '/usr/local/bin/agy' : undefined,
    resolveAgyCommandFailureReason: () => commandResolved ? undefined : (overrides.failureReason ?? 'command not resolved'),
    hasSubprocessService: () => overrides.hasSubprocess ?? true,
    hasUserAgyFile: () => overrides.userFile ?? false,
    observedModelOptions: () => overrides.observed ?? [],
    providerActive: () => state.active,
    // Plan form: materialize against the newest committed snapshot exactly as
    // writeRegistryConfig does, so a conflict retry can be exercised.
    persistOps: async (plan) => {
      const ops = plan({ agyEnabled: live.enabled, agyModel: live.model, agyThinking: live.thinking, disabledAgents: live.disabledAgents })
      state.persistOps.push(...ops)
      applyOps(ops)
      state.persisted = true
      return undefined
    },
    refreshRoster,
    // The wired hook owns the single roster refresh and is awaited by the writer.
    onSwitchWritten: async () => { state.hooks++; await refreshRoster() },
  }
  return { deps, live, state }
}

// --- readBuiltinMembers: shape and switch sources ---------------------------

{
  const { deps } = makeDeps()
  const rows = createAgyMemberReader(deps)()
  assert.equal(rows.length, 1)
  const row = rows[0]
  assert.equal(row.id, 'agy')
  assert.equal(row.displayName, 'Gemini 套餐 · 实验性')
  assert.equal(row.enabled, true)
  assert.deepEqual(row.switches, {}, 'fixed dispatch is not echoed as a user-set switch')
  assert.deepEqual(row.effective, { dispatch: 'background', resume: 'auto' })
  assert.deepEqual(row.fixed, { dispatch: true, resume: true, maxRounds: true })
  assert.deepEqual(row.availability, { ok: true })
  // modelOptions fallback: static families, {value} entries, NOT a whitelist marker
  assert.deepEqual(row.modelOptions, STATIC_AGY_MODEL_FAMILIES.map((value) => ({ value })))
  assert.deepEqual(row.thinkingOptions, ['default', ...STATIC_AGY_THINKING_OPTIONS.slice(1)])
}

{
  // enabled = agyEnabled live && agy not in disabledAgents
  const { deps } = makeDeps({ live: { enabled: false } })
  assert.equal(createAgyMemberReader(deps)()[0].enabled, false)
  const { deps: deps2 } = makeDeps({ live: { disabledAgents: ['agy'] } })
  assert.equal(createAgyMemberReader(deps2)()[0].enabled, false)
}

{
  // dispatch shows the agyBackground CONFIG value, never hardcoded
  const { deps } = makeDeps({ live: { background: false, model: 'gpt-oss-120b-medium', thinking: 'high', resume: 'opt-in' } })
  const row = createAgyMemberReader(deps)()[0]
  assert.deepEqual(row.switches, { model: 'gpt-oss-120b-medium', thinking: 'high' })
  assert.equal(row.effective.dispatch, 'foreground')
  assert.equal(row.effective.resume, 'opt-in')
}

{
  // availability: command unresolved → injected reason; subprocess missing; user file shadow
  const a = makeDeps({ commandResolved: false, failureReason: 'spawn lookup failed' })
  assert.deepEqual(createAgyMemberReader(a.deps)()[0].availability, { ok: false, reason: 'spawn lookup failed' })
  const b = makeDeps({ hasSubprocess: false })
  assert.deepEqual(createAgyMemberReader(b.deps)()[0].availability, { ok: false, reason: 'subprocess service unavailable' })
  const c = makeDeps({ userFile: true })
  assert.deepEqual(createAgyMemberReader(c.deps)()[0].availability, { ok: false, reason: 'user agy.md shadows the built-in member' })
}

{
  // observed model options win over the static fallback; {value,name} preserved (A2)
  const { deps } = makeDeps({ observed: [{ value: 'gemini-4-neon', name: 'Gemini 4 Neon' }, { value: 'custom/x' }] })
  const row = createAgyMemberReader(deps)()[0]
  assert.deepEqual(row.modelOptions, [{ value: 'gemini-4-neon', name: 'Gemini 4 Neon' }, { value: 'custom/x' }])
}

// --- setAgySwitch: writes ----------------------------------------------------

{
  const { deps, state } = makeDeps({ live: { disabledAgents: ['agy', 'other'] } })
  const row = await createAgySwitchWriter(deps)({ enable: true })
  assert.equal(state.persisted, true)
  assert.deepEqual(state.persistOps, [
    { op: 'set', path: ['agyEnabled'], value: true },
    { op: 'set', path: ['disabledAgents'], value: ['other'] },
  ])
  assert.equal(row.enabled, true)
  assert.equal(state.hooks, 1, 'T7b sync hook slot fires once')
  assert.equal(state.refreshes, 1, 'the awaited hook performs the single roster refresh')
}

{
  // The plan is re-evaluated per attempt: a conflict retry merges into the
  // newest disabledAgents instead of replaying a stale snapshot (P1-2.4).
  const { deps } = makeDeps()
  let plan
  deps.persistOps = async (p) => { plan = p; return undefined }
  await createAgySwitchWriter(deps)({ enable: false })
  const first = plan({ disabledAgents: ['other'] })
  assert.deepEqual(first, [
    { op: 'set', path: ['agyEnabled'], value: false },
    { op: 'set', path: ['disabledAgents'], value: ['other', 'agy'] },
  ])
  const retry = plan({ disabledAgents: ['other', 'newcomer'] })
  assert.deepEqual(retry[1].value, ['other', 'newcomer', 'agy'], 'concurrent entry survives the retry')
  console.log('PASS agy write plan: conflict retry merges the newest disabledAgents')
}

{
  // enable=false with no in-flight run: persists and moves agy into disabledAgents
  const { deps, state } = makeDeps({ live: { disabledAgents: [] } })
  const row = await createAgySwitchWriter(deps)({ enable: false })
  assert.deepEqual(state.persistOps, [
    { op: 'set', path: ['agyEnabled'], value: false },
    { op: 'set', path: ['disabledAgents'], value: ['agy'] },
  ])
  assert.equal(row.enabled, false)
  assert.equal(state.hooks, 1)
  assert.equal(state.refreshes, 1)
}

{
  const { deps, state } = makeDeps()
  await createAgySwitchWriter(deps)({ model: 'gpt-oss-120b-medium', thinking: 'high' })
  assert.deepEqual(state.persistOps, [
    { op: 'set', path: ['agyModel'], value: 'gpt-oss-120b-medium' },
    { op: 'set', path: ['agyThinking'], value: 'high' },
  ])
}

{
  // null resets to the schema defaults; 'default' thinking maps to ''
  const { deps, state } = makeDeps({ live: { model: 'x', thinking: 'low' } })
  const row = await createAgySwitchWriter(deps)({ model: null, thinking: 'default' })
  assert.deepEqual(state.persistOps, [
    { op: 'set', path: ['agyModel'], value: '' },
    { op: 'set', path: ['agyThinking'], value: '' },
  ])
  assert.equal(row.switches.model, undefined)
  assert.equal(row.switches.thinking, undefined)
}

// --- setAgySwitch: refusals ---------------------------------------------------

for (const patch of [{ dispatch: 'background' }, { resume: 'on' }, { maxRounds: 3 }]) {
  const { deps, state } = makeDeps()
  await assert.rejects(createAgySwitchWriter(deps)(patch), (error) => error.code === 'fixed_switch')
  assert.equal(state.persisted, false, `${Object.keys(patch)[0]} must not persist`)
}

{
  const { deps, state } = makeDeps()
  await assert.rejects(createAgySwitchWriter(deps)({ color: 'red' }), (error) => error.code === 'invalid_input')
  await assert.rejects(createAgySwitchWriter(deps)({ thinking: 'ultra' }), (error) => error.code === 'invalid_input' && error.field === 'thinking')
  await assert.rejects(createAgySwitchWriter(deps)({ enable: 'yes' }), (error) => error.code === 'invalid_input')
  assert.equal(state.persisted, false)
}

{
  // enable=false while a run is in flight: agy_busy, NOTHING persisted, no hook/refresh
  const { deps, state } = makeDeps({ state: { active: 2 } })
  await assert.rejects(createAgySwitchWriter(deps)({ enable: false }), (error) => {
    assert.equal(error.code, 'agy_busy')
    assert.match(error.message, /agy 有任务在运行，先停止再关闭/)
    return true
  })
  assert.equal(state.persistOps.length, 0, 'busy refusal must not touch the config')
  assert.equal(state.hooks, 0)
  assert.equal(state.refreshes, 0)
}

{
  // enable=null also maps to off (the schema-default reset) — it must clear the
  // same agy_busy refusal, not bypass it (agy review 补A).
  const { deps, state } = makeDeps({ state: { active: 1 } })
  await assert.rejects(createAgySwitchWriter(deps)({ enable: null }), (error) => {
    assert.equal(error.code, 'agy_busy')
    return true
  })
  assert.equal(state.persistOps.length, 0, 'the null-reset busy refusal must not touch the config')
}

{
  // model/thinking writes are allowed while busy (only the disable is gated)
  const { deps, state } = makeDeps({ state: { active: 1 } })
  await createAgySwitchWriter(deps)({ model: 'gemini-4-carbon' })
  assert.equal(state.persisted, true)
}

// --- presets RPC: list extensions, refresh only on writes ---------------------

{
  const dir = mkdtempSync(join(tmpdir(), 'agy-switches-rpc-'))
  try {
    const handlers = {}
    const mockCtx = { connection: { fetch: { register(handler) { handlers[handler.path] = handler } } } }
    let refreshes = 0
    const { deps: agyDepsState } = makeDeps({ live: { backgroundTimeoutMs: 1_234_567 } })
    const readBuiltinMembers = createAgyMemberReader(agyDepsState)
    const setAgySwitch = createAgySwitchWriter(agyDepsState)
    await registerPresetsRpc(mockCtx, dir, async () => { refreshes++ }, () => 'zh', {
      readBuiltinMembers, setAgySwitch,
      getAgyBackgroundTimeoutMs: () => 1_234_567,
      getWidgetMaxRows: () => 3,
      isPresetsTabVisible: () => true,
      isAgyTabVisible: () => true,
    })
    const listPath = '/api/subagent-presets/list'
    const savePath = '/api/subagent-presets/save'
    assert.notEqual(handlers[listPath], undefined)
    assert.notEqual(handlers[savePath], undefined)

    const call = (handler, method, payload) => handler.fetch(new Request('http://host/api', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ type: 'client-request', rpcId: 'r1', method, payload }),
    }))
    const unwrap = async (response) => {
      const body = await response.json()
      assert.equal(body.type, 'server-response')
      return body.result.value
    }

    // list: the three new fields travel in the reply; NO refreshRoster on reads
    const listReply = await unwrap(await call(handlers[listPath], 'subagent-presets/list', null))
    if (!listReply.ok) console.log('LIST REPLY DEBUG:', JSON.stringify(listReply))
    assert.equal(listReply.ok, true)
    assert.equal(listReply.value.builtinMembers[0].id, 'agy')
    assert.equal(listReply.value.agyBackgroundTimeoutMs, 1_234_567)
    assert.deepEqual(listReply.value.sidebar, { presets: true, agy: true })
    assert.equal(refreshes, 0, 'read endpoint must not refresh the roster')

    // save: a write endpoint refreshes exactly once per call
    const saveReply = await unwrap(await call(handlers[savePath], 'subagent-presets/save', {
      id: 'alpha-rpc', version: null, body: '# Alpha\n\nPrompt\n',
    }))
    assert.equal(saveReply.ok, true)
    assert.equal(refreshes, 1, 'write endpoint refreshes the roster')

    // legacy shape: no agy deps → no new fields, list still works
    const legacyHandlers = {}
    const legacyCtx = { connection: { fetch: { register(handler) { legacyHandlers[handler.path] = handler } } } }
    await registerPresetsRpc(legacyCtx, dir, async () => { refreshes++ }, () => 'zh')
    const legacyReply = await unwrap(await call(legacyHandlers['/api/subagent-presets/list'], 'subagent-presets/list', null))
    assert.equal(legacyReply.ok, true)
    assert.equal(legacyReply.value.builtinMembers, undefined)
    assert.equal(legacyReply.value.sidebar, undefined)

    // hidePresetsEntry: the server must stop advertising the presets tab
    // (oldfox P0-1 — the key used to be a server-side dead key).
    const hiddenHandlers = {}
    const hiddenCtx = { connection: { fetch: { register(handler) { hiddenHandlers[handler.path] = handler } } } }
    await registerPresetsRpc(hiddenCtx, dir, async () => { refreshes++ }, () => 'zh', {
      readBuiltinMembers, setAgySwitch,
      getAgyBackgroundTimeoutMs: () => 1_234_567,
      getWidgetMaxRows: () => 3,
      isPresetsTabVisible: () => false,
      isAgyTabVisible: () => true,
    })
    const hiddenReply = await unwrap(await call(hiddenHandlers['/api/subagent-presets/list'], 'subagent-presets/list', null))
    assert.equal(hiddenReply.ok, true)
    assert.deepEqual(hiddenReply.value.sidebar, { presets: false, agy: true })
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

// --- run.ts: last-seen model options (T7a backfill source) --------------------

/** Minimal SubprocessHandle seam around one fake-agent child (same shape acp-run tests use). */
function spawnFake(scenario) {
  const child = spawn(process.execPath, [FAKE, scenario], { stdio: ['pipe', 'pipe', 'pipe'], cwd: CWD })
  child.stdin.on('error', () => {})
  const stdin = new PassThrough()
  stdin.on('data', (chunk) => child.stdin.write(chunk))
  stdin.on('end', () => child.stdin.end())
  const stdout = new PassThrough()
  child.stdout.on('data', (chunk) => stdout.write(chunk))
  const stderr = new PassThrough()
  child.stderr.on('data', (chunk) => stderr.write(chunk))
  child.on('close', () => { stdout.end(); stderr.end() })
  return {
    stdin, stdout, stderr,
    done: once(child, 'close').then(([exitCode, signal]) => ({ exitCode, signal })),
    terminate: () => child.kill('SIGKILL'),
    waitForExit: async () => {
      if (child.exitCode !== null || child.signalCode !== null) return true
      return once(child, 'exit').then(() => true)
    },
  }
}

{
  const controller = new AbortController()
  const run = await startAgyRun(
    { prompt: [{ type: 'text', text: 'hi' }], parent: { id: 'top-agent', session: { header: {} } }, cwd: CWD, signal: controller.signal },
    {
      cwd: CWD, handshakeTimeoutMs: 3000, timeoutMs: 3000, eofGraceMs: 120, graceMs: 120,
      model: 'gemini-4-neon',
      spawn: () => spawnFake('model-object'),
    },
  )
  const result = await run.result
  assert.equal(result.stopReason, 'completed')
  const observed = lastSeenModelOptions()
  assert.equal(observed.length, 11, 'the set_config_option reply options are recorded')
  assert.deepEqual(observed[0], { value: 'gemini-4-neon', name: 'gemini-4-neon' })
}

// --- hot-sync hook: enable flag and unwrapped refresh errors ----------------
{
  const { deps } = makeDeps()
  const seen = []
  deps.onSwitchWritten = async (changed) => {
    seen.push(changed)
    throw Object.assign(new Error('roster refresh failed'), { code: 'roster_refresh_failed' })
  }
  await assert.rejects(createAgySwitchWriter(deps)({ enable: false }), (error) => error.code === 'roster_refresh_failed')
  assert.deepEqual(seen, [{ enable: true }], 'only an enable change asks the hook to re-register the provider')
  const { deps: modelDeps } = makeDeps()
  const modelSeen = []
  modelDeps.onSwitchWritten = async (changed) => { modelSeen.push(changed) }
  await createAgySwitchWriter(modelDeps)({ model: 'gemini-4-neon' })
  assert.deepEqual(modelSeen, [{ enable: false }], 'a model-only change reports no enable flip')
  console.log('PASS hot-sync hook: enable flag propagated, refresh error not swallowed')
}

console.log('agy-switches: all assertions passed')
