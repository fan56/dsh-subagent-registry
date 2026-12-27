// registry-acp provider lifecycle through the real plugin entry point (T7b,
// design §3.4): ONE provider instance constructed at apply, registration
// driven exclusively by syncAgyProvider, the loader volatile-update event as
// the single external trigger, delayed unregister for the settings-page
// disable path, generation-safe re-enable, and unload cancellation of
// in-flight runs with process-level abandoned reconciliation.
// Run: node --experimental-strip-types test/provider-lifecycle.test.mjs
import assert from 'node:assert/strict'
import { spawn as nodeSpawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { once } from 'node:events'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PassThrough } from 'node:stream'
import { apply, Config } from '../src/index.ts'
import { AgyAcpProvider, abandonedAgyRunCount } from '../src/acp/provider.ts'

const DIR = mkdtempSync(join(tmpdir(), 'provider-lifecycle-'))
// A real cordis context disposes every effect when its fiber unloads. The mock
// must do the same: the round-cap child-composition effect owns a 5s poll
// interval that otherwise keeps the event loop alive after the assertions.
const createdDisposers = []
const FAKE = fileURLToPath(new URL('./fixtures/fake-acp-agent.mjs', import.meta.url))
const CWD = process.cwd()
const PROVIDER_EFFECT = 'dsh-subagent-registry:acp-provider'

// --- host mock ---------------------------------------------------------------

function mockCtx({ names = ['spawn'], warnings = [], scenario = 'hang' } = {}) {
  const providers = new Map(names.map((name) => [name, { name }]))
  const registeredTools = new Map()
  const effects = new Map()
  const listeners = []
  const children = []
  const ctx = {
    providers,
    effects,
    listeners,
    warnings,
    logger: { warn: (line) => warnings.push(line) },
    on(name, listener) {
      listeners.push({ name, listener })
      return () => {}
    },
    // Test seam: dispatch an event to the registered listeners (cordis emits
    // synchronously; the volatile-update listener returns its sync promise).
    async fire(name, payload) {
      const matching = listeners.filter((entry) => entry.name === name)
      for (const entry of matching) await entry.listener(payload)
      return matching.length
    },
    effect(fn, name) {
      const disposer = fn()
      let disposed = false
      const once = () => {
        if (disposed) return
        disposed = true
        if (typeof disposer === 'function') return disposer()
      }
      effects.set(name, once)
      createdDisposers.push(once)
      return () => {}
    },
    subagents: {
      getProvider(name) { return providers.get(name) },
      registerProvider(provider) {
        if (providers.has(provider.name)) {
          throw new Error(`a subagent provider named "${provider.name}" is already registered`)
        }
        providers.set(provider.name, provider)
        return () => { providers.delete(provider.name) }
      },
      startActivation: async () => { throw new Error('no dispatch in the lifecycle test') },
    },
    tools: {
      register(def) {
        registeredTools.set(def.name, def)
        return () => { if (registeredTools.get(def.name) === def) registeredTools.delete(def.name) }
      },
    },
    registeredTools,
    skills: {
      registerProvider(create) {
        create({ signal: new AbortController().signal, invalidate() {} })
        return () => {}
      },
    },
    get(name) {
      if (name === 'logger') return { warn: (line) => warnings.push(line) }
      return undefined
    },
    inject(deps, callback) {
      if (!deps.includes('subprocess')) return
      callback({
        subprocess: {
          resolveExecutable: async () => '/usr/local/bin/agy',
          // The provider's spawn seam: drive the shared fake ACP agent so the
          // lifecycle tests exercise REAL active-count transitions (start →
          // publish → release) and the provider's onIdle callback.
          spawn: fakeSpawnHarness(scenario, children),
        },
      })
    },
  }
  ctx._children = children
  return ctx
}

function config(overrides = {}) {
  return {
    agentsDir: DIR,
    provider: 'spawn',
    toolName: 'use_agent',
    askToolName: 'ask_agent',
    ...overrides,
  }
}

function makeRequest() {
  const controller = new AbortController()
  return {
    prompt: [{ type: 'text', text: 'do the task' }],
    parent: { id: 'top-agent', session: { header: {} } },
    cwd: CWD,
    signal: controller.signal,
  }
}

