// registry-acp provider contract: capacity, top-level guard, lifecycle.
// Run: pnpm build && node test/acp-provider.test.mjs
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { PassThrough } from 'node:stream'
import { fileURLToPath } from 'node:url'
import { AgyAcpProvider } from '../src/acp/provider.ts'
import { ACP_CODES } from '../src/acp/errors.ts'
import { NESTED_DELEGATION_ERROR_CODE, recordRegistryChild, releaseRegistryChild } from '../src/caller-guard.ts'

const FAKE = fileURLToPath(new URL('./fixtures/fake-acp-agent.mjs', import.meta.url))
const CWD = process.cwd()

function makeRequest(parent = { id: 'top-agent', session: { header: {} } }) {
  const controller = new AbortController()
  return {
    controller,
    request: {
      prompt: [{ type: 'text', text: 'do the task' }],
      parent,
      cwd: CWD,
      signal: controller.signal,
    },
  }
}

function makeProvider(opts = {}) {
  const state = { spawns: [], children: [], terminated: false }
  const provider = new AgyAcpProvider({
    maxConcurrent: opts.maxConcurrent,
    handshakeTimeoutMs: 1500,
    agyTimeoutMs: opts.agyTimeoutMs,
    agyBackgroundTimeoutMs: opts.agyBackgroundTimeoutMs,
    timeoutMs: 1500,
    eofGraceMs: 100,
    graceMs: 100,
    model: opts.model,
    thinking: opts.thinking,
    log: { log: () => {}, warn: () => {} },
    spawn: (spec) => {
      state.spawns.push(spec)
      const child = spawn(process.execPath, [FAKE, opts.scenario ?? 'ok'], {
        stdio: ['pipe', 'pipe', 'pipe'], cwd: spec.cwd,
      })
      state.children.push(child)
      child.stdin.on('error', () => {})
      const stdout = new PassThrough()
      let pending = ''
      child.stdout.on('data', (chunk) => {
        pending += chunk.toString()
        let index
        while ((index = pending.indexOf('\n')) >= 0) {
          let line = pending.slice(0, index)
          pending = pending.slice(index + 1)
          if (opts.transformLine) line = opts.transformLine(line)
          if (line !== '') stdout.write(line + '\n')
        }
      })
      child.on('close', () => stdout.end())
      const stdin = new PassThrough()
      stdin.on('data', (chunk) => child.stdin.write(chunk))
      stdin.on('end', () => child.stdin.end())
      return {
        stdin, stdout, stderr: child.stderr, control: undefined, collected: {},
        done: once(child, 'close').then(([code, signal]) => ({ exitCode: code, signal })),
        terminate: () => { state.terminated = true; child.kill('SIGKILL') },
        waitForExit: async (signal) => {
          if (child.exitCode !== null || child.signalCode !== null) return true
          const exited = once(child, 'exit').then(() => true)
          if (signal === undefined) return exited
          const aborted = new Promise((resolve) => {
            if (signal.aborted) resolve(false)
            else signal.addEventListener('abort', () => resolve(false), { once: true })
          })
          return Promise.race([exited, aborted])
        },
      }
    },
  })
  return { provider, state }
}

const exited = (child) => child.exitCode !== null || child.signalCode !== null
async function stopAll(children) {
  for (const child of children) {
    if (!exited(child)) { child.kill('SIGKILL'); await once(child, 'exit') }
  }
}

// 1. Contract surface: no start capabilities, no continuation method, fixed name.
{
  const { provider } = makeProvider()
  assert.equal(provider.name, 'registry-acp')
  assert.deepEqual({ ...provider.capabilities }, {
    agentOptions: false, agentPreset: false, outputSchema: false, depthLimit: false,
  })
  assert.equal(provider.inheritsParentContext, false)
  assert.equal(provider.prepareContinuable, undefined)
  assert.equal(provider.active, 0)
  console.log('PASS contract: name, capabilities all false, no prepareContinuable')
}

