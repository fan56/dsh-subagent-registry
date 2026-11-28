/**
 * Pure read-side resolution for per-agent inline switches.
 *
 * The module performs no IO and knows nothing about the host. Callers supply
 * the already-composed model profile, agent frontmatter, deployment defaults,
 * and (when available) the effective model's supported reasoning efforts.
 * Omitted switch fields mean "follow"; malformed hand-edited values degrade to
 * "follow" instead of throwing.
 *
 * @module dsh-subagent-registry/agent-switches
 */

import type { ThinkingLevel } from './agents-dir.ts'

/** Kept aligned with agents-dir.ts; type-only import keeps this module IO-free. */
const THINKING_LEVELS: readonly ThinkingLevel[] = ['off', 'low', 'medium', 'high', 'xhigh', 'max']

export type AgentDispatchMode = 'foreground' | 'background'
export type AgentResumeSwitch = 'on' | 'off'
export type AgentResumeMode = 'auto' | 'opt-in' | 'off'

/** The five persisted agent-switch fields; an omitted field follows its fallback. */
export interface NormalizedAgentSwitch {
  model?: string
  thinking?: ThinkingLevel
  dispatch?: AgentDispatchMode
  resume?: AgentResumeSwitch
  maxRounds?: number
}

/** Model/thinking values returned by composeAgentRuntime (frontmatter included). */
export interface AgentModelProfile {
  model?: string | null
  thinking?: string | null
}

/** Frontmatter values consumed by switch resolution. */
export interface AgentSwitchFrontmatter extends AgentModelProfile {
  background?: boolean | null
  maxRounds?: number | null
}

/** Deployment-level fallbacks. An absent model means inherit the host default. */
export interface AgentSwitchDefaults extends AgentModelProfile {
  resume?: AgentResumeMode | null
}

export interface ResolveAgentSwitchesInput {
  /** The whole volatile agentSwitches dictionary, keyed by agent name. */
  switches: Readonly<Record<string, unknown>> | null | undefined
  /** composeAgentRuntime's result for this agent. */
  modelProfile: AgentModelProfile | null | undefined
  frontmatter: AgentSwitchFrontmatter | null | undefined
  defaults: AgentSwitchDefaults | null | undefined
  /**
   * Supported efforts for the effective model. undefined/null means model
   * information was unavailable, so whitelisted efforts pass through. An empty
   * collection means the model is known to support none.
   */
  efforts?: ReadonlySet<string> | readonly string[] | null
}

export interface ResolvedAgentSwitches {
  /** Effective provider/model route, or undefined to inherit the host default. */
  model?: string
  /** Effective whitelisted effort after model-capability downgrade. */
  thinking?: ThinkingLevel
  dispatch: AgentDispatchMode
  /** Whether dispatch came from the inline switch, frontmatter, or foreground default. */
  dispatchSource: 'switch' | 'frontmatter' | 'default'
  /** Effective resume mode before the caller's explicit resume/fresh merge. */
  resume: AgentResumeMode
  /** True when a following resume control inherits the plugin's opt-in default. */
  resumeFollowOptIn: boolean
  /** Background dispatch never applies the resume switch. */
  disabledByBackground: boolean
  /** Effective per-activation round cap; null means unlimited. */
  cap: number | null
  /** English explanation prepended to tool output only when effort was dropped. */
  notice?: string
}

/** Prefix identifying the profile-local inline settings in a downgrade notice. */
export const AGENT_SWITCH_NOTICE_PREFIX = 'Inline switch settings for this profile: '

/** Reason appended when the effective model does not support the selected effort. */
export const AGENT_SWITCH_THINKING_UNSUPPORTED_NOTICE =
  'the effective model does not support the selected thinking level, so the thinking setting was ignored.'

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function nonEmptyString(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  return trimmed === '' ? undefined : trimmed
}

/** Match splitModel's first-slash convention, but require both route parts. */
function completeModel(value: unknown): string | undefined {
  const model = nonEmptyString(value)
  if (model === undefined) return undefined
  const slash = model.indexOf('/')
  if (slash <= 0 || slash === model.length - 1) return undefined
  const provider = model.slice(0, slash).trim()
  const modelId = model.slice(slash + 1).trim()
  return provider === '' || modelId === '' ? undefined : `${provider}/${modelId}`
}

function thinkingLevel(value: unknown): ThinkingLevel | undefined {
  return typeof value === 'string' && (THINKING_LEVELS as readonly string[]).includes(value)
    ? value as ThinkingLevel
    : undefined
}

function positiveInteger(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : undefined
}