// Shared fake-ACP spawn harness (same shape as acp-provider.test.mjs): drives
// the fake agent so runs publish, hang, and settle on cancel like real agy.
function fakeSpawnHarness(scenario, children) {
  return (spec) => {
    const child = nodeSpawn(process.execPath, [FAKE, scenario], {
      stdio: ['pipe', 'pipe', 'pipe'], cwd: spec.cwd,
    })
    children.push(child)
    child.stdin.on('error', () => {})
    const stdout = new PassThrough()
    let pending = ''
    child.stdout.on('data', (chunk) => {
      pending += chunk.toString()
      let index
      while ((index = pending.indexOf('\n')) >= 0) {
        stdout.write(pending.slice(0, index + 1))
        pending = pending.slice(index + 1)
      }
    })
    child.on('close', () => stdout.end())
    const stdin = new PassThrough()
    stdin.on('data', (chunk) => child.stdin.write(chunk))
    stdin.on('end', () => child.stdin.end())
    return {
      stdin, stdout, stderr: child.stderr, control: undefined, collected: {},
      done: once(child, 'close').then(([code, signal]) => ({ exitCode: code, signal })),
      terminate: () => child.kill('SIGKILL'),
      waitForExit: async (signal) => {
        if (child.exitCode !== null || child.signalCode !== null) return true
        const exitedPromise = once(child, 'exit').then(() => true)
        if (signal === undefined) return exitedPromise
        return Promise.race([exitedPromise, new Promise((resolve) => {
          if (signal.aborted) resolve(false)
          else signal.addEventListener('abort', () => resolve(false), { once: true })
        })])
      },
    }
  }
}

const disposeProvider = (ctx) => ctx.effects.get(PROVIDER_EFFECT)()
const exited = (child) => child.exitCode !== null || child.signalCode !== null
async function stopAll(children) {
  for (const child of children) {
    if (!exited(child)) { child.kill('SIGKILL'); await once(child, 'exit') }
  }
}

async function waitFor(predicate, label, capMs = 2000) {
  const deadline = Date.now() + capMs
  while (!predicate()) {
    if (Date.now() > deadline) throw new Error(`timeout waiting for: ${label}`)
    await new Promise((resolve) => setTimeout(resolve, 15))
  }
}

const AGY_EVENT = 'loader/volatile-update'

// --- schema defaults: 30 keys; agy/panel and switch keys are volatile --------

{
  const defaults = Config({})
  assert.equal(Object.keys(defaults).length, 30, 'Config exposes 30 keys')
  assert.deepEqual(defaults.agentSwitches.get(), {})
  assert.equal(defaults.roundCapGrace.get(), 7)
  assert.equal(typeof defaults.showInSidebar.get, 'function', 'showInSidebar is volatile')
  assert.equal(defaults.showInSidebar.get(), true, 'showInSidebar defaults true')
  assert.equal(defaults.hidePresetsEntry.get(), false)
  assert.equal(defaults.widgetMaxRows.get(), 3, 'the dock row cap defaults to three')
  assert.equal(defaults.agyEnabled.get(), false, 'master switch defaults false')
  assert.equal(defaults.agyBackground.get(), true)
  assert.equal(defaults.agyThinking.get(), '')
  assert.equal(defaults.agyBackgroundTimeoutMs.get(), 3600000)
  assert.equal(defaults.agyModel.get(), '')
  assert.equal(defaults.agyPermission.get(), 'reject')
  assert.equal(defaults.agyTimeoutMs.get(), 600000)
  assert.equal(defaults.agyHandshakeTimeoutMs.get(), 20000)
  assert.equal(defaults.agyMaxConcurrent.get(), 1)
  assert.equal(defaults.hideAgyEntry.get(), false)
  assert.equal(typeof defaults.ptcEnabled.get, 'function', 'ptcEnabled switch is volatile')
  assert.equal(defaults.ptcEnabled.get(), false, 'ptcEnabled defaults false')
  assert.equal(typeof defaults.agyEnabled.get, 'function', 'master switch is volatile')
  console.log('PASS Config: 30 keys; agy/panel and switch keys are volatile with the specified defaults')
}

// --- switch off at apply: provider constructed, NOT registered ---------------

{
  const ctx = mockCtx()
  apply(ctx, config())
  assert.equal(ctx.providers.has('registry-acp'), false, 'no registration while disabled')
  // The unload duty is unconditional; its disposer is a safe no-op.
  await disposeProvider(ctx)
  assert.equal(ctx.providers.has('registry-acp'), false)
  console.log('PASS switch off: provider constructed but not registered; unload disposer no-op')
}

// --- switch on at apply: one instance, registered synchronously through sync -

