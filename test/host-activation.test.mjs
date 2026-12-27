// Real published SDK services, persistence, manager and spawn; only the model is scripted.
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { Context, Service } from '@deepseek-ai/cordis'
import AgentRegistry from '@deepseek-ai/dsh-agent'
import AgentLoop from '@deepseek-ai/dsh-agent-loop'
import LlmRuntime, { LlmAdapter } from '@deepseek-ai/dsh-llm'
import SessionStore from '@deepseek-ai/dsh-session-store'
import PersistedSessionData from '@deepseek-ai/dsh-session-data-persisted'
import { SessionId } from '@deepseek-ai/dsh-session'
import SessionProjectionRegistry from '@deepseek-ai/dsh-session-projection'
import SessionQueryEngine from '@deepseek-ai/dsh-session-query'
import SystemPrompt from '@deepseek-ai/dsh-system-prompt'
import ToolRuntime from '@deepseek-ai/dsh-tools'
import FsLocal from '@deepseek-ai/dsh-fs-local'
import * as JsonlPersistenceModule from '@deepseek-ai/dsh-session-persistence-jsonl'
// 0.2.0 exports the class as default; the 0.2.1 line exports a named apply plugin.
const JsonlSessionPersistence = JsonlPersistenceModule.default ?? JsonlPersistenceModule
import SubagentRuntime from '@deepseek-ai/dsh-subagent'
import * as Spawn from '@deepseek-ai/dsh-subagent-spawn-in-process'
import * as Fork from '@deepseek-ai/dsh-subagent-fork-in-process'
import * as Delegate from '@deepseek-ai/dsh-tool-subagent'
import SkillRegistry from '@deepseek-ai/dsh-skill'
import { scopeOf } from '@deepseek-ai/dsh-scope'
import * as Registry from '../lib/index.js'
import { listDirectChildren } from '../lib/host-compat.js'
import { foregroundLabel } from '../lib/resume.js'

// The 0.2.2 line ships the tool-executor packages in its real base bundle;
// 0.2.0/0.2.1 closures predate them and must never import them. An unset
// version selects the pinned dev closure, which is on the 0.2.2 line.
const hostVersion = process.env.DSH_TEST_HOST_VERSION ?? ''
const hostSemver = /^(\d+)\.(\d+)\.(\d+)/.exec(hostVersion)
const modernHost = hostVersion === '' || (
  hostSemver !== null && (
    Number(hostSemver[1]) > 0
    || Number(hostSemver[2]) > 2
    || (Number(hostSemver[2]) === 2 && Number(hostSemver[3]) >= 2)
  )
)
const SPAWN_NAMES = ['subagent', 'subagent_fork', 'subagent_codex', 'subagent_claude_code', 'workflow', 'ralph', 'use_agent']
const assertLeafSurface = (names, path) => {
  for (const name of SPAWN_NAMES) {
    assert.ok(!names.has(name), `${path}: child tool surface drops ${name}`)
  }
}
const assertedChildPaths = new Set()

class ScriptedAdapter extends LlmAdapter {
  script = []
  active
  async resolveModel(provider, id) {
    return { provider, id, name: id, reasoning: { efforts: [{ id: 'high', name: 'High' }] } }
  }
  async *stream(options) {
    const entry = options.model === 'parent' ? { text: 'settlement received' } : this.script.shift()
    assert(entry, 'unexpected child model call')
    if (options.model !== 'parent') {
      assert.equal(options.model, 'child', 'fresh and resumed children use the configured model')
      assert.equal(options.reasoningEffort, 'high', 'frontmatter thinking survives resume')
      assert.match(JSON.stringify(options.messages.filter(message => message.role === 'system')), /Follow the task\./)
      assert.deepEqual((options.tools ?? []).filter(tool => ['subagent', 'subagent_fork', 'use_agent', 'scoped_custom'].includes(tool.name)).map(tool => tool.name), [], 'leaf tools stay restricted')
      assertLeafSurface(new Set((options.tools ?? []).map(tool => tool.name)), `model:${entry.text}`)
      assertedChildPaths.add(entry.text)
    }
    this.active?.()
    if (entry.error) throw new Error(entry.error)
    if (entry.hang) {
      await new Promise((_, reject) => {
        const cancel = () => reject(new Error('model aborted'))
        if (options.signal.aborted) cancel()
        else options.signal.addEventListener('abort', cancel, { once: true })
      })
    }
    const text = entry.text
    yield { type: 'block-start', index: 0, blockType: 'text' }
    yield { type: 'text-delta', index: 0, text }
    yield { type: 'block-end', index: 0, block: { type: 'text', text } }
    yield { type: 'usage', usage: { inputTokens: 10, outputTokens: 4 } }
    yield { type: 'finish', reason: { kind: entry.limit ? 'max-tokens' : 'stop' } }
  }
}

