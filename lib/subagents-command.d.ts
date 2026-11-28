/**
 * The `/registry-config` slash command — the plugin's management wizard over
 * the two configuration surfaces it owns:
 *
 * 1. **The roster toggle** (`disabledAgents`, volatile): a multi-select
 *    question listing every roster agent; the checked set BECOMES the new
 *    `disabledAgents` list (default = nothing checked = all enabled). The
 *    toggle is a pure roster filter — agent `.md` files are never touched.
 *    The volatile write hot-swaps in place, so the trailing
 *    `refreshRoster()` applies it to the tool descriptions immediately.
 * 2. **The opt-in agents** (`ptc-subagent` / `minimal-subagent`): a
 *    multi-select over the templates shipped under
 *    `templates/opt-in-agents/`. Both are Experimental — disabled by default;
 *    the wizard texts mark it. Checking one installs its template into the
 *    agents dir (an existing file is NEVER overwritten; unchecking never
 *    deletes one). Selecting `ptc-subagent` additionally flips
 *    `ptcEnabled: true` (the codemode tool registers on the next plugin
 *    mount); unselecting flips it back to false and parks the installed
 *    `ptc-subagent` in `disabledAgents` (file kept, roster excluded).
 * 3. **The agy switch** (`agyEnabled`, volatile, only when agy is wired):
 *    a separate single-select question with two locale-labeled options
 *    ("on" / "off"). Because an empty selection means "not answered" (T20),
 *    the off path needs its own option; skipping leaves the switch untouched.
 *    Q2 never carries an agy row, so answering it for any other purpose cannot
 *    flip codemode or agy.
 *
 * Persistence goes through `settings.mutate` against the plugin's own entry
 * config (namespace = the entry id `dsh-subagent-registry`), the same
 * describe → mutate(with revision) → one-conflict-retry spell
 * dsh-tui's preference writer uses. `agyEnabled` is a volatile key since the
 * async-panel line (T3), so its write hot-swaps the live value and the T7b
 * hot sync (`onAgySwitchWritten` / the loader volatile-update event) flips the
 * provider without a remount; the truly non-volatile `ptcEnabled` is still
 * refused by that volatile-only form on rc hosts, so its write goes through
 * `ctx.configEditor.edit` instead (full profile row). The texts follow the
 * configured `language` via the packaged `locale/<language>.json`.
 *
 * Degradation: on a headless deployment no answerer accepts the ask (the
 * service rejects with `NO_PROVIDER`) — the handler catches any ask failure
 * and returns a CommandResult error carrying the manual configuration recipe
 * (the `disabledAgents` / `ptcEnabled` keys plus the template copy path), so
 * the command stays usable without an interactive surface.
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
/**
 * Load the string table for one language from the packaged
 * `locale/<language>.json`. Any read/parse/shape failure falls back to the
 * English edition, then to the English constants (zh files keep the same key
 * set, so a missing zh section degrades to English rather than crash).
 */
export declare function loadSubagentsStrings(language: Language): SubagentsStrings;
/**
 * Persist config into the plugin's entry. Accepts either a plan
 * (`current => ops`) or a static ops array (legacy callers, wrapped as
 * `() => ops`). The plan is re-evaluated against a fresh snapshot on every
 * attempt — including the SETTINGS_CONFLICT retry — so a retry merges into the
 * newest value instead of replaying a stale batch and clobbering a concurrent
 * writer's fields. Volatile-only commits hot-swap the running references
 * without remounting (disabledAgents, and agyEnabled since T3 — its provider
 * flips via the T7b hot sync); a non-volatile change (ptcEnabled) remounts the
 * plugin, which is exactly the codemode register/unregister act.
 * Best-effort: a deployment without the settings service reports the failure.
 * @returns undefined on success, the failure message otherwise.
 */
export declare function writeRegistryConfig(ctx: Context, planOrOps: RegistryConfigPlan | readonly SettingsPathOpLike[]): Promise<string | undefined>;
/**
 * Live `ptcEnabled` reader: the settings surface first (it reflects a write
 * even in the window before the loader remounts), the apply-time value as
 * the fallback.
 */
export declare function makePtcEnabledReader(ctx: Context, applyTimeValue: boolean): () => boolean;
/** Everything the command closes over; built once in `apply`. */
export interface SubagentsCommandDeps {
    ctx: Context;
    /** The resolved (absolute) agents dir. */
    agentsDir: string;
    language: Language;
    /** The live `disabledAgents` value (volatile ref or plain array). */
    disabledAgents: DisabledAgentsInput;
    /** The roster refresh the tool registration exposes. */
    refreshRoster: () => Promise<void>;
    /** Live codemode-switch reader (settings surface first, apply value fallback). */
    isPtcEnabled: () => boolean;
    /**
     * Live agy switch state. Absent = built without agy wiring: both original
     * question option lists stay byte-for-byte identical to the pre-agy wizard
     * and no agy question is asked. When wired, a separate Q3 is added with the
     * on/off + found/not-found marks; Q2 never carries an agy row.
     */
    agy?: () => AgyCommandState;
    /**
     * Live agy_busy verdict for the Q3 disable (agy review 补C): true while any
     * agy run is in flight (provider active count + the process-level abandoned
     * counter — the same basis the RPC-side agy branch refuses with). Absent =
     * built without agy wiring; the disable then skips the busy check.
     */
    isAgyBusy?: () => boolean;
    /**
     * Hot-sync hook for the wizard's own agyEnabled write (T7b): called right
     * after the volatile write persisted, before the roster refresh. The loader
     * volatile-update event also fires for this write; the direct call is the
     * plugin-own-write belt-and-braces of design §3.4.
     */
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
/**
 * Register the `/registry-config` command on the host command registry. A
 * no-op on a host without the commands service (the dispatch surfaces degrade
 * to the manual config recipe documented in the README).
 *
 * Collision guard: the host keeps commands in per-scope `NamedEntries` tables
 * that THROW on a duplicate name (`command "X" is already registered …`), and
 * its listing API (`list` / `find`) is agent-scoped — it needs a receiving
 * agent this plugin does not have at mount time, so a pre-check is impossible.
 * The registration therefore runs inside a try/catch: a name already taken
 * (e.g. a host/tui twin registration) degrades to a `console.warn` and the
 * plugin keeps mounting — startup never explodes over a command name.
 */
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
