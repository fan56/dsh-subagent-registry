/**
 * The `use_agent` tool: delegates to a locally-defined custom agent by name.
 *
 * The roster (available agent names + sanitized descriptions) is read once at
 * tool-definition time so the tool's static description lets the main
 * conversation model pick an agent by name. At execute time the target
 * `<agents-dir>/<name>.md` is re-read, its frontmatter `model` (a
 * `provider/model` route) is split into `agentOptions`, and its body is
 * passed as the child's `persona`. The effective model/thinking are the
 * COMPOSED runtime (see ./profile-resolution.ts): the frontmatter is the
 * baseline, and a workspace profile pin may override it per agent. The
 * delegation runs through the already-assembled `spawn` subagent provider
 * (same single-instance realm dsh uses), so the child is a real dsh
 * subagent with its own system prompt.
 *
 * When the same agent was already run in this conversation and that run was
 * interrupted (error, cancellation, crash, token limit), the tool instead
 * resumes the persisted child session and continues it from its partial work
 * (see `./resume.ts`), unless the caller passes `fresh: true`.
 *
 * @module dsh-subagent-registry/tool-run-agent
 */

import { existsSync, readFileSync, statSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import { defineTool } from '@deepseek-ai/dsh-tools'
import type { Context } from '@deepseek-ai/cordis'
// Type-only (erased at emit): alpha.3 moved JsonValue out of dsh-session to
// dsh-util-values — the same module dsh-tools itself sources it from.
import type { JsonValue } from '@deepseek-ai/dsh-util-values'
import type { ContentBlock, ReasoningEffortId } from '@deepseek-ai/dsh-llm'
import type { Agent } from '@deepseek-ai/dsh-agent'
import { resolveChildDepth, type SubagentResult, type SubagentStartRequest, type SubagentActivation, type SubagentActivationSpec } from '@deepseek-ai/dsh-subagent'
import type { Language } from './preset-contract.ts'
import {
  BUILTIN_AGY_ID,
  builtinAgyRosterLine,
  resolveBuiltinAgy,
  type BuiltinAgyDefinition,
} from './builtin-agy.ts'
import {
  ACP_CODES,
  AGY_THINKING_INVALID_MESSAGE,
  AGY_THINKING_NOT_AGY_MESSAGE,
  AcpError,
  acpErrorText,
  classifyAcpError,
} from './acp/errors.ts'
import { isPureResultHeader, stripResultHeader } from './acp/result-header.ts'
import type { SessionId } from '@deepseek-ai/dsh-session'
import { scopeOf, type ScopeKey } from '@deepseek-ai/dsh-scope'
import { assertTopLevelCaller, recordRegistryChild, releaseRegistryChild } from './caller-guard.ts'
import {
  legacySubagents,
  rc2ChildSurface,
  reserveChildComposition,
  releaseChildComposition,
  type ChildComposition,
  type DispatchRequest,
} from './host-compat.ts'
import { expandHome, listAgentFiles, parseAgentMarkdown, stripQuotes, type AgentFile, type ThinkingLevel } from './agents-dir.ts'
import { AGY_THINKING_TIERS } from './shared.ts'
import { composeAgentRuntime } from './profile-resolution.ts'
import {
  resolveAgentSwitches,
  type ResolvedAgentSwitches,
} from './agent-switches.ts'
import { decideBackgroundMode } from './interactive.ts'
import { asVolatileRef, type VolatileRef } from './ptc/config.ts'
import {
  buildContinuationPrompt,
  decideResume,
  driveResumedRun,
  findResumableRun,
  foregroundLabel,
  accountingTurnEnd,
  readStoredEvents,
  type ResumeMode,
} from './resume.ts'
import { buildCappedOutput, shouldArm, type RoundCapAgent, type RoundCapController, type RoundCapEntry } from './round-cap.ts'

/**
 * The `disabledAgents` config value in either shape it arrives in: the live
 * volatile reference the loader hands `apply` (hot-swapped on a settings
 * write), or a plain array (tests, hand-built configs). Absent = nothing
 * disabled.
 */
export type DisabledAgentsInput = VolatileRef<readonly string[]> | readonly string[] | undefined

/** The volatile per-agent switch dictionary, or a plain value in tests/older hosts. */
export type AgentSwitchesInput =
  | VolatileRef<Readonly<Record<string, unknown>> | null | undefined>
  | Readonly<Record<string, unknown>>
  | null
  | undefined

/** The volatile round-cap grace value, or a plain value in tests/older hosts. */
export type RoundCapGraceInput = VolatileRef<number | null | undefined> | number | null | undefined

/** Frozen per-dispatch budget passed to T5a before startActivation. */
export interface AgentRoundCapSettings {
  readonly cap: number | null
  readonly grace: number
}

/** Read the current disabled-agent list out of either input shape. */
export function currentDisabledAgents(input: DisabledAgentsInput): readonly string[] {
  return input === undefined ? [] : asVolatileRef(input).get() ?? []
}

/** Read the whole switch dictionary at execute time so hot swaps apply immediately. */
export function currentAgentSwitches(input: AgentSwitchesInput): Readonly<Record<string, unknown>> | null | undefined {
  return input === undefined || input === null ? undefined : asVolatileRef(input).get()
}

/** Normalize the live grace value; the schema default is seven rounds. */
export function currentRoundCapGrace(input: RoundCapGraceInput): number {
  if (input === undefined || input === null) return 7
  const value = asVolatileRef(input).get()
  return typeof value === 'number' && Number.isInteger(value) ? Math.max(0, value) : 7
}

/** Foreground one-shot runs retain their ledger entry until the caller consumes the result. */
const foregroundRoundCapChildren = new Set<string>()

/** Mark a caller-delivery child as a foreground ledger holder (idempotent). */
export function holdForegroundRoundCap(childId: unknown): void {
  if (childId !== undefined && childId !== null) foregroundRoundCapChildren.add(String(childId))
}

/** Release a foreground ledger holder after settlement or failed activation. */
export function releaseForegroundRoundCap(childId: unknown): void {
  if (childId !== undefined && childId !== null) foregroundRoundCapChildren.delete(String(childId))
}

/** Whether subagent/end must preserve this entry for foreground result routing. */
export function isForegroundRoundCapChild(childId: unknown): boolean {
  return childId !== undefined && childId !== null && foregroundRoundCapChildren.has(String(childId))
}

/** Arm and register a round-cap ledger entry when all ownership predicates hold. */
export function armRoundCapIfNeeded(input: {
  controller: RoundCapController | undefined
  childId: string
  parentId: string
  parent: unknown
  agent?: RoundCapAgent | null
  cap: number | null | undefined
  grace: number
  boundarySeq?: number
  registryDispatched: boolean
  isWebMounted: (() => boolean) | undefined
}): RoundCapEntry | undefined {
  if (
    input.controller === undefined
    || input.cap === null
    || input.cap === undefined
    || !shouldArm({
      registryDispatched: input.registryDispatched,
      webMounted: input.isWebMounted?.() === true,
      callerIsTui: isTuiSurfaceAgent(input.parent),
    })
  ) return undefined
  return input.controller.register({
    childId: input.childId,
    parentId: input.parentId,
    agent: input.agent ?? null,
    cap: input.cap,
    grace: input.grace,
    boundarySeq: input.boundarySeq ?? 0,
  })
}

/** Resolve the same frozen cap/grace pair for a fresh, resumed, or ask_agent activation. */
export function roundCapSettingsForAgent(
  agentName: string,
  meta: AgentFile['meta'],
  cfg: Pick<RunAgentConfig, 'agentSwitches' | 'roundCapGrace' | 'resume'>,
): AgentRoundCapSettings {
  // cap depends only on inline agentSwitches.maxRounds and frontmatter.maxRounds,
  // never on modelProfile — skip composeAgentRuntime's directory walk & JSON read.
  const switches = resolveAgentSwitches(agentName, {
    switches: currentAgentSwitches(cfg.agentSwitches),
    modelProfile: undefined,
    frontmatter: meta,
    defaults: { resume: cfg.resume },
  })
  return { cap: switches.cap, grace: currentRoundCapGrace(cfg.roundCapGrace) }
}

/** Read the TUI's in-process surface marker from the calling agent's scope. */
export function isTuiSurfaceAgent(agent: unknown): boolean {
  if (agent === null || typeof agent !== 'object') return false
  const ctx = (agent as { readonly ctx?: unknown }).ctx
  if (ctx === null || typeof ctx !== 'object' || typeof (ctx as { get?: unknown }).get !== 'function') return false
  try {
    return (ctx as { get(name: string): unknown }).get('dshTuiSurface') === true
  } catch {
    return false
  }
}

/** Whether one agent name is toggled off through the `disabledAgents` key. */
export function isAgentDisabled(name: string, input: DisabledAgentsInput): boolean {
  return currentDisabledAgents(input).includes(name)
}

/** The writable knob surface for this plugin (a subset of the Config schema). */
export interface RunAgentConfig {
  agentsDir: string
  provider: string
  toolName: string
  resume?: ResumeMode
  leafDenyTools?: readonly string[]
  askToolName?: string
  disabledAgents?: DisabledAgentsInput
  agentSwitches?: AgentSwitchesInput
  roundCapGrace?: RoundCapGraceInput
  roundCapController?: RoundCapController
  isWebMounted?: () => boolean
  agy?: {
    enabled: boolean
    resolveExecutable: (name: string) => string | undefined
  }
  agyModel?: string
  agyBackground?: boolean | VolatileRef<boolean>
  agyThinking?: string | VolatileRef<string>
  agyTimeoutMs?: number | VolatileRef<number>
  agyBackgroundTimeoutMs?: number | VolatileRef<number>
  language?: Language
}

/** Per-call tiers accepted by agy; omission leaves the configured/default tier unchanged. */
const AGY_THINKING_OPTIONS = AGY_THINKING_TIERS

function isInvalidAgyThinking(value: unknown): boolean {
  return typeof value !== 'string' || !(AGY_THINKING_OPTIONS as readonly string[]).includes(value)
}

/** Check whether a user-owned `<name>.md` file exists (valid or broken) without scanning the dir. */
export function hasAgentFile(dir: string, name: string): boolean {
  try {
    return statSync(join(dir, `${name}.md`)).isFile()
  } catch {
    return false
  }
}

/** Inputs of the built-in member visibility check (pure, injected seams). */
export interface AgyRoutingInput {
  enabled: boolean
  resolveExecutable: (name: string) => string | undefined
  disabledAgents?: DisabledAgentsInput
  language?: Language
}

/**
 * Resolve the built-in definition ignoring the roster toggle — execute needs
 * this shape so a model that hard-names a toggled-off agy gets the same
 * "disabled" error as any other agent instead of "unknown agent". A user-owned
 * `agy.md` (valid OR broken) always shadows the built-in; the async executable
 * lookup lives in the caller's cached resolver.
 */
export function builtinAgyIgnoringToggle(dir: string, input: AgyRoutingInput): BuiltinAgyDefinition | undefined {
  if (input.enabled !== true) return undefined
  const shadowed = hasAgentFile(dir, BUILTIN_AGY_ID)
  return resolveBuiltinAgy({
    language: input.language ?? 'zh',
    enabled: true,
    resolveExecutable: input.resolveExecutable,
    parseUserAgent: (name) => (name === BUILTIN_AGY_ID && shadowed ? { ok: true } : undefined),
  })
}

/** Resolve the built-in agy definition visible in the roster (toggle applied). */
export function visibleBuiltinAgy(dir: string, input: AgyRoutingInput): BuiltinAgyDefinition | undefined {
  const definition = builtinAgyIgnoringToggle(dir, input)
  if (definition === undefined) return undefined
  if (currentDisabledAgents(input.disabledAgents).includes(BUILTIN_AGY_ID)) return undefined
  return definition
}

/** Collect the built-in agy inputs from the tool config into the pure seam. */
function agyRoutingOf(cfg: RunAgentConfig): AgyRoutingInput {
  return {
    enabled: cfg.agy?.enabled === true,
    resolveExecutable: cfg.agy?.resolveExecutable ?? (() => undefined),
    disabledAgents: cfg.disabledAgents,
    language: cfg.language,
  }
}

/** Built-in `agy` definition and roster formatting for `use_agent`. */
export const SPAWN_TOOL_NAMES = [
  'subagent', 'subagent_fork', 'subagent_codex', 'subagent_claude_code', 'workflow', 'ralph',
] as const

/** Intersect mandatory spawn names + toolName + leafDenyTools with host-registered names. */
export function leafDenyList(
  toolName: string,
  leafDenyTools?: readonly string[],
  hostKnown?: ReadonlySet<string>,
): readonly string[] {
  const union = [...new Set([...SPAWN_TOOL_NAMES, toolName, ...(leafDenyTools ?? [])])]
  return hostKnown ? union.filter(name => hostKnown.has(name)) : union
}

/**
 * The names the host would accept in a `tools.restrict()` filter for the
 * plugin's own context — `ctx.tools.view().restrictableNames`, read
 * defensively: older hosts may lack `view()`, and anything unexpected here
 * must degrade to "pass the default list verbatim" (the pre-0.1.7 behavior),
 * never to "deny nothing".
 */
export function resolveHostToolNames(ctx: Context, scope?: ScopeKey): ReadonlySet<string> | undefined {
  try {
    // `view` is private in the host's ToolRuntime typing but callable at
    // runtime; the double cast keeps this compilation-independent of it.
    const names = (ctx as unknown as {
      tools?: { view?: (scope?: ScopeKey) => { restrictableNames?: unknown } }
    }).tools?.view?.(scope)?.restrictableNames
    return names instanceof Set ? names : undefined
  } catch {
    return undefined
  }
}

// ---------------------------------------------------------------------------
// Diagnostics: mandatory spawners dropped by the host intersection, and inert
// nesting fields. Both are warnings only — neither changes a dispatch.
// ---------------------------------------------------------------------------

/** Mandatory spawn-tool names the host does NOT register (so the intersect
 * in {@link leafDenyList} drops them). `undefined` means the host exposed no
 * restrictable-name view, so no intersection — and no drop — happened. */
export function missingSpawnTools(hostKnown?: ReadonlySet<string>): readonly string[] {
  if (hostKnown === undefined) return []
  return SPAWN_TOOL_NAMES.filter(name => !hostKnown.has(name))
}

/** Stable diagnostic text for the mandatory names the host cannot deny. */
export function spawnToolWarningMessage(missing: readonly string[]): string {
  return (
    `dsh-subagent-registry: the host does not register mandatory spawn tool(s) ${missing.join(', ')}; ` +
    `they are dropped from the child deny list by the host-known intersection — verify the host cannot re-expose them`
  )
}

/** Emit a diagnostic through the host logger when present, else console.warn. */
export function warnWithLogger(ctx: Context, message: string): void {
  const logger = (ctx as unknown as { logger?: { warn?: (message: string) => void } }).logger
  if (logger != null && typeof logger.warn === 'function') logger.warn(message)
  else console.warn(message)
}

/**
 * Warn whenever the host-known intersection drops a mandatory spawn tool.
 * Silently losing a name would let a child keep a spawner the plugin promised
 * to deny, so the omission is always reported. No-op when the host view is
 * unavailable (the deny list is then passed verbatim, nothing is dropped).
 */
export function warnMissingSpawnTools(ctx: Context, hostKnown?: ReadonlySet<string>): void {
  const missing = missingSpawnTools(hostKnown)
  if (missing.length === 0) return
  warnWithLogger(ctx, spawnToolWarningMessage(missing))
}

/** Inert nesting fields that are explicitly set and therefore deprecated. */
export function deprecatedDelegationFields(input: {
  deepDeclared?: boolean
  maxDepth?: unknown
}): readonly string[] {
  const fields: string[] = []
  if (input.deepDeclared === true) fields.push('deep')
  if (input.maxDepth !== undefined) fields.push('maxDepth')
  return fields
}

/** Stable deprecation text; the fields remain parsed/validated but inert. */
export function delegationDeprecationMessage(fields: readonly string[]): string {
  return (
    `dsh-subagent-registry: ${fields.join(' and ')} is deprecated and inert ` +
    `(subagents cannot spawn subagents); remove it from the agent frontmatter / start request`
  )
}

/** Warn for deprecated nesting fields. The dispatch is unchanged. */
export function warnDeprecatedDelegation(ctx: Context, input: {
  deepDeclared?: boolean
  maxDepth?: unknown
}): void {
  const fields = deprecatedDelegationFields(input)
  if (fields.length === 0) return
  warnWithLogger(ctx, delegationDeprecationMessage(fields))
}

/** Join text blocks from a canonical block array without trusting values. */
export function textOf(output: readonly unknown[]): string {
  return output
    .flatMap((block) => {
      if (typeof block !== 'object' || block === null) return []
      const candidate = block as { type?: unknown; text?: unknown }
      return candidate.type === 'text' && typeof candidate.text === 'string' ? [candidate.text] : []
    })
    .join('')
}

/**
 * Sanitize a frontmatter `description` into clean display prose:
 * 1. drop the leading run of backslashes left by an escaped-quote residue
 *    (`\\\\"…"`), 2. peel one pair of surrounding quotes, 3. drop any stray
 *    backslashes, 4. drop a `>` wedged between two CJK characters (markdown
 *    blockquote artifact, e.g. `稳>定性`), 5. collapse whitespace.
 */
export function sanitizeDescription(raw: string): string {
  let s = stripQuotes((raw ?? '').replace(/^\\+/, '').trim())
  s = s.replace(/\\/g, '')
  s = s.replace(/([\u4e00-\u9fff]|[\u3400-\u4dbf])>([\u4e00-\u9fff]|[\u3400-\u4dbf])/g, '$1$2')
  return s.replace(/\s+/g, ' ').trim()
}

/** One roster entry for the tool description. */
interface Roster {
  rosterText: string
  names: readonly string[]
  nameList: string
  agyMember: BuiltinAgyDefinition | undefined
}

/**
 * Build the static roster (agents already sorted by listAgentFiles).
 * `disabledAgents` names are excluded entirely — the toggle is a roster
 * filter, never a file operation (see {@link RunAgentConfig.disabledAgents}).
 */
function buildRoster(dir: string, cfg: RunAgentConfig): Roster {
  const { agents, broken } = listAgentFiles(dir)
  const disabledSet = new Set(currentDisabledAgents(cfg.disabledAgents))
  const lines: string[] = []
  const names: string[] = []
  for (const agent of agents) {
    if (disabledSet.has(agent.meta.name)) continue
    const label = agent.meta.displayName !== undefined
      ? `${agent.meta.name} (${agent.meta.displayName})`
      : agent.meta.name
    lines.push(`- ${label}: ${sanitizeDescription(agent.meta.description ?? '')}`)
    names.push(agent.meta.name)
  }
  // Built-in external member: only when enabled, resolvable, not toggled off,
  // and no user-owned agy.md shadows it (valid or broken).
  const routing = agyRoutingOf(cfg)
  const candidateAgy = routing.enabled === true
    ? resolveBuiltinAgy({
        language: routing.language ?? 'zh',
        enabled: true,
        resolveExecutable: routing.resolveExecutable,
        parseUserAgent: (name) => (name === BUILTIN_AGY_ID && (hasAgentFile(dir, BUILTIN_AGY_ID) || broken.some((b) => b.path.endsWith(`/${BUILTIN_AGY_ID}.md`))) ? { ok: true } : undefined),
      })
    : undefined
  const agyMember = candidateAgy !== undefined && !disabledSet.has(BUILTIN_AGY_ID) ? candidateAgy : undefined
  if (agyMember !== undefined) {
    lines.push(builtinAgyRosterLine(agyMember))
    names.push(agyMember.name)
  }
  if (broken.length > 0) {
    lines.push(`- (unparsable agents excluded: ${broken.map((b) => b.path).join(', ')})`)
  }
  return { rosterText: lines.join('\n'), names, nameList: names.join(', '), agyMember }
}

/**
 * Split a dsh model route (`provider/model`) into `agentOptions`. Tolerant of
 * suffixes and unusual shapes (e.g. `deepseek-v4-flash（正式版）`): the first
 * slash splits provider from model and trailing parenthetical notes are kept
 * in the model string. A value without a slash yields provider-only routing.
 */
export function splitModel(model: string): { provider?: string; model?: string } {
  const value = model?.trim() ?? ''
  if (value === '') return {}
  const slash = value.indexOf('/')
  if (slash < 0) return { provider: value }
  return {
    provider: value.slice(0, slash).trim(),
    model: value.slice(slash + 1).trim(),
  }
}

interface ModelEffortInfo {
  reasoning?: { efforts?: readonly { id: string }[] }
}

/** Resolve efforts for the composed route; unavailable metadata follows the T2 pass-through contract. */
async function supportedModelEfforts(
  ctx: Context,
  model: string | undefined,
  signal: AbortSignal,
): Promise<readonly string[] | undefined> {
  if (model === undefined) return undefined
  const route = splitModel(model)
  if (route.provider === undefined || route.model === undefined) return undefined
  // A cordis context throws on `ctx.llm` when the service was not injected
  // into this plugin's fiber (hosts mount the plugin without `inject: ['llm']`).
  // Unavailable metadata must degrade to the T2 pass-through contract, not
  // abort the dispatch.
  let llm: { resolveModelInfo?: (provider: string, model: string, signal?: AbortSignal) => Promise<ModelEffortInfo | null | undefined> } | undefined
  try {
    llm = (ctx as unknown as {
      llm?: { resolveModelInfo?: (provider: string, model: string, signal?: AbortSignal) => Promise<ModelEffortInfo | null | undefined> }
    }).llm
  } catch {
    return undefined
  }
  if (typeof llm?.resolveModelInfo !== 'function') return undefined
  try {
    const info = await llm.resolveModelInfo(route.provider, route.model, signal)
    return info?.reasoning?.efforts?.map((effort) => effort.id)
  } catch {
    return undefined
  }
}

/** One shared prefix shape for fresh foreground, background-start, and resume outputs. */
function switchNoticeBlocks(switches: ResolvedAgentSwitches): ContentBlock[] {
  return switches.notice === undefined ? [] : [{ type: 'text', text: switches.notice }]
}

/** Inputs of the request builder, factored apart from the tool's execute closure. */
export interface BuildStartRequestInput {
  agentName: string
  prompt: string
  parent: { options: { subagentDepth?: number }; session: { header: { delegationDepth?: number } } }
  persona: string
  /** @deprecated Inert compatibility field (subagents cannot spawn subagents). */
  deep: number
  toolName: string
  leafDenyTools?: readonly string[]
  hostKnownTools?: ReadonlySet<string>
  model?: string
  displayName?: string
  thinking?: ThinkingLevel
}

/**
 * Build the one-shot subagent start request for one custom agent.
 *
 * Every child gets a `toolFilter` deny list that removes every agent-spawning
 * tool from its registry (the in-process driver applies it as a scoped
 * `tools.restrict()` in the creation window, so the tools vanish from the
 * prompt AND refuse to execute). The child keeps its full non-spawn tool set.
 * `deep` is an inert compatibility field: it no longer produces a `maxDepth`
 * or any nested spawn capability — subagents cannot call subagents.
 */
function buildRouteOptions(
  model: string | undefined,
  thinking: string | undefined,
): { provider?: string; model?: string; reasoningEffort?: ReasoningEffortId } | undefined {
  const routeOptions: { provider?: string; model?: string; reasoningEffort?: ReasoningEffortId } = {
    ...(model !== undefined ? splitModel(model) : {}),
    ...(thinking !== undefined ? { reasoningEffort: thinking as ReasoningEffortId } : {}),
  }
  return Object.keys(routeOptions).length > 0 ? routeOptions : undefined
}

export function buildStartRequest(input: BuildStartRequestInput): Omit<SubagentStartRequest, 'signal'> & ChildComposition {
  const { agentName, prompt, parent, persona, toolName, leafDenyTools, hostKnownTools, model, displayName, thinking } = input
  // TODO(alpha): expose a frontmatter `maxTokens` → `agentOptions.maxTokens`
  //   (native since v0.1.2-alpha) alongside model/thinking.
  const routeOptions = buildRouteOptions(model, thinking)
  // The inline `persona`/`toolFilter` composition is read by the 0.2.0 line's
  // start request; the 0.2.1 line's dispatch strips it back off and reserves
  // it out-of-band (see `activateWithReservedComposition`).
  const request: Omit<SubagentStartRequest, 'signal'> & ChildComposition = {
    label: displayName ?? agentName,
    prompt: [{ type: 'text', text: prompt }],
    parent: parent as Parameters<typeof resolveChildDepth>[0],
    persona,
    // Every child: strip every spawn capability. No maxDepth — nested
    // subagents are unsupported, not depth-budgeted.
    toolFilter: {
      deny: [...leafDenyList(toolName, leafDenyTools, hostKnownTools)],
    },
    ...(routeOptions !== undefined ? { agentOptions: routeOptions } : {}),
  }
  return request
}

interface ForegroundRun {
  readonly childId: SessionId
  readonly result: Promise<SubagentResult>
  cancel?(): void
  dispose(): Promise<void>
}

/**
 * Caller cancellation owns accepted foreground work until teardown finishes.
 * The activation result is raced against an abort promise: a rejection is
 * synchronous (never waits for a run that hangs after cancellation), the race
 * settles once, and `dispose()` is idempotent. The child's own output blocks
 * are returned verbatim — no provenance block, no aggregation. The dispatch
 * caller may prefix the shared inline-switch downgrade notice.
 */
async function settleForegroundRun(ctx: Context, run: ForegroundRun, agentName: string, signal: AbortSignal): Promise<readonly ContentBlock[]> {
  let disposal: Promise<void> | undefined
  const dispose = () => disposal ??= Promise.resolve().then(() => run.dispose())
  let abortHandled = false
  let rejectAbort!: (error: unknown) => void
  const aborted = new Promise<never>((_resolve, reject) => { rejectAbort = reject })
  const onAbort = () => {
    if (abortHandled) return
    abortHandled = true
    if (run.cancel) run.cancel()
    else void dispose().catch(() => {})
    rejectAbort(new DOMException('subagent run aborted', 'AbortError'))
  }
  signal.addEventListener('abort', onAbort, { once: true })
  if (signal.aborted) onAbort()
  const [execution] = await Promise.allSettled([
    Promise.race([
      run.result.then(async (result) => {
      if (result.stopReason !== 'completed') {
        const headline = `${stopReasonError(String(result.stopReason))} (agent "${agentName}")`
        // A failed agy run puts its result header in a standalone first text
        // block. Inspect blocks before joining: concatenating that block with
        // the next one would put real output on the header's first line and
        // make the parser miss it. A header-only block is metadata, not partial
        // model output; a header prefix inside one block is stripped as well.
        const first = result.output[0]
        let partial: string
        if (typeof first === 'object' && first !== null && first.type === 'text' && typeof first.text === 'string') {
          if (isPureResultHeader(first.text)) {
            partial = textOf(result.output.slice(1)).trim()
          } else {
            const stripped = stripResultHeader(first.text)
            partial = (stripped.header === null
              ? textOf(result.output)
              : textOf([{ type: 'text', text: stripped.rest }, ...result.output.slice(1)])).trim()
          }
        } else {
          partial = textOf(result.output).trim()
        }
        const parts = [partial.length === 0 ? headline : `${headline}\nPartial output before the run ended:\n${partial}`]
        let diagnostic = result.diagnostic
        if (!diagnostic && result.stopReason === 'error') {
          try {
            const events = await readStoredEvents(ctx, run.childId, { signal })
            const end = events && accountingTurnEnd(events)
            diagnostic = (end?.data as { reason?: { error?: { message?: string } } } | undefined)?.reason?.error?.message
          } catch {
            // Best-effort detail must not replace the original run failure.
          }
        }
        if (diagnostic) parts.push(`Child diagnostic: ${diagnostic}`)
        throw new Error(parts.join('\n'))
      }
        return result.output
      }),
      aborted,
    ]),
  ])
  signal.removeEventListener('abort', onAbort)
  const [released] = await Promise.allSettled([dispose()])
  if (execution.status === 'rejected') {
    if (released.status === 'rejected') throw new AggregateError(
      [execution.reason, released.reason],
      `subagent run failed: ${String(execution.reason)}; dispose failed: ${String(released.reason)}`,
    )
    throw execution.reason
  }
  if (released.status === 'rejected') throw released.reason
  return execution.value
}

/** Start one fresh child on a legacy host: the service's one-shot result, no descendant join or drain. */
async function startLegacyForeground(
  ctx: Context,
  provider: string,
  request: SubagentStartRequest & ChildComposition,
  parent: Agent,
): Promise<ForegroundRun> {
  // Identity first: a child that reached this handler must not make the host
  // create another child, even on the legacy start path.
  assertTopLevelCaller({ agent: parent })
  const run = await legacySubagents(ctx).start(provider, request)
  recordRegistryChild(run.id)
  return {
    childId: run.id,
    result: run.result,
    ...(run.localAgent !== undefined ? { cancel: () => run.localAgent?.cancel({ kind: 'parent' }) } : {}),
    dispose: async () => {
      releaseRegistryChild(run.id)
      await run.dispose()
    },
  }
}

/**
 * Start one fresh child on an activation host (the 0.2.1 line). The start
 * request no longer carries `persona`/`toolFilter` — the composition rides
 * out-of-band: the child's durable id is reserved up front, the inline fields
 * are parked under it (`reserveChildComposition`), and the id rides the spec;
 * the `subagent/start` listener (`installChildCompositionListener`) installs
 * them on the child scope at the start edge, before the first prompt is
 * queued. A dispatch that never reaches the start edge releases the
 * reservation.
 */
async function activateWithReservedComposition(
  ctx: Context,
  provider: string,
  label: string,
  request: DispatchRequest,
  signal: AbortSignal,
  delivery: 'parent' | 'caller',
  parent: Agent,
  roundCap: AgentRoundCapSettings,
  roundCapController: RoundCapController | undefined,
  isWebMounted: (() => boolean) | undefined,
): Promise<SubagentActivation> {
  // Identity first: no id reservation, composition record or host call for a
  // nested / unverifiable caller.
  assertTopLevelCaller({ agent: parent })
  // T5a seam: `roundCap` is frozen by the dispatch caller and must be read here
  // to pre-register the ledger entry before startActivation publishes the child.
  const childId = randomUUID() as SessionId
  reserveChildComposition(childId, parent.id, {
    persona: request.persona,
    ...(request.toolFilter !== undefined ? { toolFilter: request.toolFilter } : {}),
  })
  const armedEntry = armRoundCapIfNeeded({
    controller: roundCapController,
    childId,
    parentId: parent.id,
    parent,
    cap: roundCap.cap,
    grace: roundCap.grace,
    registryDispatched: true,
    isWebMounted,
  })
  if (armedEntry !== undefined && delivery === 'caller') holdForegroundRoundCap(childId)
  let activation: SubagentActivation
  try {
    // 0.2.2-rc.2 flattened `SubagentActivationSpec`: pre-rc.2 lines read nested `request`.
    const spec = (rc2ChildSurface(ctx)
      ? { provider, label, childId, signal, delivery, ...request }
      : { provider, label, childId, signal, delivery, request }) as SubagentActivationSpec
    activation = await ctx.subagents.startActivation(spec)
  } catch (error) {
    if (armedEntry !== undefined && roundCapController !== undefined) roundCapController.unregister(childId)
    releaseForegroundRoundCap(childId)
    releaseChildComposition(childId)
    throw error
  }
  if (armedEntry !== undefined && roundCapController !== undefined) {
    const child = ctx.agents.get(childId)
    if (child !== undefined) roundCapController.bindAgent(childId, child)
  }
  return activation
}

/** Per-dispatch ACP fields forwarded verbatim to the external provider. */
export interface ExternalActivationFields {
  thinking?: string
  background?: boolean
  agyTimeoutMs?: number
  agyBackgroundTimeoutMs?: number
}

/**
 * Start one external one-shot activation (the built-in `agy` member) with the
 * MINIMAL spec: no `childId`, no `name`, no `persona`/`toolFilter` reservation.
 * Those fields belong to in-process children; an external provider rejects
 * a reserved childId as UNSUPPORTED_CAPABILITY and has no local Agent to carry
 * a parked composition. The persona is inlined into `prompt` by the caller.
 *
 * `model` and `fields` are optional per-dispatch ACP settings. They ride as
 * extra spec fields (not `agentOptions`, which this provider does not advertise)
 * and the host manager forwards them verbatim to `provider.start`.
 */
export async function activateExternal(
  ctx: Context,
  provider: string,
  label: string,
  prompt: ContentBlock[],
  signal: AbortSignal,
  delivery: 'parent' | 'caller',
  parent: Agent,
  model?: string,
  fields: ExternalActivationFields = {},
): Promise<SubagentActivation> {
  assertTopLevelCaller({ agent: parent })
  const spec: SubagentActivationSpec & ExternalActivationFields & { model?: string } = {
    provider, label, prompt, parent, signal, delivery,
  }
  if (model !== undefined && model !== '') spec.model = model
  if (fields.thinking !== undefined && fields.thinking !== '') spec.thinking = fields.thinking
  if (fields.background !== undefined) spec.background = fields.background
  if (fields.agyTimeoutMs !== undefined) spec.agyTimeoutMs = fields.agyTimeoutMs
  if (fields.agyBackgroundTimeoutMs !== undefined) spec.agyBackgroundTimeoutMs = fields.agyBackgroundTimeoutMs
  return await ctx.subagents.startActivation(spec)
}

/** Map a non-`completed` stop reason to a human headline for the parent model. */
export function stopReasonError(reason: string): string {
  switch (reason) {
    case 'completed': return ''
    case 'aborted': return 'subagent run was cancelled'
    case 'error': return 'subagent run failed'
    case 'max-tokens': return 'subagent run hit its token limit before finishing'
    case 'refusal': return 'subagent declined the task'
    default: return `subagent run ended abnormally (${reason})`
  }
}

/** Read + parse one agent file, throwing a friendly, roster-aware error. */
export function loadAgent(dir: string, name: string, available: string[]): AgentFile {
  const target = join(dir, `${name}.md`)
  let text: string
  try {
    text = readFileSync(target, 'utf8')
  } catch {
    const hint = available.length > 0 ? `available agents: ${available.join(', ')}` : 'no agents defined in this directory'
    throw new Error(`unknown agent "${name}" — no ${name}.md in ${dir} (${hint})`)
  }
  const parsed = parseAgentMarkdown(text, target)
  if (!parsed.ok) {
    throw new Error(`agent "${name}": ${parsed.error}`)
  }
  return parsed.agent
}

/** The cordis `ctx.tools.register`-ready definition for the `use_agent` tool. */
export function runAgentTool(ctx: Context, cfg: RunAgentConfig) {
  const dir = expandHome(cfg.agentsDir)
  // Roster snapshot for the static description: disabled agents are excluded
  // at build time (refreshRoster rebuilds the definition when the toggle
  // changes). The execute-time check below re-reads the live value, so a
  // hot-swap takes effect immediately even before the description refreshes.
  const { rosterText, names: rosterNames, nameList, agyMember } = buildRoster(dir, cfg)
  // S7: use_agent itself is concurrency-safe, but agy runs are capped and
  // over-cap calls fail immediately — teach the model to dispatch one at a time.
  // A stopped agy run is a user decision, not a transient failure: suppress the
  // model's tendency to re-dispatch on its own after a cancellation settlement.
  const agyNote = agyMember === undefined ? '' :
    `\nExternal member "${agyMember.name}" (${agyMember.displayName}) runs over ACP with a self-contained prompt. ` +
    `It defaults to background dispatch (agyBackground): after the handshake the call returns a subagent id, ` +
    `and the host delivers the result back to this conversation as a settlement notice. Pass background=false ` +
    `to wait for the result instead. External tasks cannot be followed up with ${cfg.askToolName ?? 'ask_agent'} ` +
    `or send_message; other faces can only wait for settlement or timeout.` +
    `\nDispatch agy tasks ONE AT A TIME — this tool is concurrency-safe, but agy runs are capped (see ` +
    `agyMaxConcurrent); a second parallel call over the cap fails immediately with ACP_BUSY. While the main ` +
    `agent is working in a directory, do not dispatch agy to modify that same directory.` +
    `\nPass agyModel to pick a model family for this one call (a valid ACP model family such as ` +
    `"claude-sonnet-5-5"); it overrides the agyModel config key and is refused for any other agent. ` +
    `Pass agyThinking (low, medium, high, or xhigh) to select a thinking tier for this call; omission uses ` +
    `the agyThinking config value when set, otherwise agy's default. It is also refused for any other agent.` +
    `\nA cancelled agy run is NOT a transient error: if the user pressed stop, or the result says the run ` +
    `was cancelled/aborted (ACP_ABORTED / "subagent run was cancelled") — do NOT retry the same task on ` +
    `your own. Report the cancellation and wait for the user's instruction; re-dispatch only if the user ` +
    `explicitly asks for it.`
  const description =
    `Call one of the locally-defined custom agents by name. These are your own ` +
    `custom sub-agents (defined in ${dir}/<name>.md); each runs as its own ` +
    `subagent with its own system prompt and returns its result. ` +
    `Pass the exact agent name and a self-contained prompt (the subagent does ` +
    `not see this conversation, so include everything it needs). ` +
    `Per-agent inline settings can affect the model, thinking level, dispatch mode, ` +
    `resume behavior, and round cap; explicit per-call arguments still take precedence. ` +
    `If a previous run of the same agent in this conversation was interrupted ` +
    `(error, cancellation, crash, or token limit), the call resumes it from its saved ` +
    `partial work when the effective resume setting allows; on a resume the prompt is ` +
    `only shown to the subagent as the reworded request (the original task is already ` +
    `in its context). Pass fresh=true to force a clean restart, or resume=true to ` +
    `require a resume.\n` +
    `Set background=true to start the agent as a durable background conversation ` +
    `instead: the call returns the subagent's id immediately, the agent keeps its ` +
    `session across turns, and you can follow up with ${cfg.askToolName ?? 'ask_agent'} ` +
    `(waits for the reply) or the base send_message (steer only) while the runtime ` +
    `notifies you when the run settles. Background dispatch ignores resume/fresh — ` +
    `it always opens the agent's new conversation.${agyNote}\n` +
    `Available agents:\n${rosterText}`

  const backgroundDescription = agyMember === undefined
    ? 'Start the agent as a durable background conversation and return its subagent id immediately instead of waiting for the result. Follow up with ask_agent or send_message. Ordinary custom agents default to their background frontmatter, else false. Per-agent inline settings may select this mode when the argument is omitted. Mutually exclusive with resume.'
    : 'Start the agent as a durable background conversation and return its subagent id immediately instead of waiting for the result. Follow up with ask_agent or send_message. Ordinary custom agents default to their background frontmatter, else false; the built-in agy member defaults to the opposite, agyBackground (true by default). Per-agent inline settings may select this mode when the argument is omitted. Mutually exclusive with resume.'
  const baseParameters = {
    agent: {
      type: 'string' as const,
      required: true as const,
      description: `The name of the local agent to run. One of: ${nameList}`,
    },
    prompt: {
      type: 'string' as const,
      required: true as const,
      description: 'The complete, self-contained task for the selected agent.',
    },
    resume: {
      type: 'boolean' as const,
      description:
        'Require continuing this agent\'s previous interrupted run from its saved partial work; fails if none exists. Mutually exclusive with fresh.',
    },
    fresh: {
      type: 'boolean' as const,
      description: 'Force a clean start, ignoring any interrupted previous run of this agent.',
    },
    background: {
      type: 'boolean' as const,
      description: backgroundDescription,
    },
  }
  const agyParameters = {
    agyModel: {
      type: 'string' as const,
      description:
        'Optional model family for the built-in agy member only, e.g. "claude-sonnet-5-5" (no thinking-tier suffix). Overrides the agyModel plugin config for this call; passing it for any other agent is an error.',
    },
    agyThinking: {
      type: 'string' as const,
      enum: [...AGY_THINKING_OPTIONS],
      description:
        'Optional thinking tier for the built-in agy member only: low, medium, high, or xhigh. Omit to use the agyThinking config value when set, otherwise agy\'s default. Passing it for any other agent is an error.',
    },
  }

  const tool = defineTool({
    name: cfg.toolName,
    description,
    parameters: agyMember === undefined ? baseParameters : { ...baseParameters, ...agyParameters },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          kind: { type: 'string', required: true },
          output: { type: 'array', required: true, items: { type: 'json' } },
          subagentId: { type: 'string' },
          label: { type: 'string' },
        },
      },
      render: (_args, value) => [{ type: 'text', text: textOf(value.output) }],
    },
    isConcurrencySafe: () => true,
    async execute(args, exec) {
      // Identity first: a child (registry-spawned or host-forked) or any caller
      // whose identity cannot be verified is refused before any host read,
      // file read, record write or event emission.
      assertTopLevelCaller(exec)
      const parent = exec.agent as Agent
      // Read after registration, in the caller's scope, including this dispatch tool.
      const hostKnownTools = resolveHostToolNames(ctx, scopeOf(parent.ctx ?? ctx))
      // A mandatory spawner missing from the host's restrictable names is
      // dropped by the intersection below; report it instead of losing it
      // silently. No-op when the host view is unavailable (nothing dropped).
      warnMissingSpawnTools(ctx, hostKnownTools)
      if (args.resume === true && args.fresh === true) {
        throw new Error(`${cfg.toolName}: "resume" and "fresh" are mutually exclusive — pass at most one`)
      }
      // Built-in external agy has NO agent file: route BEFORE loadAgent so a
      // valid dispatch never collapses into `unknown agent "agy"`. A user-owned
      // agy.md shadows this branch and follows the ordinary in-process path.
      const liveAgyRouting = agyRoutingOf(cfg)
      const routableAgy = builtinAgyIgnoringToggle(dir, liveAgyRouting)
      const isBuiltinAgy = routableAgy !== undefined && args.agent === BUILTIN_AGY_ID
      // Execute-time live-value recheck (index.ts syncAgyProvider hides the
      // roster first): `agyEnabled` is read live through the routing above, so
      // a call that raced a hot disable lands here with the built-in member
      // undefined — refuse it with the disabled-agent copy instead of letting
      // loadAgent report `unknown agent "agy"` (oldfox P0-3). A user-owned
      // agy.md still falls through to the ordinary file path below.
      if (!isBuiltinAgy && args.agent === BUILTIN_AGY_ID && liveAgyRouting.enabled !== true
        && !existsSync(join(dir, 'agy.md'))) {
        throw new Error(
          `agent "${args.agent}" is disabled by the agyEnabled plugin config ` +
          `— enable it via the /registry-config command, the web "Subagents" page's agy row, ` +
          `or the host settings page`,
        )
      }
      // Read via Reflect.get so direct/raced callers that bypass the omitted
      // schema properties still hit the execution-layer validation below.
      const rawAgyModel = Reflect.get(args, 'agyModel')
      const perCallModel = typeof rawAgyModel === 'string' && rawAgyModel !== '' ? rawAgyModel : undefined
      if (perCallModel !== undefined && !isBuiltinAgy) {
        throw new Error('agyModel only applies to the built-in agy member')
      }
      // Validate in the execution layer too: direct callers and older hosts may
      // bypass the advertised JSON-schema enum.
      const rawAgyThinking = Reflect.get(args, 'agyThinking')
      const hasPerCallThinking = rawAgyThinking !== undefined
      if (hasPerCallThinking && isInvalidAgyThinking(rawAgyThinking)) {
        throw new Error(AGY_THINKING_INVALID_MESSAGE)
      }
      if (hasPerCallThinking && !isBuiltinAgy) {
        throw new Error(AGY_THINKING_NOT_AGY_MESSAGE)
      }
      const perCallThinking = hasPerCallThinking ? rawAgyThinking as string : undefined
      if (isBuiltinAgy) {
        if (isAgentDisabled(args.agent, cfg.disabledAgents)) {
          throw new Error(
            `agent "${args.agent}" is disabled by the disabledAgents plugin config ` +
            `(roster toggle; the built-in agy member stays defined) — enable it via the /registry-config command ` +
            `or remove it from the disabledAgents list in the plugin entry config`,
          )
        }
        // External tasks are one-shot: only resume/fresh are rejected. Background
        // is the default and returns after the host has completed the handshake.
        if (args.resume === true || args.fresh === true) {
          throw new Error(acpErrorText(classifyAcpError({ code: ACP_CODES.FOREGROUND_ONLY }, 'process')))
        }
        const wantsBackground = args.background !== undefined
          ? args.background === true
          : asVolatileRef(cfg.agyBackground).get() ?? true
        const configuredThinking = asVolatileRef(cfg.agyThinking).get()
        const thinking = perCallThinking ?? (configuredThinking === '' ? undefined : configuredThinking)
        // persona inline: the external provider has no local Agent to carry a
        // parked composition, so the brief rides the user prompt verbatim.
        const promptText = `${routableAgy.body}\n\n---\n\n${args.prompt}`
        let activation: SubagentActivation
        try {
          activation = await activateExternal(
            ctx, 'registry-acp', routableAgy.displayName,
            [{ type: 'text', text: promptText }], exec.signal, 'parent', parent,
            perCallModel ?? cfg.agyModel,
            {
              thinking,
              background: wantsBackground,
              agyTimeoutMs: asVolatileRef(cfg.agyTimeoutMs).get(),
              agyBackgroundTimeoutMs: asVolatileRef(cfg.agyBackgroundTimeoutMs).get(),
            },
          )
        } catch (error) {
          // A pre-publication provider failure carries its own code/copy.
          if (error instanceof AcpError) throw new Error(acpErrorText(error), { cause: error })
          throw error
        }
        if (wantsBackground) {
          const subagentId = String(activation.childId)
          return {
            kind: 'agent-start' as const,
            subagentId,
            label: routableAgy.displayName,
            output: [{
              type: 'text',
              text:
                `Started external task "${routableAgy.displayName}" (subagent id ${subagentId}) after the ACP handshake. ` +
                `It is running in the background, so continue your own work. Do not follow up: ` +
                `${cfg.askToolName ?? 'ask_agent'} and send_message do not apply to external tasks. ` +
                `The host will deliver a settlement notice with the result back to this conversation; ` +
                `other faces can only wait for settlement or timeout. While the main agent is working in a ` +
                `directory, do not dispatch agy to modify that same directory.`,
            }] as unknown as JsonValue[],
          }
        }
        // Foreground mode reuses the existing settle path: wait for dispose(),
        // consume any child diagnostic and return output verbatim.
        return {
          kind: 'agent-result' as const,
          output: (await settleForegroundRun(ctx, activation, args.agent, exec.signal)) as unknown as JsonValue[],
        }
      }
      // Re-check existence at execute time with a friendly, roster-aware error.
      const agent = loadAgent(dir, args.agent, [...rosterNames])
      // `deep` (and any `maxDepth` a caller carries) stay inert, but an
      // explicit declaration now earns a one-line deprecation warning.
      warnDeprecatedDelegation(ctx, { deepDeclared: agent.meta.deepDeclared })
      // Re-check the toggle at execute time against the LIVE disabledAgents
      // value: the description's roster snapshot may lag a hot-swap, and a
      // model that hard-names a disabled agent must be refused here — the
      // file stays on disk, only the call is rejected.
      if (isAgentDisabled(args.agent, cfg.disabledAgents)) {
        throw new Error(
          `agent "${args.agent}" is disabled by the disabledAgents plugin config ` +
          `(roster toggle; the ${args.agent}.md file is untouched) — enable it via the /registry-config command ` +
          `or remove it from the disabledAgents list in the plugin entry config`,
        )
      }
      // Compose the model profile first, then apply the live inline switches.
      // Efforts are resolved from the effective route (not the pre-switch route)
      // so an unsupported selected level is dropped before any dispatch branch.
      // This call intentionally omits the startDir/opts third argument — it must
      // stay parameter-identical to the panel's composeProfile closure in
      // index.ts (registerPresetsRpc inject site). 两处取数必须同参，改一处必改另一处。
      const composedRuntime = composeAgentRuntime(args.agent, {
        model: agent.meta.model,
        thinking: agent.meta.thinking,
      })
      const switchInput = {
        switches: currentAgentSwitches(cfg.agentSwitches),
        modelProfile: composedRuntime,
        frontmatter: agent.meta,
        defaults: { resume: cfg.resume },
      }
      const preliminarySwitches = resolveAgentSwitches(args.agent, switchInput)
      const efforts = preliminarySwitches.thinking === undefined
        ? undefined
        : await supportedModelEfforts(ctx, preliminarySwitches.model, exec.signal)
      const switches = efforts === undefined
        ? preliminarySwitches
        : resolveAgentSwitches(args.agent, { ...switchInput, efforts })
      const runtime = { model: switches.model, thinking: switches.thinking }
      const roundCap: AgentRoundCapSettings = Object.freeze({
        cap: switches.cap,
        grace: currentRoundCapGrace(cfg.roundCapGrace),
      })
      const label = agent.meta.displayName ?? args.agent
      const buildRequest = () => {
        const { label: _requestLabel, ...req } = buildStartRequest({
          agentName: args.agent,
          prompt: args.prompt,
          parent,
          persona: agent.body,
          deep: agent.meta.deep,
          toolName: cfg.toolName,
          leafDenyTools: cfg.leafDenyTools,
          hostKnownTools,
          model: runtime.model,
          displayName: agent.meta.displayName,
          thinking: runtime.thinking as ThinkingLevel | undefined,
        })
        return req
      }

      // Background dispatch: a durable continuable conversation on the same
      // provider (the alpha.4 interaction model). The call resolves at inbox
      // acceptance with the child's durable id instead of the run result;
      // follow-ups ride ask_agent / send_message and the runtime's settlement
      // notice reports how the conversation ended. The resume machinery stays
      // foreground-only: a background dispatch always opens the agent's NEW
      // conversation (foreground calls keep resuming interrupted one-shot
      // runs of the same agent).
      const dispatchDefault = switches.dispatchSource === 'default'
        ? undefined
        : switches.dispatch === 'background'
      const wantsBackground = decideBackgroundMode(args.background, dispatchDefault)
      if (wantsBackground && args.resume === true) {
        const switchSource = args.background === undefined && switches.dispatchSource === 'switch'
          ? ' Background mode came from this agent\'s inline switch settings.'
          : ''
        throw new Error(
          `${cfg.toolName}: "background" and "resume" are mutually exclusive — a background dispatch always starts the agent's new conversation.${switchSource}`,
        )
      }
      if (wantsBackground) {
        const request = buildRequest()
        const { childId } = typeof ctx.subagents.startActivation === 'function'
          ? await activateWithReservedComposition(
              ctx, cfg.provider, label, request, exec.signal, 'parent', parent, roundCap,
              cfg.roundCapController, cfg.isWebMounted,
            )
          : await legacySubagents(ctx).startContinuable({
              provider: cfg.provider,
              label,
              request,
              signal: exec.signal,
            })
        // Register the durable id in the registry-child record even on a legacy
        // host (where no composition reservation exists). The activation path
        // already records it; re-recording is idempotent.
        recordRegistryChild(childId)
        const followUpTool = cfg.askToolName ?? 'ask_agent'
        return {
          kind: 'agent-start' as const,
          subagentId: String(childId),
          label,
          output: [
            ...switchNoticeBlocks(switches),
            {
              type: 'text',
              text:
                `Started background agent "${label}" (durable subagent id ${String(childId)}). ` +
                `It is now working on the task in its own conversation, so continue your own work in parallel. ` +
                `Send follow-ups with ${followUpTool} (waits for the reply) or send_message (delivery only), ` +
                `addressing it by agent name "${label}" or by id ${String(childId)}. ` +
                `A runtime notice will report how this run settled.`,
            },
          ] as unknown as JsonValue[],
        }
      }

      // Resume decision: continue the parent's latest interrupted run of this
      // agent from its persisted partial log (see ./resume.ts). The resolved
      // inline switch replaces the deployment default; explicit resume=true
      // still overrides 'off', and fresh=true still skips lookup entirely.
      const configuredMode: ResumeMode = switches.resume
      const effectiveMode: ResumeMode =
        configuredMode === 'off' && args.resume === true ? 'opt-in' : configuredMode
      const candidate =
        effectiveMode === 'off' || args.fresh === true
          ? undefined
          : await findResumableRun(ctx, parent, label, exec.signal, {
            // Explicit resume must also continue a run the round-cap policy
            // hard-stopped; the options seam is what keeps that candidate.
            includeCapped: args.resume === true,
            roundCapController: cfg.roundCapController,
          })
      const decision = decideResume(effectiveMode, {
        explicitResume: args.resume === true,
        explicitFresh: args.fresh === true,
        hasCandidate: candidate !== undefined,
      })
      if (decision === 'explicit-resume-unavailable') {
        throw new Error(
          `${cfg.toolName}: resume requested, but no interrupted prior run of agent "${args.agent}" was found for this conversation ` +
          `(a prior run only counts while its last turn ended abnormally) — call again without "resume" to start fresh`,
        )
      }

      if (decision === 'resume' && candidate !== undefined) {
        const resumeOptions = buildRouteOptions(runtime.model, runtime.thinking)
        const armResume = cfg.roundCapController !== undefined
          && roundCap.cap !== null
          && shouldArm({
            registryDispatched: true,
            webMounted: cfg.isWebMounted?.() === true,
            callerIsTui: isTuiSurfaceAgent(parent),
          })
        if (armResume) holdForegroundRoundCap(candidate.childId)
        try {
          const resumed = await driveResumedRun({
            ctx,
            parent,
            childId: candidate.childId,
            persona: agent.body,
            // Every child (fresh or resumed) loses every spawn tool.
            toolFilter: { deny: [...leafDenyList(cfg.toolName, cfg.leafDenyTools, hostKnownTools)] },
            agentOptions: resumeOptions,
            continuationPrompt: buildContinuationPrompt(candidate.classification.endedAs, args.prompt),
            noticeSummary: `resume interrupted "${args.agent}" subagent run`,
            signal: exec.signal,
            onResumed: (child, boundarySeq) => {
              if (!armResume) return
              armRoundCapIfNeeded({
                controller: cfg.roundCapController,
                childId: candidate.childId,
                parentId: parent.id,
                parent,
                agent: child,
                cap: roundCap.cap,
                grace: roundCap.grace,
                boundarySeq,
                registryDispatched: true,
                isWebMounted: cfg.isWebMounted,
              })
            },
          })
          const entry = cfg.roundCapController?.ledger.get(candidate.childId)
          const capped = buildCappedOutput(entry, resumed.output)
          if (resumed.stopReason !== 'completed' && capped === undefined) {
            const text = textOf(resumed.output as unknown as readonly unknown[])
            const headline =
              `${stopReasonError(String(resumed.stopReason))} (agent "${args.agent}", resumed from interrupted run)`
            throw new Error(
              text.length === 0 ? headline : `${headline}\nPartial output before the run ended:\n${text}`,
            )
          }
          const provenance =
            `Resumed from the interrupted prior run of agent "${args.agent}" ` +
            `(session ${String(candidate.childId)}; ${candidate.classification.endedAs}); ` +
            `the subagent kept its earlier partial work and continued from there.`
          return {
            kind: 'agent-result' as const,
            output: [
              ...switchNoticeBlocks(switches),
              { type: 'text', text: provenance },
              ...(capped ?? resumed.output),
            ] as unknown as JsonValue[],
          }
        } finally {
          releaseForegroundRoundCap(candidate.childId)
          if (armResume) cfg.roundCapController?.remove(candidate.childId)
        }
      }

      // persona = the file's body (system prompt); model routing and the
      // frontmatter `thinking` effort (native agentOptions.reasoningEffort)
      // are applied by the pure builder (see buildStartRequest). `deep` is an
      // inert compatibility field.
      const request = buildRequest()
      const signal = exec.signal

      const run = typeof ctx.subagents.startActivation === 'function'
        ? await activateWithReservedComposition(
            ctx, cfg.provider, foregroundLabel(label), request, signal, 'caller', parent, roundCap,
            cfg.roundCapController, cfg.isWebMounted,
          )
        : await startLegacyForeground(ctx, cfg.provider, { ...request, label, signal }, parent)
      const entry = cfg.roundCapController?.ledger.get(run.childId)
      const foregroundRun = run as ForegroundRun
      // Keep settleForegroundRun's existing cancellation/disposal contract. The
      // call-site adapter presents a policy hard stop as a successful delivery
      // before settle inspects stopReason, so its legacy error path is bypassed.
      const routedRun: ForegroundRun = entry === undefined ? run : {
        childId: run.childId,
        result: run.result.then(result => entry.hardStopped
          ? { ...result, stopReason: 'completed' as const }
          : result),
        ...(foregroundRun.cancel === undefined ? {} : { cancel: () => foregroundRun.cancel?.() }),
        dispose: () => run.dispose(),
      }
      try {
        const output = await settleForegroundRun(ctx, routedRun, args.agent, signal)
        return {
          kind: 'agent-result' as const,
          // A downgrade notice intentionally precedes the otherwise-verbatim
          // output; a capped marker immediately precedes the partial output.
          output: [
            ...switchNoticeBlocks(switches),
            ...(buildCappedOutput(entry, output) ?? output),
          ] as unknown as JsonValue[],
        }
      } finally {
        releaseForegroundRoundCap(run.childId)
        if (entry !== undefined) cfg.roundCapController?.remove(run.childId)
      }
    },
  })
  const validatedExecute = tool.execute
  tool.execute = async (args, exec) => {
    // `defineTool` validates the advertised enum before invoking execute. Keep
    // the stable execution-layer copy for malformed direct calls too, while the
    // body above repeats the check for callers that bypass this wrapper.
    if (typeof args === 'object' && args !== null) {
      const thinking = Reflect.get(args, 'agyThinking')
      if (thinking !== undefined && isInvalidAgyThinking(thinking)) {
        throw new Error(AGY_THINKING_INVALID_MESSAGE)
      }
    }
    return validatedExecute(args, exec)
  }
  return tool
}
