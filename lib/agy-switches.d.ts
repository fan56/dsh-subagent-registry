/**
 * Server-side data layer for the built-in agy member row (subagents page).
 * No UI here: the presets `list` handler consumes {@link createAgyMemberReader}'s
 * `readBuiltinMembers()`, and the line-2 `switch-set` endpoint (plus T7b's hot
 * sync) calls {@link createAgySwitchWriter}'s `setAgySwitch()`. All host seams
 * are injected so roster-shape reads stay synchronous and every decision is
 * unit-testable without a live host.
 *
 * Values shown are the volatile config live values (`agyEnabled`, `agyModel`,
 * `agyThinking`, `agyBackground`); nothing is hardcoded. Model suggestions are
 * advisory, never a whitelist (arbitration A2) — validation happens at
 * dispatch time under the 0.25.1 semantics.
 *
 * @module agy-switches
 */
import type { AgyModelOption, AgySwitchPatch, BuiltinMemberRow, Language } from './preset-contract.ts';
/** One path op for the plugin's own entry-config writer (settings.mutate shape). */
export interface RegistryConfigOp {
    op: 'set' | 'unset';
    path: readonly string[];
    value?: unknown;
}
/** Plan form of the config write: re-evaluated against the newest snapshot on every conflict retry. */
export type AgyConfigPlan = (current: Record<string, unknown>) => readonly RegistryConfigOp[];
/** Live volatile values the row and the writer read; injected as one getter. */
export interface AgyLiveValues {
    /** `agyEnabled` live value. */
    enabled: boolean;
    /** `agyBackground` live value. */
    background: boolean;
    /** `agyModel` live value ('' = agy's own default). */
    model: string;
    /** `agyThinking` live value ('' = agy's own default). */
    thinking: string;
    /** `disabledAgents` live value. */
    disabledAgents: readonly string[];
    /** `agyBackgroundTimeoutMs` live value (list reply field for the panel). */
    backgroundTimeoutMs: number;
    /** Registry-level `resume` mode (agy ignores it; the row greys the field). */
    resume: 'auto' | 'opt-in' | 'off';
}
/** Host seams for reading the agy row and writing its switches. */
export interface AgySwitchDeps {
    language: Language;
    /** Live volatile values (read fresh on every call). */
    readLive: () => AgyLiveValues;
    /** Resolved `agy` executable path, or undefined while unresolved/failed. */
    resolveAgyCommand: () => string | undefined;
    /** Why the command is unresolved (log text, shown as availability reason). */
    resolveAgyCommandFailureReason: () => string | undefined;
    /** Whether the host subprocess service is present. */
    hasSubprocessService: () => boolean;
    /** Whether a user-owned `agy.md` shadows the built-in member. */
    hasUserAgyFile: () => boolean;
    /** Model options this process has observed (run.ts); empty = use the static fallback. */
    observedModelOptions: () => readonly AgyModelOption[];
    /** In-flight agy runs (provider `active`); T7b wires the single instance. */
    providerActive: () => number;
    /** Entry-config plan writer (index.ts wires `writeRegistryConfig`); re-reads the newest snapshot on conflict retries. */
    persistOps: (plan: AgyConfigPlan) => Promise<string | undefined>;
    /** Roster refresh fallback for deployments without the hot-sync hook. */
    refreshRoster: () => Promise<void>;
    /**
     * T7b hot-sync hook (`syncAgyProvider`): when wired it owns the single roster
     * refresh. Awaited before the reply. `enable` tells it whether the master
     * switch moved (only then does the provider need re-registering).
     */
    onSwitchWritten?: (changed: {
        enable: boolean;
    }) => void | Promise<void>;
}
/**
 * Static fallback model families, same content as the test fixture's
 * MODEL_FAMILIES (fake-acp-agent.mjs). Advisory only: three of these families
 * are being decommissioned by agy, so the observed list always wins when
 * non-empty and arbitrary free text is never rejected here (A2).
 */
export declare const STATIC_AGY_MODEL_FAMILIES: readonly string[];
/** Suggestion list for the thinking control: the reset choice plus the four tiers. */
export declare const STATIC_AGY_THINKING_OPTIONS: readonly string[];
/** Model suggestions: the observed list when non-empty, else the static families. */
export declare function agyModelOptions(observed: readonly AgyModelOption[]): readonly AgyModelOption[];
/** `readBuiltinMembers()` for the presets `list` reply (one row: agy). */
export declare function createAgyMemberReader(deps: AgySwitchDeps): () => BuiltinMemberRow[];
/**
 * Write the agy switches into the volatile config keys. `null` resets a key to
 * its schema default (`agyEnabled` false, `agyModel`/`agyThinking` '').
 * `enable: true` also removes agy from `disabledAgents`; `enable: false` moves
 * it in. Fixed fields (dispatch/resume/maxRounds) are refused with
 * `fixed_switch`; a disable while runs are in flight is refused with
 * `agy_busy` and nothing is persisted. On success the T7b hot-sync hook runs
 * first, then the roster refresh, and the fresh row is returned as the
 * authoritative post-write snapshot.
 */
export declare function createAgySwitchWriter(deps: AgySwitchDeps): (patch: AgySwitchPatch) => Promise<BuiltinMemberRow>;
