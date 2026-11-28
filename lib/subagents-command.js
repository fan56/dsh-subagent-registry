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
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { listAgentFiles } from "./agents-dir.js";
import { currentDisabledAgents } from "./tool-run-agent.js";
import { installOptInAgent, OPT_IN_AGENT_IDS } from "./opt-in-agents.js";
/** Apply path ops to a config row; the editor path uses this to merge into its current value. */
function applyConfigOps(current, ops) {
    const next = { ...current };
    for (const op of ops) {
        if (op.path.length !== 1)
            continue;
        if (op.op === 'set')
            next[op.path[0]] = op.value;
        else
            Reflect.deleteProperty(next, op.path[0]);
    }
    return next;
}
/** Non-volatile switches the settings form refuses to write (host rc.2+). */
const NON_VOLATILE_SWITCHES = new Set(['ptcEnabled']);
/** The plugin's settings namespace = the profile patch entry id. */
export const SUBAGENTS_SETTINGS_NAMESPACE = 'dsh-subagent-registry';
/** `{key}` interpolation over one locale string. */
function format(template, vars) {
    return template.replace(/\{(\w+)\}/g, (whole, key) => vars[key] ?? whole);
}
/** The English table doubles as the key whitelist and the last fallback. */
const EN_STRINGS = {
    commandDescription: 'Manage subagents: toggle roster agents on/off, install opt-in agents (ptc-subagent / minimal-subagent), flip the codemode (PTC) toolchain switch.',
    askUnavailable: 'No ask surface is available (the userQuestions service is not mounted). Edit the dsh-subagent-registry entry config manually (profile cordis.patch.yml or the settings page).',
    askFailed: 'The wizard could not complete ({error}). Configure manually, see below.',
    manualHint: 'Manual configuration: set disabledAgents (array of agent names hidden from the roster; agent files are never touched) and ptcEnabled (true/false — the codemode toolchain switch, applied on the next plugin mount) on the dsh-subagent-registry entry config (profile cordis.patch.yml or the settings page). Opt-in agents install by copying templates/opt-in-agents/<language>/<name>.md from the package into ~/.dsh/agents/ (existing files are never overwritten).',
    qDisableHeader: 'Disable agents',
    qDisableQuestion: 'Check the agents to disable (unchecked = enabled).',
    qDisableDetail: 'Disabling only hides an agent from the use_agent roster and refuses calls by name; the agent file is never modified. Currently disabled names must STAY checked to remain disabled.',
    markDisabled: 'currently disabled — keep checked to stay disabled, uncheck to re-enable',
    markEnabled: 'currently enabled — check to disable',
    qOptInHeader: 'Opt-in agents',
    qOptInQuestion: 'Check the opt-in agents to install / keep enabled (both Experimental — disabled by default).',
    qOptInDetail: 'Experimental — disabled by default. Installing copies the template into the agents dir (an existing file is never overwritten; unchecking never deletes a copied file).',
    qAgyHeader: 'agy switch',
    qAgyQuestion: 'Choose "Enable agy (Experimental)" or "Disable agy". Skip this question to leave the switch unchanged.',
    qAgyDetail: 'Current: {agyState} · {agyCommand}. Background is the default (agyBackground); pass background=false to wait for the result. Use agyThinking (low, medium, high, xhigh) for a per-call tier; omission uses the configured/default agy tier. External tasks cannot be followed up; results arrive as settlement notices. Concurrency is capped by agyMaxConcurrent (default 1); an extra call fails fast with ACP_BUSY. Permission prompts are decided by the local agy\'s own settings — the registry does not answer for you.',
    qAgyEnableLabel: 'Enable agy (Experimental)',
    qAgyDisableLabel: 'Disable agy',
    qAgyEnableDesc: 'Billed to the Gemini plan · background by default · agyThinking selects the tier · concurrency capped by agyMaxConcurrent',
    qAgyDisableDesc: 'Removed from the use_agent roster; nothing is dispatched to agy',
    ptcBlurb: 'Experimental. Batch decision-work specialist; links ptcEnabled (the codemode toolchain).',
    minimalBlurb: 'Experimental. Minimal terminal-only executor (leaf); no config linkage.',
    stateInstalled: 'installed',
    stateMissing: 'not installed',
    ptcOnNow: 'codemode enabled',
    ptcOffNow: 'codemode disabled',
    noChanges: 'Nothing changed.',
    savedHeader: 'Subagent settings saved.',
    disabledLine: 'Disabled: {names}',
    enabledLine: 'Enabled: {names}',
    installedLine: 'Installed: {ids}',
    presentLine: 'Already present (not overwritten): {ids}',
    installFailedLine: 'Install failed: {id} ({error})',
    ptcEnabledLine: 'ptcEnabled → true: the codemode tool registers on the next plugin mount (dsh restart).',
    ptcDisabledLine: 'ptcEnabled → false: the codemode tool will not register (applied on the next mount); an installed ptc-subagent.md is kept but excluded from the roster.',
    agyBlurb: 'Experimental. agy (Google Antigravity CLI) via ACP, billed to the Google AI plan; background by default — dispatch one task at a time.',
    agyOnNow: 'agy enabled',
    agyOffNow: 'agy disabled',
    agyFound: 'command found',
    agyNotFound: 'command not found: {reason}',
    agyEnabledLine: 'agyEnabled → true: enables the registry-acp provider and adds "agy" to the roster.',
    agyDisabledLine: 'agyEnabled → false: disables the registry-acp provider and removes "agy" from the roster.',
    agyStatusLine: 'Experimental: agy dispatches through Google Antigravity CLI over ACP, billed to the Google AI plan (not the dsh model quota). It reads/writes files and runs commands in the current working directory, and the hooks in that directory WILL RUN; permission prompts are auto-answered per agyPermission (default reject). Background is the default (agyBackground): use_agent returns a subagent id after the handshake, and the host posts the result back as a settlement notice; pass background=false to wait for the result. Use agyThinking (low, medium, high, xhigh) for a per-call tier; omission uses the configured/default agy tier. External tasks cannot be followed up. Stop them from the web "Subagents" page\'s "External tasks" tab; other faces wait for settlement or timeout. Dispatch one agy task at a time, and do not send it to modify a directory where the main agent is working.',
    rosterRefreshed: 'Tool roster refreshed.',
    rosterRefreshFailed: 'Roster refresh failed: {error} — it applies when the management page is reopened or on the next dispatch.',
    persistFailed: 'Config write failed: {error}',
    settingsUnavailable: 'Settings service unavailable; no config was written.',
    agyBusyRefuse: 'agy has a task still running — stop it first (the web "External tasks" tab), then disable agy.',
};
/** Directory of this compiled module (`<package root>/lib/`). */
function moduleDir() {
    return fileURLToPath(new URL('.', import.meta.url));
}
/** Absolute packaged locale file path for one language. */
function localeFilePath(language) {
    return join(moduleDir(), '..', 'locale', `${language}.json`);
}
/**
 * Load the string table for one language from the packaged
 * `locale/<language>.json`. Any read/parse/shape failure falls back to the
 * English edition, then to the English constants (zh files keep the same key
 * set, so a missing zh section degrades to English rather than crash).
 */
