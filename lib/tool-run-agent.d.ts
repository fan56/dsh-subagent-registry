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
import type { Context } from '@deepseek-ai/cordis';
import type { ContentBlock } from '@deepseek-ai/dsh-llm';
import type { Agent } from '@deepseek-ai/dsh-agent';
import { type SubagentStartRequest, type SubagentActivation } from '@deepseek-ai/dsh-subagent';
import type { Language } from './preset-contract.ts';
import { type BuiltinAgyDefinition } from './builtin-agy.ts';
import { type ScopeKey } from '@deepseek-ai/dsh-scope';
import { type ChildComposition } from './host-compat.ts';
import { type AgentFile, type ThinkingLevel } from './agents-dir.ts';
import { type VolatileRef } from './ptc/config.ts';
import { type ResumeMode } from './resume.ts';
import { type RoundCapAgent, type RoundCapController, type RoundCapEntry } from './round-cap.ts';
/**
 * The `disabledAgents` config value in either shape it arrives in: the live
 * volatile reference the loader hands `apply` (hot-swapped on a settings
 * write), or a plain array (tests, hand-built configs). Absent = nothing
 * disabled.
 */
export type DisabledAgentsInput = VolatileRef<readonly string[]> | readonly string[] | undefined;
/** The volatile per-agent switch dictionary, or a plain value in tests/older hosts. */
export type AgentSwitchesInput = VolatileRef<Readonly<Record<string, unknown>> | null | undefined> | Readonly<Record<string, unknown>> | null | undefined;
/** The volatile round-cap grace value, or a plain value in tests/older hosts. */
export type RoundCapGraceInput = VolatileRef<number | null | undefined> | number | null | undefined;
/** Frozen per-dispatch budget passed to T5a before startActivation. */
export interface AgentRoundCapSettings {
    readonly cap: number | null;
    readonly grace: number;
}
/** Read the current disabled-agent list out of either input shape. */
export declare function currentDisabledAgents(input: DisabledAgentsInput): readonly string[];
/** Read the whole switch dictionary at execute time so hot swaps apply immediately. */
export declare function currentAgentSwitches(input: AgentSwitchesInput): Readonly<Record<string, unknown>> | null | undefined;
/** Normalize the live grace value; the schema default is seven rounds. */
export declare function currentRoundCapGrace(input: RoundCapGraceInput): number;
/** Mark a caller-delivery child as a foreground ledger holder (idempotent). */
export declare function holdForegroundRoundCap(childId: unknown): void;
/** Release a foreground ledger holder after settlement or failed activation. */
export declare function releaseForegroundRoundCap(childId: unknown): void;
/** Whether subagent/end must preserve this entry for foreground result routing. */
export declare function isForegroundRoundCapChild(childId: unknown): boolean;
/** Arm and register a round-cap ledger entry when all ownership predicates hold. */
export declare function armRoundCapIfNeeded(input: {
    controller: RoundCapController | undefined;
    childId: string;
    parentId: string;
    parent: unknown;
    agent?: RoundCapAgent | null;
    cap: number | null | undefined;
    grace: number;
    boundarySeq?: number;
    registryDispatched: boolean;
    isWebMounted: (() => boolean) | undefined;
}): RoundCapEntry | undefined;
/** Resolve the same frozen cap/grace pair for a fresh, resumed, or ask_agent activation. */
export declare function roundCapSettingsForAgent(agentName: string, meta: AgentFile['meta'], cfg: Pick<RunAgentConfig, 'agentSwitches' | 'roundCapGrace' | 'resume'>): AgentRoundCapSettings;
/** Read the TUI's in-process surface marker from the calling agent's scope. */
export declare function isTuiSurfaceAgent(agent: unknown): boolean;
/** Whether one agent name is toggled off through the `disabledAgents` key. */
export declare function isAgentDisabled(name: string, input: DisabledAgentsInput): boolean;
/** The writable knob surface for this plugin (a subset of the Config schema). */
export interface RunAgentConfig {
    agentsDir: string;
    provider: string;
    toolName: string;
    resume?: ResumeMode;
    leafDenyTools?: readonly string[];
    askToolName?: string;
    disabledAgents?: DisabledAgentsInput;
    agentSwitches?: AgentSwitchesInput;
    roundCapGrace?: RoundCapGraceInput;
    roundCapController?: RoundCapController;
    isWebMounted?: () => boolean;
    agy?: {
        enabled: boolean;
        resolveExecutable: (name: string) => string | undefined;
    };
    agyModel?: string;
    agyBackground?: boolean | VolatileRef<boolean>;
    agyThinking?: string | VolatileRef<string>;
    agyTimeoutMs?: number | VolatileRef<number>;
    agyBackgroundTimeoutMs?: number | VolatileRef<number>;
    language?: Language;
}
/** Check whether a user-owned `<name>.md` file exists (valid or broken) without scanning the dir. */
export declare function hasAgentFile(dir: string, name: string): boolean;
/** Inputs of the built-in member visibility check (pure, injected seams). */
export interface AgyRoutingInput {
    enabled: boolean;
    resolveExecutable: (name: string) => string | undefined;
    disabledAgents?: DisabledAgentsInput;
    language?: Language;
}
/**
 * Resolve the built-in definition ignoring the roster toggle — execute needs
 * this shape so a model that hard-names a toggled-off agy gets the same
 * "disabled" error as any other agent instead of "unknown agent". A user-owned
 * `agy.md` (valid OR broken) always shadows the built-in; the async executable
 * lookup lives in the caller's cached resolver.
 */