{
  const ctx = mockCtx()
  apply(ctx, config({ agyEnabled: true }))
  const provider = ctx.providers.get('registry-acp')
  assert.equal(provider?.name, 'registry-acp', 'registration went through syncAgyProvider at apply')
  for (const key of ['agentOptions', 'agentPreset', 'depthLimit']) {
    assert.equal(provider.capabilities[key], false, `one-shot provider advertises no ${key}`)
  }
  assert.equal(provider.inheritsParentContext, false)
  await disposeProvider(ctx)
  assert.equal(ctx.providers.has('registry-acp'), false, 'unload unregisters the idle provider')
  await stopAll(ctx._children)
  console.log('PASS switch on: one instance registered at apply + unregister on unload')
}

// --- hot toggle via the volatile-update event (single event source) ----------

{
  const ctx = mockCtx()
  const cfg = config()
  apply(ctx, cfg)
  assert.equal(ctx.providers.has('registry-acp'), false)
  const initialTool = ctx.registeredTools.get('use_agent')
  assert.ok(initialTool, 'use_agent is registered while agy is disabled')
  assert.equal(Object.hasOwn(initialTool.parameters.properties, 'agyModel'), false, 'agyModel hidden while disabled')
  assert.equal(Object.hasOwn(initialTool.parameters.properties, 'agyThinking'), false, 'agyThinking hidden while disabled')
  // A payload that does not name agyEnabled never triggers a sync.
  cfg.agyEnabled = true
  assert.equal(await ctx.fire(AGY_EVENT, ['ptcEnabled']), 1, 'listener registered on the plugin apply ctx')
  assert.equal(ctx.providers.has('registry-acp'), false, 'non-agy payload ignored')
  // Flat path array shape (registered — the T0a payload shape is the loader's).
  await ctx.fire(AGY_EVENT, ['agyEnabled'])
  await waitFor(() => ctx.providers.has('registry-acp'), 'hot enable registers')
  await waitFor(() => {
    const props = ctx.registeredTools.get('use_agent')?.parameters?.properties
    return props !== undefined && Object.hasOwn(props, 'agyModel') && Object.hasOwn(props, 'agyThinking')
  }, 'hot enable exposes agyModel and agyThinking')
  // Nested path-array shape.
  cfg.agyEnabled = false
  await ctx.fire(AGY_EVENT, [['agyEnabled']])
  await waitFor(() => !ctx.providers.has('registry-acp'), 'hot disable unregisters')
  await waitFor(() => {
    const props = ctx.registeredTools.get('use_agent')?.parameters?.properties
    return props !== undefined && !Object.hasOwn(props, 'agyModel') && !Object.hasOwn(props, 'agyThinking')
  }, 'hot disable hides agyModel and agyThinking')
  console.log('PASS hot toggle: volatile-update event registers/unregisters and swaps agy params; other keys ignored')
}

// --- settings-page disable with a run in flight: delayed unregister ----------

{
  const ctx = mockCtx()
  const cfg = config({ agyEnabled: true })
  apply(ctx, cfg)
  const provider = ctx.providers.get('registry-acp')
  const run = await provider.start(makeRequest())
  assert.equal(provider.active, 1, 'run in flight')
  cfg.agyEnabled = false
  await ctx.fire(AGY_EVENT, [['agyEnabled']])
  await waitFor(() => provider.active === 1 && ctx.providers.has('registry-acp'), 'roster hidden, provider kept')
  assert.equal(ctx.providers.has('registry-acp'), true, 'in-flight run defers the unregister')
  // The run settles (aborted by dispose) → provider idle → onIdle resumes the
  // sync → the LIVE value (still false) unregisters.
  await run.dispose()
  await waitFor(() => !ctx.providers.has('registry-acp'), 'idle-triggered unregister')
  assert.equal(provider.active, 0)
  await stopAll(ctx._children)
  console.log('PASS delayed unregister: roster hidden immediately, unregister after idle')
}

// --- generation: re-enable while a run is in flight keeps the provider -------

{
  const ctx = mockCtx()
  const cfg = config({ agyEnabled: true })
  apply(ctx, cfg)
  const provider = ctx.providers.get('registry-acp')
  const run = await provider.start(makeRequest())
  // off → pending unregister; on → the pending state is dropped (off→on, 9.2).
  cfg.agyEnabled = false
  await ctx.fire(AGY_EVENT, [['agyEnabled']])
  assert.equal(ctx.providers.has('registry-acp'), true)
  cfg.agyEnabled = true
  await ctx.fire(AGY_EVENT, [['agyEnabled']])
  // Idle fires while enabled: the live value (true) keeps the provider.
  await run.dispose()
  await new Promise((resolve) => setTimeout(resolve, 80))
  assert.equal(ctx.providers.has('registry-acp'), true, 're-enable wins over the armed delayed unregister')
  // off again, now idle → unregisters.
  cfg.agyEnabled = false
  await ctx.fire(AGY_EVENT, [['agyEnabled']])
  await waitFor(() => !ctx.providers.has('registry-acp'), 'final off unregisters')
  await stopAll(ctx._children)
  console.log('PASS generation: re-enable while in flight never unregisters the live provider')
}

