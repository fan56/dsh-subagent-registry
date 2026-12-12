import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-connection'
import {
  PRESETS_CHANNEL, PRESETS_ENDPOINT_PREFIX,
  type AgySwitchPatch, type BuiltinMemberRow, type Language, type PresetReply, type SwitchPatch, type SwitchSetEffective, type SwitchSetReply,
} from './preset-contract.ts'
import { createPresetStore } from './preset-store.ts'
import { listAgentFiles, THINKING_LEVELS } from './agents-dir.ts'
import { normalizeAgentSwitch, resolveAgentSwitches, type AgentModelProfile, type AgentResumeMode, type AgentSwitchFrontmatter } from './agent-switches.ts'
import type { RegistryConfigPlan, SettingsPathOpLike } from './subagents-command.ts'

const AGY_AGENT = 'agy'
const AGY_MISSING_MESSAGE = 'agy switching requires the registry external-tasks data layer to be available'
const SWITCH_FIELDS = ['enable', 'model', 'thinking', 'dispatch', 'resume', 'maxRounds'] as const
const VALUE_FIELDS = ['model', 'thinking', 'dispatch', 'resume', 'maxRounds'] as const
const AGY_FIXED_FIELDS = ['dispatch', 'resume', 'maxRounds'] as const
const AGY_THINKING_LEVELS = ['default', 'low', 'medium', 'high', 'xhigh'] as const

