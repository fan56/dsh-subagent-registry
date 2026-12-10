/** Shared JSON contract for the authenticated Connection RPC and client. */
/** UI language the server delivers with the preset list; clients fall back to zh. */
export type Language = 'zh' | 'en' | 'ru' | 'es';
export declare const PRESETS_CHANNEL = "/api";
export declare const PRESETS_ENDPOINT_PREFIX = "subagent-presets/";
export declare const PRESET_KEYS: readonly ["name", "display_name", "description", "model", "thinking", "deep", "background", "maxRounds"];
export type PresetKey = (typeof PRESET_KEYS)[number];
export type PresetFields = Partial<Record<PresetKey, string>>;
export interface PresetEntry {
    id: string;
    version: string;
    fields: PresetFields;
    source: string;
    body: string;
    error?: string;
    structured: boolean;
    /** Model-profile layer (issue#41-2): `composeAgentRuntime`'s result for this
     *  agent, injected into `list` rows only when the host wired the optional
     *  `composeProfile` seam. A save reply never carries it. */
    modelProfile?: {
        model?: string;
        thinking?: string;
    };
}
export interface PresetList {
    directory: string;
    entries: PresetEntry[];
    language?: Language;
}
/** Switch keys a per-agent switch strip can address; `fixed` marks the inert ones. */
export type SwitchKey = 'enable' | 'model' | 'thinking' | 'dispatch' | 'resume' | 'maxRounds';
/** Configured switch values as the user set them (`undefined` = follow the default). */
export interface AgentSwitchValues {
    model?: string;
    thinking?: string;
    dispatch?: 'foreground' | 'background';
    resume?: 'on' | 'off';
    maxRounds?: number;
}
/** Values actually in force at reply time (dispatch/resume always present). */
export type EffectiveSwitches = SwitchSetEffective;
/** One model suggestion. Advisory only, NOT a whitelist (arbitration A2). */
export interface AgyModelOption {
    value: string;
    name?: string;
}
/** Whether the member can actually dispatch; evaluated independently of the enable toggle. */
export interface BuiltinMemberAvailability {
    ok: boolean;
    reason?: string;
}
/** One built-in member row for the subagents page. Only `agy` today. */
export interface BuiltinMemberRow {
    id: string;
    displayName: string;
    enabled: boolean;
    switches: AgentSwitchValues;
    effective: EffectiveSwitches;
    fixed: Partial<Record<SwitchKey, true>>;
    availability: BuiltinMemberAvailability;
    modelOptions?: readonly AgyModelOption[];
    thinkingOptions?: readonly string[];
}
/** `switch-set` agy-branch patch (A1); the write helper takes exactly these keys. */
export interface AgySwitchPatch {
    enable?: boolean | null;
    model?: string | null;
    thinking?: string | null;
}
/** `list` reply extensions: the built-in member row(s), the background task
 *  deadline for the panel's timeout inference, and tab visibility (A6/A7). */
export interface PresetListReply extends PresetList {
    builtinMembers?: readonly BuiltinMemberRow[];
    /** `agyBackgroundTimeoutMs` live value; clients fall back to 3_600_000. */
    agyBackgroundTimeoutMs?: number;
    /** In-flight agy runs keyed by parent Session id; the dock retires a row whose key reports 0. */
    agyActiveRuns?: Record<string, number>;
    /** Whether each tab of the merged subagents panel shows (true = visible). */
    sidebar?: {
        presets: boolean;
        agy: boolean;
    };
}
/** Client-side tolerant view of the `list` reply: new fields are read without
 *  trusting the server shape, so the extensions stay `unknown` here. Lives in
 *  the shared contract so the server and the client cannot drift apart. */