// --- unload cancels in-flight runs (§3.4 unload semantics) --------------------

{
  const ctx = mockCtx()
  const cfg = config({ agyEnabled: true })
  apply(ctx, cfg)
  const provider = ctx.providers.get('registry-acp')
  const run = await provider.start(makeRequest())
  let settled = false
  run.result.then(() => { settled = true }, () => { settled = true })
  const started = Date.now()
  await disposeProvider(ctx)
  const elapsed = Date.now() - started
  assert.equal(ctx.providers.has('registry-acp'), false, 'unload unregisters the provider')
  assert.equal(provider.active, 0, 'the in-flight run was cancelled and released')
  assert.equal(settled, true, 'the cancelled run settles (aborted, result header)')
  assert.ok(elapsed < 9000, `bounded by the 9s grace (${elapsed}ms)`)
  assert.ok(ctx.warnings.some((line) => /unload cancelled 1 in-flight agy run/.test(line)), 'warn states the cancelled count')
  await stopAll(ctx._children)
  console.log(`PASS unload cancel: in-flight run aborted in ${elapsed}ms, warn carries the count`)
}

// --- abandoned reconciliation (§3.4): stragglers count, settle decrements -----

{
  assert.equal(abandonedAgyRunCount(), 0, 'starts clean')
  const children = []
  const provider = new AgyAcpProvider({
    command: 'agy', args: ['acp'],
    spawn: fakeSpawnHarness('hang', children),
    log: { log: () => {}, warn: () => {} },
  })
  // Drive the real path: a hang run against the fake agent, then a bounded
  // cancel window of 0ms — the run cannot have settled, so it is abandoned.
  const run = await provider.start(makeRequest())
  const stats = await provider.cancelInFlight(0)
  assert.equal(stats.abandoned, 1, 'the straggler is counted abandoned')
  assert.equal(stats.cancelled, 0)
  assert.equal(abandonedAgyRunCount(), 1, 'process-level abandoned counter incremented')
  // A fresh provider (the remount) is over cap while the straggler lives.
  await assert.rejects(provider.start(makeRequest()), (error) => error.code === 'ACP_BUSY', 'mount reconciliation: over cap')
  // The straggler's result settles → the counter decrements (§3.4).
  await run.dispose()
  await waitFor(() => abandonedAgyRunCount() === 0, 'abandoned decremented on settle')
  await stopAll(children)
  console.log('PASS abandoned reconciliation: counter up on straggler, down on settle, cap enforced on remount')
}

// --- duplicate name: foreign twin warned, never replaced ----------------------

{
  const twin = { name: 'registry-acp', marker: 'twin' }
  const warnings = []
  const ctx = mockCtx({ names: ['spawn', 'registry-acp'], warnings })
  ctx.providers.set('registry-acp', twin)
  assert.doesNotThrow(() => apply(ctx, config({ agyEnabled: true })))
  assert.equal(ctx.providers.get('registry-acp'), twin, 'the existing provider is untouched')
  assert.equal(warnings.length, 1)
  assert.match(warnings[0], /already taken/)
  console.log('PASS duplicate name: warning only, no DUPLICATE_PROVIDER, no self-collision')
}

// --- re-registration after unload does not throw DUPLICATE_PROVIDER ----------

{
  const ctx = mockCtx()
  apply(ctx, config({ agyEnabled: true }))
  await disposeProvider(ctx)
  let second
  assert.doesNotThrow(() => {
    apply(ctx, config({ agyEnabled: true }))
    second = ctx.providers.get('registry-acp')
  })
  assert.equal(second?.name, 'registry-acp', 're-registration succeeds')
  await disposeProvider(ctx)
  console.log('PASS re-registration: no DUPLICATE_PROVIDER after plugin unload')
}

// Unload every mock fiber, as cordis does, so poll timers cannot outlive the test.
for (const dispose of createdDisposers) dispose()
rmSync(DIR, { recursive: true, force: true })
console.log('\nAll provider-lifecycle assertions passed.')
