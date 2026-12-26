/**
 * `/registry-config` wizard: manages `disabledAgents` (volatile roster toggle),
 * opt-in agent installs (`ptc-subagent` / `minimal-subagent`, linked to `ptcEnabled`),
 * and optional `agyEnabled` (volatile). Degrades to a manual config recipe when
 * `userQuestions` is unavailable or rejects.
 *
 * @module subagents-command
 */
import type { Context } from '@deepseek-ai/cordis';
import type { Language } from './preset-contract.ts';
import { type AgentFile } from './agents-dir.ts';
import { type DisabledAgentsInput } from './tool-run-agent.ts';
/** Structural ask question (mirrors AskUserQuestionItem's used fields). */
interface AskQuestionItem {
    id: string;
    question: string;
    detail?: string;
    header?: string;
    options?: AskOptionItem[];
    multiSelect?: boolean;
}
interface AskOptionItem {
    label: string;
    description?: string;
}
/** Structural command invocation (mirrors CommandInvocation's used fields). */
export interface SubagentsCommandInvocation {
    /** The live root agent the command ran against; scoped asks use it. */
    agent?: unknown;
    rawInput: string;
    signal: AbortSignal;
}
/** Structural CommandResult (the two shapes a handler may return). */
export type SubagentsCommandResult = {
    kind: 'success';
    text?: string;
} | {
    kind: 'error';
    text: string;
};
export interface SettingsPathOpLike {
    op: 'set' | 'unset';
    path: readonly string[];
    value?: unknown;
}
/**
 * A config-write plan: given the latest committed config snapshot, produce the
 * ops for this attempt. Re-invoked on every attempt (including conflict
 * retries) so a retry merges against the newest value instead of replaying a
 * stale batch. Static callers are wrapped as `() => ops` by `writeRegistryConfig`.
 */
export type RegistryConfigPlan = (current: Record<string, unknown>) => readonly SettingsPathOpLike[];
/** Read the string entries of `current.disabledAgents`, ignoring malformed elements. */
export declare function readDisabledAgents(current: Record<string, unknown>): string[];
/**
 * Produce a `disabledAgents` set op adding/removing the given names while
 * preserving existing order for surviving entries. Returns undefined when
 * nothing changed.
 */
export declare function disabledAgentsOp(current: Record<string, unknown>, add: readonly string[], remove: readonly string[]): SettingsPathOpLike | undefined;
/** Read the plugin's committed settings snapshot (`value` + `revision`). */
export declare function readRegistryConfigSnapshot(ctx: Context): {
    current: Record<string, unknown>;
    revision?: number;
};
/** The plugin's settings namespace = the profile patch entry id. */
export declare const SUBAGENTS_SETTINGS_NAMESPACE = "dsh-subagent-registry";
/** The wizard's string table (one entry per locale/<language>.json key). */
export interface SubagentsStrings {
    commandDescription: string;
    askUnavailable: string;
    askFailed: string;
    manualHint: string;
    qDisableHeader: string;
    qDisableQuestion: string;
    qDisableDetail: string;
    markDisabled: string;
    markEnabled: string;
    qOptInHeader: string;
    qOptInQuestion: string;
    qOptInDetail: string;
    qAgyHeader: string;
    qAgyQuestion: string;
    qAgyDetail: string;
    qAgyEnableLabel: string;
    qAgyDisableLabel: string;
    qAgyEnableDesc: string;
    qAgyDisableDesc: string;
    ptcBlurb: string;
    minimalBlurb: string;
    stateInstalled: string;
    stateMissing: string;
    ptcOnNow: string;
    ptcOffNow: string;
    noChanges: string;
    savedHeader: string;
    disabledLine: string;
    enabledLine: string;
    installedLine: string;
    presentLine: string;
    installFailedLine: string;
    ptcEnabledLine: string;
    ptcDisabledLine: string;
    agyBlurb: string;
    agyOnNow: string;
    agyOffNow: string;
    agyFound: string;
    agyNotFound: string;
    agyEnabledLine: string;
    agyDisabledLine: string;
    agyStatusLine: string;
    rosterRefreshed: string;
    rosterRefreshFailed: string;
    persistFailed: string;
    settingsUnavailable: string;
    agyBusyRefuse: string;
}
/** Load locale strings for `language`, falling back to `en` then `EN_STRINGS`. */
export declare function loadSubagentsStrings(language: Language): SubagentsStrings;
/** Persist config via `settings.mutate` (retrying once on SETTINGS_CONFLICT) or `configEditor.edit` for non-volatile keys. */
export declare function writeRegistryConfig(ctx: Context, planOrOps: RegistryConfigPlan | readonly SettingsPathOpLike[]): Promise<string | undefined>;
/**
 * Live `ptcEnabled` reader: the settings surface first (it reflects a write
 * immediately), the live apply-time value or getter as the fallback.
 */