export function loadSubagentsStrings(language) {
    for (const candidate of [language, 'en']) {
        try {
            const path = localeFilePath(candidate);
            if (!existsSync(path))
                continue;
            const parsed = JSON.parse(readFileSync(path, 'utf8'));
            const section = parsed.subagents;
            if (section === undefined || typeof section !== 'object')
                continue;
            // Keep only the known string keys (locale JSON may carry anything).
            const resolved = {};
            for (const key of Object.keys(EN_STRINGS)) {
                const value = section[key];
                if (typeof value === 'string' && value !== '')
                    resolved[key] = value;
            }
            return { ...EN_STRINGS, ...resolved };
        }
        catch {
            // Corrupt or unreadable file for one language: try the next fallback.
        }
    }
    return EN_STRINGS;
}
// ---------------------------------------------------------------------------
// settings.mutate writer (the dsh-tui preference-write spell, structural)
// ---------------------------------------------------------------------------
/** Whether the error is the settings service's optimistic-concurrency refusal. */
function isSettingsConflict(error) {
    return typeof error === 'object' && error !== null && error.code === 'SETTINGS_CONFLICT';
}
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
export async function writeRegistryConfig(ctx, planOrOps) {
    const host = ctx;
    const settings = host.get?.('settings');
    const isPlan = typeof planOrOps === 'function';
    const plan = isPlan
        ? planOrOps
        : () => planOrOps;
    // The first snapshot doubles as attempt 0 for plan callers: one describe,
    // materialize the plan once for routing, then reuse both in the write loop.
    const readSnapshot = () => {
        if (settings === undefined)
            return { current: {} };
        try {
            const descriptor = settings.describe().find((d) => d.ns === SUBAGENTS_SETTINGS_NAMESPACE);
            return {
                current: (descriptor?.value ?? {}),
                revision: descriptor?.revision,
            };
        }
        catch {
            return { current: {} };
        }
    };
    const first = isPlan ? readSnapshot() : undefined;
    const routeOps = first === undefined
        ? planOrOps
        : plan(first.current);
    // `settings.mutate` is volatile-only on rc hosts: a non-volatile switch
    // (`ptcEnabled`) is rejected before the edit is applied. The config editor
    // owns the whole profile row, so route that write there. Hosts without it
    // (tests / bare deployments) keep the settings path.
    if (routeOps.some((op) => op.path.length === 1 && NON_VOLATILE_SWITCHES.has(op.path[0]))) {
        const editor = host.get?.('configEditor');
        if (editor !== undefined && typeof editor.edit === 'function' && typeof editor.entries === 'function') {
            // The editor writes whole profile rows by top-level key only. A nested
            // path must fail loudly rather than be silently dropped from the batch.
            const unsupported = routeOps.find((op) => op.path.length !== 1);
            if (unsupported !== undefined) {
                return `Unsupported config path (${unsupported.path.join('.')}): expected a single config key.`;
            }
            const entry = editor.entries().find((row) => row.options?.id === SUBAGENTS_SETTINGS_NAMESPACE);
            if (entry === undefined)
                return `Plugin entry "${SUBAGENTS_SETTINGS_NAMESPACE}" is not configurable.`;
            try {
                // Re-materialize inside the edit callback against the editor's current
                // row: even this path merges into the latest value, never a stale ops.
                await editor.edit(entry, (current) => applyConfigOps(current, plan(current)));
                return undefined;
            }
            catch (error) {
                return error instanceof Error ? error.message : String(error);
            }
        }
    }
    if (settings === undefined)
        return 'Settings service is not available.';
    for (let attempt = 0;; attempt++) {
        const reuseFirst = first !== undefined && attempt === 0;
        const snapshot = reuseFirst ? first : readSnapshot();
        // Static callers get their exact original ops; plan callers recompute from
        // the snapshot above on every attempt. Conflict -> next iteration re-reads.
        const ops = reuseFirst ? routeOps : plan(snapshot.current);
        try {
            await settings.mutate(SUBAGENTS_SETTINGS_NAMESPACE, ops, snapshot.revision);
            return undefined;
        }
        catch (error) {
            if (attempt === 0 && isSettingsConflict(error))
                continue;
            return error instanceof Error ? error.message : String(error);
        }
    }
}
/**
 * Live `ptcEnabled` reader: the settings surface first (it reflects a write
 * even in the window before the loader remounts), the apply-time value as
 * the fallback.
 */
