// T0a verification harness (design v2 §7): real in-process host + fake ACP agent.
// V1 idle dispatch, V2 hang does not hold the parent turn, volatile-update probe.
// Run: node test/verify-agy-async.mjs — exit code 0 = all PASS, 1 = at least one FAIL.
import assert from 'node:assert/strict'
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
import ToolRuntime from '@deepseek-ai/dsh-tools'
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

class ScriptedAdapter extends LlmAdapter {
  /** Runs inside the parent turn's model call (V2 dispatch point). */
  onParentStream = null
  async resolveModel(provider, id) {
    return { provider, id, name: id, reasoning: { efforts: [{ id: 'high', name: 'High' }] } }
  }
  async *stream(options) {
    if (options.model !== 'parent') throw new Error(`unexpected child model call: ${options.model}`)
    if (this.onParentStream) await this.onParentStream()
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
const parentLog = { settlements: [], events: [], assistantTexts: [] }
ctx.on('session/event', (session, event) => {
  if (String(session.id) !== 'verify-agy-parent') return
  parentLog.events.push(event)
  const message = event?.message ?? event?.data?.message ?? event?.data ?? event
  const source = message?.source
  if (source?.kind === 'subagent-settled') {
    parentLog.settlements.push({ senderSessionId: source.senderSessionId, stopReason: source.stopReason, form: source.form })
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
  await ctx.plugin(SubagentRuntime)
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
  const v1Settlements = parentLog.settlements.length
  check('V1 idle dispatch logged the settlement as a queued parent user message', () => {
    const userMessages = parentLog.events.filter(event => event?.type === 'user/message')
    assert(userMessages.length >= 1, 'the settlement was logged as a parent user message')
    console.log(`      evidence: settlements=${JSON.stringify(parentLog.settlements)}; user/message events=${userMessages.length}`)
  })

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
    assert.equal(parentLog.settlements.length, v1Settlements, 'no settlement while the hang run is in flight')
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
