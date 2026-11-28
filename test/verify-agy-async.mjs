// T0a+T0b verification harness (design v2 §7): real in-process host + fake ACP agent.
// T0a: V1 idle dispatch, V2 hang does not hold the parent turn, volatile-update probe.
// T0b: V3 catalog row + interrupt, V4a/V4b mid-turn cancel, V5 unload/remount
// baseline, V6/V6b host slot capacity, V7 task-timeout baseline.
// Run: node test/verify-agy-async.mjs — exit code 0 = all PASS, 1 = at least one FAIL.
import assert from 'node:assert/strict'
import { readFileSync, rmSync } from 'node:fs'
import { chmod, mkdir, mkdtemp, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Context } from '@deepseek-ai/cordis'
import Loader, { EntryGroup } from '@deepseek-ai/cordis-plugin-loader'
import AgentRegistry from '@deepseek-ai/dsh-agent'
import AgentLoop from '@deepseek-ai/dsh-agent-loop'
import LlmRuntime, { LlmAdapter, createUserMessage } from '@deepseek-ai/dsh-llm'
import SessionStore, { SessionId } from '@deepseek-ai/dsh-session'
import SessionProjectionRegistry from '@deepseek-ai/dsh-session-projection'
import SessionQueryEngine from '@deepseek-ai/dsh-session-query'
import SystemPrompt from '@deepseek-ai/dsh-system-prompt'
import ToolRuntime, { defineTool } from '@deepseek-ai/dsh-tools'
import FsLocal from '@deepseek-ai/dsh-fs-local'
import SubagentRuntime from '@deepseek-ai/dsh-subagent'
import * as Spawn from '@deepseek-ai/dsh-subagent-spawn-in-process'
import * as SubprocessLocal from '@deepseek-ai/dsh-subprocess-local'
import { scopeOf } from '@deepseek-ai/dsh-scope'
import SkillRegistry from '@deepseek-ai/dsh-skill'
import * as Registry from '../lib/index.js'

const results = []
const check = (name, fn) => {
  try {
    fn()
    results.push({ name, ok: true })
    console.log(`PASS  ${name}`)
  } catch (error) {
    results.push({ name, ok: false })
    console.log(`FAIL  ${name}\n      ${error instanceof Error ? error.message : String(error)}`)
  }
}
const checkAsync = async (name, fn) => {
  try {
    await fn()
    results.push({ name, ok: true })
    console.log(`PASS  ${name}`)
  } catch (error) {
    results.push({ name, ok: false })
    console.log(`FAIL  ${name}\n      ${error instanceof Error ? error.message : String(error)}`)
  }
}
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
const waitFor = async (predicate, capMs, label) => {
  const deadline = Date.now() + capMs
  while (Date.now() < deadline) {
    if (predicate()) return
    await sleep(25)
  }
  throw new Error(`timeout after ${capMs}ms waiting for ${label}`)
}

// T0b helpers: fake-agent OS process identity + host slot evidence.
const agyPidFile = label => join(root, `${label}.pid`)
const readPid = file => {
  try {
    const value = Number(readFileSync(file, 'utf8').trim())
    return Number.isFinite(value) && value > 0 ? value : undefined
  } catch {
    return undefined
  }
}
const pidAlive = pid => {
  if (pid === undefined) return false
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}
const waitForPidExit = async (pid, capMs) => {
  if (pid === undefined) throw new Error('no pid was captured for the fake agent')
  await waitFor(() => !pidAlive(pid), capMs, `fake agent pid ${pid} exit`)
}

class ScriptedAdapter extends LlmAdapter {
  /** Runs inside the parent turn's model call (V2 dispatch point). */
  onParentStream = null
  /** V6: parked on a gate so a spawn occupier child holds the host slot mid-turn. */
  childHold = null
  /** V1b: one tool call keeps the real parent turn open while agy settles. */
  pendingToolCall = null
  async resolveModel(provider, id) {
    return { provider, id, name: id, reasoning: { efforts: [{ id: 'high', name: 'High' }] } }
  }
  async *stream(options) {
    if (options.model !== 'parent') throw new Error(`unexpected child model call: ${options.model}`)
    if (this.childHold !== null) {
      this.childHold.entered = true
      await this.childHold.gate.promise
    }
    if (this.onParentStream) await this.onParentStream()
    if (this.pendingToolCall !== null) {
      const { id, name, args } = this.pendingToolCall
      this.pendingToolCall = null
      yield { type: 'block-start', index: 0, blockType: 'tool-call' }
      yield { type: 'tool-call-delta', index: 0, id, name, argumentsDelta: args }
      yield { type: 'block-end', index: 0, block: { type: 'tool-call', id, name, arguments: args } }
      yield { type: 'usage', usage: { inputTokens: 10, outputTokens: 4 } }
      yield { type: 'finish', reason: { kind: 'tool-calls' } }
      return
    }
    const text = 'settlement received'
    yield { type: 'block-start', index: 0, blockType: 'text' }
    yield { type: 'text-delta', index: 0, text }
    yield { type: 'block-end', index: 0, block: { type: 'text', text } }
    yield { type: 'usage', usage: { inputTokens: 10, outputTokens: 4 } }
    yield { type: 'finish', reason: { kind: 'stop' } }
  }
}