export function makePtcEnabledReader(ctx, applyTimeValue) {
    return () => {
        try {
            const settings = ctx.get?.('settings');
            const value = settings?.describe().find((d) => d.ns === SUBAGENTS_SETTINGS_NAMESPACE)?.value;
            if (value !== undefined && typeof value.ptcEnabled === 'boolean')
                return value.ptcEnabled;
        }
        catch {
            // describe() unavailable or shaped unexpectedly: use the apply-time value.
        }
        return applyTimeValue;
    };
}
/** Question id of the disable toggle (the answer echoes it back). */
export const DISABLE_QUESTION_ID = 'disable-agents';
/** Question id of the opt-in install (the answer echoes it back). */
export const OPT_IN_QUESTION_ID = 'opt-in-agents';
/** Question id of the standalone agy switch (the answer echoes it back). */
export const AGY_QUESTION_ID = 'agy-switch';
/** The host command name (satisfies the host's `/^[a-z][a-z0-9_-]*$/` rule). */
export const REGISTRY_CONFIG_COMMAND_NAME = 'registry-config';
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
export function registerSubagentsCommand(deps) {
    // Read defensively through ctx.get: a property access (`ctx.commands`)
    // throws on an undeclared inject in cordis, and 'commands' stays off this
    // plugin's inject on purpose — a host without the service must keep
    // mounting (the command then degrades to the manual config recipe).
    const commands = deps.ctx.get?.('commands');
    if (commands === undefined || typeof commands.register !== 'function')
        return;
    const strings = loadSubagentsStrings(deps.language);
    deps.ctx.effect(() => {
        // register() returns the disposer (same shape as ctx.tools.register) and
        // throws synchronously on a duplicate name. Wrap it: on any registration
        // refusal warn and skip (a stable no-op teardown) instead of failing the
        // effect — the host's duplicate throw must never take down TUI startup.
        let dispose;
        try {
            dispose = commands.register({
                name: REGISTRY_CONFIG_COMMAND_NAME,
                description: strings.commandDescription,
                handler: (invocation) => handleSubagentsCommand(deps, invocation),
            });
        }
        catch (error) {
            console.warn(`[dsh-subagent-registry] '/${REGISTRY_CONFIG_COMMAND_NAME}' command not registered: ` +
                `${error instanceof Error ? error.message : String(error)} — ` +
                'the name is likely taken by another plugin/host command; the wizard stays reachable via the manual config recipe (README).');
            return () => { };
        }
        return () => {
            if (typeof dispose === 'function')
                dispose();
        };
    }, 'dsh-subagent-registry:/registry-config');
}
/** Build the disable-toggle question (roster snapshot + current state marks). */
export function buildDisableQuestion(strings, agents, currentlyDisabled, builtinAgy) {
    const disabled = new Set(currentlyDisabled);
    const options = agents.map((agent) => ({
        label: agent.meta.name,
        description: disabled.has(agent.meta.name) ? strings.markDisabled : strings.markEnabled,
    }));
    // Callers pass the built-in definition resolved WITHOUT the roster toggle,
    // so a disabled agy stays in this question (marked) and can be re-enabled.
    if (builtinAgy !== undefined) {
        options.push({
            label: builtinAgy.name,
            description: disabled.has(builtinAgy.name) ? strings.markDisabled : strings.markEnabled,
        });
    }
    return {
        id: DISABLE_QUESTION_ID,
        header: strings.qDisableHeader,
        question: strings.qDisableQuestion,
        detail: strings.qDisableDetail,
        multiSelect: true,
        options,
    };
}
/**
 * Build the opt-in install question (installed/enabled state marks).
 * Deliberately takes no agy input: its two option rows stay byte-for-byte
 * identical whether or not agy is wired, so answering it can never flip agy.
 */