function resumeMode(value: unknown): AgentResumeMode | undefined {
  return value === 'auto' || value === 'opt-in' || value === 'off' ? value : undefined
}

/**
 * Normalize one raw agentSwitches entry. Invalid fields are omitted (follow),
 * while valid sibling fields survive. The built-in agy row uses its own keys,
 * so an agentSwitches.agy entry is always ignored.
 */
export function normalizeAgentSwitch(raw: unknown, agentName: string): NormalizedAgentSwitch {
  if (agentName === 'agy' || !isRecord(raw)) return {}
  const normalized: NormalizedAgentSwitch = {}
  const model = completeModel(raw.model)
  const thinking = thinkingLevel(raw.thinking)
  const maxRounds = positiveInteger(raw.maxRounds)

  if (model !== undefined) normalized.model = model
  if (thinking !== undefined) normalized.thinking = thinking
  if (raw.dispatch === 'foreground' || raw.dispatch === 'background') normalized.dispatch = raw.dispatch
  if (raw.resume === 'on' || raw.resume === 'off') normalized.resume = raw.resume
  if (maxRounds !== undefined) normalized.maxRounds = maxRounds
  return normalized
}

function profileModel(profile: AgentModelProfile | null | undefined): string | undefined {
  return nonEmptyString(profile?.model)
}

function profileThinking(profile: AgentModelProfile | null | undefined): ThinkingLevel | undefined {
  return thinkingLevel(profile?.thinking)
}

function isEffortList(efforts: readonly string[] | ReadonlySet<string>): efforts is readonly string[] {
  return Array.isArray(efforts)
}

function effortIsSupported(
  thinking: ThinkingLevel | undefined,
  efforts: ResolveAgentSwitchesInput['efforts'],
): boolean {
  if (thinking === undefined || efforts === undefined || efforts === null) return true
  return isEffortList(efforts) ? efforts.includes(thinking) : efforts.has(thinking)
}

/**
 * Resolve one agent's effective switch values.
 *
 * Priority: inline switch > composed model profile > frontmatter > deployment
 * default. Dispatch falls back to foreground; cap falls back to null. Explicit
 * tool arguments are deliberately not accepted here: T3 merges background and
 * resume/fresh at the call site. Orphan dictionary entries are never read.
 */
export function resolveAgentSwitches(
  agentName: string,
  input: ResolveAgentSwitchesInput,
): ResolvedAgentSwitches {
  const switchMap = isRecord(input.switches) ? input.switches : undefined
  const rawSwitch = switchMap !== undefined && Object.prototype.hasOwnProperty.call(switchMap, agentName)
    ? switchMap[agentName]
    : undefined
  const agentSwitch = normalizeAgentSwitch(rawSwitch, agentName)

  const model = agentSwitch.model
    ?? profileModel(input.modelProfile)
    ?? profileModel(input.frontmatter)
    ?? profileModel(input.defaults)

  let thinking = agentSwitch.thinking
    ?? profileThinking(input.modelProfile)
    ?? profileThinking(input.frontmatter)
    ?? profileThinking(input.defaults)

  let notice: string | undefined
  if (!effortIsSupported(thinking, input.efforts)) {
    notice = AGENT_SWITCH_NOTICE_PREFIX
      + `thinking level "${thinking}" is not supported by effective model "${model ?? '(inherited)'}"; `
      + AGENT_SWITCH_THINKING_UNSUPPORTED_NOTICE
    thinking = undefined
  }

  const frontmatterBackground = input.frontmatter?.background
  const dispatch = agentSwitch.dispatch
    ?? (typeof frontmatterBackground === 'boolean'
      ? (frontmatterBackground ? 'background' : 'foreground')
      : 'foreground')
  const dispatchSource = agentSwitch.dispatch !== undefined
    ? 'switch'
    : typeof frontmatterBackground === 'boolean' ? 'frontmatter' : 'default'

  const pluginResume = resumeMode(input.defaults?.resume) ?? 'auto'
  const resumeFollowOptIn = agentSwitch.resume === undefined && pluginResume === 'opt-in'
  const resume: AgentResumeMode = agentSwitch.resume === 'on'
    ? 'auto'
    : agentSwitch.resume === 'off' ? 'off' : pluginResume

  const cap = agentSwitch.maxRounds ?? positiveInteger(input.frontmatter?.maxRounds) ?? null
  const disabledByBackground = dispatch === 'background'

  return {
    ...(model === undefined ? {} : { model }),
    ...(thinking === undefined ? {} : { thinking }),
    dispatch,
    dispatchSource,
    resume,
    resumeFollowOptIn,
    disabledByBackground,
    cap,
    ...(notice === undefined ? {} : { notice }),
  }
}