/** Root-ctx config seams for file agents (the handler runs on a web sub-ctx). */
export interface SwitchSetDeps {
  /** `writeRegistryConfig(ctx, plan)` bound to the plugin root ctx. */
  writeConfig: (plan: RegistryConfigPlan) => Promise<string | undefined>
  /** Latest committed config snapshot (value + revision) from the root ctx. */
  readConfig: () => { current: Record<string, unknown>; revision?: number }
  /**
   * Optional `composeAgentRuntime` seam (issue#41-2). When present it fills the
   * model-profile layer into file-effective resolution and the `list` rows'
   * `modelProfile` field; when absent both stay profile-blind — byte-identical
   * to the pre-seam behavior. The panel closure must call it exactly like the
   * runtime side does (see index.ts's inject site).
   */
  composeProfile?: (agent: string, base: { model?: string | null; thinking?: string | null }) => { model?: string; thinking?: string }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function switchError(code: string, message: string, field?: string): never {
  throw Object.assign(new Error(message), { code, ...(field === undefined ? {} : { field }) })
}

/** Strict field validation — the config schema stays wide on purpose.
 *  `isBuiltinAgy` is computed by the endpoint from the routing decision (the
 *  wire `kind` plus the roster), NOT from the agent name: a user `agy.md`
 *  travels under the same name and must be validated as a plain file agent. */
function validatePatch(agent: string, patch: SwitchPatch, isBuiltinAgy: boolean): void {
  if (!isRecord(patch)) switchError('invalid_input', 'patch 必须是对象')
  for (const key of Object.keys(patch)) {
    if (!(SWITCH_FIELDS as readonly string[]).includes(key)) {
      switchError('invalid_input', `不支持的开关字段：${key}`, key)
    }
  }
  const record = patch as Record<string, unknown>
  if (isBuiltinAgy) {
    for (const key of AGY_FIXED_FIELDS) {
      if (record[key] !== undefined) switchError('fixed_switch', `agy 的「${key}」由配置固定，不可修改`, key)
    }
  }

  if (record.enable !== undefined && record.enable !== null && typeof record.enable !== 'boolean') {
    switchError('invalid_input', 'enable 必须是布尔或 null', 'enable')
  }
  if (record.model !== undefined && record.model !== null) {
    if (typeof record.model !== 'string') switchError('invalid_input', 'model 必须是字符串或 null', 'model')
    if (isBuiltinAgy) {
      // agy model families are bare names (`gemini-4-neon`, `claude-sonnet-5-5`):
      // no provider/model routing — only the non-empty rule applies here.
      if (record.model.trim() === '') switchError('invalid_input', 'model 必须是非空字符串', 'model')
    } else {
      const [provider, model, ...rest] = record.model.split('/')
      if (provider === '' || model === undefined || model === '' || rest.length > 0) {
        switchError('invalid_input', 'model 必须是完整的 provider/model 路由', 'model')
      }
    }
  }
  if (record.thinking !== undefined && record.thinking !== null) {
    const allowed: readonly string[] = isBuiltinAgy ? AGY_THINKING_LEVELS : THINKING_LEVELS
    if (typeof record.thinking !== 'string' || !allowed.includes(record.thinking)) {
      switchError('invalid_input', `thinking 必须是 ${allowed.join('/')} 或 null`, 'thinking')
    }
  }
  if (record.dispatch !== undefined && record.dispatch !== null
    && record.dispatch !== 'foreground' && record.dispatch !== 'background') {
    switchError('invalid_input', 'dispatch 必须是 foreground、background 或 null', 'dispatch')
  }
  if (record.resume !== undefined && record.resume !== null && record.resume !== 'on' && record.resume !== 'off') {
    switchError('invalid_input', 'resume 必须是 on、off 或 null', 'resume')
  }
  if (record.maxRounds !== undefined && record.maxRounds !== null
    && (!Number.isInteger(record.maxRounds) || (record.maxRounds as number) < 1)) {
    switchError('invalid_input', 'maxRounds 必须是正整数或 null', 'maxRounds')
  }
}

/**
 * Orphan-switch cleanup for `remove` (agy-review P1-2, changed verdict): a
 * same-name rebuild after deletion must not resurrect the removed agent's
 * switches or roster toggle. Drops the `agentSwitches` entry and, for file
 * agents, the `disabledAgents` membership in one plan. The builtin `agy` id is
 * exempt from the disabledAgents sweep — that entry belongs to the built-in
 * member's toggle (`agyEnabled` drives it too), so deleting a user-owned
 * `agy.md` must not silently re-enable the built-in external member.
 */
function orphanSwitchPlan(agent: string, current: Record<string, unknown>): readonly SettingsPathOpLike[] {
  const ops: SettingsPathOpLike[] = []
  if (isRecord(current.agentSwitches) && agent in current.agentSwitches) {
    const nextDict = { ...(current.agentSwitches as Record<string, unknown>) }
    delete nextDict[agent]
    ops.push({ op: 'set', path: ['agentSwitches'], value: nextDict })
  }
  if (agent !== AGY_AGENT && Array.isArray(current.disabledAgents)
    && (current.disabledAgents as readonly unknown[]).includes(agent)) {
    ops.push({ op: 'set', path: ['disabledAgents'], value: (current.disabledAgents as readonly unknown[]).filter((name) => name !== agent) })
  }
  return ops
}

/**
 * Plan that re-reads the newest config on every attempt (including T7's
 * conflict retry): only the addressed agent's dictionary entry is touched, so
 * another agent's switches survive a concurrent write. `null` drops the key
 * ("follow"); an empty entry drops the whole name.
 */
function switchPlan(agent: string, patch: SwitchPatch, current: Record<string, unknown>): readonly SettingsPathOpLike[] {
  const ops: SettingsPathOpLike[] = []
  const dict = isRecord(current.agentSwitches) ? current.agentSwitches : {}
  const entry = isRecord(dict[agent]) ? { ...dict[agent] } : {}
  for (const key of VALUE_FIELDS) {
    if (patch[key] === undefined) continue
    if (patch[key] === null) delete entry[key]
    else entry[key] = patch[key]
  }
  const nextDict = { ...dict }
  if (Object.keys(entry).length === 0) delete nextDict[agent]
  else nextDict[agent] = entry
  ops.push({ op: 'set', path: ['agentSwitches'], value: nextDict })

  if (patch.enable !== undefined) {
    const disabled = Array.isArray(current.disabledAgents)
      ? current.disabledAgents.filter((name): name is string => typeof name === 'string')
      : []
    const next = new Set(disabled)
    if (patch.enable === true) next.delete(agent)
    else next.add(agent)
    const merged = [...next]
    const changed = merged.length !== disabled.length || merged.some((name, index) => name !== disabled[index])
    if (changed) ops.push({ op: 'set', path: ['disabledAgents'], value: merged })
  }
  return ops
}

function storedValue(current: Record<string, unknown>, agent: string, key: keyof SwitchPatch, isBuiltinAgy: boolean): unknown {
  if (isBuiltinAgy) {
    if (key === 'enable') return current.agyEnabled === true
    if (key === 'model') return typeof current.agyModel === 'string' && current.agyModel !== '' ? current.agyModel : null
    if (key === 'thinking') {
      return typeof current.agyThinking === 'string' && current.agyThinking !== '' ? current.agyThinking : 'default'
    }
    return undefined
  }
  if (key === 'enable') {
    return !(Array.isArray(current.disabledAgents) && current.disabledAgents.includes(agent))
  }
  const dict = current.agentSwitches
  const entry = isRecord(dict) && isRecord(dict[agent]) ? dict[agent] as Record<string, unknown> : {}
  return entry[key] ?? null
}

/** Normalize a patch value and a stored value to the same comparison basis. */
function canonicalValue(key: keyof SwitchPatch, value: unknown, isAgy: boolean): unknown {
  if (value === undefined) return undefined
  if (value === null) return key === 'thinking' && isAgy ? 'default' : key === 'enable' ? false : null
  if (key === 'thinking' && isAgy && value === '') return 'default'
  return value
}

function fileEffective(
  agent: string,
  current: Record<string, unknown>,
  frontmatter: AgentSwitchFrontmatter | undefined,
  composeProfile?: SwitchSetDeps['composeProfile'],
  precomputedProfile?: AgentModelProfile | undefined,
): SwitchSetEffective {
  const configuredResume = current.resume
  const defaults: { resume?: AgentResumeMode } = {}
  if (configuredResume === 'auto' || configuredResume === 'opt-in' || configuredResume === 'off') {
    defaults.resume = configuredResume
  }
  const switches = current.agentSwitches
  const resolved = resolveAgentSwitches(agent, {
    switches: isRecord(switches) ? switches : undefined,
    // issue#41-2: without the injected seam this stays undefined — the exact
    // pre-seam behavior (inline switches > frontmatter > deployment default).
    // issue#42-3: the `list` path passes the already-computed profile so the
    // seam is called once per entry; other callers still get lazy fallback.
    modelProfile: precomputedProfile !== undefined
      ? precomputedProfile
      : composeProfile === undefined
        ? undefined
        : composeProfile(agent, { model: frontmatter?.model, thinking: frontmatter?.thinking }),
    frontmatter,
    defaults,
  })
  return {
    ...(resolved.model === undefined ? {} : { model: resolved.model }),
    ...(resolved.thinking === undefined ? {} : { thinking: resolved.thinking }),
    dispatch: resolved.dispatch,
    resume: resolved.resume,
    ...(resolved.cap === null ? {} : { maxRounds: resolved.cap }),
  }
}

/** Switch snapshot a file agent's `list` row carries back to the panel (P0-4). */
function fileListSwitches(agent: string, current: Record<string, unknown>): SwitchPatch {
  const disabled = Array.isArray(current.disabledAgents)
    ? current.disabledAgents.filter((name): name is string => typeof name === 'string')
    : []
  const dict = isRecord(current.agentSwitches) ? current.agentSwitches : {}
  // Read side and echo side share one normalizer: a hand-edited invalid value
  // (or a stray `agy` entry) is ignored exactly as `effective` ignores it.
  return {
    ...normalizeAgentSwitch(dict[agent], agent),
    enable: !disabled.includes(agent),
  }
}

function agyEffective(current: Record<string, unknown>, row?: SwitchSetEffective): SwitchSetEffective {
  if (row !== undefined) return { ...row }
  return {
    ...(typeof current.agyModel === 'string' && current.agyModel !== '' ? { model: current.agyModel } : {}),
    ...(typeof current.agyThinking === 'string' && current.agyThinking !== '' ? { thinking: current.agyThinking } : {}),
    // Mirror the dispatch default: agyBackground defaults to true, so only an
    // explicit false means foreground (agy-review 补B: the empty-patch echo
    // must not disagree with the row's dispatch switch).
    dispatch: current.agyBackground === false ? 'foreground' : 'background',
    resume: 'off',
  }
}

function buildReply(
  agent: string,
  patch: SwitchPatch,
  snapshot: { current: Record<string, unknown>; revision?: number },
  isBuiltinAgy: boolean,
  row?: SwitchSetEffective,
  frontmatter?: AgentSwitchFrontmatter,
  composeProfile?: SwitchSetDeps['composeProfile'],
): SwitchSetReply {
  const current = snapshot.current
  const updatedElsewhere = SWITCH_FIELDS.some((key) => {
    const wanted = canonicalValue(key, patch[key], isBuiltinAgy)
    if (wanted === undefined) return false
    return canonicalValue(key, storedValue(current, agent, key, isBuiltinAgy), isBuiltinAgy) !== wanted
  })
  return {
    agent,
    effective: isBuiltinAgy ? agyEffective(current, row) : fileEffective(agent, current, frontmatter, composeProfile),
    // Echo the caller's patch; null means "now following" on the authoritative side.
    applied: { ...patch },
    serverRevision: snapshot.revision ?? 0,
    updatedElsewhere,
  }
}

async function handleSwitchSet(
  agent: string,
  patch: SwitchPatch,
  deps: SwitchSetDeps,
  agyDeps: PresetsRpcAgyDeps | undefined,
  frontmatter: AgentSwitchFrontmatter | undefined,
  isBuiltinAgy: boolean,
): Promise<SwitchSetReply> {
  if (Object.keys(patch as Record<string, unknown>).length === 0) return buildReply(agent, patch, deps.readConfig(), isBuiltinAgy, undefined, frontmatter, deps.composeProfile)
  if (isBuiltinAgy) {
    if (agyDeps === undefined) switchError('invalid_input', AGY_MISSING_MESSAGE)
    const agyPatch: AgySwitchPatch = {}
    if (patch.enable !== undefined) agyPatch.enable = patch.enable
    if (patch.model !== undefined) agyPatch.model = patch.model
    if (patch.thinking !== undefined) agyPatch.thinking = patch.thinking
    const row = await agyDeps.setAgySwitch(agyPatch)
    return buildReply(agent, patch, deps.readConfig(), isBuiltinAgy, row.effective)
  }
  const failure = await deps.writeConfig((current) => switchPlan(agent, patch, current))
  if (failure !== undefined) switchError('write_failed', `开关写入失败：${failure}`)
  return buildReply(agent, patch, deps.readConfig(), isBuiltinAgy, undefined, frontmatter, deps.composeProfile)
}

/**
 * Root-ctx closures for the agy member row (injected from index.ts's inject
 * call site — the handler's shadow context cannot read them). `setAgySwitch`
 * is the write seam for the `switch-set` agy branch, which the endpoint calls.
 */
export interface PresetsRpcAgyDeps {
  readBuiltinMembers: () => readonly BuiltinMemberRow[]
  setAgySwitch: (patch: AgySwitchPatch) => Promise<BuiltinMemberRow>
  getAgyBackgroundTimeoutMs: () => number
  /** In-flight agy runs keyed by the parent Agent's session id. */
  getAgyActiveRuns: () => Record<string, number>
  /** Live cap on the in-conversation dock's rows (1–10, default 3). */
  getWidgetMaxRows: () => number
  /** false when `hidePresetsEntry` is set (the Subagents tab is hidden). */
  isPresetsTabVisible: () => boolean
  /** false when `hideAgyEntry` is set (the External tasks tab is hidden). */
  isAgyTabVisible: () => boolean
}

/** Public exact Connection routes inherit the /api authentication and Host/Origin fence. */
export async function registerPresetsRpc(
  ctx: Context,
  directory: string,
  refreshRoster: () => Promise<void>,
  getLanguage: () => Language,
  agyDeps?: PresetsRpcAgyDeps,
  switchDeps?: SwitchSetDeps,
): Promise<void> {
  const store = createPresetStore(directory)
  const { clientRequestSchema } = await import('@deepseek-ai/dsh-client-connection')
  // A completed file operation stays committed even if the request is then
  // cancelled. Only the write endpoints (save/remove) refresh; list never does.
  const refreshAfterWrite = async (): Promise<void> => {
    try { await refreshRoster() } catch (error) {
      throw Object.assign(new Error(`文件操作已完成，但名册刷新失败，请刷新重试：${error instanceof Error ? error.message : String(error)}`), { code: 'roster_refresh_failed' })
    }
  }
  // Per-agent memory queue: same-agent writes serialize, different agents run in
  // parallel. Every queued write re-reads the config through the plan, so a
  // conflict retry merges into the latest snapshot (design §3.3(c), agy-H-4).
  const queues = new Map<string, Promise<void>>()
  const withAgentLock = async <T>(agent: string, work: () => Promise<T>): Promise<T> => {
    const previous = queues.get(agent) ?? Promise.resolve()
    const running = previous.then(work, work)
    const tail = running.then(() => {}, () => {})
    queues.set(agent, tail)
    try { return await running } finally {
      if (queues.get(agent) === tail) queues.delete(agent)
    }
  }

  for (const endpoint of ['list', 'save', 'remove', 'switch-set']) {
    const method = `${PRESETS_ENDPOINT_PREFIX}${endpoint}`
    // rpc.handle captures the provider's shadow context, which cannot read webServer
    // on either supported SDK. Exact Connection routes use the existing authenticated bridge.
    ctx.connection.fetch.register({
      path: `${PRESETS_CHANNEL}/${method}`, methods: ['POST'], requestBody: 'buffered',
      async fetch(request) {
        if (request.headers.get('content-type')?.split(';', 1)[0]?.trim().toLowerCase() !== 'application/json') return new Response('expected application/json', { status: 415 })
        let raw: unknown
        try { raw = await request.json() } catch { return new Response('invalid JSON', { status: 400 }) }
        const envelope = clientRequestSchema.safeParse(raw)
        if (!envelope.success || envelope.data.method !== method) return new Response('invalid RPC envelope', { status: 400 })
        let reply: PresetReply<unknown>
        try {
          request.signal.throwIfAborted()
          const payload = envelope.data.payload
          let value: unknown
          if (endpoint === 'list') {
            if (payload !== null && payload !== undefined) throw Object.assign(new Error('列表请求不接受参数'), { code: 'invalid_input' })
            const stored = await store.list()
            // Read endpoint: NO refreshRoster — a panel open must never swap
            // tool descriptions. The agy fields travel with their own error
            // codes (agy_busy/fixed_switch/invalid_input/…); the
            // 「文件操作已完成…」 wrap below belongs to writes only.
            // The switch snapshot is injected here so a fresh panel shows the
            // saved enable/model/… values and the computed effective values
            // instead of an all-"follow" strip (P0-4).
            let listValue: Record<string, unknown> = { ...stored, language: getLanguage() }
            if (switchDeps !== undefined) {
              const { current } = switchDeps.readConfig()
              const roster = listAgentFiles(directory).agents
              listValue = {
                ...listValue,
                entries: stored.entries.map((entry) => {
                  const frontmatter = roster.find((file) => file.meta.name === entry.id)?.meta as AgentSwitchFrontmatter | undefined
                  // issue#41-2: the model-profile layer rides the row only when
                  // the seam is injected; absent → no field, byte-identical to
                  // the pre-seam reply.
                  // issue#42-3: compose once per entry and pass the value into
                  // fileEffective instead of letting it re-resolve the layer.
                  const profile = switchDeps.composeProfile?.(entry.id, { model: frontmatter?.model, thinking: frontmatter?.thinking })
                  return {
                    ...entry,
                    switches: fileListSwitches(entry.id, current),
                    effective: fileEffective(entry.id, current, frontmatter, switchDeps.composeProfile, profile),
                    ...(profile === undefined ? {} : { modelProfile: profile }),
                  }
                }),
              }
            }
            value = agyDeps === undefined ? listValue : {
              ...listValue,
              builtinMembers: agyDeps.readBuiltinMembers(),
              agyBackgroundTimeoutMs: agyDeps.getAgyBackgroundTimeoutMs(),
              agyActiveRuns: agyDeps.getAgyActiveRuns(),
              sidebar: { presets: agyDeps.isPresetsTabVisible(), agy: agyDeps.isAgyTabVisible() },
              widgetMaxRows: agyDeps.getWidgetMaxRows(),
            }
          } else if (endpoint === 'save') {
            value = await store.save(payload)
            await refreshAfterWrite()
          } else if (endpoint === 'remove') {
            await store.remove(payload)
            value = null
            // Orphan-switch cleanup after the removal itself committed (the
            // preset id is the agent name — agents-dir rejects a frontmatter
            // name that differs from the file identity). Skipped when the
            // config seams are not injected or there is nothing to clean (no
            // config write for a plain delete); the write itself stays in
            // plan form so it merges into the latest snapshot. A cleanup
            // failure fails the request loud instead of leaving a
            // half-cleaned state.
            const removedId = isRecord(payload) && typeof payload.id === 'string' && payload.id !== '' ? payload.id : undefined
            if (switchDeps !== undefined && removedId !== undefined
              && orphanSwitchPlan(removedId, switchDeps.readConfig().current).length > 0) {
              const cleanup = await switchDeps.writeConfig((current) => orphanSwitchPlan(removedId, current))
              if (cleanup !== undefined) {
                // The file is already gone: best-effort refresh even when the
                // orphan cleanup failed, so the tool roster matches the disk.
                try { await refreshRoster() } catch { /* secondary failure is swallowed */ }
                switchError('write_failed', `开关条目清理失败：${cleanup}`)
              }
            }
            await refreshAfterWrite()
          } else {
            // switch-set: validate the envelope-shaped payload first, then run
            // the write inside the addressed agent's queue.
            if (!isRecord(payload)) switchError('invalid_input', 'payload 必须是对象')
            if (!isRecord(payload.patch)) switchError('invalid_input', 'patch 必须是对象', 'patch')
            const agent = payload.agent
            if (typeof agent !== 'string' || agent.trim() === '') switchError('invalid_input', 'agent 必填', 'agent')
            // issue#41-4 identity routing: a user `agy.md` and the built-in
            // member share the `agy` wire name. An explicit `kind: 'builtin'`
            // (the only defined literal) addresses the built-in member; without
            // a kind the roster owns the decision — a roster hit is the file
            // identity, and only a roster miss falls back to the built-in
            // member, which is exactly the shape pre-kind clients send.
            if (payload.kind !== undefined && payload.kind !== 'builtin') {
              switchError('invalid_input', 'kind 必须是 builtin 或省略', 'kind')
            }
            if (payload.kind === 'builtin' && agent !== AGY_AGENT) {
              switchError('invalid_input', 'kind=builtin 仅用于内置 agy 成员', 'kind')
            }
            const roster = listAgentFiles(directory).agents
            const inRoster = roster.some((file) => file.meta.name === agent)
            // issue#42-2 (documentation only, inherent to roster-based routing):
            // if an agy.md is created/deleted between the panel's `list` and
            // this switch-set call, `inRoster` can differ from what the panel
            // saw, so a bare `agy` write may land on the other identity. It
            // becomes visible on the next `list`. This TOCTOU window is a
            // property of name-based roster routing — no code fix is attempted.
            const isBuiltinAgy = payload.kind === 'builtin' || (agent === AGY_AGENT && !inRoster)
            const known = isBuiltinAgy || inRoster
            if (!known) switchError('unknown_agent', `未知的 agent：${agent}`, 'agent')
            const patch = (payload.patch ?? {}) as SwitchPatch
            validatePatch(agent, patch, isBuiltinAgy)
            const frontmatter = roster.find((file) => file.meta.name === agent)?.meta as AgentSwitchFrontmatter | undefined
            if (switchDeps === undefined) switchError('invalid_input', 'switch-set config seams are not injected')
            const enableWritten = (patch as Record<string, unknown>).enable !== undefined
            value = await withAgentLock(agent, async () => {
              const written = await handleSwitchSet(agent, patch, switchDeps, agyDeps, frontmatter, isBuiltinAgy)
              // The builtin agy writer already syncs the provider and refreshes
              // the roster once through its own hook; refreshing again here
              // would rebuild it 2–3 times per write (P1-2.4). A file
              // `agy.md` enable write still goes through switchPlan and must
              // refresh like any other file agent.
              if (enableWritten && !isBuiltinAgy) {
                // Only the enable switch changes the roster; the other five are
                // read live by the dispatch tools and need no re-registration.
                try { await refreshRoster() } catch (error) {
                  throw Object.assign(new Error(`开关已写入，但名册刷新失败，请刷新重试：${error instanceof Error ? error.message : String(error)}`), { code: 'roster_refresh_failed' })
                }
              }
              return written
            })
          }
          reply = { ok: true, value }
        } catch (error) {
          const detail = error instanceof Error ? error : new Error(String(error))
          const code = 'code' in detail && typeof detail.code === 'string' ? detail.code : 'io_error'
          const field = 'field' in detail && typeof detail.field === 'string' ? detail.field : undefined
          reply = { ok: false, error: detail.message, code, ...(field === undefined ? {} : { field }) }
        }
        return Response.json({ type: 'server-response', rpcId: envelope.data.rpcId, result: { ok: true, value: reply } })
      },
    })
  }
}