export declare function builtinAgyIgnoringToggle(dir: string, input: AgyRoutingInput): BuiltinAgyDefinition | undefined;
/** Resolve the built-in agy definition visible in the roster (toggle applied). */
export declare function visibleBuiltinAgy(dir: string, input: AgyRoutingInput): BuiltinAgyDefinition | undefined;
/** Built-in `agy` definition and roster formatting for `use_agent`. */
export declare const SPAWN_TOOL_NAMES: readonly ["subagent", "subagent_fork", "subagent_codex", "subagent_claude_code", "workflow", "ralph"];
/** Intersect mandatory spawn names + toolName + leafDenyTools with host-registered names. */
export declare function leafDenyList(toolName: string, leafDenyTools?: readonly string[], hostKnown?: ReadonlySet<string>): readonly string[];
/**
 * The names the host would accept in a `tools.restrict()` filter for the
 * plugin's own context — `ctx.tools.view().restrictableNames`, read
 * defensively: older hosts may lack `view()`, and anything unexpected here
 * must degrade to "pass the default list verbatim" (the pre-0.1.7 behavior),
 * never to "deny nothing".
 */
export declare function resolveHostToolNames(ctx: Context, scope?: ScopeKey): ReadonlySet<string> | undefined;
/** Mandatory spawn-tool names the host does NOT register (so the intersect
 * in {@link leafDenyList} drops them). `undefined` means the host exposed no
 * restrictable-name view, so no intersection — and no drop — happened. */
export declare function missingSpawnTools(hostKnown?: ReadonlySet<string>): readonly string[];
/** Stable diagnostic text for the mandatory names the host cannot deny. */
export declare function spawnToolWarningMessage(missing: readonly string[]): string;
/** Emit a diagnostic through the host logger when present, else console.warn. */
export declare function warnWithLogger(ctx: Context, message: string): void;
/**
 * Warn whenever the host-known intersection drops a mandatory spawn tool.
 * Silently losing a name would let a child keep a spawner the plugin promised
 * to deny, so the omission is always reported. No-op when the host view is
 * unavailable (the deny list is then passed verbatim, nothing is dropped).
 */
export declare function warnMissingSpawnTools(ctx: Context, hostKnown?: ReadonlySet<string>): void;
/** Inert nesting fields that are explicitly set and therefore deprecated. */
export declare function deprecatedDelegationFields(input: {
    deepDeclared?: boolean;
    maxDepth?: unknown;
}): readonly string[];
/** Stable deprecation text; the fields remain parsed/validated but inert. */
export declare function delegationDeprecationMessage(fields: readonly string[]): string;
/** Warn for deprecated nesting fields. The dispatch is unchanged. */
export declare function warnDeprecatedDelegation(ctx: Context, input: {
    deepDeclared?: boolean;
    maxDepth?: unknown;
}): void;
/** Join text blocks from a canonical block array without trusting values. */
export declare function textOf(output: readonly unknown[]): string;
/**
 * Sanitize a frontmatter `description` into clean display prose:
 * 1. drop the leading run of backslashes left by an escaped-quote residue
 *    (`\\\\"…"`), 2. peel one pair of surrounding quotes, 3. drop any stray
 *    backslashes, 4. drop a `>` wedged between two CJK characters (markdown
 *    blockquote artifact, e.g. `稳>定性`), 5. collapse whitespace.
 */
export declare function sanitizeDescription(raw: string): string;
/**
 * Split a dsh model route (`provider/model`) into `agentOptions`. Tolerant of
 * suffixes and unusual shapes (e.g. `deepseek-v4-flash（正式版）`): the first
 * slash splits provider from model and trailing parenthetical notes are kept
 * in the model string. A value without a slash yields provider-only routing.
 */
export declare function splitModel(model: string): {
    provider?: string;
    model?: string;
};
/** Inputs of the request builder, factored apart from the tool's execute closure. */
export interface BuildStartRequestInput {
    agentName: string;
    prompt: string;
    parent: {
        options: {
            subagentDepth?: number;
        };
        session: {
            header: {
                delegationDepth?: number;
            };
        };
    };
    persona: string;
    /** @deprecated Inert compatibility field (subagents cannot spawn subagents). */
    deep: number;
    toolName: string;
    leafDenyTools?: readonly string[];
    hostKnownTools?: ReadonlySet<string>;
    model?: string;
    displayName?: string;
    thinking?: ThinkingLevel;
}
export declare function buildStartRequest(input: BuildStartRequestInput): Omit<SubagentStartRequest, 'signal'> & ChildComposition;
/** Per-dispatch ACP fields forwarded verbatim to the external provider. */
export interface ExternalActivationFields {
    thinking?: string;
    background?: boolean;
    agyTimeoutMs?: number;
    agyBackgroundTimeoutMs?: number;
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
export declare function activateExternal(ctx: Context, provider: string, label: string, prompt: ContentBlock[], signal: AbortSignal, delivery: 'parent' | 'caller', parent: Agent, model?: string, fields?: ExternalActivationFields): Promise<SubagentActivation>;
/** Map a non-`completed` stop reason to a human headline for the parent model. */
export declare function stopReasonError(reason: string): string;
/** Read + parse one agent file, throwing a friendly, roster-aware error. */
export declare function loadAgent(dir: string, name: string, available: string[]): AgentFile;
/** The cordis `ctx.tools.register`-ready definition for the `use_agent` tool. */
export declare function runAgentTool(ctx: Context, cfg: RunAgentConfig): import("@deepseek-ai/dsh-tools").ToolDefinition;