// 2. Capacity: over-cap calls reject ACP_BUSY before spawn; slot frees after dispose.
{
  const { provider, state } = makeProvider({ scenario: 'hang' })
  const first = makeRequest()
  const run = await provider.start(first.request)
  const busy = makeRequest()
  await assert.rejects(provider.start(busy.request), (error) => {
    assert.equal(error.code, ACP_CODES.BUSY)
    assert.match(error.message, /An agy task is already running/)
    return true
  })
  assert.equal(state.spawns.length, 1, 'ACP_BUSY does not spawn')
  assert.equal(provider.active, 1)
  await run.dispose()
  assert.equal(provider.active, 0, 'slot returns to zero after teardown')
  await stopAll(state.children)

  const third = makeRequest()
  const next = await provider.start(third.request)
  assert.equal(state.spawns.length, 2)
  await next.dispose()
  await stopAll(state.children)
  console.log('PASS capacity: ACP_BUSY rejects without spawn; counter returns to zero')
}

// 3. Per-dispatch background/thinking/timeouts override provider defaults.
{
  const { provider, state } = makeProvider({
    scenario: 'slow',
    thinking: 'high',
    agyTimeoutMs: 50,
    agyBackgroundTimeoutMs: 50,
  })
  const { request } = makeRequest()
  request.background = true
  request.thinking = 'low'
  request.agyBackgroundTimeoutMs = 1000
  const run = await provider.start(request)
  const result = await run.result
  const output = result.output.map((block) => block.text).join('')
  assert.equal(result.stopReason, 'completed', 'explicit background uses the per-dispatch background deadline')
  assert.match(output, /· low ·/, 'per-dispatch thinking overrides the configured tier')
  await run.dispose()
  assert.equal(provider.active, 0)
  await stopAll(state.children)

  const foreground = makeProvider({ scenario: 'slow', agyTimeoutMs: 1000, agyBackgroundTimeoutMs: 1000 })
  const foregroundRequest = makeRequest().request
  foregroundRequest.background = false
  foregroundRequest.agyTimeoutMs = 50
  const foregroundRun = await foreground.provider.start(foregroundRequest)
  const foregroundResult = await foregroundRun.result
  assert.equal(foregroundResult.stopReason, 'error')
  assert.match(String(foregroundResult.diagnostic), /ACP_TIMEOUT/, 'explicit foreground uses the per-dispatch foreground deadline')
  await foregroundRun.dispose()
  assert.equal(foreground.provider.active, 0)
  await stopAll(foreground.state.children)

  const legacy = makeProvider({ scenario: 'slow', agyBackgroundTimeoutMs: 50 })
  const legacyRun = await legacy.provider.start(makeRequest().request)
  const legacyResult = await legacyRun.result
  assert.equal(legacyResult.stopReason, 'completed', 'omitted background keeps the legacy foreground timeout fallback')
  await legacyRun.dispose()
  assert.equal(legacy.provider.active, 0)
  await stopAll(legacy.state.children)
  console.log('PASS dispatch spec: background, thinking and split timeouts reach startAgyRun; omissions keep legacy behavior')
}

// 4. Top-level guard reuses the registry check at provider edge.
{
  const { provider, state } = makeProvider()
  const nested = makeRequest({ id: 'child', session: { header: { parentSession: 'top' } } })
  await assert.rejects(provider.start(nested.request), (error) => error.code === NESTED_DELEGATION_ERROR_CODE)
  const unknown = makeRequest({})
  await assert.rejects(provider.start(unknown.request), (error) => error.code === NESTED_DELEGATION_ERROR_CODE)
  assert.equal(state.spawns.length, 0, 'guard runs before spawn')
  assert.equal(provider.active, 0, 'refused call does not consume a slot')
  console.log('PASS guard: nested and unverifiable callers rejected before spawn')

  recordRegistryChild('dsh-registry-child-1')
  const registryChild = makeRequest({ id: 'dsh-registry-child-1', session: { header: {} } })
  const guarded = makeProvider()
  await assert.rejects(guarded.provider.start(registryChild.request), (error) => error.code === NESTED_DELEGATION_ERROR_CODE)
  releaseRegistryChild('dsh-registry-child-1')
}

