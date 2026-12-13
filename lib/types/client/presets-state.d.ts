import { type Language, type PresetEntry, type PresetFields, type PresetKey, type PresetList, type PresetReply, type SavePreset, type SwitchPatch, type SwitchSetEffective } from '../preset-contract.ts';
import type { ModelCatalog } from '@deepseek-ai/dsh-api-settings-controller/types';
export type DraftMode = 'create' | 'copy' | 'edit' | 'repair';
export interface Draft {
    mode: DraftMode;
    original?: PresetEntry;
    fields: PresetFields;
    body: string;
    source: string;
    advanced: boolean;
}
export interface Failure {
    error: string;
    code: string;
    field?: string;
}
type DiscardAction = 'list' | 'refresh' | 'repair';
export type Confirmation = {
    kind: 'discard';
    action: DiscardAction;
} | {
    kind: 'delete';
    entry: PresetEntry;
} | {
    kind: 'display';
    request: SavePreset;
};
export interface PresetsSnapshot {
    status: 'idle' | 'loading' | 'ready' | 'error';
    list?: PresetList;
    draft?: Draft;
    failure?: Failure;
    listError?: Failure;
    busy: boolean;
    confirmation?: Confirmation;
    notice?: string;
    catalog?: ModelCatalog;
    catalogStatus: 'idle' | 'loading' | 'ready' | 'error';
    catalogError?: string;
    language?: Language;
    /** Per-agent switch state, keyed by agent name; built-in members live
     *  under their own `builtin:`-prefixed keys (e.g. `builtin:agy`) so a user
     *  `agy.md` and the built-in member never share a record. */
    switches: Readonly<Record<string, AgentSwitchView>>;
}
export interface PresetsClient {
    call<T>(endpoint: 'list' | 'save' | 'remove' | 'switch-set', payload: unknown): Promise<PresetReply<T>>;
    models(): Promise<ModelCatalog>;
}
/** The six switches rendered by AgentSwitchStrip (T13). */
export type ClientSwitchKey = 'enable' | 'model' | 'thinking' | 'dispatch' | 'resume' | 'maxRounds';
export declare const CLIENT_SWITCH_KEYS: readonly ClientSwitchKey[];
export interface AgentSwitchView {
    /** What the strip shows: confirmed values with all in-flight patches reapplied. */
    values: SwitchPatch;
    /** Queued or in-flight writes, in submission order; each is optimistic until acknowledged. */
    pending: readonly SwitchPatch[];
    /** True while `pending` is non-empty; drives aria-busy and whole-row greying. */
    saving: boolean;
    /** Server-computed effective values at the last list/write snapshot. */
    effective?: SwitchSetEffective;
    /** True when the server reported that the caller's own patch diverged from the final value. */
    updatedElsewhere: boolean;
    /** Last failed write; cleared by the next acknowledged write. */
    failure?: Failure;
    serverRevision?: number;
}
/**
 * "已由另一方更新" baseline is the caller's own patch (T6 note, agy-H-11.2-4),
 * never a cached local value. `null` and absence both mean "follow".
 */
export declare function switchUpdatedElsewhere(patch: SwitchPatch, authoritative: SwitchPatch): boolean;
export type SwitchRuleReason = 'broken' | 'catalog' | 'efforts' | 'background' | 'saving' | 'fixed';
export interface SwitchRulesInput {
    /** File is unparsed (`entry.error` / `!structured`): only `enable` stays live. */
    brokenFile?: boolean;
    /** Model catalog state; only `loading` and `error` disable the model picker. */
    catalogStatus?: 'idle' | 'loading' | 'ready' | 'error';
    /** False when the effective model exposes no reasoning efforts. */
    effortsSupported?: boolean;
    /** Effective dispatch from the server snapshot. */
    effectiveDispatch?: 'foreground' | 'background';
    /** A write is queued or in flight for this agent. */
    saving?: boolean;
    /** Fields fixed by line ① for built-in members. */
    fixed?: Readonly<Partial<Record<ClientSwitchKey, true>>>;
}
export interface SwitchRules {
    disabled: Readonly<Record<ClientSwitchKey, boolean>>;
    /** Thinking picker must offer only "follow" (plus the inline hint). */
    thinkingFollowOnly: boolean;
    /** Machine-readable reasons for T13's inline hints. */
    reasons: readonly SwitchRuleReason[];
}
/**
 * Pure greying rules for AgentSwitchStrip (§3.4). No controller state, no I/O,
 * no translations — T13 feeds it a snapshot and renders the returned decisions.
 */
export declare function switchDisableRules(input: SwitchRulesInput): SwitchRules;
/** Convenience for T13 when greying a single control. */
export declare function isSwitchDisabled(key: ClientSwitchKey, input: SwitchRulesInput): boolean;
export declare function saveRequest(draft: Draft): SavePreset;
export declare function isDirty(draft?: Draft): boolean;
/** One instance per plugin activation: React mounting/unmounting never owns drafts. */
export declare class PresetsController {
    private snapshot;
    private readonly listeners;
    private disposed;
    private loading?;
    private catalogLoading?;
    private readonly client;
    /** Authoritative + optimistic state, keyed by agent. */
    private readonly switchRecords;
    /** One tail promise per agent: same-agent writes serialize, other agents run in parallel. */
    private readonly switchQueues;
    constructor(client: PresetsClient);
    getSnapshot: () => PresetsSnapshot;
    subscribe: (listener: () => void) => (() => void);
    dispose(): void;
    private publish;
    /** Opening refreshes the roster without replacing an in-progress draft or its revision. */
    open(): void;
    load(): Promise<void>;
    private fetchList;
    /**
     * A list arriving while a switch-set is in flight refreshes confirmed values
     * but keeps every queued patch applied on top (agy-H-11.2-4). Never a whole
     * table replacement: an agent with an in-flight write keeps its optimistic value.
     */
    private reconcileSwitches;
    /** Current switch state for one agent; callers should prefer `getSnapshot().switches[agent]`. */
    switchView(agent: string): AgentSwitchView;
    /**
     * Write one switch patch. `agent` is the panel's map key: a bare agent name
     * addresses the file identity, a `builtin:`-prefixed key addresses the
     * built-in member (translated on the wire in {@link performSwitch}). The
     * optimistic value lands synchronously; the acknowledged value replaces it
     * on success, and a failure drops only that patch so any later queued
     * optimistic values survive.
     */
    switchSet(agent: string, patch: SwitchPatch): Promise<void>;
    private performSwitch;
    private publishSwitches;
    loadModels(): Promise<void>;
    start(mode: DraftMode, original?: PresetEntry): void;
    field(key: PresetKey, value: string): void;
    text(key: 'body' | 'source', value: string): void;
    advanced(open: boolean): void;
    discard(action: DiscardAction): void;
    private finishDiscard;
    askDelete(entry: PresetEntry): void;
    cancelConfirmation(): void;
    confirm(): Promise<void>;
    save(): Promise<void>;
    private persist;
}
export {};
