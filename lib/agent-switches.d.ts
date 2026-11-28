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
import type { ThinkingLevel } from './agents-dir.ts';
export type AgentDispatchMode = 'foreground' | 'background';
export type AgentResumeSwitch = 'on' | 'off';
export type AgentResumeMode = 'auto' | 'opt-in' | 'off';
/** The five persisted agent-switch fields; an omitted field follows its fallback. */
export interface NormalizedAgentSwitch {
    model?: string;
    thinking?: ThinkingLevel;
    dispatch?: AgentDispatchMode;
    resume?: AgentResumeSwitch;
    maxRounds?: number;
}
/** Model/thinking values returned by composeAgentRuntime (frontmatter included). */
export interface AgentModelProfile {
    model?: string | null;
    thinking?: string | null;
}
/** Frontmatter values consumed by switch resolution. */
export interface AgentSwitchFrontmatter extends AgentModelProfile {
    background?: boolean | null;
    maxRounds?: number | null;
}
/** Deployment-level fallbacks. An absent model means inherit the host default. */
export interface AgentSwitchDefaults extends AgentModelProfile {
    resume?: AgentResumeMode | null;
}
export interface ResolveAgentSwitchesInput {
    /** The whole volatile agentSwitches dictionary, keyed by agent name. */
    switches: Readonly<Record<string, unknown>> | null | undefined;
    /** composeAgentRuntime's result for this agent. */
    modelProfile: AgentModelProfile | null | undefined;
    frontmatter: AgentSwitchFrontmatter | null | undefined;
    defaults: AgentSwitchDefaults | null | undefined;
    /**
     * Supported efforts for the effective model. undefined/null means model
     * information was unavailable, so whitelisted efforts pass through. An empty
     * collection means the model is known to support none.
     */
    efforts?: ReadonlySet<string> | readonly string[] | null;
}
export interface ResolvedAgentSwitches {
    /** Effective provider/model route, or undefined to inherit the host default. */
    model?: string;
    /** Effective whitelisted effort after model-capability downgrade. */
    thinking?: ThinkingLevel;
    dispatch: AgentDispatchMode;
    /** Whether dispatch came from the inline switch, frontmatter, or foreground default. */
    dispatchSource: 'switch' | 'frontmatter' | 'default';
    /** Effective resume mode before the caller's explicit resume/fresh merge. */
    resume: AgentResumeMode;
    /** True when a following resume control inherits the plugin's opt-in default. */
    resumeFollowOptIn: boolean;
    /** Background dispatch never applies the resume switch. */
    disabledByBackground: boolean;
    /** Effective per-activation round cap; null means unlimited. */
    cap: number | null;
    /** English explanation prepended to tool output only when effort was dropped. */
    notice?: string;
}
/** Prefix identifying the profile-local inline settings in a downgrade notice. */
export declare const AGENT_SWITCH_NOTICE_PREFIX = "Inline switch settings for this profile: ";
/** Reason appended when the effective model does not support the selected effort. */
export declare const AGENT_SWITCH_THINKING_UNSUPPORTED_NOTICE = "the effective model does not support the selected thinking level, so the thinking setting was ignored.";
/**
 * Normalize one raw agentSwitches entry. Invalid fields are omitted (follow),
 * while valid sibling fields survive. The built-in agy row uses its own keys,
 * so an agentSwitches.agy entry is always ignored.
 */
export declare function normalizeAgentSwitch(raw: unknown, agentName: string): NormalizedAgentSwitch;
/**
 * Resolve one agent's effective switch values.
 *
 * Priority: inline switch > composed model profile > frontmatter > deployment
 * default. Dispatch falls back to foreground; cap falls back to null. Explicit
 * tool arguments are deliberately not accepted here: T3 merges background and
 * resume/fresh at the call site. Orphan dictionary entries are never read.
 */
export declare function resolveAgentSwitches(agentName: string, input: ResolveAgentSwitchesInput): ResolvedAgentSwitches;