// 5. dispose is idempotent; result never rejects on a child crash.
{
  const { provider, state } = makeProvider({ scenario: 'crash-mid-prompt' })
  const { request } = makeRequest()
  const run = await provider.start(request)
  const result = await run.result
  assert.equal(result.stopReason, 'error')
  assert.match(result.output.map((b) => b.text).join(''), /partial before crash/)
  await run.dispose()
  await run.dispose()
  assert.equal(provider.active, 0)
  assert.ok(state.children.every(exited))
  console.log('PASS lifecycle: result resolves on crash; dispose idempotent')
}

// 6. Post-publication signal abort disposes the child by itself.
{
  const { provider, state } = makeProvider({ scenario: 'hang' })
  const { request, controller } = makeRequest()
  const run = await provider.start(request)
  await new Promise((resolve) => setTimeout(resolve, 40))
  controller.abort()
  const result = await run.result
  assert.equal(result.stopReason, 'aborted')
  assert.equal(result.diagnostic, undefined)
  await run.dispose()
  assert.ok(state.children.every(exited), 'abort disposes the real child')
  assert.equal(state.terminated, true)
  assert.equal(provider.active, 0)
  console.log('PASS abort: signal observed after startup, process exited, slot released')
}

// 7. Cancellation during handshake releases the capacity slot.
{
  const { provider, state } = makeProvider({
    scenario: 'hang',
    transformLine: (line) => line.includes('"result":{"sessionId"') ? '' : line,
  })
  const { request, controller } = makeRequest()
  const pending = provider.start(request)
  setTimeout(() => controller.abort(), 30)
  await assert.rejects(pending, (error) => error.code === ACP_CODES.ABORTED)
  assert.equal(state.spawns.length, 1)
  assert.equal(provider.active, 0, 'handshake cancel does not leak a slot')
  assert.ok(state.children.every(exited))
  await stopAll(state.children)
  console.log('PASS handshake cancel: one spawn, no leaked slot, child reaped')
}

// 8. A larger cap allows parallel runs; each slot is independent.
{
  const { provider, state } = makeProvider({ scenario: 'hang', maxConcurrent: 2 })
  const a = await provider.start(makeRequest().request)
  const b = await provider.start(makeRequest().request)
  assert.equal(provider.active, 2)
  await assert.rejects(provider.start(makeRequest().request), (error) => error.code === ACP_CODES.BUSY)
  await Promise.all([a.dispose(), b.dispose()])
  assert.equal(provider.active, 0)
  await stopAll(state.children)
  console.log('PASS parallel cap: independent slots, all released')
}

// 9. The in-flight count is tracked per parent Session, not just process-wide:
// the dock retires a finished row in one session while another session runs.
{
  const { provider, state } = makeProvider({ scenario: 'hang', maxConcurrent: 2 })
  const parentA = makeRequest({ id: 'parent-a', session: { header: {} } }).request
  const parentB = makeRequest({ id: 'parent-b', session: { header: {} } }).request
  const runA = await provider.start(parentA)
  assert.deepEqual([...provider.activeRunsByParent()], [['parent-a', 1]])
  const runB = await provider.start(parentB)
  assert.deepEqual(Object.fromEntries(provider.activeRunsByParent()), { 'parent-a': 1, 'parent-b': 1 })
  await runA.dispose()
  assert.deepEqual(Object.fromEntries(provider.activeRunsByParent()), { 'parent-b': 1 }, 'finishing A does not touch B')
  await runB.dispose()
  assert.equal(provider.activeRunsByParent().size, 0, 'zero entries are deleted, not kept at 0')
  await stopAll(state.children)
  console.log('PASS per-parent count: keyed by parent session id, zero deletes the key')
}

console.log('ALL acp-provider tests passed')