export interface SubagentList extends PresetList {
    agyBackgroundTimeoutMs?: unknown;
    /** In-flight agy runs keyed by parent Session id; absent on older servers. */
    agyActiveRuns?: unknown;
    sidebar?: {
        presets?: unknown;
        agy?: unknown;
    };
    /** Live row cap for the in-conversation dock; see {@link normalizeWidgetMaxRows}. */
    widgetMaxRows?: unknown;
}
/** Bounds of the dock row cap, shared by the config schema, the RPC and the widget. */
export declare const SUBAGENT_WIDGET_ROW_MIN = 1;
export declare const SUBAGENT_WIDGET_ROW_MAX = 10;
export declare const SUBAGENT_WIDGET_MAX_ROWS_DEFAULT = 3;
/** Clamp any config/RPC value into the dock's row-cap range; junk falls back to the default. */
export declare function normalizeWidgetMaxRows(value: unknown): number;
export interface SavePreset {
    id: string;
    /** null creates a file; a read revision updates that exact file. */
    version: string | null;
    patch?: Partial<Record<PresetKey, string | null>>;
    body?: string;
    /** Full original-text repair, exclusive of patch/body. */
    source?: string;
    confirmDisplayName?: boolean;
}
export interface DeletePreset {
    id: string;
    version: string;
}
export type PresetReply<T> = {
    ok: true;
    value: T;
} | {
    ok: false;
    error: string;
    code: string;
    field?: string;
};
/** One switch-set write. `null` clears the key, i.e. returns it to "follow". */
export interface SwitchPatch {
    /** Complete `provider/model` route; a provider-only value is invalid. */
    model?: string | null;
    /** Reasoning effort; value sets are documented on {@link SwitchPatchInput}. */
    thinking?: string | null;
    dispatch?: 'foreground' | 'background' | null;
    /** `on` -> auto at dispatch; `off` -> off. */
    resume?: 'on' | 'off' | null;
    /** Positive integer round cap; 0, negatives and non-integers are invalid. */
    maxRounds?: number | null;
    /** Built-in `agy` branch only (A1): `enable` -> `agyEnabled` (+ `disabledAgents`). */
    enable?: boolean | null;
}
/**
 * Effective snapshot carried by a switch-set reply. `EffectiveSwitches` is an
 * alias of this type (dispatch/resume are always present).
 */
export interface SwitchSetEffective {
    model?: string;
    thinking?: string;
    dispatch: 'foreground' | 'background';
    resume: 'auto' | 'opt-in' | 'off';
    maxRounds?: number;
}
/** POST /api/subagent-presets/switch-set request payload. */
export interface SwitchSetRequest {
    agent: string;
    patch: SwitchPatch;
    /** The only defined literal: addresses the built-in member explicitly. A
     *  file agent travels under its bare name with NO kind — `'file'` is
     *  deliberately not defined. Without a kind, a roster miss on `agy` falls
     *  back to the built-in member (the shape pre-kind clients send). */
    kind?: 'builtin';
}
export type SwitchSetErrorCode = 'unknown_agent' | 'invalid_input' | 'fixed_switch' | 'agy_busy' | 'write_failed' | 'conflict' | 'roster_refresh_failed';
export interface SwitchSetError {
    code: SwitchSetErrorCode;
    /** Offending switch key, present only for field-specific failures. */
    field?: keyof SwitchPatch;
    message?: string;
}
/**
 * Authoritative post-write snapshot; the client replaces its optimistic value
 * with it. `applied` echoes what was actually written (nulls resolved to
 * follow). `updatedElsewhere` is true when any field of the caller's own patch
 * differs in the snapshot — the baseline for the "已由另一方更新" hint
 * (agy-H-11.2-4). `serverRevision` is the config revision read after the write.
 */
export interface SwitchSetReply {
    agent: string;
    effective: SwitchSetEffective;
    applied: SwitchPatch;
    serverRevision: number;
    updatedElsewhere: boolean;
}
/**
 * Strict validation contract consumed by the T8 RPC handler. The config schema
 * stays wide (`index.ts` AgentSwitch: string / string / string / string /
 * number); every restriction below is enforced only at this entry point, and
 * an absent field means "leave unchanged".
 *
 * - null semantics: `null` clears the key, i.e. back to "follow" (the read-side
 *   normalizer also folds empty/unknown/illegal stored values into "follow").
 * - model: non-empty `provider/model` string containing `/`; a provider-only
 *   value is invalid (design §3.2). `modelOptions` is advisory, not a
 *   whitelist (arbitration A2); validation happens at dispatch time.
 * - thinking: file agents use `off|low|medium|high|xhigh|max` (THINKING_LEVELS;
 *   `index.ts:235`); the agy branch uses `default|low|medium|high|xhigh`
 *   (`default` maps to the empty `agyThinking` key) and is validated by line
 *   ①'s `createAgySwitchWriter`.
 * - dispatch: `foreground | background`.
 * - resume: `on | off` (`on` yields `auto`, `off` yields `off` at dispatch).
 * - maxRounds: positive integer (>= 1). 0, negative and non-integer invalid.
 * - enable (agy branch only, A1): boolean or `null`; `true` also removes `agy`
 *   from `disabledAgents`, `false`/`null` also parks it there; `false` while
 *   agy runs are in flight is rejected with `agy_busy`. File agents do not use
 *   `enable` — their toggle is written through `disabledAgents`.
 */
export interface SwitchPatchInput {
    model?: string | null;
    thinking?: string | null;
    dispatch?: 'foreground' | 'background' | null;
    resume?: 'on' | 'off' | null;
    maxRounds?: number | null;
    enable?: boolean | null;
}