const root = await mkdtemp(join(tmpdir(), 'dsh-registry-agy-async-'))
// `agy` shim: forwards to the fake ACP agent; the scenario comes from
// FAKE_ACP_SCENARIO because the plugin spawns `agy acp` and the fixture would
// otherwise read argv[2] === 'acp'.
const shimDir = join(root, 'shim-bin')
await mkdir(shimDir)
const shim = join(shimDir, 'agy')
await writeFile(shim, `#!/bin/sh\nexec "${process.execPath}" "${join(import.meta.dirname, 'fixtures', 'fake-acp-agent.mjs')}"\n`)
await chmod(shim, 0o755)
process.env.PATH = `${shimDir}:${process.env.PATH}`
process.env.FAKE_ACP_SCENARIO = 'ok'

const ctx = new Context()
ctx.logger = console
const adapter = new ScriptedAdapter()
const parentLog = { settlements: [], events: [], assistantTexts: [], settlementTexts: [] }
ctx.on('session/event', (session, event) => {
  if (String(session.id) !== 'verify-agy-parent') return
  parentLog.events.push(event)
  const message = event?.message ?? event?.data?.message ?? event?.data ?? event
  const source = message?.source
  if (source?.kind === 'subagent-settled') {
    parentLog.settlements.push({ senderSessionId: source.senderSessionId, stopReason: source.stopReason, form: source.form })
    const content = message?.content
    const blocks = Array.isArray(content) ? content : typeof message === 'string' ? [{ type: 'text', text: message }] : []
    parentLog.settlementTexts.push(blocks.filter(block => block?.type === 'text' && typeof block.text === 'string').map(block => block.text).join('\n'))
  }
  if (event?.type === 'assistant/message') {
    const content = message?.content ?? (Array.isArray(message) ? message : [])
    const text = (Array.isArray(content) ? content : []).filter(block => block?.type === 'text').map(block => block.text).join('\n')
    parentLog.assistantTexts.push(text)
  }
})
let disposeError
try {
  await ctx.plugin(LlmRuntime)
  await ctx.plugin(SessionStore)
  await ctx.plugin(SessionProjectionRegistry)
  await ctx.plugin(SessionQueryEngine)
  await ctx.plugin(SystemPrompt)
  await ctx.plugin(FsLocal)
  await ctx.plugin((await import('@deepseek-ai/dsh-working-directory')).default)
  await ctx.plugin(ToolRuntime)
  await ctx.plugin(await import('@deepseek-ai/dsh-tool-executor-native'))
  await ctx.plugin(AgentRegistry)
  const JsonlPersistenceModule = await import('@deepseek-ai/dsh-session-persistence-jsonl')
  await ctx.plugin(JsonlPersistenceModule.default ?? JsonlPersistenceModule, { root: join(root, 'sessions') })
  await ctx.plugin(AgentLoop, { agents: [] })
  // T0b V6/V6b: the host capacity probe needs subagent.maxActiveSubagents = 1
  // (default 8) so a single in-flight child fills the whole slot pool.
  await ctx.plugin(SubagentRuntime, { maxActiveSubagents: 1 })
  await ctx.plugin(Spawn, { providerName: 'spawn' })
  // Without the subprocess seam the agy dispatch fails with ACP_NO_SUBPROCESS.
  await ctx.plugin(SubprocessLocal.default ?? SubprocessLocal)
  await ctx.plugin(SkillRegistry)
  ctx.llm.registerAdapter(['smoke'], adapter)
  await ctx.plugin(Loader)
  const parent = await ctx.agentLoop.create(SessionId('verify-agy-parent'), { provider: 'smoke', model: 'parent' })
  const scope = scopeOf(parent.ctx)
  const signal = new AbortController().signal

  // Mount the registry plugin through a real loader entry so the volatile
  // machinery (fiber.entry, resolveConfig, volatile refs) is live, exactly as
  // a settings-page write would see it.
  ctx.loader.builtins['dsh-subagent-registry-verify'] = Registry
  const group = new EntryGroup(ctx, ctx.loader)
  await group.create({
    id: 'dsh-subagent-registry-verify',
    name: 'cordis:dsh-subagent-registry-verify',
    config: { agentsDir: join(root, 'agents'), provider: 'spawn', agyEnabled: true },
  })
  const entry = ctx.loader.store['dsh-subagent-registry-verify']
  let entryRef = entry
  assert(entry, 'loader entry for the registry plugin exists')
  // Entry.init does not await the plugin fiber start; the registry-acp
  // provider registers through a fiber effect, so wait for it explicitly.
  await waitFor(() => ctx.subagents.getProvider?.('registry-acp') !== undefined, 10000, 'registry-acp provider registration')

  // `resolveExecutable('agy')` is async; the roster only gains the builtin
  // member after it settles. Wait for the roster refresh before dispatching.
  const useAgentDescription = () => ctx.tools.get('use_agent', scope)?.description ?? ''
  let rosterReady = true
  try {
    await waitFor(() => useAgentDescription().includes('agy'), 10000, 'agy in the use_agent roster')
  } catch {
    rosterReady = false
  }

  const dispatch = async (label, scenario) => {
    process.env.FAKE_ACP_SCENARIO = scenario
    return await ctx.subagents.startActivation({
      provider: 'registry-acp',
      label,
      prompt: [{ type: 'text', text: `verify ${label}` }],
      parent,
      signal,
      delivery: 'parent',
    })
  }

  // ---------------- V1: dispatch while the parent is idle ----------------
  const v1 = await dispatch('verify-ok', 'ok')
  let v1Result
  await checkAsync('V1 startActivation resolves after handshake (childId returned)', async () => {
    assert(v1?.childId, 'activation carries a childId')
    v1Result = await v1.result
    assert.equal(v1Result.stopReason, 'completed')
  })
  await checkAsync('V1 exactly one settlement user message with senderSessionId === childId', async () => {
    await waitFor(() => parentLog.settlements.length === 1, 10000, 'the settlement user message')
    await waitFor(
      () => parentLog.assistantTexts.some(text => text.includes('settlement received')),
      10000,
      'the parent wake turn (idle settlement goes through the queue)',
    )
    assert.equal(parentLog.settlements.length, 1, `settlement count ${parentLog.settlements.length}`)
    const settlement = parentLog.settlements[0]
    assert.equal(String(settlement.senderSessionId), String(v1.childId), 'senderSessionId matches the returned childId')
    assert.equal(settlement.stopReason, 'completed')
    await parent.whenIdle()
    assert.equal(parent.status, 'idle', 'the wake turn finished')
  })
  check('V1 idle dispatch logged the settlement as a queued parent user message', () => {
    const userMessages = parentLog.events.filter(event => event?.type === 'user/message')
    assert(userMessages.length >= 1, 'the settlement was logged as a parent user message')
    console.log(`      evidence: settlements=${JSON.stringify(parentLog.settlements)}; user/message events=${userMessages.length}`)
  })

  // ---------------- V1b: dispatch while the parent is busy (design §7 steer branch) ----------------
  // A real parent turn with a long tool stays open while the agy run settles;
  // the manager must deliver that settlement through steer, not the idle queue.
  const v1bGate = Promise.withResolvers()
  const removeLongTool = parent.ctx.tools.register(defineTool({
    name: 'verify_long_tool',
    description: 'Verification-only tool that parks until the probe releases it.',
    parameters: {},
    output: {
      schema: { type: 'object', additionalProperties: false, properties: { done: { type: 'boolean', required: true } } },
      render: () => [{ type: 'text', text: 'long tool done' }],
    },
    async execute() {
      await v1bGate.promise
      return { done: true }
    },
  }))
  let v1b
  adapter.pendingToolCall = { id: 'v1b-call-1', name: 'verify_long_tool', args: '{}' }
  adapter.onParentStream = async () => {
    adapter.onParentStream = null
    v1b = await dispatch('verify-v1b', 'ok')
  }
  const settlementsBeforeV1b = parentLog.settlements.length
  await checkAsync('V1b busy parent: settlement is steered into the open turn, exactly one with matching childId', async () => {
    parent.followup(createUserMessage({ content: [{ type: 'text', text: 'start the verify-v1b turn' }], source: { kind: 'user' } }))
    await waitFor(() => v1b !== undefined, 20000, 'the in-turn V1b dispatch')
    assert(v1b?.childId, 'the busy dispatch carries a childId')
    assert.notEqual(parent.status, 'idle', `parent status=${parent.status} (the long tool must hold the turn open)`)
    // The manager records the wake-up mode at delivery time (design §7's
    // manager.ts:1134 branch): mid-turn must be "steer", not the idle "queue".
    const deliveryOf = () => (globalThis.__PROBE__?.notifyDelivered ?? [])
      .find(entry => String(entry.child) === String(v1b.childId))
    await waitFor(() => deliveryOf() !== undefined, 20000, 'the steered settlement delivery')
    const delivery = deliveryOf()
    assert.equal(delivery.mode, 'steer', `delivery mode=${delivery.mode}`)
    assert.notEqual(parent.status, 'idle', 'the parent turn was still open when the settlement arrived')
    // Steer splices the notice into the open turn's inbox; let the long tool
    // finish so the next step consumes and logs that settlement user message.
    v1bGate.resolve()
    await waitFor(() => parentLog.settlements.length === settlementsBeforeV1b + 1, 20000, 'the steered settlement user message')
    const settlement = parentLog.settlements.at(-1)
    assert.equal(String(settlement.senderSessionId), String(v1b.childId), 'senderSessionId matches the returned childId')
    assert.equal(settlement.stopReason, 'completed')
    assert.equal(parentLog.settlements.length, settlementsBeforeV1b + 1, 'exactly one settlement for the busy dispatch')
    console.log(`      evidence: childId=${v1b.childId}; delivery mode=${delivery.mode}; settlement=${JSON.stringify(settlement)}`)
  })
  v1bGate.resolve()
  removeLongTool()
  await parent.whenIdle()
  await waitFor(() => ctx.subagents.getProvider('registry-acp')?.active === 0, 10000, 'the V1b run releasing its slot')

  // ---------------- V2: an in-flight hang run must not hold the turn ----------------
  let v2
  let v2HandshakeAt = 0
  adapter.onParentStream = async () => {
    v2 = await dispatch('verify-hang', 'hang')
    v2HandshakeAt = Date.now()
  }
  let v2IdleDelta = Number.POSITIVE_INFINITY
  await checkAsync('V2 parent turn ends within 1s of the hang dispatch returning', async () => {
    parent.followup(createUserMessage({ content: [{ type: 'text', text: 'start the verify-hang turn' }], source: { kind: 'user' } }))
    await parent.whenIdle()
    assert(v2HandshakeAt > 0, 'dispatch happened inside the turn (handshake completed)')
    v2IdleDelta = Date.now() - v2HandshakeAt
    assert(v2IdleDelta < 1000, `parent went idle ${v2IdleDelta}ms after the dispatch returned (criterion: <1000ms)`)
    const provider = ctx.subagents.getProvider('registry-acp')
    assert.equal(provider?.active, 1, 'the hang run is still in flight while the parent is idle')
    assert.equal(parentLog.settlements.length, settlementsBeforeV1b + 1, 'no settlement while the hang run is in flight')
  })
  adapter.onParentStream = null
  console.log(`      evidence: idle ${v2IdleDelta}ms after handshake; hang childId=${v2?.childId}`)

  // ---------------- volatile-update probe ----------------
  // The loader dispatches on a context derived from the plugin fiber
  // (`parent.extend({ fiber })`) filtered to `owner.fiber === fiber`, so the
  // listener must sit on the plugin fiber's root context — the same place the
  // production `syncAgyProvider` listener (design §3.4) will register.
  const volatileEvents = []
  entry.fiber.ctx.on('loader/volatile-update', paths => volatileEvents.push({ paths, at: Date.now() }))
  await checkAsync('volatile-update: flipping a volatile key (jevTimeoutMs) reaches the plugin root scope synchronously', async () => {
    const before = volatileEvents.length
    await entry.update({ config: { ...entry.options.config, jevTimeoutMs: 4711 } })
    assert.equal(volatileEvents.length, before + 1, 'the listener ran before entry.update resolved (synchronous dispatch)')
    const paths = volatileEvents.at(-1).paths
    assert.deepEqual(paths, [['jevTimeoutMs']], `paths=${JSON.stringify(paths)}`)
    console.log(`      evidence: loader/volatile-update paths=${JSON.stringify(volatileEvents.at(-1).paths)}`)
  })
  // The v0.25.1 baseline: `agyEnabled` is NOT volatile, so flipping it must go
  // through a remount (partial-dispose + re-apply) instead of the volatile
  // event. This documents the baseline T7b (volatile agyEnabled + sync) builds on.
  let agyEnabledFlip = { volatileEvent: false }
  const disposeCount = { count: 0 }
  ctx.on('loader/partial-dispose', () => { disposeCount.count += 1 })
  await checkAsync('agyEnabled flip (non-volatile baseline): no volatile-update, remount instead', async () => {
    const volatileBefore = volatileEvents.length
    const disposeBefore = disposeCount.count
    await entry.update({ config: { ...entry.options.config, agyEnabled: false } })
    agyEnabledFlip.volatileEvent = volatileEvents.length > volatileBefore
    assert.equal(agyEnabledFlip.volatileEvent, false, 'a non-volatile flip must not dispatch loader/volatile-update')
    assert(disposeCount.count > disposeBefore, 'the flip remounted the entry (loader/partial-dispose)')
    console.log('      evidence: agyEnabled=false went through a remount; the design (§2.1) makes it volatile in 0.26.0')
  })

  // ================= T0b: V3–V7 baseline probes (design v2 §7) =================
  // Slot accounting: this harness mounts SubagentRuntime with
  // maxActiveSubagents = 1, so every probe cleans up its in-flight run before
  // the next one starts. The T0a probes above left (a) agyEnabled = false from
  // the remount baseline and (b) the V2 hang still holding the only slot —
  // V3 prep reclaims both.
  const catalogRows = () => ctx.sessionProjections.snapshot(parent.session, ['subagentCatalog']).values.subagentCatalog ?? []

  // The fake agent reads FAKE_ACP_* at startup, so each dispatch sets the
  // scenario / pid file / knobs and restores the environment afterwards.
  const dispatchAgy = (label, scenario, options = {}) => {
    const pidFile = agyPidFile(label)
    try { rmSync(pidFile, { force: true }) } catch { /* fresh file */ }
    const previous = {
      FAKE_ACP_SCENARIO: process.env.FAKE_ACP_SCENARIO,
      FAKE_ACP_PID_FILE: process.env.FAKE_ACP_PID_FILE,
    }
    process.env.FAKE_ACP_SCENARIO = scenario
    process.env.FAKE_ACP_PID_FILE = pidFile
    const knobs = options.env ?? {}
    Object.assign(process.env, knobs)
    const promise = ctx.subagents.startActivation({
      provider: 'registry-acp',
      label,
      prompt: [{ type: 'text', text: `verify ${label}` }],
      parent,
      signal: options.signal ?? signal,
      delivery: 'parent',
    }).finally(() => {
      // Assigning undefined to process.env writes the literal string "undefined".
      for (const [key, value] of Object.entries(previous)) {
        if (value === undefined) delete process.env[key]
        else process.env[key] = value
      }
      for (const key of Object.keys(knobs)) delete process.env[key]
    })
    return { promise, pidFile }
  }

  const interruptAndSettle = async (childId, capMs = 15000) => {
    const before = parentLog.settlements.length
    const startedAt = Date.now()
    ctx.subagents.interruptByUser(childId)
    await waitFor(() => parentLog.settlements.length > before, capMs, 'the interrupted settlement user message')
    await waitFor(() => (ctx.subagents.getProvider('registry-acp')?.active ?? 0) === 0, capMs, 'provider.active back to 0')
    return { elapsedMs: Date.now() - startedAt, settlement: parentLog.settlements.at(-1) }
  }

  // ---------------- V3: external catalog row + user interrupt ----------------
  await checkAsync('V3 prep: re-enable agyEnabled (the remount baseline above left it off) and reclaim the slot held by the V2 hang', async () => {
    await entry.update({ config: { ...entry.options.config, agyEnabled: true } })
    await waitFor(() => ctx.subagents.getProvider('registry-acp') !== undefined, 15000, 'registry-acp provider re-registration')
    const before = parentLog.settlements.length
    ctx.subagents.interruptByUser(v2.childId)
    await waitFor(() => parentLog.settlements.length > before, 15000, 'the V2 hang interrupted settlement')
    assert.equal(parentLog.settlements.at(-1).stopReason, 'aborted', `the V2 hang settled ${parentLog.settlements.at(-1).stopReason}`)
    console.log('      evidence: V2 hang settled aborted; the next dispatch proves the host slot was released')
  })
  await parent.whenIdle()

  const v3 = await dispatchAgy('verify-v3', 'hang').promise
  const v3pid = readPid(agyPidFile('verify-v3'))
  await checkAsync('V3 catalog: the parent projection carries an external row for the dispatched id', async () => {
    await waitFor(
      () => catalogRows().some(row => String(row.id) === String(v3.childId) && row.mode === 'external'),
      10000,
      'the external catalog row',
    )
    const row = catalogRows().find(row => String(row.id) === String(v3.childId))
    assert.equal(row.label, 'verify-v3')
    console.log(`      evidence: catalog row=${JSON.stringify(row)}`)
  })
  await checkAsync('V3 stop: interruptByUser makes the fake agent exit within 9s, settles aborted, and drains provider.active', async () => {
    const startedAt = Date.now()
    ctx.subagents.interruptByUser(v3.childId)
    await waitForPidExit(v3pid, 9000)
    const exitMs = Date.now() - startedAt
    assert(exitMs < 9000, `the fake agent exited in ${exitMs}ms (criterion <9000ms)`)
    await waitFor(() => String(parentLog.settlements.at(-1)?.senderSessionId ?? '') === String(v3.childId), 10000, 'the aborted settlement')
    const settlement = parentLog.settlements.at(-1)
    assert.equal(settlement.stopReason, 'aborted', `stopReason=${settlement.stopReason}`)
    assert.equal(ctx.subagents.getProvider('registry-acp')?.active, 0, 'provider.active back to 0')
    console.log(`      evidence: pid ${v3pid} exited ${exitMs}ms after interruptByUser; stopReason=aborted; active=0`)
  })
  await parent.whenIdle()

  // ---------------- V4a: cancel the parent turn while a hang run is in flight ----------------
  // The dispatch carries its own AbortController as the caller signal — the
  // same seam a real use_agent tool call forwards. Cancelling the parent turn
  // (Esc) aborts that signal after publication; the manager forwards it only
  // during startup (T0-findings E), so the background run must survive.
  const v4a = { controller: new AbortController(), ready: false, dispatched: undefined }
  const v4aGate = Promise.withResolvers()
  adapter.onParentStream = async () => {
    v4a.dispatched = await dispatchAgy('verify-v4a', 'hang', { signal: v4a.controller.signal }).promise
    v4a.ready = true
    await v4aGate.promise
  }
  const settlementsBeforeV4a = parentLog.settlements.length
  await checkAsync('V4a setup: hang run published while the parent turn is still open', async () => {
    parent.followup(createUserMessage({ content: [{ type: 'text', text: 'start the verify-v4a turn' }], source: { kind: 'user' } }))
    await waitFor(() => v4a.ready, 20000, 'the V4a in-turn dispatch')
    assert.equal(ctx.subagents.getProvider('registry-acp')?.active, 1, 'the hang run is in flight')
    assert.notEqual(parent.status, 'idle', `parent status=${parent.status} (the turn must still be open)`)
  })
  await checkAsync('V4a cancel: parent turn cancel + caller-signal abort leave the background agy untouched', async () => {
    const dispatched = v4a.dispatched
    assert(dispatched, 'the in-turn dispatch resolved')
    parent.cancel({ kind: 'user' })
    v4a.controller.abort(new Error('simulated Esc'))
    v4aGate.resolve()
    adapter.onParentStream = null
    await sleep(2000)
    assert.equal(ctx.subagents.getProvider('registry-acp')?.active, 1, 'the background run survived the cancel')
    assert.equal(pidAlive(readPid(agyPidFile('verify-v4a'))), true, 'the fake agent process is still alive 2s after the cancel')
    assert.equal(parentLog.settlements.length, settlementsBeforeV4a, 'no settlement arrived after the cancel')
    await parent.whenIdle()
    console.log(`      evidence: pid alive 2s after cancel+caller abort; settlements unchanged; parent status=${parent.status}`)
  })
  await checkAsync('V4a cleanup: the untouched run is still interruptible and settles aborted', async () => {
    const outcome = await interruptAndSettle(v4a.dispatched.childId)
    assert.equal(outcome.settlement.stopReason, 'aborted', `stopReason=${outcome.settlement.stopReason}`)
    await waitForPidExit(readPid(agyPidFile('verify-v4a')), 12000)
    console.log(`      evidence: run settled aborted ${outcome.elapsedMs}ms after interrupt; process reaped`)
  })
  await parent.whenIdle()

  // ---------------- V4b: cancel during the handshake ----------------
  await checkAsync('V4b handshake cancel: a caller abort during startup rolls the start back (no catalog row, no settlement, no slot)', async () => {
    const controller = new AbortController()
    const settlementsBefore = parentLog.settlements.length
    const rowsBefore = catalogRows().length
    const dispatched = dispatchAgy('verify-v4b', 'ok', { signal: controller.signal, env: { FAKE_ACP_HANDSHAKE_DELAY_MS: '3000' } })
    const tracked = dispatched.promise.then(value => ({ ok: true, value }), error => ({ ok: false, error }))
    // Abort only once the fake agent has spawned (pid written at startup) and
    // its initialize answer is stuck in the 3s handshake delay — the caller
    // abort must then cancel the in-flight handshake and roll the start back.
    await waitFor(() => readPid(dispatched.pidFile) !== undefined, 5000, 'the handshake child spawn (pid capture)')
    controller.abort(new Error('simulated Esc during the handshake'))
    const outcome = await tracked
    assert.equal(outcome.ok, false, 'startActivation must reject when the caller aborts during the handshake')
    const error = outcome.error
    const code = error?.code ?? ''
    const message = error instanceof Error ? error.message : String(error)
    assert.match(`${code} ${message}`, /ACP_ABORTED|simulated Esc/, `unexpected startup failure: ${message}`)
    assert.equal(parentLog.settlements.length, settlementsBefore, 'no settlement for the rolled-back start')
    assert.equal(catalogRows().length, rowsBefore, 'no catalog row was written')
    assert.equal(ctx.subagents.getProvider('registry-acp')?.active, 0, 'no slot leaked by the rollback')
    const pid = readPid(dispatched.pidFile)
    await waitForPidExit(pid, 10000)
    console.log(`      evidence: start rejected (code=${code}); handshake child pid ${pid} reaped by the startup rollback`)
  })

  // ---------------- V5: unload + remount baseline ----------------
  const v5 = await dispatchAgy('verify-v5', 'hang').promise
  const v5pid = readPid(agyPidFile('verify-v5'))
  const oldProvider = ctx.subagents.getProvider('registry-acp')
  await checkAsync('V5 unload baseline: dispose waits ~9s for an idle that never comes, unregisters, and leaves the run running', async () => {
    const settlementsBefore = parentLog.settlements.length
    const startedAt = Date.now()
    // Start the fiber disposal first and keep the real in-flight promise: a
    // second dispose() call (group.remove makes one) returns undefined once
    // the effect wrapper has consumed its epoch, so capture before removing.
    const disposal = entryRef.fiber.dispose()
    group.remove('dsh-subagent-registry-verify')
    await disposal
    const unloadMs = Date.now() - startedAt
    assert(unloadMs >= 8000, `unload took ${unloadMs}ms (baseline expectation: ~9s waitForAgyIdle cap while a run is in flight)`)
    assert.equal(ctx.subagents.getProvider('registry-acp'), undefined, 'the provider is unregistered after unload')
    assert.equal(oldProvider.active, 1, 'unload neither cancelled nor settled the in-flight run (old provider counter still 1)')
    assert.equal(pidAlive(v5pid), true, 'the fake agent process keeps running after unload')
    assert.equal(parentLog.settlements.length, settlementsBefore, 'no settlement during or after unload')
    console.log(`      evidence: unload took ${unloadMs}ms; old provider active=1; pid ${v5pid} alive; no settlement`)
  })
  await checkAsync('V5 remount baseline: a fresh provider mounts with active=0 and no knowledge of the orphan run', async () => {
    const remountGroup = new EntryGroup(ctx, ctx.loader)
    await remountGroup.create({
      id: 'dsh-subagent-registry-verify',
      name: 'cordis:dsh-subagent-registry-verify',
      config: { agentsDir: join(root, 'agents'), provider: 'spawn', agyEnabled: true },
    })
    entryRef = ctx.loader.store['dsh-subagent-registry-verify']
    assert(entryRef, 'the remounted entry exists')
    await waitFor(() => {
      const provider = ctx.subagents.getProvider('registry-acp')
      return provider !== undefined && provider !== oldProvider
    }, 15000, 'the remounted registry-acp provider')
    await waitFor(() => useAgentDescription().includes('agy'), 15000, 'agy back in the roster after remount')
    assert.equal(ctx.subagents.getProvider('registry-acp').active, 0, 'the remounted provider starts with active=0')
    assert.equal(pidAlive(v5pid), true, 'the orphan run keeps running across the remount')
    console.log('      evidence: remounted provider active=0 while the orphan run is still live (mount-time reconciliation is T7b/T10 work)')
  })
  await checkAsync('V5 cleanup: interruptByUser still reaches the orphan run through the host manager', async () => {
    const outcome = await interruptAndSettle(v5.childId)
    assert.equal(outcome.settlement.stopReason, 'aborted', `stopReason=${outcome.settlement.stopReason}`)
    await waitForPidExit(v5pid, 12000)
    console.log(`      evidence: orphan run settled aborted ${outcome.elapsedMs}ms after interrupt; pid ${v5pid} exited`)
  })
  await parent.whenIdle()

  // ---------------- V6: host slot capacity, forward direction ----------------
  await checkAsync('V6 forward: with a spawn child occupying the only slot, the agy dispatch gets the host capacity error, not ACP_BUSY', async () => {
    assert.equal(ctx.subagents.getProvider('registry-acp')?.active, 0, 'no agy run in flight before the probe')
    const gate = Promise.withResolvers()
    const occupierHold = { gate, entered: false }
    adapter.childHold = occupierHold
    let occupier
    try {
      occupier = await ctx.subagents.startActivation({
        provider: 'spawn',
        label: 'verify-slot-occupier',
        prompt: [{ type: 'text', text: 'occupy the host slot' }],
        parent,
        signal,
        delivery: 'parent',
      })
      await waitFor(() => occupierHold.entered, 10000, 'the occupier child reaching its model stream (slot held mid-turn)')
      const rowsBefore = catalogRows().length
      const attempt = await dispatchAgy('verify-v6-agy', 'ok').promise.then(
        value => ({ ok: true, value }),
        error => ({ ok: false, error }),
      )
      assert.equal(attempt.ok, false, 'the agy dispatch must fail while the host slot is occupied')
      const error = attempt.error
      const code = error?.code ?? ''
      const message = error instanceof Error ? error.message : String(error)
      assert.equal(code, 'ACTIVATION_LIMIT_REACHED', `expected the host capacity error, got code=${code} message=${message.slice(0, 160)}`)
      assert.doesNotMatch(message, /ACP_BUSY/, 'the failure must not be the provider ACP_BUSY (that would mean provider.start was reached)')
      assert.equal(catalogRows().length, rowsBefore, 'the failed attempt wrote no catalog row')
      assert.equal(ctx.subagents.getProvider('registry-acp')?.active, 0, 'no agy run was started')
      console.log(`      evidence: dispatch rejected with code=${code}; message=${JSON.stringify(message.slice(0, 140))}`)
    } finally {
      adapter.childHold = null
      gate.resolve()
    }
    await occupier.result.then(() => undefined, () => undefined)
    await parent.whenIdle()
  })

  // ---------------- V6b: host slot capacity, reverse direction ----------------
  const v6b = await dispatchAgy('verify-v6b', 'hang').promise
  const v6bpid = readPid(agyPidFile('verify-v6b'))
  await checkAsync('V6b reverse: with the agy run in flight, a spawn dispatch gets the same host capacity error', async () => {
    assert.equal(ctx.subagents.getProvider('registry-acp')?.active, 1, 'the agy hang occupies the only slot')
    const rowsBefore = catalogRows().length
    const attempt = await ctx.subagents.startActivation({
      provider: 'spawn',
      label: 'verify-v6b-spawn',
      prompt: [{ type: 'text', text: 'should never start' }],
      parent,
      signal,
      delivery: 'parent',
    }).then(value => ({ ok: true, value }), error => ({ ok: false, error }))
    assert.equal(attempt.ok, false, 'the spawn dispatch must fail while the slot is occupied')
    const error = attempt.error
    const code = error?.code ?? ''
    const message = error instanceof Error ? error.message : String(error)
    assert.equal(code, 'ACTIVATION_LIMIT_REACHED', `expected the host capacity error, got code=${code} message=${message.slice(0, 160)}`)
    assert.doesNotMatch(message, /ACP_BUSY/)
    assert.equal(catalogRows().length, rowsBefore, 'no catalog row for the rejected spawn child')
    console.log(`      evidence: spawn rejected with code=${code}; message=${JSON.stringify(message.slice(0, 140))}`)
  })
  await checkAsync('V6b cleanup: interruptByUser settles the agy hang aborted and reaps the process', async () => {
    const outcome = await interruptAndSettle(v6b.childId)
    assert.equal(outcome.settlement.stopReason, 'aborted', `stopReason=${outcome.settlement.stopReason}`)
    await waitForPidExit(v6bpid, 12000)
    console.log(`      evidence: pid ${v6bpid} exited; stopReason=aborted`)
  })
  await parent.whenIdle()

  // ---------------- V7: task timeout baseline (foreground agyTimeoutMs key) ----------------
  // Baseline scope note: the §2.2 "failure output carries the result header"
  // behavior is T2 work — the baseline failureOutput() emits partial text and
  // tool trace only, so the header is recorded as absent here, not asserted.
  await checkAsync('V7 timeout baseline: slow scenario + agyTimeoutMs=2000 settles error with ACP_TIMEOUT, partial output, process exit', async () => {
    await entryRef.update({ config: { ...entryRef.options.config, agyTimeoutMs: 2000 } })
    const dispatched = await dispatchAgy('verify-v7', 'slow', { env: { FAKE_ACP_SLOW_MS: '5000' } }).promise
    const v7pid = readPid(agyPidFile('verify-v7'))
    const startedAt = Date.now()
    const result = await dispatched.result
    const settleMs = Date.now() - startedAt
    assert.equal(result.stopReason, 'error', `stopReason=${result.stopReason}`)
    const outputText = (result.output ?? []).filter(block => block?.type === 'text').map(block => block.text).join('\n')
    assert.match(outputText, /slow-1/, 'partial output missing from the error result')
    assert.match(String(result.diagnostic ?? ''), /ACP_TIMEOUT/, `diagnostic missing ACP_TIMEOUT: ${JSON.stringify(String(result.diagnostic ?? '').slice(0, 160))}`)
    await waitFor(() => String(parentLog.settlements.at(-1)?.senderSessionId ?? '') === String(dispatched.childId), 10000, 'the error settlement user message')
    const settlementText = parentLog.settlementTexts.at(-1) ?? ''
    assert.match(settlementText, /slow-1/, 'the settlement message carries the partial output')
    assert.match(settlementText, /ACP_TIMEOUT/, 'the settlement message carries the ACP_TIMEOUT diagnostic')
    await waitForPidExit(v7pid, 15000)
    const headerInBaseline = /\[agy ·/.test(settlementText)
    console.log(`      evidence: result settled error (task timer) then resolved ${settleMs}ms after handshake (the disposal's bounded exit wait joins the agent's natural exit); pid ${v7pid} exited; diagnostic=${JSON.stringify(String(result.diagnostic).slice(0, 110))}`)
    console.log(`      baseline note: result header in failure output=${headerInBaseline} (design §2.2 makes it unconditional; T2 delivers it)`)
  })
  await parent.whenIdle()

  if (!rosterReady) {
    console.log('WARN  roster readiness: "agy" never appeared in the use_agent roster description within 10s')
  }
  console.log(`      evidence: roster ready=${rosterReady}; use_agent description excerpt=${JSON.stringify(useAgentDescription().slice(0, 200))}`)
} catch (error) {
  disposeError = error
  console.log(`FATAL ${error instanceof Error ? error.stack : String(error)}`)
} finally {
  await ctx.fiber.dispose()
  assert(join(tmpdir(), 'dsh-registry-agy-async-'), 'tmp root invariant')
  await rm(root, { recursive: true, force: true })
}
const failed = results.filter(row => !row.ok).length
console.log(`\nverify-agy-async: ${results.length - failed}/${results.length} PASS${failed ? `, ${failed} FAIL` : ''}`)
if (disposeError) console.log('note: a fatal error aborted the remaining checks above')
process.exitCode = failed > 0 || disposeError ? 1 : 0
