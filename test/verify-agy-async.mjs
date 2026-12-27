// Post-implementation verification harness (design v2 §7, 0.26.0 behavior):
// real in-process host + fake ACP agent.
// Probes assert the SHIPPED behavior, not the v0.25.1 baseline:
// - V1/V1b/V2 go through the `use_agent` tool (T4: background dispatch default);
// - agyEnabled flips are volatile + hot-applied (T7b): loader/volatile-update,
//   no remount, provider register/unregister in place;
// - V5 unload cancels in-flight runs (§3.4): settlements aborted, abandoned
//   stragglers parked in the process-level counter and reconciled on settle;
// - V7 failure output carries the six-segment result header (T2);
// - V1b steer, V3 stop, V4a/V4b caller-signal scope and V6/V6b slot capacity
//   keep their original semantics with criteria re-checked against the new code.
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
import SessionStore from '@deepseek-ai/dsh-session-store'
import PersistedSessionData from '@deepseek-ai/dsh-session-data-persisted'
import { SessionId } from '@deepseek-ai/dsh-session'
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
import { abandonedAgyRunCount } from '../lib/acp/provider.js'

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
  await ctx.plugin(SessionStore); await ctx.plugin(PersistedSessionData)
  await ctx.plugin(SessionProjectionRegistry)
  await ctx.plugin(SessionQueryEngine)
  await ctx.plugin(SystemPrompt)
  await ctx.plugin(FsLocal)
  await ctx.plugin((await import('@deepseek-ai/dsh-working-directory')).default)
  await ctx.plugin(ToolRuntime)
  await ctx.plugin(await import('@deepseek-ai/dsh-tool-registry-native'))
  await ctx.plugin(AgentRegistry)
  const JsonlPersistenceModule = await import('@deepseek-ai/dsh-session-persistence-jsonl')
  await ctx.plugin(JsonlPersistenceModule.default ?? JsonlPersistenceModule, { root: join(root, 'sessions') })
  await ctx.plugin(AgentLoop)
  // T0b V6/V6b: the host capacity probe needs subagent.maxActiveSubagents = 1
  // (default 8) so a single in-flight child fills the whole slot pool.
  await ctx.plugin(SubagentRuntime, { maxActiveSubagents: 1 })
  await ctx.plugin(Spawn, { providerName: 'spawn' })
  // Without the subprocess seam the agy dispatch fails with ACP_NO_SUBPROCESS.
  await ctx.plugin(SubprocessLocal.default ?? SubprocessLocal)
  await ctx.plugin(SkillRegistry)
  ctx.llm.registerAdapter(['smoke'], adapter)
  await ctx.plugin(Loader)
  const parent = (await ctx.agents.create({ sessionId: SessionId('verify-agy-parent'), agentOptions: { provider: 'smoke', model: 'parent' } })).agent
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

  // End-to-end dispatch seam (T4): the `use_agent` tool with the built-in agy
  // member. agyBackground defaults to true, so the call returns an agent-start
  // payload right after the handshake and the result arrives as a settlement
  // notice. `extra` carries per-call params (agyThinking, background, ...).
  const useAgentTool = () => ctx.tools.get('use_agent', scope)
  const callUseAgent = (prompt, scenario, extra = {}) => {
    process.env.FAKE_ACP_SCENARIO = scenario
    return useAgentTool().execute({ agent: 'agy', prompt, ...extra }, { agent: parent, signal })
  }

  // ---------------- V1: dispatch through use_agent while the parent is idle ----------------
  let v1
  await checkAsync('V1 use_agent (background default): the tool returns agent-start with a subagent id after the handshake', async () => {
    // The builtin routing behind use_agent settles asynchronously
    // (resolveExecutable → roster refresh), so an immediate first call can be
    // refused before the member is routable; retry until the gate is live.
    const startAt = Date.now()
    for (;;) {
      try {
        v1 = await callUseAgent('verify-ok via use_agent (end-to-end, agyThinking=high)', 'ok', { agyThinking: 'high' })
        break
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        if (Date.now() - startAt > 10000 || !/built-in agy member|unknown agent "agy"/.test(message)) throw error
        await sleep(250)
      }
    }
    assert.equal(v1?.kind, 'agent-start', `kind=${v1?.kind}`)
    assert(v1?.subagentId, 'the start reply carries the subagent id')
    console.log(`      evidence: subagentId=${v1.subagentId}; guidance=${JSON.stringify(String(v1.output?.[0]?.text ?? '').slice(0, 120))}`)
  })
  await checkAsync('V1 exactly one settlement user message with senderSessionId === subagentId and stopReason completed', async () => {
    await waitFor(
      () => parentLog.settlements.some(row => String(row.senderSessionId) === String(v1.subagentId)),
      15000,
      'the settlement user message',
    )
    const matching = parentLog.settlements.filter(row => String(row.senderSessionId) === String(v1.subagentId))
    assert.equal(matching.length, 1, `settlement count for the child ${matching.length}`)
    assert.equal(matching[0].stopReason, 'completed')
    await waitFor(
      () => parentLog.assistantTexts.some(text => text.includes('settlement received')),
      15000,
      'the parent wake turn (idle settlement goes through the queue)',
    )
    await parent.whenIdle()
    assert.equal(parent.status, 'idle', 'the wake turn finished')
  })
  check('V1 idle dispatch logged the settlement as a queued parent user message', () => {
    const userMessages = parentLog.events.filter(event => event?.type === 'user/message')
    assert(userMessages.length >= 1, 'the settlement was logged as a parent user message')
    console.log(`      evidence: settlements=${JSON.stringify(parentLog.settlements)}; user/message events=${userMessages.length}`)
  })

  // ---------------- V1b: dispatch through use_agent while the parent is busy (design §7 steer branch) ----------------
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
    v1b = await callUseAgent('verify-v1b via use_agent mid-turn', 'ok')
  }
  const settlementsBeforeV1b = parentLog.settlements.length
  await checkAsync('V1b busy parent: settlement is steered into the open turn, exactly one with matching subagentId', async () => {
    parent.followup(createUserMessage({ content: [{ type: 'text', text: 'start the verify-v1b turn' }], source: { kind: 'user' } }))
    await waitFor(() => v1b !== undefined, 20000, 'the in-turn V1b use_agent call')
    assert.equal(v1b?.kind, 'agent-start', `kind=${v1b?.kind}`)
    assert(v1b?.subagentId, 'the busy dispatch carries a subagent id')
    assert.notEqual(parent.status, 'idle', `parent status=${parent.status} (the long tool must hold the turn open)`)
    // The manager records the wake-up mode at delivery time (design §7's
    // manager.ts:1134 branch): mid-turn must be "steer", not the idle "queue".
    const deliveryOf = () => (globalThis.__PROBE__?.notifyDelivered ?? [])
      .find(row => String(row.child) === String(v1b.subagentId))
    await waitFor(() => deliveryOf() !== undefined, 20000, 'the steered settlement delivery')
    const delivery = deliveryOf()
    assert.equal(delivery.mode, 'steer', `delivery mode=${delivery.mode}`)
    assert.notEqual(parent.status, 'idle', 'the parent turn was still open when the settlement arrived')
    // Steer splices the notice into the open turn's inbox; let the long tool
    // finish so the next step consumes and logs that settlement user message.
    v1bGate.resolve()
    await waitFor(() => parentLog.settlements.length === settlementsBeforeV1b + 1, 20000, 'the steered settlement user message')
    const settlement = parentLog.settlements.at(-1)
    assert.equal(String(settlement.senderSessionId), String(v1b.subagentId), 'senderSessionId matches the returned subagentId')
    assert.equal(settlement.stopReason, 'completed')
    assert.equal(parentLog.settlements.length, settlementsBeforeV1b + 1, 'exactly one settlement for the busy dispatch')
    console.log(`      evidence: subagentId=${v1b.subagentId}; delivery mode=${delivery.mode}; settlement=${JSON.stringify(settlement)}`)
  })
  v1bGate.resolve()
  removeLongTool()
  await parent.whenIdle()
  await waitFor(() => ctx.subagents.getProvider('registry-acp')?.active === 0, 10000, 'the V1b run releasing its slot')

  // ---------------- V2: an in-flight hang run (via use_agent) must not hold the turn ----------------
  let v2
  let v2HandshakeAt = 0
  adapter.onParentStream = async () => {
    v2 = await callUseAgent('verify-hang via use_agent (background default)', 'hang')
    v2HandshakeAt = Date.now()
  }
  let v2IdleDelta = Number.POSITIVE_INFINITY
  await checkAsync('V2 parent turn ends within 1s of the background use_agent call returning', async () => {
    parent.followup(createUserMessage({ content: [{ type: 'text', text: 'start the verify-hang turn' }], source: { kind: 'user' } }))
    await parent.whenIdle()
    assert(v2HandshakeAt > 0, 'the use_agent call happened inside the turn (handshake completed)')
    assert.equal(v2?.kind, 'agent-start', `kind=${v2?.kind} (T4: background is the agy default)`)
    v2IdleDelta = Date.now() - v2HandshakeAt
    assert(v2IdleDelta < 1000, `parent went idle ${v2IdleDelta}ms after the call returned (criterion: <1000ms)`)
    const provider = ctx.subagents.getProvider('registry-acp')
    assert.equal(provider?.active, 1, 'the hang run is still in flight while the parent is idle')
    assert.equal(parentLog.settlements.length, settlementsBeforeV1b + 1, 'no settlement while the hang run is in flight')
  })
  adapter.onParentStream = null
  console.log(`      evidence: idle ${v2IdleDelta}ms after handshake; hang subagentId=${v2?.subagentId}`)

  // ---------------- volatile-update probe ----------------
  // The loader dispatches on a context derived from the plugin fiber
  // (`parent.extend({ fiber })`) filtered to `owner.fiber === fiber`, so the
  // listener must sit on the plugin fiber's root context — the same place the
  // production `syncAgyProvider` listener (design §3.4) registers.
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

  // ================= T0b: V3–V7 probes (design v2 §7, post-implementation) =================
  // Slot accounting: this harness mounts SubagentRuntime with
  // maxActiveSubagents = 1, so every probe cleans up its in-flight run before
  // the next one starts. The probes above left the V2 hang holding the only
  // slot — V3 prep reclaims it.

  // ---------------- V3 prep: reclaim the slot held by the V2 hang ----------------
  await checkAsync('V3 prep: interrupt the V2 hang (aborted settlement) to free the only host slot', async () => {
    const before = parentLog.settlements.length
    ctx.subagents.interruptByUser(v2.subagentId)
    await waitFor(() => parentLog.settlements.length > before, 15000, 'the V2 hang interrupted settlement')
    assert.equal(parentLog.settlements.at(-1).stopReason, 'aborted', `the V2 hang settled ${parentLog.settlements.at(-1).stopReason}`)
    await waitFor(() => ctx.subagents.getProvider('registry-acp')?.active === 0, 15000, 'provider.active back to 0')
    console.log('      evidence: V2 hang settled aborted; the next dispatch proves the host slot was released')
  })
  await parent.whenIdle()

  // ---------------- agyEnabled flip: volatile + hot-applied (T7b), no remount ----------------
  const disposeCount = { count: 0 }
  ctx.on('loader/partial-dispose', () => { disposeCount.count += 1 })
  await checkAsync('agyEnabled flip (T7b hot effect): volatile-update arrives, no remount, provider toggles in place', async () => {
    const volatileBefore = volatileEvents.length
    const disposeBefore = disposeCount.count
    await entry.update({ config: { ...entry.options.config, agyEnabled: false } })
    assert.equal(volatileEvents.length, volatileBefore + 1, 'the flip dispatches loader/volatile-update (agyEnabled is volatile)')
    assert.deepEqual(volatileEvents.at(-1).paths, [['agyEnabled']], `paths=${JSON.stringify(volatileEvents.at(-1).paths)}`)
    assert.equal(disposeCount.count, disposeBefore, 'the flip must NOT remount the entry (no loader/partial-dispose)')
    await waitFor(() => ctx.subagents.getProvider('registry-acp') === undefined, 10000, 'the hot provider unregister')
    await entry.update({ config: { ...entry.options.config, agyEnabled: true } })
    assert.equal(disposeCount.count, disposeBefore, 're-enabling must not remount either')
    await waitFor(() => ctx.subagents.getProvider('registry-acp') !== undefined, 10000, 'the hot provider re-registration')
    console.log(`      evidence: flip false→unregister, true→register; partial-dispose count stayed ${disposeBefore}; volatile paths=${JSON.stringify(volatileEvents.at(-1).paths)}`)
  })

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
  await checkAsync('V3 stop: interruptByUser makes the fake agent exit promptly, settles aborted, and drains provider.active', async () => {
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

  // ---------------- V5a: unload cancels the in-flight run (design §3.4) ----------------
  const v5 = await dispatchAgy('verify-v5', 'hang').promise
  const v5pid = readPid(agyPidFile('verify-v5'))
  const oldProvider = ctx.subagents.getProvider('registry-acp')
  await checkAsync('V5 unload cancel: dispose cancels the in-flight run, settles aborted within the cancel window, no abandoned leak', async () => {
    const settlementsBefore = parentLog.settlements.length
    const startedAt = Date.now()
    const disposal = entryRef.fiber.dispose()
    group.remove('dsh-subagent-registry-verify')
    await disposal
    const unloadMs = Date.now() - startedAt
    assert(unloadMs < 9000, `unload took ${unloadMs}ms (new semantics: cancel + bounded wait, not ~9s for an idle that never comes)`)
    assert.equal(ctx.subagents.getProvider('registry-acp'), undefined, 'the provider is unregistered after unload')
    assert.equal(oldProvider.active, 0, 'the cancelled run drained the old provider counter')
    await waitFor(() => String(parentLog.settlements.at(-1)?.senderSessionId ?? '') === String(v5.childId), 9000, 'the aborted settlement')
    const settleMs = Date.now() - startedAt
    const settlement = parentLog.settlements.at(-1)
    assert.equal(settlement.stopReason, 'aborted', `stopReason=${settlement.stopReason}`)
    assert(settleMs < 9000, `settled ${settleMs}ms after unload start (dispose EOF grace ~6s + settle margin)`)
    await waitForPidExit(v5pid, 10000)
    assert.equal(parentLog.settlements.length, settlementsBefore + 1, 'exactly the cancelled run settled')
    assert.equal(abandonedAgyRunCount(), 0, 'no abandoned leak: the run settled within the cancel window')
    console.log(`      evidence: unload ${unloadMs}ms; aborted settlement after ${settleMs}ms; pid ${v5pid} exited; abandoned=${abandonedAgyRunCount()}`)
  })

  // ---------------- V5b: remount mounts a fresh provider ----------------
  await checkAsync('V5 remount: a fresh provider mounts with active=0 and empty in-flight state', async () => {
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
    console.log('      evidence: remounted provider active=0; roster refreshed')
  })
  await parent.whenIdle()

  // ---------------- V5c: abandoned straggler + concurrency reconciliation (§3.4) ----------------
  // The fixture settles or dies within ~6s of dispose (EOF grace), so the
  // default 9s cancel grace never straggles with it. cancelInFlight is called
  // with a tiny cap here to exercise the abandoned path deterministically —
  // the exact seam the unload effect uses (provider.cancelInFlight()).
  await checkAsync('V5 abandoned counting: a run that outlives the cancel window parks in the abandoned counter (+1) and counts against capacity', async () => {
    await dispatchAgy('verify-v5-straggler', 'slow', { env: { FAKE_ACP_SLOW_MS: '8000' } }).promise
    const provider = ctx.subagents.getProvider('registry-acp')
    assert(provider, 'the provider is mounted before the straggler cancel')
    const counts = await provider.cancelInFlight(50)
    assert.equal(counts.cancelled, 0, `cancelled=${counts.cancelled} (the straggler cannot settle within 50ms)`)
    assert.equal(counts.abandoned, 1, `abandoned=${counts.abandoned}`)
    assert.equal(abandonedAgyRunCount(), 1, `process-level abandoned=${abandonedAgyRunCount()}`)
    const rowsBefore = catalogRows().length
    const attempt = await dispatchAgy('verify-v5-reconcile', 'ok').promise.then(
      value => ({ ok: true, value }),
      error => ({ ok: false, error }),
    )
    assert.equal(attempt.ok, false, 'the dispatch must be refused while an abandoned run is unaccounted')
    const code = attempt.error?.code ?? ''
    const message = attempt.error instanceof Error ? attempt.error.message : String(attempt.error)
    assert.match(`${code} ${message}`, /ACP_BUSY|ACTIVATION_LIMIT_REACHED/, `unexpected refusal: ${message.slice(0, 160)}`)
    assert.equal(catalogRows().length, rowsBefore, 'the refused attempt wrote no catalog row')
    console.log(`      evidence: refused with code=${code}; abandoned=${abandonedAgyRunCount()}; counts=${JSON.stringify(counts)}`)
  })
  await checkAsync('V5 abandoned reconciliation: the straggler settle decrements the counter and dispatch recovers', async () => {
    await waitFor(() => abandonedAgyRunCount() === 0, 25000, 'the abandoned counter returning to 0 on settle')
    const retry = await dispatchAgy('verify-v5-reconcile-2', 'ok').promise
    const result = await retry.result
    assert.equal(result.stopReason, 'completed', `stopReason=${result.stopReason}`)
    await waitFor(() => (ctx.subagents.getProvider('registry-acp')?.active ?? 0) === 0, 10000, 'the retry run draining its slot')
    console.log(`      evidence: abandoned back to 0; retry dispatch completed`)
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

  // ---------------- V7: task timeout with the six-segment result header (T2) ----------------
  await checkAsync('V7 timeout: slow scenario + agyTimeoutMs=2000 settles error with ACP_TIMEOUT and a result header on the failure output', async () => {
    await entryRef.update({ config: { ...entryRef.options.config, agyTimeoutMs: 2000 } })
    const dispatched = await dispatchAgy('verify-v7', 'slow', { env: { FAKE_ACP_SLOW_MS: '5000' } }).promise
    const v7pid = readPid(agyPidFile('verify-v7'))
    const startedAt = Date.now()
    const result = await dispatched.result
    const settleMs = Date.now() - startedAt
    assert.equal(result.stopReason, 'error', `stopReason=${result.stopReason}`)
    const outputBlocks = result.output ?? []
    const headerBlock = outputBlocks[0]
    assert.equal(headerBlock?.type, 'text', 'the failure output starts with the result header block')
    assert.match(String(headerBlock?.text ?? ''), /^\[agy · /, `missing result header: ${JSON.stringify(String(headerBlock?.text ?? '').slice(0, 120))}`)
    const headerText = String(headerBlock?.text ?? '')
    assert(headerText.split('·').length >= 3, `header segment count ${headerText.split('·').length} (six-segment grammar: [agy · model · elapsed · …])`)
    const outputText = outputBlocks.filter(block => block?.type === 'text').map(block => block.text).join('\n')
    assert.match(outputText, /slow-1/, 'partial output missing from the error result')
    assert.match(String(result.diagnostic ?? ''), /ACP_TIMEOUT/, `diagnostic missing ACP_TIMEOUT: ${JSON.stringify(String(result.diagnostic ?? '').slice(0, 160))}`)
    await waitFor(() => String(parentLog.settlements.at(-1)?.senderSessionId ?? '') === String(dispatched.childId), 10000, 'the error settlement user message')
    const settlementText = parentLog.settlementTexts.at(-1) ?? ''
    assert.match(settlementText, /\[agy · [^\]]*\]/, 'the settlement message carries the result header')
    assert.match(settlementText, /slow-1/, 'the settlement message carries the partial output')
    assert.match(settlementText, /ACP_TIMEOUT/, 'the settlement message carries the ACP_TIMEOUT diagnostic')
    await waitForPidExit(v7pid, 15000)
    console.log(`      evidence: settled error ${settleMs}ms after handshake; header=${JSON.stringify(headerText.slice(0, 110))}; pid ${v7pid} exited`)
  })
  await parent.whenIdle()

  // ---------------- hot-flip roster probes (factory default agyEnabled=false ↔ true) ----------------
  // The shipped default is agyEnabled=false (schema default in src/index.ts).
  // Establish that baseline with a hot flip only (no remount), then assert both
  // directions of the volatile key against the provider registry and the roster.
  const rosterHasAgy = () => /^- agy \(/m.test(useAgentDescription())
  const providerOn = () => ctx.subagents.getProvider?.('registry-acp') !== undefined
  await entryRef.update({ config: { ...entryRef.options.config, agyEnabled: false, agyTimeoutMs: 120000 } })
  await waitFor(() => !providerOn() && !rosterHasAgy(), 10000, 'factory-default agy off (provider unregistered, roster without agy)')

  await checkAsync('hot-enable roster: factory default agyEnabled=false → true registers provider, adds agy to the roster, and use_agent({agent:"agy"}) is routable', async () => {
    await entryRef.update({ config: { ...entryRef.options.config, agyEnabled: true } })
    await waitFor(providerOn, 10000, 'hot provider registration')
    await waitFor(rosterHasAgy, 10000, 'hot agy roster line')
    // Routing settles asynchronously after the roster text (resolveExecutable →
    // member refresh), so retry the transient unknown-member refusal as V1 does.
    let start
    const startAt = Date.now()
    for (;;) {
      try {
        start = await callUseAgent('hot-enable roster probe', 'ok')
        break
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        if (Date.now() - startAt > 10000 || !/built-in agy member|unknown agent "agy"/.test(message)) throw error
        await sleep(250)
      }
    }
    assert.equal(start?.kind, 'agent-start', `kind=${start?.kind}`)
    await waitFor(() => (ctx.subagents.getProvider('registry-acp')?.active ?? 0) === 0, 15000, 'the hot-enable dispatch draining its slot')
    await parent.whenIdle()
    console.log('      evidence: provider registered, roster line present, use_agent dispatched without a persistent unknown-agent error')
  })

  await checkAsync('hot-disable roster: agyEnabled=true → false unregisters provider and removes agy from the roster', async () => {
    await entryRef.update({ config: { ...entryRef.options.config, agyEnabled: false } })
    await waitFor(() => !providerOn(), 10000, 'hot provider unregister')
    await waitFor(() => !rosterHasAgy(), 10000, 'hot agy roster removal')
    console.log('      evidence: provider unregistered, roster line gone')
  })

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