export function buildOptInQuestion(strings, agentsDir, ptcEnabled) {
    const ptcInstalled = existsSync(join(agentsDir, 'ptc-subagent.md'));
    const minimalInstalled = existsSync(join(agentsDir, 'minimal-subagent.md'));
    const options = [
        {
            label: 'ptc-subagent',
            description: `${strings.ptcBlurb} [${ptcInstalled ? strings.stateInstalled : strings.stateMissing} · ${ptcEnabled ? strings.ptcOnNow : strings.ptcOffNow}]`,
        },
        {
            label: 'minimal-subagent',
            description: `${strings.minimalBlurb} [${minimalInstalled ? strings.stateInstalled : strings.stateMissing}]`,
        },
    ];
    return {
        id: OPT_IN_QUESTION_ID,
        header: strings.qOptInHeader,
        question: strings.qOptInQuestion,
        detail: strings.qOptInDetail,
        multiSelect: true,
        options,
    };
}
/**
 * The two Q3 option labels, shared by the builder and the answer handler so
 * the comparison uses exactly the labels this question generated (never a
 * hardcoded zh/en literal). The TUI echoes the chosen label back in `selected`.
 */
export function agyQuestionLabels(strings) {
    return { enable: strings.qAgyEnableLabel, disable: strings.qAgyDisableLabel };
}
/**
 * Build the standalone agy switch question (only when agy is wired). A
 * single-select pair of locale-labeled options: "on" / "off". Since T20 treats
 * an empty selection as "not answered", the off path needs its own option.
 * The live switch state and command resolution are carried in the detail.
 */