export declare function makePtcEnabledReader(ctx: Context, fallback: boolean | (() => boolean)): () => boolean;
/** Everything the command closes over; built once in `apply`. */
export interface SubagentsCommandDeps {
    ctx: Context;
    agentsDir: string;
    language: Language;
    disabledAgents: DisabledAgentsInput;
    refreshRoster: () => Promise<void>;
    isPtcEnabled: () => boolean;
    onPtcSwitchWritten?: () => void;
    agy?: () => AgyCommandState;
    isAgyBusy?: () => boolean;
    onAgySwitchWritten?: () => void;
}
/** The agy state the wizard needs for its option rows and status line. */
export interface AgyCommandState {
    /** Master switch (`agyEnabled`, volatile live value). */
    enabled: boolean;
    /** Whether `resolveExecutable('agy')` found the command. */
    resolved: boolean;
    /** Why the command was not found (shown in the agy question). */
    reason?: string;
    /** Visible built-in member (undefined when disabled / unresolved / shadowed). */
    definition?: {
        name: string;
        displayName: string;
    };
    /**
     * Built-in member ignoring the roster toggle, for the disable question —
     * a stopped agy must stay visible so it can be re-enabled there.
     */
    definitionIgnoringToggle?: {
        name: string;
        displayName: string;
    };
}
/** Question id of the disable toggle (the answer echoes it back). */
export declare const DISABLE_QUESTION_ID = "disable-agents";
/** Question id of the opt-in install (the answer echoes it back). */
export declare const OPT_IN_QUESTION_ID = "opt-in-agents";
/** Question id of the standalone agy switch (the answer echoes it back). */
export declare const AGY_QUESTION_ID = "agy-switch";
/** The host command name (satisfies the host's `/^[a-z][a-z0-9_-]*$/` rule). */
export declare const REGISTRY_CONFIG_COMMAND_NAME = "registry-config";
/** Register `/registry-config` (no-op without commands service; duplicate-name errors degrade to warn). */
export declare function registerSubagentsCommand(deps: SubagentsCommandDeps): void;
/** Build the disable-toggle question (roster snapshot + current state marks). */
export declare function buildDisableQuestion(strings: SubagentsStrings, agents: readonly AgentFile[], currentlyDisabled: readonly string[], builtinAgy?: {
    name: string;
    displayName: string;
}): AskQuestionItem;
/**
 * Build the opt-in install question (installed/enabled state marks).
 * Deliberately takes no agy input: its two option rows stay byte-for-byte
 * identical whether or not agy is wired, so answering it can never flip agy.
 */
export declare function buildOptInQuestion(strings: SubagentsStrings, agentsDir: string, ptcEnabled: boolean): AskQuestionItem;
/**
 * The two Q3 option labels, shared by the builder and the answer handler so
 * the comparison uses exactly the labels this question generated (never a
 * hardcoded zh/en literal). The TUI echoes the chosen label back in `selected`.
 */
export declare function agyQuestionLabels(strings: SubagentsStrings): {
    enable: string;
    disable: string;
};
/**
 * Build the standalone agy switch question (only when agy is wired). A
 * single-select pair of locale-labeled options: "on" / "off". Since T20 treats
 * an empty selection as "not answered", the off path needs its own option.
 * The live switch state and command resolution are carried in the detail.
 */
export declare function buildAgyQuestion(strings: SubagentsStrings, agy: AgyCommandState): AskQuestionItem;
/** The wizard body: ask, resolve, install, persist, refresh, report. */
export declare function handleSubagentsCommand(deps: SubagentsCommandDeps, invocation: SubagentsCommandInvocation): Promise<SubagentsCommandResult>;
export {};