const root = await mkdtemp(join(tmpdir(), 'dsh-registry-host-'))
const ctx = new Context()
const adapter = new ScriptedAdapter()
let parentJoin
try {
  const agentsDir = join(root, 'agents')
  await mkdir(agentsDir)
  await writeFile(join(agentsDir, 'worker.md'), '---\nname: worker\nmodel: smoke/child\nthinking: high\ndeep: 0\n---\nFollow the task.\n')
  await ctx.plugin(LlmRuntime)
  await ctx.plugin(SessionStore); await ctx.plugin(PersistedSessionData)
  await ctx.plugin(SessionProjectionRegistry)
  await ctx.plugin(SessionQueryEngine)
  await ctx.plugin(SystemPrompt)
  await ctx.plugin(FsLocal)
  if (process.env.DSH_TEST_HOST_VERSION !== '0.2.0-rc.2') await ctx.plugin((await import('@deepseek-ai/dsh-working-directory')).default)
  await ctx.plugin(ToolRuntime)
  // 0.2.2+ moved tool execution into a plugin mounted beside ToolRuntime.
  if (modernHost) await ctx.plugin((await import('@deepseek-ai/dsh-tool-registry-native')))
  await ctx.plugin(AgentRegistry)
  await ctx.plugin(JsonlSessionPersistence, { root: join(root, 'sessions') })
  await ctx.plugin(AgentLoop)
  await ctx.plugin(SubagentRuntime)
  await ctx.plugin(Spawn, { providerName: 'spawn' })
  ctx.llm.registerAdapter(['smoke'], adapter)
  await ctx.plugin(Fork, { providerName: 'fork' })
  await ctx.plugin(Delegate, { provider: 'spawn', toolName: 'subagent', backgroundMode: 'continuable', maxDepth: 1 })
  await ctx.plugin(Delegate, { provider: 'fork', toolName: 'subagent_fork', backgroundMode: 'continuable', maxDepth: 1 })
  await ctx.plugin(SkillRegistry)
  const parent = (await ctx.agents.create({ sessionId: SessionId('registry-smoke-parent'), agentOptions: { provider: 'smoke', model: 'parent' } })).agent
  const scope = scopeOf(parent.ctx)
  const assemble = () => ctx.systemPrompt.assemble({ scope })
  // rc.1 rebuilds the `systemUpdates` callback on every assembly; compare the
  // rest of the assembly by value and that callback by type.
  const sameAssembly = (a, b, message) => {
    assert.equal(typeof a.systemUpdates, typeof b.systemUpdates, message)
    const { systemUpdates: _a, ...restA } = a
    const { systemUpdates: _b, ...restB } = b
    assert.deepEqual(restA, restB, message)
  }
  const textOfAssembly = assembly => assembly.sections.map(section => section.text).join('\n')
  const baseline = await assemble()
  const registry = await ctx.plugin(Registry, { agentsDir, provider: 'spawn', toolName: 'use_agent', askToolName: 'ask_agent' })
  const guided = await assemble()
  const guidance = guided.sections.find(section => section.text.startsWith('When delegating,'))?.text
  assert.equal(guidance, [
    'When delegating, use a matching role from the `use_agent` roster with a self-contained prompt. Use `subagent_fork` only when inheriting the current conversation is necessary.',
    'Start independent custom-agent calls together; use `background=true` and continue useful work. Wait in the foreground only when your next step depends on the result. Do not batch agy with other calls: dispatch only one agy task at a time.',
    'Use `ask_agent` to follow up with a background custom agent and wait for its reply; external agy tasks cannot be followed up.',
  ].join('\n\n'))
  assert.doesNotMatch(guidance, /`subagent`/)
  assert.doesNotMatch(textOfAssembly(guided), /Handle simple tasks directly when delegation would add no value/)
  assert.equal((textOfAssembly(guided).match(/Start independent custom-agent calls/g) ?? []).length, 1)
  assert.deepEqual(guided.tools.filter(tool => !['use_agent', 'ask_agent'].includes(tool.name)), baseline.tools)
  assert.deepEqual(guided.contexts, baseline.contexts)
  assert.deepEqual(guided.variables, baseline.variables)
  // Assembly-only runtime: no PTC program runs in this test. On 0.2.2+
  // presentAs('ptc') is gone; mount the real PTC executor in the parent's
  // scope instead. The root keeps its native executor, so every scope has
  // exactly one executor and the native-path assertions below stay valid.
  class PtcPresentation extends Service {
    language = 'typescript'
    constructor(ctx) { super(ctx, 'ptcRuntime') }
  }
  await ctx.plugin(PtcPresentation)
  let restorePtc
  if (modernHost) {
    const NativeExecutor = await import('@deepseek-ai/dsh-tool-registry-native')
    const PtcExecutor = await import('@deepseek-ai/dsh-tool-registry-ptc')
    const ptcPlugin = await parent.ctx.plugin(PtcExecutor, {})
    restorePtc = async () => {
      await ptcPlugin.dispose()
      // Unloading a scoped root leaves that scope with no selection
      // instead of falling back to the root; reinstall the native one so the
      // assertions below still exercise the default presentation path.
      await parent.ctx.tools.setRoot(new NativeExecutor.NativeToolRegistry())
    }
  } else {
    restorePtc = parent.ctx.tools.presentAs('ptc')
  }
  const ptc = await assemble()
  assert.deepEqual(ptc.tools.map(tool => tool.name), ['run_code'])
  assert.match(textOfAssembly(ptc), /from the `use_agent`/)
  assert.match(textOfAssembly(ptc), /Use `ask_agent`/)
  const restorePtcRestriction = parent.ctx.tools.restrict({ deny: ['use_agent'] })
  assert.doesNotMatch(textOfAssembly(await assemble()), /from the `use_agent`/)
  await restorePtcRestriction()
  await restorePtc()
  const restoreRestriction = parent.ctx.tools.restrict({ deny: ['use_agent'] })
  assert.equal(textOfAssembly(await assemble()), textOfAssembly(baseline), 'hidden dispatch leaves native guidance unchanged')
  await restoreRestriction()
  const restoreAsk = parent.ctx.tools.restrict({ deny: ['ask_agent'] })
  assert.doesNotMatch(textOfAssembly(await assemble()), /Use `ask_agent`/)
  await restoreAsk()
  const restoreFork = parent.ctx.tools.restrict({ deny: ['subagent_fork'] })
  assert.match(textOfAssembly(await assemble()), /from the `use_agent`/)
  assert.doesNotMatch(textOfAssembly(await assemble()), /Use `subagent_fork` only/)
  await restoreFork()
  const signal = new AbortController().signal
  const activationHost = typeof ctx.subagents.startActivation === 'function'
  if (process.env.DSH_TEST_HOST_VERSION) assert.equal(activationHost, process.env.DSH_TEST_HOST_VERSION !== '0.2.0-rc.2',
    'the activation API is the 0.2.1-line dispatch path; the 0.2.0 line stays on start/startContinuable')
  // No descendant join: background follow-ups only need the parent to settle.
  const waitForChildren = () => parent.whenIdle()
  const tool = ctx.tools.get('use_agent', scope)
  const ask = ctx.tools.get('ask_agent', scope)
  const shadow = parent.ctx.tools.register({ ...tool, description: 'Another scoped tool with the same name.' })
  assert.equal(textOfAssembly(await assemble()), textOfAssembly(baseline), 'a shadowed definition must not receive registry guidance')
  await shadow()
  const call = (args, ownSignal = signal) => tool.execute({ agent: 'worker', prompt: 'smoke task', ...args }, { agent: parent, signal: ownSignal })
  const textOf = result => result.output.filter(b => b.type === 'text').map(b => b.text).join('\n')

  adapter.script.push({ text: 'FG_OK' })
  assert.equal(textOf(await call({ fresh: true })), 'FG_OK')
  let rows = await listDirectChildren(ctx, parent.id, signal)
  assert.equal(rows.at(-1).mode, activationHost ? 'continuable' : 'one-shot')
  assert.equal(rows.at(-1).label, activationHost ? foregroundLabel('worker') : 'worker')
  const count = rows.length

  adapter.script.push({ text: 'PARTIAL', limit: true })
  await assert.rejects(call({ fresh: true }), /token limit.*[\s\S]*PARTIAL/)
  const interrupted = (await listDirectChildren(ctx, parent.id, signal)).at(-1).id
  adapter.script.push({ text: 'RESUME_OK' })
  assert.match(textOf(await call({ resume: true })), /Resumed from the interrupted prior run[\s\S]*\nRESUME_OK$/)
  rows = await listDirectChildren(ctx, parent.id, signal)
  assert.equal(rows.length, count + 1, 'resume must not create a new child')
  assert.equal(rows.at(-1).id, interrupted)

  adapter.script.push({ text: 'BG_OK' })
  const background = await call({ background: true })
  assert.equal(background.kind, 'agent-start')
  await waitForChildren()
  await parent.whenIdle()
  adapter.script.push({ text: 'FOLLOWUP_OK' })
  const reply = await ask.execute({ agent_id: background.subagentId, message: 'follow-up task', timeout: 3 }, { agent: parent, signal })
  assert.equal(textOf(reply), 'FOLLOWUP_OK')
  await waitForChildren()
  await parent.whenIdle()
  const bg = (await listDirectChildren(ctx, parent.id, signal)).find(row => String(row.id) === background.subagentId)
  assert.equal(bg.label, 'worker')
  // Activation hosts materialize a child scope per run and dispose it at
  // settlement, so no live handle remains here. The durable child id is still
  // in the registry child record; use it with the child's real session header
  // to exercise the guard exactly as a child-held tool handle would.
  assert(Registry.isRegistryChild(bg.id), 'background child is in the registry child record')
  const bgChild = { id: bg.id, session: { header: { parentSession: parent.id, origin: 'subagent' } } }
  assertedChildPaths.add('BG_OK')

  // Nested delegation guard: neither a registry child nor a host-forked child
  // may reach the dispatch handler. Both must be refused before any new agent
  // is created.
  const beforeRegistryChild = ctx.agents.list().length
  await assert.rejects(
    tool.execute({ agent: 'worker', prompt: 'nested task' }, { agent: bgChild, signal }),
    (error) => error.code === Registry.NESTED_DELEGATION_ERROR_CODE,
    'registry child dispatch is refused with the stable code',
  )
  assert.equal(ctx.agents.list().length, beforeRegistryChild, 'registry child call created no agent')
  const forkTool = ctx.tools.get('subagent_fork', scope)
  assert(forkTool, 'host subagent_fork tool is mounted')
  await forkTool.execute({ description: 'forked child', prompt: 'inherit this conversation' }, { agent: parent, signal })
  const forkRow = (await listDirectChildren(ctx, parent.id, signal)).find(row => row.label === 'forked child')
  assert(forkRow, 'fork child row exists')
  assert.equal(Registry.isRegistryChild(forkRow.id), false, 'a host fork is not a registry child record')
  const forkChild = { id: forkRow.id, session: { header: { parentSession: parent.id, origin: 'subagent' } } }
  const beforeForkChild = ctx.agents.list().length
  await assert.rejects(
    tool.execute({ agent: 'worker', prompt: 'nested task' }, { agent: forkChild, signal }),
    (error) => error.code === Registry.NESTED_DELEGATION_ERROR_CODE,
    'host-forked child dispatch is refused with the stable code',
  )
  assert.equal(ctx.agents.list().length, beforeForkChild, 'host-forked child call created no agent')
  const beforeUnknownCaller = ctx.agents.list().length
  await assert.rejects(
    tool.execute({ agent: 'worker', prompt: 'nested task' }, { signal }),
    (error) => error.code === Registry.NESTED_DELEGATION_ERROR_CODE,
    'unknown caller identity is refused',
  )
  assert.equal(ctx.agents.list().length, beforeUnknownCaller, 'unknown caller created no agent')
  assert.ok(['FG_OK', 'RESUME_OK', 'BG_OK'].every(path => assertedChildPaths.has(path)),
    'fresh, resume and background child tool surfaces were all asserted')

  adapter.script.push({ text: 'NEWER_FOREGROUND_OK' })
  assert.equal(textOf(await call({ fresh: true })), 'NEWER_FOREGROUND_OK')
  adapter.script.push({ text: 'BY_NAME_OK' })
  const byName = await ask.execute({ agent: 'worker', message: 'name follow-up', timeout: 3 }, { agent: parent, signal })
  assert.equal(textOf(byName), 'BY_NAME_OK', 'a newer foreground child cannot shadow the background target')
  await waitForChildren()
  await parent.whenIdle()

  const cancellation = new AbortController()
  let started
  const active = new Promise(resolve => { started = resolve })
  adapter.active = started
  adapter.script.push({ hang: true })
  const canceled = call({ fresh: true }, cancellation.signal)
  await active
  adapter.active = undefined
  cancellation.abort()
  await assert.rejects(canceled, /cancel|abort/)

  adapter.script.push({ error: 'HOST_DIAGNOSTIC_TEST' })
  // rc.1's activation result deliberately omits the raw model error message
  // (which may carry a response body) and reports a generic code-only
  // diagnostic instead. The run must still reject with a child diagnostic;
  // on older hosts the verbatim adapter message remains present.
  await assert.rejects(call({ fresh: true }), modernHost
    ? /subagent run failed[\s\S]*Child diagnostic:/
    : /HOST_DIAGNOSTIC_TEST/)
  assert.equal(adapter.script.length, 0)
  await registry.dispose()
  sameAssembly(await assemble(), baseline, 'unmount restores the entire native assembly')
  const renamed = await ctx.plugin(Registry, { agentsDir, provider: 'spawn', toolName: 'delegate_custom', askToolName: 'follow_custom' })
  const renamedText = textOfAssembly(await assemble())
  assert.match(renamedText, /from the `delegate_custom`/)
  assert.match(renamedText, /Use `follow_custom`/)
  assert.doesNotMatch(renamedText, /`use_agent`|`ask_agent`/)
  await renamed.dispose()
  sameAssembly(await assemble(), baseline)
  const scoped = await parent.ctx.plugin(Registry, { agentsDir, provider: 'spawn', toolName: 'scoped_custom', askToolName: 'scoped_ask' })
  assert.match(textOfAssembly(await assemble()), /from the `scoped_custom`/)
  assert.doesNotMatch(textOfAssembly(await ctx.systemPrompt.assemble()), /scoped_custom/)
  adapter.script.push({ text: 'SCOPED_FG_OK' })
  const scopedResult = await ctx.tools.get('scoped_custom', scope).execute({ agent: 'worker', prompt: 'scoped leaf task', fresh: true }, { agent: parent, signal })
  assert.equal(textOf(scopedResult), 'SCOPED_FG_OK', 'scoped leaf dispatch must also filter its own tool')
  await scoped.dispose()
  sameAssembly(await assemble(), baseline)
  console.log('host-activation: PASS — plugin mount, English guidance, native schemas, visibility, renamed tools, unmount, foreground/background, cold resume, ask, cancellation, persisted errors')
} finally {
  parentJoin?.dispose()
  await ctx.fiber.dispose()
  assert.equal(resolve(root), root)
  assert(root.startsWith(join(tmpdir(), 'dsh-registry-host-')))
  await rm(root, { recursive: true, force: true })
}
