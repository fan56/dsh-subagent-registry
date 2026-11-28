// acp/run lifecycle and contract tests. Run: node test/acp-run.test.mjs
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { PassThrough } from 'node:stream'
import { fileURLToPath } from 'node:url'
import { EMPTY_MODEL_OPTIONS_HINT, startAgyRun, timeoutPlan } from '../src/acp/run.ts'
import { ACP_CODES, AGY_THINKING_INVALID_MESSAGE, acpErrorText } from '../src/acp/errors.ts'
import { parseAgyResultHeader } from '../src/acp/result-header.ts'

const FAKE = fileURLToPath(new URL('./fixtures/fake-acp-agent.mjs', import.meta.url))
const CWD = process.cwd()

function requestWith(text = 'do the task') {
  const controller = new AbortController()
  return {
    request: {
      prompt: [{ type: 'text', text }],
      parent: { id: 'top-agent', session: { header: {} } },
      cwd: CWD,
      signal: controller.signal,
    },
    controller,
  }
}

/** Spawn the fake agent behind a seam-shaped SubprocessHandle. */
function makeSpec(scenario, opts = {}) {
  const logs = opts.logs ?? []
  const seen = opts.seen ?? []
  const sent = []
  const spawnSpecs = []
  const children = []
  const spec = {
    cwd: CWD,
    background: opts.background,
    handshakeTimeoutMs: opts.handshakeTimeoutMs ?? 3000,
    agyTimeoutMs: opts.agyTimeoutMs,
    agyBackgroundTimeoutMs: opts.agyBackgroundTimeoutMs,
    timeoutMs: opts.timeoutMs ?? 3000,
    eofGraceMs: 120,
    graceMs: 120,
    permission: opts.permission,
    model: opts.model,
    thinking: opts.thinking,
    log: (line) => logs.push(line),
    warn: (line) => logs.push(`WARN ${line}`),
    spawn: (spawnSpec) => {
      spawnSpecs.push(spawnSpec)
      if (opts.spawnError) throw opts.spawnError
      const child = spawn(process.execPath, [FAKE, scenario], { stdio: ['pipe', 'pipe', 'pipe'], cwd: spawnSpec.cwd })
      children.push(child)
      child.stdin.on('error', () => {}) // ePipe: the child closes its stdin
      const stdin = new PassThrough()
      stdin.on('data', (chunk) => {
        child.stdin.write(chunk)
        for (const line of chunk.toString().split('\n')) {
          if (line === '') continue
          try { sent.push(JSON.parse(line)) } catch { /* non-JSON seam traffic */ }
        }
        if (opts.injectToolOnPrompt && chunk.toString().includes('session/prompt')) {
          stdout.write(JSON.stringify({
            jsonrpc: '2.0', method: 'session/update',
            params: {
              sessionId: 'fake-session-1',
              update: { sessionUpdate: 'tool_call', name: 'edit', title: 'edit a.ts' },
            },
          }) + '\n')
          stdout.write(JSON.stringify({
            jsonrpc: '2.0', method: 'session/update',
            params: {
              sessionId: 'fake-session-1',
              update: { sessionUpdate: 'tool_call_update', title: 'bash ls' },
            },
          }) + '\n')
        }
        if (opts.injectToolCount && chunk.toString().includes('session/prompt')) {
          for (let index = 0; index < opts.injectToolCount; index++) {
            stdout.write(JSON.stringify({
              jsonrpc: '2.0', method: 'session/update',
              params: {
                sessionId: 'fake-session-1',
                update: { sessionUpdate: 'tool_call', name: 'edit', title: `edit ${index}.ts` },
              },
            }) + '\n')
          }
        }
      })
      stdin.on('end', () => child.stdin.end())
      const stdout = new PassThrough()
      let pending = ''
      child.stdout.on('data', (chunk) => {
        pending += chunk.toString()
        let index
        while ((index = pending.indexOf('\n')) >= 0) {
          let line = pending.slice(0, index)
          pending = pending.slice(index + 1)
          seen.push(line)
          if (opts.transformLine) line = opts.transformLine(line)
          if (line !== '') stdout.write(line + '\n')
        }
      })
      const stderr = new PassThrough()
      if (opts.stderrText) stderr.write('A'.repeat(8192) + opts.stderrText)
      child.on('close', () => { stdout.end(); stderr.end() })
      const done = opts.spawnReject
        ? Promise.reject(opts.spawnReject)
        : once(child, 'close').then(([exitCode, signal]) => ({ exitCode, signal }))
      const handle = {
        stdin,
        stdout,
        stderr,
        control: undefined,
        collected: {},
        done,
        terminate: () => { child.kill('SIGKILL'); opts.terminated = true },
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
      return handle
    },
  }
  return { spec, deps: { log: spec.log, warn: spec.warn }, logs, seen, sent, spawnSpecs, children, flags: opts }
}

const echoOf = (result) => {
  const text = result.output.filter((b) => b.type === 'text').map((b) => b.text).join('')
  return JSON.parse(text.slice(text.indexOf('ECHO {') + 5))
}
const headerOf = (result) => {
  const header = parseAgyResultHeader(result.output[0].text)
  assert.ok(header, 'first output block is a result header')
  return header
}
const exited = (child) => child.exitCode !== null || child.signalCode !== null
async function finish(...runs) {
  for (const run of runs) await Promise.allSettled([run.dispose(), run.result])
}
async function stopAll(children) {
  for (const child of children) {
    if (!exited(child)) { child.kill('SIGKILL'); await once(child, 'exit') }
  }
}

// 1. Main path: spawn envelope, three request shapes, source header, exit proof.
{
  const { request } = requestWith()
  const h = makeSpec('ok', { transformLine: (line) => line.includes('"sessionId":"fake-session-1"')
    ? line.replace('"models":[]', '"models":[{"modelId":"fake-model-1"}]') : line })
  const run = await startAgyRun(request, h.spec, h.deps)
  const result = await run.result
  assert.equal(result.stopReason, 'completed')
  assert.match(result.output[0].text, /^\[agy · fake-model-1 · [\d.]+s · default · 42 tokens · 0 tool calls\]$/, 'session model in source header')
  assert.deepEqual(headerOf(result), {
    model: 'fake-model-1', elapsedSeconds: headerOf(result).elapsedSeconds,
    thinking: 'default', tokens: 42, toolCalls: 0,
  })
  assert.deepEqual(parseAgyResultHeader('[agy · legacy-model · 2.5s]'), {
    model: 'legacy-model', elapsedSeconds: 2.5, thinking: null, tokens: null, toolCalls: null,
  }, 'legacy three-segment headers remain readable')
  assert.deepEqual(h.spawnSpecs[0].argv, ['agy', 'acp'])
  assert.equal(h.spawnSpecs[0].cwd, CWD)
  assert.deepEqual(h.spawnSpecs[0].stdio, { stdin: 'pipe', stdout: 'pipe', stderr: 'pipe' })
  assert.equal(h.spawnSpecs[0].signal, request.signal)
  const echo = echoOf(result)
  assert.deepEqual(echo.initialize, { protocolVersion: 1, clientCapabilities: {} })
  assert.deepEqual(echo['session/new'], { cwd: CWD, mcpServers: [] })
  assert.deepEqual(echo['session/prompt'], {
    sessionId: 'fake-session-1', prompt: [{ type: 'text', text: 'do the task' }],
  })
  assert.ok(h.logs.some((line) => line.includes('result → process exit')), 'exit timing logged')
  assert.ok(exited(h.children[0]), 'result only arrives after the child exits')
  assert.equal(await run.dispose(), undefined)
  assert.equal(await run.dispose(), undefined, 'dispose idempotent')
  console.log('PASS ok: exact wire shapes, source header, exit-before-result, idempotent dispose')
}

// 2. Permission three states: default reject, allow, reject-only.
{
  for (const [scenario, permission, expected] of [
    ['perm', undefined, 'cancelled'],
    ['perm', 'allow', 'allow-once'],
    ['perm-reject-only', 'allow', 'cancelled'],
  ]) {
    const { request } = requestWith()
    const h = makeSpec(scenario, { permission })
    const run = await startAgyRun(request, h.spec, h.deps)
    const result = await run.result
    assert.equal(result.stopReason, 'completed', `${scenario}: completed`)
    const echo = echoOf(result)
    assert.equal(echo.permissionChoice, expected, `${scenario}: decision`)
    assert.equal(echo.permissionReply?.outcome, expected === 'cancelled' ? 'cancelled' : 'selected')
    await finish(run)
  }
  console.log('PASS permission: default reject, allow selects first allow, reject-only cancels')
}

// 3. Stop reasons: refusal / quota text classification.
{
  const refusal = requestWith()
  const rh = makeSpec('refusal')
  const rrun = await startAgyRun(refusal.request, rh.spec, rh.deps)
  const rresult = await rrun.result
  assert.equal(rresult.stopReason, 'refusal')
  assert.match(rresult.diagnostic, new RegExp(`\\[${ACP_CODES.AGENT_ERROR}\\]`))
  await finish(rrun)

  const quota = requestWith()
  const qh = makeSpec('quota')
  const qrun = await startAgyRun(quota.request, qh.spec, qh.deps)
  const qresult = await qrun.result
  assert.equal(qresult.stopReason, 'error')
  assert.match(qresult.diagnostic, new RegExp(`\\[${ACP_CODES.QUOTA_EXHAUSTED}\\]`))
  assert.match(qresult.output.map((b) => b.text).join(''), /quota exceeded/, 'partial output retained')
  await finish(qrun)
  console.log('PASS stop reasons: refusal->AGENT_ERROR, quota hint->QUOTA_EXHAUSTED')
}

// 4. Early exits: handshake crash, post-handshake exit, mid-prompt crash, EPIPE.
{
  const handshake = requestWith()
  const hh = makeSpec('exit-during-handshake')
  await assert.rejects(startAgyRun(handshake.request, hh.spec, hh.deps), (e) => e.code === ACP_CODES.EARLY_EXIT)
  assert.ok(hh.children.every(exited), 'handshake exit cleans the process')

  for (const scenario of ['early-exit', 'crash-mid-prompt', 'ePipe']) {
    const { request } = requestWith()
    const h = makeSpec(scenario)
    const run = await startAgyRun(request, h.spec, h.deps)
    const result = await run.result
    assert.equal(result.stopReason, 'error', `${scenario}: error stop reason`)
    assert.match(result.diagnostic, new RegExp(`\\[${ACP_CODES.EARLY_EXIT}\\]`), `${scenario}: early exit code`)
    const header = headerOf(result)
    assert.equal(header.model, 'agy')
    assert.equal(header.thinking, 'default')
    assert.equal(header.tokens, null, 'no prompt answer means no token segment')
    assert.equal(header.toolCalls, 0)
    await finish(run)
  }
  console.log('PASS early exits: handshake / post-handshake / crash / EPIPE settle through result')
}

// 5. Two timeouts, with partial output on the task timeout.
{
  assert.deepEqual(timeoutPlan({
    background: true, handshakeTimeoutMs: 20_000, agyBackgroundTimeoutMs: 2_000, agyTimeoutMs: 600_000,
  }), {
    taskTimeoutMs: 2_000,
    handshakeRequestTimeoutMs: 25_000,
    promptRequestTimeoutMs: 3_000,
    connectionTimeoutMs: 25_000,
  }, 'a short background deadline never shortens the handshake transport timer')
  assert.deepEqual(timeoutPlan({
    background: false, handshakeTimeoutMs: 20_000, agyTimeoutMs: 600_000, agyBackgroundTimeoutMs: 2_000,
  }), {
    taskTimeoutMs: 600_000,
    handshakeRequestTimeoutMs: 25_000,
    promptRequestTimeoutMs: 601_000,
    connectionTimeoutMs: 601_000,
  }, 'foreground uses agyTimeoutMs and the connection default is the larger request timer')

  const handshake = requestWith()
  const hh = makeSpec('hang', {
    background: true,
    handshakeTimeoutMs: 20_000,
    agyBackgroundTimeoutMs: 2_000,
    // The fixture answers session/new; drop it so the handshake actually hangs.
    transformLine: (line) => line.includes('"result":{"sessionId"') ? '' : line,
  })
  // Scale every delay by the same factor so relative ordering is preserved:
  // 2s -> 20ms, 20s -> 200ms, 25s -> 250ms. A regression that arms the 2s
  // background deadline (or the 3s default) as the handshake timer would then
  // fire before the 20s host deadline and fail this probe. Record the original
  // delays too, so a miswired timer is caught even if it happens to win the race.
  const originalSetTimeout = globalThis.setTimeout
  const delays = []
  globalThis.setTimeout = (callback, delay, ...args) => {
    delays.push(delay)
    const scaled = Math.round(delay / 100)
    return originalSetTimeout(callback, scaled > 0 ? scaled : 0, ...args)
  }
  try {
    await assert.rejects(startAgyRun(handshake.request, hh.spec, hh.deps), (e) => e.code === ACP_CODES.HANDSHAKE_TIMEOUT)
  } finally {
    globalThis.setTimeout = originalSetTimeout
  }
  assert.ok(delays.includes(20_000), 'the 20s host handshake deadline was armed')
  assert.ok(delays.includes(25_000), 'the 25s transport deadline was armed')
  assert.equal(delays.includes(2_000), false, 'the handshake must not use the 2s background deadline')
  assert.equal(delays.includes(3_000), false, 'the handshake must not use the 3s default task deadline')
  assert.equal(hh.spawnSpecs.length, 1, 'handshake timeout does not respawn')

  const task = requestWith()
  const th = makeSpec('slow', { timeoutMs: 100 })
  const run = await startAgyRun(task.request, th.spec, th.deps)
  const result = await run.result
  assert.equal(result.stopReason, 'error')
  assert.match(result.diagnostic, new RegExp(`\\[${ACP_CODES.TIMEOUT}\\]`))
  const header = headerOf(result)
  assert.equal(header.model, 'agy')
  assert.equal(header.thinking, 'default')
  assert.equal(header.tokens, null, 'timeout has no prompt answer')
  const text = result.output.map((b) => b.text).join('')
  assert.match(text, /slow-1/, 'text received before the deadline survives')
  assert.doesNotMatch(text, /slow-2/, 'text after the deadline is not waited for')
  await finish(run)
  console.log('PASS timeouts: plan invariants, handshake beats transport, task timeout keeps headed partial output')
}

// 6. Pre-publication code mapping: ENOENT / EACCES / no seam / bad cwd / pre-aborted.
{
  const enoent = requestWith()
  const e1 = makeSpec('ok', { spawnError: Object.assign(new Error('missing'), { code: 'ENOENT' }) })
  await assert.rejects(startAgyRun(enoent.request, e1.spec, e1.deps), (e) => e.code === ACP_CODES.NOT_INSTALLED)

  const eacces = requestWith()
  const e2 = makeSpec('ok', { spawnError: Object.assign(new Error('denied'), { code: 'EACCES' }) })
  await assert.rejects(startAgyRun(eacces.request, e2.spec, e2.deps), (e) => e.code === ACP_CODES.SPAWN_FAILED && /errno EACCES/.test(e.fact))

  const noSeam = requestWith()
  const e3 = makeSpec('ok')
  delete e3.spec.spawn
  await assert.rejects(startAgyRun(noSeam.request, e3.spec, e3.deps), (e) => e.code === ACP_CODES.NO_SUBPROCESS)

  const badCwd = requestWith()
  const e4 = makeSpec('ok')
  e4.spec.cwd = 'relative/path'
  await assert.rejects(startAgyRun(badCwd.request, e4.spec, e4.deps), (e) => e.code === ACP_CODES.BAD_CWD)

  const pre = requestWith()
  pre.controller.abort()
  const e5 = makeSpec('ok')
  await assert.rejects(startAgyRun(pre.request, e5.spec, e5.deps), (e) => e.code === ACP_CODES.ABORTED)
  assert.equal(e5.spawnSpecs.length, 0, 'pre-aborted request does not spawn')
  console.log('PASS codes: NOT_INSTALLED / SPAWN_FAILED / NO_SUBPROCESS / BAD_CWD / ABORTED before publication')
}

// 7. Auth handshake and protocol break.
{
  const auth = requestWith()
  const ah = makeSpec('auth')
  await assert.rejects(startAgyRun(auth.request, ah.spec, ah.deps), (e) => e.code === ACP_CODES.AUTH_REQUIRED)
  assert.ok(ah.children.every(exited))

  const garbage = requestWith()
  const gh = makeSpec('garbage')
  const grun = await startAgyRun(garbage.request, gh.spec, gh.deps)
  const gresult = await grun.result
  assert.equal(gresult.stopReason, 'error')
  assert.match(gresult.diagnostic, new RegExp(`\\[${ACP_CODES.PROTOCOL}\\]`))
  await finish(grun)
  console.log('PASS auth / protocol: auth rejects at handshake, garbage settles as ACP_PROTOCOL')
}

// 8. Tool trace goes into `output`, never into the diagnostic.
{
  const { request } = requestWith()
  const h = makeSpec('refusal', { injectToolOnPrompt: true })
  const run = await startAgyRun(request, h.spec, h.deps)
  const result = await run.result
  const trace = result.output.filter((b) => b.type === 'text').at(-1).text
  assert.match(trace, /Tools agy called before the run ended: edit: edit a\.ts, bash ls/)
  assert.doesNotMatch(result.diagnostic, /edit a\.ts|bash ls/)
  assert.equal(headerOf(result).toolCalls, 1, 'tool_call_update does not increment the counter')
  await finish(run)

  const many = requestWith()
  const mh = makeSpec('refusal', { injectToolCount: 55 })
  const mrun = await startAgyRun(many.request, mh.spec, mh.deps)
  const mresult = await mrun.result
  assert.equal(headerOf(mresult).toolCalls, 55, 'counter is independent of the 50-entry trace cap')
  const cappedTrace = mresult.output.filter((b) => b.type === 'text').at(-1).text
  assert.equal(cappedTrace.match(/edit \d+\.ts/g).length, 50)
  assert.match(cappedTrace, /edit 49\.ts/)
  assert.doesNotMatch(cappedTrace, /edit 50\.ts/)
  await finish(mrun)

  const ok = requestWith()
  const oh = makeSpec('tool-calls')
  const orun = await startAgyRun(ok.request, oh.spec, oh.deps)
  const oresult = await orun.result
  assert.equal(oresult.stopReason, 'completed')
  assert.equal(headerOf(oresult).toolCalls, 2, 'success header counts fixture tool_call events')
  await finish(orun)
  console.log('PASS tool trace/count: trace stays capped, independent counter reaches success and failure headers')
}

// 8b. Prompt usage accepts totalTokens or total, but never hides an invalid primary value.
{
  for (const [scenario, expected] of [
    ['usage-total', 42],
    ['usage-invalid', null],
    ['usage-empty', null],
    ['usage-missing', null],
  ]) {
    const { request } = requestWith()
    const h = makeSpec(scenario)
    const run = await startAgyRun(request, h.spec, h.deps)
    const result = await run.result
    assert.equal(result.stopReason, 'completed', scenario)
    assert.equal(headerOf(result).tokens, expected, scenario)
    await finish(run)
  }

  const primary = requestWith()
  const ph = makeSpec('usage-total', {
    transformLine: (line) => {
      let msg
      try { msg = JSON.parse(line) } catch { return line }
      return msg.result && typeof msg.result.stopReason === 'string'
        ? JSON.stringify({ ...msg, result: { ...msg.result, usage: { totalTokens: 7, total: 42 } } })
        : line
    },
  })
  const prun = await startAgyRun(primary.request, ph.spec, ph.deps)
  assert.equal(headerOf(await prun.result).tokens, 7, 'totalTokens wins when both keys exist')
  await finish(prun)

  const invalid = requestWith()
  const ih = makeSpec('usage-invalid', {
    transformLine: (line) => {
      let msg
      try { msg = JSON.parse(line) } catch { return line }
      return msg.result && typeof msg.result.stopReason === 'string'
        ? JSON.stringify({ ...msg, result: { ...msg.result, usage: { totalTokens: 'bad', total: 42 } } })
        : line
    },
  })
  const irun = await startAgyRun(invalid.request, ih.spec, ih.deps)
  assert.equal(headerOf(await irun.result).tokens, null, 'invalid totalTokens does not fall back to total')
  await finish(irun)
  console.log('PASS usage: totalTokens/total, missing/empty/invalid, primary-key precedence')
}

// 9. stderr tail is log-only and bounded to 4 KB; remote message is log-only too.
{
  const { request } = requestWith()
  const h = makeSpec('refusal', { stderrText: 'SECRET_STDERR_MARKER' })
  const run = await startAgyRun(request, h.spec, h.deps)
  const result = await run.result
  await run.dispose()
  const logs = h.logs.join('\n')
  assert.match(logs, /SECRET_STDERR_MARKER/, 'stderr tail reaches the log')
  assert.doesNotMatch(result.diagnostic, /SECRET_STDERR_MARKER|AAAAAAAA/, 'stderr never enters diagnostic')
  const tailLine = h.logs.find((line) => line.includes('stderr tail:'))
  assert.ok(Buffer.byteLength(tailLine.slice(tailLine.indexOf('stderr tail:')), 'utf8') <= 4096 + 20)
  assert.ok(Buffer.byteLength(tailLine.split('SECRET_STDERR_MARKER')[0].split('stderr tail:')[1]) <= 4096)

  const huge = requestWith()
  const hs = makeSpec('auth', {
    transformLine: (line) => line.includes('-32000') ? line.replace('Authentication required', '中'.repeat(3000)) : line,
  })
  let rejected
  await assert.rejects(startAgyRun(huge.request, hs.spec, hs.deps), (e) => {
    rejected = e
    return e.code === ACP_CODES.AUTH_REQUIRED
  })
  assert.match(hs.logs.join('\n'), /中/, 'handshake remote message reaches the log (SF1)')
  assert.ok(!String(rejected.fact).includes('中'), 'remote message is absent from the thrown diagnostic fact')
  assert.ok(!rejected.message.includes('中'), 'remote message is absent from the error title')
  await stopAll(hs.children)
  console.log('PASS log-only: stderr tail and remote message logged, never enter diagnostics')
}

// 10. Diagnostic byte budget and UTF-8 safety on a huge multibyte RPC message.
{
  const { request } = requestWith()
  const h = makeSpec('refusal', {
    transformLine: (line) => {
      let msg
      try { msg = JSON.parse(line) } catch { return line }
      return msg.result && typeof msg.result.stopReason === 'string'
        ? JSON.stringify({ jsonrpc: '2.0', id: msg.id, error: { code: -32099, message: '中'.repeat(3000) } })
        : line
    },
  })
  const run = await startAgyRun(request, h.spec, h.deps)
  const result = await run.result
  assert.equal(result.stopReason, 'error')
  assert.ok(Buffer.byteLength(result.diagnostic, 'utf8') <= 4096, 'diagnostic fits the host budget')
  assert.doesNotMatch(result.diagnostic, /\uFFFD/, 'no broken multi-byte sequence')
  assert.doesNotMatch(result.diagnostic, /中/, 'raw JSON-RPC message never enters a diagnostic')
  assert.match(result.diagnostic, new RegExp(`\\[${ACP_CODES.AGENT_ERROR}\\]`))
  await finish(run)
  console.log('PASS diagnostic: <=4096 bytes, no broken UTF-8, code stable')
}

// 11. Cancel after publication: process is really gone; result never rejects.
{
  const { request, controller } = requestWith()
  const h = makeSpec('hang')
  const run = await startAgyRun(request, h.spec, h.deps)
  await new Promise((resolve) => setTimeout(resolve, 40))
  controller.abort()
  const result = await run.result
  assert.equal(result.stopReason, 'aborted', 'cancel settles result')
  assert.equal(result.diagnostic, undefined, 'no diagnostic on cancel')
  const header = headerOf(result)
  assert.equal(header.model, 'agy')
  assert.equal(header.thinking, 'default')
  assert.equal(header.tokens, null, 'abort before a prompt answer omits tokens')
  await run.dispose()
  assert.ok(h.children.every(exited), 'cancel + dispose leaves no live child')
  assert.equal(h.flags.terminated, true, 'managed-range terminate was invoked')
  console.log('PASS cancel: result never rejects, no diagnostic, child exited')
}

// 12. Cancel during handshake: no second spawn and no leaked process.
{
  const { request, controller } = requestWith()
  const h = makeSpec('hang', {
    transformLine: (line) => line.includes('"result":{"sessionId"') ? '' : line,
  })
  const pending = startAgyRun(request, h.spec, h.deps)
  setTimeout(() => controller.abort(), 30)
  await assert.rejects(pending, (e) => e.code === ACP_CODES.ABORTED)
  assert.equal(h.spawnSpecs.length, 1)
  assert.ok(h.children.every(exited))
  console.log('PASS handshake cancel: rejects ACP_ABORTED, one spawn, child reaped')
}

// 13. T38: per-call model via session/set_config_option (success + 3 failures).
{
  // Success: exact request envelope, effective value in the source header.
  const ok = requestWith()
  const oh = makeSpec('model')
  oh.spec.model = 'claude-sonnet-5-5'
  const orun = await startAgyRun(ok.request, oh.spec, oh.deps)
  const oresult = await orun.result
  assert.equal(oresult.stopReason, 'completed')
  assert.match(oresult.output[0].text, /^\[agy · claude-sonnet-5-5 · [\d.]+s · default · 42 tokens · 0 tool calls\]$/, 'effective model in source header')
  assert.deepEqual(echoOf(oresult)['session/set_config_option'], {
    sessionId: 'fake-session-1', configId: 'model', value: 'claude-sonnet-5-5',
  }, 'client → server request params verbatim')
  await finish(orun)

  // No model requested: no set_config_option, display falls back to agy.
  const none = requestWith()
  const nh = makeSpec('model')
  const nrun = await startAgyRun(none.request, nh.spec, nh.deps)
  const nresult = await nrun.result
  assert.match(nresult.output[0].text, /^\[agy · agy · [\d.]+s · default · 42 tokens · 0 tool calls\]$/)
  assert.equal(nh.seen.some((line) => line.includes('session/set_config_option')), false)
  await finish(nrun)

  // Value not in session/new.options: reject, list families, send nothing.
  const bad = requestWith()
  const bh = makeSpec('model')
  bh.spec.model = 'not-a-family'
  await assert.rejects(startAgyRun(bad.request, bh.spec, bh.deps), (e) => {
    assert.equal(e.code, ACP_CODES.AGENT_ERROR)
    assert.match(acpErrorText(e), /not an available model family/)
    assert.match(acpErrorText(e), /claude-sonnet-5-5/, 'available families listed')
    assert.doesNotMatch(acpErrorText(e), /SECRET_REMOTE_MODEL_MESSAGE/)
    return true
  })
  assert.equal(bh.seen.some((line) => line.includes('session/set_config_option')), false,
    'invalid value rejected before the request is sent')
  await stopAll(bh.children)

  // RPC error: only the remote code survives; the raw message stays in logs.
  const rp = requestWith()
  const rh = makeSpec('model-rpc-error')
  rh.spec.model = 'claude-sonnet-5-5'
  await assert.rejects(startAgyRun(rp.request, rh.spec, rh.deps), (e) => {
    assert.equal(e.code, ACP_CODES.AGENT_ERROR)
    assert.match(e.fact ?? '', /jsonrpc code -32602/, 'remote code kept')
    assert.doesNotMatch(acpErrorText(e), /SECRET_REMOTE_MODEL_MESSAGE/, 'remote message dropped')
    return true
  })
  assert.match(rh.logs.join('\n'), /SECRET_REMOTE_MODEL_MESSAGE/, 'remote message is log-only')
  await stopAll(rh.children)

  // currentValue mismatch: reject instead of showing a model agy did not apply.
  const mm = requestWith()
  const mh = makeSpec('model-mismatch')
  mh.spec.model = 'claude-sonnet-5-5'
  await assert.rejects(startAgyRun(mm.request, mh.spec, mh.deps), (e) => {
    assert.match(acpErrorText(e), /currentValue "gemini-4-neon" instead of "claude-sonnet-5-5"/)
    return true
  })
  await stopAll(mh.children)
  console.log('PASS model: exact params, success header, invalid/RPC-error/mismatch fail loud')
}

// 14. T40: real agy returns `options: []` — skip the local whitelist, let RPC decide.
{
  // Empty options + set_config_option success: still send the exact request.
  const ok = requestWith()
  const oh = makeSpec('model-empty-ok')
  oh.spec.model = 'claude-sonnet-5-5'
  const orun = await startAgyRun(ok.request, oh.spec, oh.deps)
  const oresult = await orun.result
  assert.equal(oresult.stopReason, 'completed')
  assert.match(oresult.output[0].text, /^\[agy · claude-sonnet-5-5 · [\d.]+s · default · 42 tokens · 0 tool calls\]$/, 'effective model in source header')
  assert.deepEqual(echoOf(oresult)['session/set_config_option'], {
    sessionId: 'fake-session-1', configId: 'model', value: 'claude-sonnet-5-5',
  }, 'empty options still sends set_config_option')
  await finish(orun)

  // Empty options + RPC error: fail loud with guidance; jsonrpc code kept,
  // remote message log-only.
  const rp = requestWith()
  const rh = makeSpec('model-empty-rpc-error')
  rh.spec.model = 'claude-sonnet-5-5'
  await assert.rejects(startAgyRun(rp.request, rh.spec, rh.deps), (e) => {
    assert.equal(e.code, ACP_CODES.AGENT_ERROR)
    assert.match(e.fact ?? '', /jsonrpc code -32602/, 'remote code kept')
    assert.match(acpErrorText(e), /请用 agy models 核对模型族名/, 'guidance present')
    assert.match(acpErrorText(e), /未返回可选列表/)
    assert.doesNotMatch(acpErrorText(e), /available: /, 'no empty available list')
    assert.doesNotMatch(acpErrorText(e), /SECRET_REMOTE_MODEL_MESSAGE/, 'remote message dropped')
    return true
  })
  assert.match(rh.logs.join('\n'), /SECRET_REMOTE_MODEL_MESSAGE/, 'remote message is log-only')
  assert.ok(EMPTY_MODEL_OPTIONS_HINT.includes('agy models'))
  await stopAll(rh.children)
  console.log('PASS model-empty: success path and RPC error with actionable guidance')
}

// 15. T40 bonus: real agy sends `{value,name}` options, not bare strings.
{
  const ok = requestWith()
  const oh = makeSpec('model-object')
  oh.spec.model = 'claude-sonnet-5-5'
  const orun = await startAgyRun(ok.request, oh.spec, oh.deps)
  const oresult = await orun.result
  assert.equal(oresult.stopReason, 'completed')
  assert.match(oresult.output[0].text, /^\[agy · claude-sonnet-5-5 · [\d.]+s · default · 42 tokens · 0 tool calls\]$/)
  await finish(orun)

  const bad = requestWith()
  const bh = makeSpec('model-object')
  bh.spec.model = 'not-a-family'
  await assert.rejects(startAgyRun(bad.request, bh.spec, bh.deps), (e) => {
    assert.match(acpErrorText(e), /not an available model family/)
    assert.match(acpErrorText(e), /claude-sonnet-5-5/, 'object options listed by value')
    return true
  })
  assert.equal(bh.seen.some((line) => line.includes('session/set_config_option')), false,
    'invalid family rejected before the request is sent')
  await stopAll(bh.children)
  console.log('PASS model-object: {value,name} options validate like bare strings')
}

// 16. Thinking is applied after model, re-reads model-specific options, and fails loud.
{
  const ok = requestWith()
  const oh = makeSpec('thinking-object-options', {
    model: 'claude-sonnet-5-5',
    thinking: 'xhigh',
    transformLine: (line) => {
      let msg
      try { msg = JSON.parse(line) } catch { return line }
      const options = msg.result?.configOptions
      if (!Array.isArray(options)) return line
      const thought = options.find((item) => item.id === 'thought_level')
      if (thought === undefined) return line
      delete thought.currentValue
      return JSON.stringify(msg)
    },
  })
  const orun = await startAgyRun(ok.request, oh.spec, oh.deps)
  const oresult = await orun.result
  assert.equal(oresult.stopReason, 'completed')
  assert.deepEqual(oh.sent.filter((msg) => msg.id !== undefined).map((msg) => msg.method), [
    'initialize', 'session/new', 'session/set_config_option', 'session/set_config_option', 'session/prompt',
  ], 'thinking is set inside the handshake, after model and before prompt')
  assert.deepEqual(oh.sent.filter((msg) => msg.method === 'session/set_config_option').map((msg) => msg.params), [
    { sessionId: 'fake-session-1', configId: 'model', value: 'claude-sonnet-5-5' },
    { sessionId: 'fake-session-1', configId: 'thought_level', value: 'xhigh' },
  ])
  assert.deepEqual(headerOf(oresult), {
    model: 'claude-sonnet-5-5', elapsedSeconds: headerOf(oresult).elapsedSeconds,
    thinking: 'xhigh', tokens: 42, toolCalls: 0,
  }, 'missing currentValue falls back to the requested thinking value')
  assert.ok(oh.logs.some((line) => line.includes('model response omitted thought_level options')),
    'missing model-response entry falls back to session/new options with a log')
  await finish(orun)

  const empty = requestWith()
  const eh = makeSpec('thinking-empty-options', { thinking: 'high' })
  const erun = await startAgyRun(empty.request, eh.spec, eh.deps)
  const eresult = await erun.result
  assert.equal(eresult.stopReason, 'completed')
  assert.equal(headerOf(eresult).thinking, 'high')
  assert.ok(eh.sent.some((msg) => msg.method === 'session/set_config_option' && msg.params.configId === 'thought_level'),
    'empty options still sends the RPC')
  await finish(erun)

  const missing = requestWith()
  const missingh = makeSpec('thinking-object-options', {
    thinking: 'high',
    transformLine: (line) => {
      let msg
      try { msg = JSON.parse(line) } catch { return line }
      if (!msg.result?.sessionId) return line
      return JSON.stringify({
        ...msg,
        result: {
          ...msg.result,
          configOptions: msg.result.configOptions.filter((item) => item.id !== 'thought_level'),
        },
      })
    },
  })
  const mrun = await startAgyRun(missing.request, missingh.spec, missingh.deps)
  assert.equal((await mrun.result).stopReason, 'completed')
  assert.ok(missingh.sent.some((msg) => msg.method === 'session/set_config_option' && msg.params.configId === 'thought_level'),
    'missing options still sends the RPC')
  await finish(mrun)

  const refused = requestWith()
  const fh = makeSpec('thinking-object-options', {
    model: 'claude-sonnet-5-5',
    thinking: 'high',
    transformLine: (line) => {
      let msg
      try { msg = JSON.parse(line) } catch { return line }
      return msg.result && typeof msg.result.stopReason === 'string'
        ? JSON.stringify({ ...msg, result: { ...msg.result, stopReason: 'refusal' } })
        : line
    },
  })
  const frun = await startAgyRun(refused.request, fh.spec, fh.deps)
  const fresult = await frun.result
  assert.equal(fresult.stopReason, 'refusal')
  const failureHeader = headerOf(fresult)
  assert.equal(failureHeader.model, 'claude-sonnet-5-5')
  assert.equal(failureHeader.thinking, 'high')
  assert.equal(failureHeader.tokens, 42, 'non-completed prompt answer still carries usage')
  await finish(frun)

  const invalid = requestWith()
  const ih = makeSpec('thinking-object-options', { thinking: 'extreme' })
  await assert.rejects(startAgyRun(invalid.request, ih.spec, ih.deps), (error) => {
    assert.equal(error.code, ACP_CODES.AGENT_ERROR)
    assert.match(acpErrorText(error), new RegExp(AGY_THINKING_INVALID_MESSAGE))
    return true
  })
  assert.equal(ih.spawnSpecs.length, 0, 'execution-layer enum validation happens before spawn')

  const unavailable = requestWith()
  const uh = makeSpec('thinking-object-options', {
    thinking: 'high',
    transformLine: (line) => {
      let msg
      try { msg = JSON.parse(line) } catch { return line }
      if (!msg.result?.sessionId) return line
      const thought = msg.result.configOptions.find((item) => item.id === 'thought_level')
      thought.options = ['low', 'medium']
      return JSON.stringify(msg)
    },
  })
  await assert.rejects(startAgyRun(unavailable.request, uh.spec, uh.deps), (error) => {
    assert.match(acpErrorText(error), /not an available thinking level/)
    assert.match(acpErrorText(error), /available: low, medium/)
    return true
  })
  assert.equal(uh.sent.some((msg) => msg.method === 'session/set_config_option' && msg.params.configId === 'thought_level'), false,
    'non-empty options reject locally without a thinking RPC')
  await stopAll(uh.children)

  const rpc = requestWith()
  const rh = makeSpec('thinking-rpc-error', { thinking: 'high' })
  await assert.rejects(startAgyRun(rpc.request, rh.spec, rh.deps), (error) => {
    assert.equal(error.code, ACP_CODES.AGENT_ERROR)
    assert.match(error.fact ?? '', /jsonrpc code -32602/)
    assert.match(acpErrorText(error), /agy models/)
    assert.doesNotMatch(acpErrorText(error), /SECRET_REMOTE_THINKING_MESSAGE/)
    return true
  })
  assert.match(rh.logs.join('\n'), /SECRET_REMOTE_THINKING_MESSAGE/, 'remote thinking message is log-only')
  await stopAll(rh.children)

  const mismatch = requestWith()
  const mh = makeSpec('thinking-mismatch', { thinking: 'high' })
  await assert.rejects(startAgyRun(mismatch.request, mh.spec, mh.deps), (error) => {
    assert.match(acpErrorText(error), /currentValue "low" instead of "high"/)
    return true
  })
  await stopAll(mh.children)

  const modelSpecific = requestWith()
  const sh = makeSpec('thinking-object-options', {
    model: 'claude-sonnet-5-5',
    thinking: 'high',
    transformLine: (line) => {
      let msg
      try { msg = JSON.parse(line) } catch { return line }
      const options = msg.result?.configOptions
      if (!Array.isArray(options) || !options.some((item) => item.id === 'model')) return line
      return JSON.stringify({
        ...msg,
        result: { ...msg.result, configOptions: [...options, { id: 'thought_level', options: ['low'] }] },
      })
    },
  })
  await assert.rejects(startAgyRun(modelSpecific.request, sh.spec, sh.deps), (error) => {
    assert.match(acpErrorText(error), /available: low/)
    return true
  })
  assert.equal(sh.sent.some((msg) => msg.method === 'session/set_config_option' && msg.params.configId === 'thought_level'), false,
    'model response thought_level options take precedence over session/new')
  assert.equal(sh.logs.some((line) => line.includes('omitted thought_level options')), false)
  await stopAll(sh.children)
  console.log('PASS thinking: order, object/empty options, model re-read, enum/local/RPC/mismatch failures')
}

// 16b. H2: a non-config failure during the thought_level RPC keeps its own code.
{
  // The fixture answers the thinking RPC with a -32602 rejection; rewriting it
  // to -32000 makes the transport classify the same failure as auth. That
  // error must surface as ACP_AUTH_REQUIRED, not as the "rejected thinking"
  // config guidance (which would tell the model to pick another tier).
  const auth = requestWith()
  const ah = makeSpec('thinking-rpc-error', {
    thinking: 'high',
    transformLine: (line) => line.includes('-32602') ? line.replace('-32602', '-32000') : line,
  })
  await assert.rejects(startAgyRun(auth.request, ah.spec, ah.deps), (error) => {
    assert.equal(error.code, ACP_CODES.AUTH_REQUIRED, 'auth during thought_level setup is not relabeled a config error')
    assert.doesNotMatch(acpErrorText(error), /rejected thinking/, 'no misleading tier guidance')
    return true
  })
  await stopAll(ah.children)
  console.log('PASS thinking H2: non-config failure (auth) in set_config_option keeps ACP_AUTH_REQUIRED')
}

// 16c. M2.2: thinking '' (the schema default) is unset, like model ''.
{
  const { request } = requestWith()
  const h = makeSpec('ok', { thinking: '' })
  const run = await startAgyRun(request, h.spec, h.deps)
  const result = await run.result
  assert.equal(result.stopReason, 'completed')
  assert.equal(h.sent.some((msg) => msg.method === 'session/set_config_option' && msg.params.configId === 'thought_level'), false,
    'empty thinking sends no thought_level RPC')
  assert.equal(headerOf(result).thinking, 'default')
  await finish(run)
  console.log('PASS thinking empty string: treated as unset, header shows default')
}

// 16d. M2.1: the background deadline defaults to 60 minutes; the foreground stays at 10.
{
  assert.equal(timeoutPlan({ background: true }).taskTimeoutMs, 3_600_000, 'background default is 60 minutes')
  assert.equal(timeoutPlan({ background: false }).taskTimeoutMs, 600_000, 'foreground default is 10 minutes')
  assert.equal(timeoutPlan({}).taskTimeoutMs, 600_000, 'no background flag is foreground')
  assert.equal(timeoutPlan({ background: true, timeoutMs: 1_500 }).taskTimeoutMs, 1_500,
    'the legacy timeoutMs still wins over the background default')
  assert.equal(timeoutPlan({ background: true, agyBackgroundTimeoutMs: 45_000 }).taskTimeoutMs, 45_000,
    'an explicit background deadline is kept')
  console.log('PASS timeout defaults: background 60min, foreground 10min, explicit and legacy values preserved')
}

// 16e. L1.2: spec.model '' renders the 'agy' fallback in the header, never an empty segment.
{
  const { request } = requestWith()
  const h = makeSpec('ok', { model: '' })
  const run = await startAgyRun(request, h.spec, h.deps)
  const result = await run.result
  assert.equal(result.stopReason, 'completed')
  assert.equal(headerOf(result).model, 'agy', 'empty model string falls back to agy')
  await finish(run)
  console.log('PASS empty model: header shows the agy fallback')
}

console.log('ALL acp-run tests passed')