export function buildAgyQuestion(strings, agy) {
    const labels = agyQuestionLabels(strings);
    const state = agy.enabled ? strings.agyOnNow : strings.agyOffNow;
    const command = agy.resolved
        ? strings.agyFound
        : format(strings.agyNotFound, { reason: agy.reason ?? strings.stateMissing });
    return {
        id: AGY_QUESTION_ID,
        header: strings.qAgyHeader,
        question: strings.qAgyQuestion,
        detail: format(strings.qAgyDetail, { agyState: state, agyCommand: command }),
        multiSelect: false,
        options: [
            { label: labels.enable, description: strings.qAgyEnableDesc },
            { label: labels.disable, description: strings.qAgyDisableDesc },
        ],
    };
}
/**
 * The selected labels of one answered question; undefined when that question
 * was not answered. A blank selection (`selected: []`, whether or not a
 * `custom` note rides along — the TUI's declined envelope uses exactly this
 * shape) means "not answered", never "uncheck everything": the wizard cannot
 * express "clear disabledAgents / turn codemode off" with an empty check.
 * Those intents need a manual config edit (see the README recipe).
 */
function selectedOf(answers, id) {
    const item = answers?.find((candidate) => candidate.id === id);
    if (item === undefined)
        return undefined;
    const selected = item.selected ?? [];
    return selected.length > 0 ? selected : undefined;
}
/** The wizard body: ask, resolve, install, persist, refresh, report. */
export async function handleSubagentsCommand(deps, invocation) {
    const strings = loadSubagentsStrings(deps.language);
    const ask = deps.ctx.get?.('userQuestions');
    if (ask === undefined || typeof ask.ask !== 'function') {
        return { kind: 'error', text: `${strings.askUnavailable}\n\n${strings.manualHint}` };
    }
    // Snapshot the roster + current toggle state for the questions. Q2 never
    // carries an agy row; Q3 is separate and only exists when agy is wired. The
    // roster question uses the toggle-agnostic definition so a stopped agy can
    // be re-enabled there.
    const { agents } = listAgentFiles(deps.agentsDir);
    const currentDisabled = [...currentDisabledAgents(deps.disabledAgents)];
    const agy = deps.agy?.();
    const questions = [];
    if (agents.length > 0) {
        questions.push(buildDisableQuestion(strings, agents, currentDisabled, agy?.definitionIgnoringToggle));
    }
    questions.push(buildOptInQuestion(strings, deps.agentsDir, deps.isPtcEnabled()));
    if (agy !== undefined)
        questions.push(buildAgyQuestion(strings, agy));
    let answers;
    try {
        const reply = await ask.ask({
            questions,
            ...(invocation.agent !== undefined ? { agent: invocation.agent } : {}),
            signal: invocation.signal,
        });
        answers = reply.answers;
    }
    catch (error) {
        // NO_PROVIDER (headless, no answerer) or an aborted/failed ask: degrade to
        // the manual recipe instead of a raw error dump.
        const detail = error instanceof Error ? error.message : String(error);
        return { kind: 'error', text: `${format(strings.askFailed, { error: detail })}\n\n${strings.manualHint}` };
    }
    // A declined panel or a blank answer changes nothing. An empty selection
    // (declined envelope with custom text, or a user who only typed custom text)
    // is NOT an answer: selectedOf maps it to undefined so no question silently
    // clears disabledAgents or flips ptcEnabled / agyEnabled. Enable/disable is
    // expressed by checked rows; clearing the list or turning codemode off needs
    // a manual config edit.
    const disableSelected = selectedOf(answers, DISABLE_QUESTION_ID);
    const optInSelected = selectedOf(answers, OPT_IN_QUESTION_ID);
    const agyAnswer = selectedOf(answers, AGY_QUESTION_ID);
    if (disableSelected === undefined && optInSelected === undefined && agyAnswer === undefined) {
        return { kind: 'success', text: strings.noChanges };
    }
    // Resolve the desired state. Q1's checked set IS the new disabledAgents
    // list; a blank Q1 leaves the current list alone. Q2's ptc selection
    // overrides the ptc-subagent entry (ptc checked = enabled; an answered Q2
    // with other rows checked parks ptc-subagent when the file exists); a blank
    // Q2 leaves both ptcEnabled and the disabled list alone.
    const desiredDisabled = new Set(disableSelected ?? currentDisabled);
    const ptcSelected = (optInSelected ?? []).includes('ptc-subagent');
    if (ptcSelected) {
        desiredDisabled.delete('ptc-subagent');
    }
    else if (optInSelected !== undefined && existsSync(join(deps.agentsDir, 'ptc-subagent.md'))) {
        desiredDisabled.add('ptc-subagent');
    }
    const sameSet = (a, b) => {
        const left = [...a].sort();
        const right = [...b].sort();
        return left.length === right.length && left.every((v, i) => v === right[i]);
    };
    // Q3 owns agy: its two locale-labeled options map to on / off. A blank
    // selection (or custom text only) is not an answer and flips nothing — T20
    // made "empty" mean "unchanged", so off has its own option. The labels come
    // from the same strings the builder used, never a hardcoded literal. Q3
    // never reads Q2, so an opt-in-only answer cannot flip agy either.
    const agyLabels = agyQuestionLabels(strings);
    const agyPick = agyAnswer ?? [];
    const desiredAgy = agyAnswer === undefined
        ? undefined
        : agyPick.includes(agyLabels.enable)
            ? true
            : agyPick.includes(agyLabels.disable)
                ? false
                : undefined;
    // Q3 disable with a run in flight is refused BEFORE ANY side effect — the
    // same agy_busy basis the RPC-side agy branch uses (provider active count +
    // the process-level abandoned counter; agy review 补C). This precedes the
    // opt-in installs below so a refused wizard leaves no new files on disk
    // (New P1-3).
    if (desiredAgy === false && deps.isAgyBusy?.() === true) {
        return { kind: 'error', text: strings.agyBusyRefuse };
    }
    // Install the selected opt-in templates (never overwrite; never delete).
    const installed = [];
    const alreadyPresent = [];
    const installFailures = [];
    for (const raw of optInSelected ?? []) {
        if (!OPT_IN_AGENT_IDS.includes(raw))
            continue;
        const result = installOptInAgent(deps.agentsDir, raw, deps.language);
        if (result.kind === 'installed')
            installed.push(raw);
        else if (result.kind === 'already-present')
            alreadyPresent.push(raw);
        else
            installFailures.push(format(strings.installFailedLine, { id: raw, error: result.message }));
    }
    // Keep Q3 aligned with the web switch writer's two-key semantics (one write,
    // no toggle gap): agyEnabled=true also unparks agy from disabledAgents,
    // false parks it there (P1-4: Q3 used to write only agyEnabled, so an
    // enable could flip the config key while the roster entry stayed hidden).
    // Applied BEFORE the disabledAgents op below is materialized.
    if (desiredAgy !== undefined) {
        if (desiredAgy)
            desiredDisabled.delete('agy');
        else
            desiredDisabled.add('agy');
    }
    const desiredPtc = ptcSelected;
    // Only consult the switch when Q2 was actually answered — a declined
    // opt-in question never flips ptcEnabled.
    const ptcChanged = optInSelected !== undefined && desiredPtc !== deps.isPtcEnabled();
    const agyChanged = agy !== undefined && desiredAgy !== undefined && desiredAgy !== agy.enabled;
    // Persist: one settings write carrying only the changed keys. Plan form re-reads
    // the newest committed `disabledAgents` on every attempt (including a
    // SETTINGS_CONFLICT retry), so a static wizard-start snapshot cannot overwrite
    // a concurrent writer's list (New P1-3).
    const disabledTouched = !sameSet(desiredDisabled, currentDisabled);
    // Apply only the wizard's delta so a concurrent writer's entries survive.
    const toEnable = currentDisabled.filter((name) => !desiredDisabled.has(name));
    const toDisable = [...desiredDisabled].filter((name) => !currentDisabled.includes(name));
    const registryPlan = (current) => {
        const planOps = [];
        const latestDisabled = Array.isArray(current.disabledAgents)
            ? current.disabledAgents.filter((name) => typeof name === 'string')
            : [];
        // Only the wizard's own decisions trigger a write: a blank Q1 with no Q2/Q3
        // toggle leaves the list alone even if the host snapshot looks different.
        if (disabledTouched) {
            // Stable order: keep the newest list's order for surviving entries, then
            // append this wizard's additions. Nothing else is dropped.
            const next = new Set(latestDisabled.filter((name) => !toEnable.includes(name)));
            for (const name of toDisable)
                next.add(name);
            planOps.push({ op: 'set', path: ['disabledAgents'], value: [...next] });
        }
        if (ptcChanged)
            planOps.push({ op: 'set', path: ['ptcEnabled'], value: desiredPtc });
        if (agyChanged)
            planOps.push({ op: 'set', path: ['agyEnabled'], value: desiredAgy });
        return planOps;
    };
    const ops = registryPlan({ disabledAgents: currentDisabled });
    if (ops.length > 0) {
        const persistMessage = await writeRegistryConfig(deps.ctx, registryPlan);
        if (persistMessage !== undefined) {
            return {
                kind: 'error',
                text: `${format(strings.persistFailed, { error: persistMessage })}\n\n${strings.manualHint}`,
            };
        }
        // The wizard's own agyEnabled write persisted: trigger the T7b hot sync
        // directly (design §3.4 plugin-own-write rule). The loader volatile-update
        // event for this write is idempotent against it.
        if (agyChanged)
            deps.onAgySwitchWritten?.();
    }
    // Report. The desired-vs-current diff drives the summary lines; an answer
    // that repeats the current state is a reported no-op (nothing was written,
    // so no refresh is triggered either).
    const newlyDisabled = [...desiredDisabled].filter((name) => !currentDisabled.includes(name)).sort();
    const newlyEnabled = currentDisabled.filter((name) => !desiredDisabled.has(name)).sort();
    const changed = ops.length > 0
        || newlyDisabled.length > 0
        || newlyEnabled.length > 0
        || installed.length > 0
        || alreadyPresent.length > 0
        || installFailures.length > 0
        || ptcChanged
        || agyChanged;
    if (!changed)
        return { kind: 'success', text: strings.noChanges };
    // Apply the hot toggle to the tool descriptions (the volatile write swapped
    // the value in place; the refresh just re-reads it). Best-effort.
    const notes = [strings.savedHeader];
    try {
        await deps.refreshRoster();
        notes.push(strings.rosterRefreshed);
    }
    catch (error) {
        notes.push(format(strings.rosterRefreshFailed, { error: error instanceof Error ? error.message : String(error) }));
    }
    if (newlyDisabled.length > 0)
        notes.push(format(strings.disabledLine, { names: newlyDisabled.join(', ') }));
    if (newlyEnabled.length > 0)
        notes.push(format(strings.enabledLine, { names: newlyEnabled.join(', ') }));
    if (installed.length > 0)
        notes.push(format(strings.installedLine, { ids: installed.join(', ') }));
    if (alreadyPresent.length > 0)
        notes.push(format(strings.presentLine, { ids: alreadyPresent.join(', ') }));
    notes.push(...installFailures);
    if (ptcChanged)
        notes.push(desiredPtc ? strings.ptcEnabledLine : strings.ptcDisabledLine);
    // Show the warning on the enabling run too: the live state read at question
    // build time still says "off" when the switch was just switched on.
    if (agy?.enabled === true || (agyChanged && desiredAgy === true))
        notes.push(strings.agyStatusLine);
    if (agyChanged)
        notes.push(desiredAgy === true ? strings.agyEnabledLine : strings.agyDisabledLine);
    return { kind: 'success', text: notes.join('\n') };
}
//# sourceMappingURL=subagents-command.js.map