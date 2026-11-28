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

import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import type { Context } from '@deepseek-ai/cordis'
import type { Language } from './preset-contract.ts'
import { listAgentFiles, type AgentFile } from './agents-dir.ts'
import { currentDisabledAgents, type DisabledAgentsInput } from './tool-run-agent.ts'
import { installOptInAgent, OPT_IN_AGENT_IDS, type OptInAgentId } from './opt-in-agents.ts'

// ---------------------------------------------------------------------------
// Structural seams (no host type imports — the shapes the command touches)
// ---------------------------------------------------------------------------

/** The one ask method the command needs (the language-ask seam shape). */
interface AskSeam {
  ask(request: {
    questions: AskQuestionItem[]
    agent?: unknown
    signal?: AbortSignal
  }): Promise<{ answers?: readonly AskAnswerItem[] }>
}

/** Structural ask question (mirrors AskUserQuestionItem's used fields). */
interface AskQuestionItem {
  id: string
  question: string
  detail?: string
  header?: string
  options?: AskOptionItem[]
  multiSelect?: boolean
}

interface AskOptionItem {
  label: string
  description?: string
}

/** Structural answer item (mirrors AskUserQuestionAnswerItem). */
interface AskAnswerItem {
  id?: unknown
  selected?: readonly string[]
  custom?: string
}

/** Structural command invocation (mirrors CommandInvocation's used fields). */
export interface SubagentsCommandInvocation {
  /** The live root agent the command ran against; scoped asks use it. */
  agent?: unknown
  rawInput: string
  signal: AbortSignal
}

/** Structural CommandResult (the two shapes a handler may return). */
export type SubagentsCommandResult =
  | { kind: 'success'; text?: string }
  | { kind: 'error'; text: string }

/** Structural settings surface: describe + mutate with a revision token. */
interface SettingsFormsLike {
  describe(): Array<{ ns: string; revision?: number; value?: unknown }>
  mutate(ns: string, ops: readonly SettingsPathOpLike[], expectedRevision?: number): Promise<void>
}

export interface SettingsPathOpLike {
  op: 'set' | 'unset'
  path: readonly string[]
  value?: unknown
}

/**
 * A config-write plan: given the latest committed config snapshot, produce the
 * ops for this attempt. Re-invoked on every attempt (including conflict
 * retries) so a retry merges against the newest value instead of replaying a
 * stale batch. Static callers are wrapped as `() => ops` by `writeRegistryConfig`.
 */
export type RegistryConfigPlan = (current: Record<string, unknown>) => readonly SettingsPathOpLike[]

/** Apply path ops to a config row; the editor path uses this to merge into its current value. */
function applyConfigOps(current: Record<string, unknown>, ops: readonly SettingsPathOpLike[]): Record<string, unknown> {
  const next = { ...current }
  for (const op of ops) {
    if (op.path.length !== 1) continue
    if (op.op === 'set') next[op.path[0]] = op.value
    else Reflect.deleteProperty(next, op.path[0])
  }
  return next
}

/** Structural `ctx.configEditor` surface for non-volatile config writes. */
interface ConfigEditorLike {
  entries(): Array<{ options?: { id?: unknown } }>
  edit(
    entry: unknown,
    change: (current: Record<string, unknown>, inherited: Record<string, unknown>) => Record<string, unknown>,
  ): Promise<void>
}

/** Non-volatile switches the settings form refuses to write (host rc.2+). */
const NON_VOLATILE_SWITCHES = new Set(['ptcEnabled'])

/** The plugin's settings namespace = the profile patch entry id. */
export const SUBAGENTS_SETTINGS_NAMESPACE = 'dsh-subagent-registry'

// ---------------------------------------------------------------------------
// Locale
// ---------------------------------------------------------------------------

/** The wizard's string table (one entry per locale/<language>.json key). */
export interface SubagentsStrings {
  commandDescription: string
  askUnavailable: string
  askFailed: string
  manualHint: string
  qDisableHeader: string
  qDisableQuestion: string
  qDisableDetail: string
  markDisabled: string
  markEnabled: string
  qOptInHeader: string
  qOptInQuestion: string
  qOptInDetail: string
  qAgyHeader: string
  qAgyQuestion: string
  qAgyDetail: string
  qAgyEnableLabel: string
  qAgyDisableLabel: string
  qAgyEnableDesc: string
  qAgyDisableDesc: string
  ptcBlurb: string
  minimalBlurb: string
  stateInstalled: string
  stateMissing: string
  ptcOnNow: string
  ptcOffNow: string
  noChanges: string
  savedHeader: string
  disabledLine: string
  enabledLine: string
  installedLine: string
  presentLine: string
  installFailedLine: string
  ptcEnabledLine: string
  ptcDisabledLine: string
  agyBlurb: string
  agyOnNow: string
  agyOffNow: string
  agyFound: string
  agyNotFound: string
  agyEnabledLine: string
  agyDisabledLine: string
  agyStatusLine: string
  rosterRefreshed: string
  rosterRefreshFailed: string
  persistFailed: string
  settingsUnavailable: string
  agyBusyRefuse: string
}

/** `{key}` interpolation over one locale string. */
function format(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) => vars[key] ?? whole)
}

/** The English table doubles as the key whitelist and the last fallback. */
const EN_STRINGS: SubagentsStrings = {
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
}

/** Directory of this compiled module (`<package root>/lib/`). */
function moduleDir(): string {
  return fileURLToPath(new URL('.', import.meta.url))
}

/** Absolute packaged locale file path for one language. */
function localeFilePath(language: string): string {
  return join(moduleDir(), '..', 'locale', `${language}.json`)
}

/**
 * Load the string table for one language from the packaged
 * `locale/<language>.json`. Any read/parse/shape failure falls back to the
 * English edition, then to the English constants (zh files keep the same key
 * set, so a missing zh section degrades to English rather than crash).
 */
export function loadSubagentsStrings(language: Language): SubagentsStrings {
  for (const candidate of [language, 'en'] as const) {
    try {
      const path = localeFilePath(candidate)
      if (!existsSync(path)) continue
      const parsed = JSON.parse(readFileSync(path, 'utf8')) as { subagents?: Partial<SubagentsStrings> }
      const section = parsed.subagents
      if (section === undefined || typeof section !== 'object') continue
      // Keep only the known string keys (locale JSON may carry anything).
      const resolved: Partial<SubagentsStrings> = {}
      for (const key of Object.keys(EN_STRINGS) as Array<keyof SubagentsStrings>) {
        const value = section[key]
        if (typeof value === 'string' && value !== '') resolved[key] = value
      }
      return { ...EN_STRINGS, ...resolved }
    } catch {
      // Corrupt or unreadable file for one language: try the next fallback.
    }
  }
  return EN_STRINGS
}

// ---------------------------------------------------------------------------
// settings.mutate writer (the dsh-tui preference-write spell, structural)
// ---------------------------------------------------------------------------

/** Whether the error is the settings service's optimistic-concurrency refusal. */
function isSettingsConflict(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { code?: unknown }).code === 'SETTINGS_CONFLICT'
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
export async function writeRegistryConfig(
  ctx: Context,
  planOrOps: RegistryConfigPlan | readonly SettingsPathOpLike[],
): Promise<string | undefined> {
  const host = ctx as unknown as { get?(name: string): unknown }
  const settings = host.get?.('settings') as SettingsFormsLike | undefined
  const isPlan = typeof planOrOps === 'function'
  const plan: RegistryConfigPlan = isPlan
    ? planOrOps as RegistryConfigPlan
    : () => planOrOps as readonly SettingsPathOpLike[]

  // The first snapshot doubles as attempt 0 for plan callers: one describe,
  // materialize the plan once for routing, then reuse both in the write loop.
  const readSnapshot = (): { current: Record<string, unknown>; revision?: number } => {
    if (settings === undefined) return { current: {} }
    try {
      const descriptor = settings.describe().find((d) => d.ns === SUBAGENTS_SETTINGS_NAMESPACE)
      return {
        current: (descriptor?.value ?? {}) as Record<string, unknown>,
        revision: descriptor?.revision,
      }
    } catch {
      return { current: {} }
    }
  }
  const first = isPlan ? readSnapshot() : undefined
  const routeOps = first === undefined
    ? planOrOps as readonly SettingsPathOpLike[]
    : plan(first.current)

  // `settings.mutate` is volatile-only on rc hosts: a non-volatile switch
  // (`ptcEnabled`) is rejected before the edit is applied. The config editor
  // owns the whole profile row, so route that write there. Hosts without it
  // (tests / bare deployments) keep the settings path.
  if (routeOps.some((op) => op.path.length === 1 && NON_VOLATILE_SWITCHES.has(op.path[0]))) {
    const editor = host.get?.('configEditor') as ConfigEditorLike | undefined
    if (editor !== undefined && typeof editor.edit === 'function' && typeof editor.entries === 'function') {
      // The editor writes whole profile rows by top-level key only. A nested
      // path must fail loudly rather than be silently dropped from the batch.
      const unsupported = routeOps.find((op) => op.path.length !== 1)
      if (unsupported !== undefined) {
        return `Unsupported config path (${unsupported.path.join('.')}): expected a single config key.`
      }
      const entry = editor.entries().find((row) => row.options?.id === SUBAGENTS_SETTINGS_NAMESPACE)
      if (entry === undefined) return `Plugin entry "${SUBAGENTS_SETTINGS_NAMESPACE}" is not configurable.`
      try {
        // Re-materialize inside the edit callback against the editor's current
        // row: even this path merges into the latest value, never a stale ops.
        await editor.edit(entry, (current) => applyConfigOps(current, plan(current)))
        return undefined
      } catch (error) {
        return error instanceof Error ? error.message : String(error)
      }
    }
  }
  if (settings === undefined) return 'Settings service is not available.'
  for (let attempt = 0; ; attempt++) {
    const reuseFirst = first !== undefined && attempt === 0
    const snapshot = reuseFirst ? first : readSnapshot()
    // Static callers get their exact original ops; plan callers recompute from
    // the snapshot above on every attempt. Conflict -> next iteration re-reads.
    const ops = reuseFirst ? routeOps : plan(snapshot.current)
    try {
      await settings.mutate(SUBAGENTS_SETTINGS_NAMESPACE, ops, snapshot.revision)
      return undefined
    } catch (error) {
      if (attempt === 0 && isSettingsConflict(error)) continue
      return error instanceof Error ? error.message : String(error)
    }
  }
}

/**
 * Live `ptcEnabled` reader: the settings surface first (it reflects a write
 * even in the window before the loader remounts), the apply-time value as
 * the fallback.
 */
export function makePtcEnabledReader(ctx: Context, applyTimeValue: boolean): () => boolean {
  return () => {
    try {
      const settings = (ctx as unknown as { get?(name: string): unknown }).get?.('settings') as SettingsFormsLike | undefined
      const value = settings?.describe().find((d) => d.ns === SUBAGENTS_SETTINGS_NAMESPACE)?.value as { ptcEnabled?: unknown } | undefined
      if (value !== undefined && typeof value.ptcEnabled === 'boolean') return value.ptcEnabled
    } catch {
      // describe() unavailable or shaped unexpectedly: use the apply-time value.
    }
    return applyTimeValue
  }
}

// ---------------------------------------------------------------------------
// The wizard
// ---------------------------------------------------------------------------

/** Everything the command closes over; built once in `apply`. */
export interface SubagentsCommandDeps {
  ctx: Context
  /** The resolved (absolute) agents dir. */
  agentsDir: string
  language: Language
  /** The live `disabledAgents` value (volatile ref or plain array). */
  disabledAgents: DisabledAgentsInput
  /** The roster refresh the tool registration exposes. */
  refreshRoster: () => Promise<void>
  /** Live codemode-switch reader (settings surface first, apply value fallback). */
  isPtcEnabled: () => boolean
  /**
   * Live agy switch state. Absent = built without agy wiring: both original
   * question option lists stay byte-for-byte identical to the pre-agy wizard
   * and no agy question is asked. When wired, a separate Q3 is added with the
   * on/off + found/not-found marks; Q2 never carries an agy row.
   */
  agy?: () => AgyCommandState
  /**
   * Live agy_busy verdict for the Q3 disable (agy review 补C): true while any
   * agy run is in flight (provider active count + the process-level abandoned
   * counter — the same basis the RPC-side agy branch refuses with). Absent =
   * built without agy wiring; the disable then skips the busy check.
   */
  isAgyBusy?: () => boolean
  /**
   * Hot-sync hook for the wizard's own agyEnabled write (T7b): called right
   * after the volatile write persisted, before the roster refresh. The loader
   * volatile-update event also fires for this write; the direct call is the
   * plugin-own-write belt-and-braces of design §3.4.
   */
  onAgySwitchWritten?: () => void
}

/** The agy state the wizard needs for its option rows and status line. */
export interface AgyCommandState {
  /** Master switch (`agyEnabled`, volatile live value). */
  enabled: boolean
  /** Whether `resolveExecutable('agy')` found the command. */
  resolved: boolean
  /** Why the command was not found (shown in the agy question). */
  reason?: string
  /** Visible built-in member (undefined when disabled / unresolved / shadowed). */
  definition?: { name: string; displayName: string }
  /**
   * Built-in member ignoring the roster toggle, for the disable question —
   * a stopped agy must stay visible so it can be re-enabled there.
   */
  definitionIgnoringToggle?: { name: string; displayName: string }
}

/** Question id of the disable toggle (the answer echoes it back). */
export const DISABLE_QUESTION_ID = 'disable-agents'
/** Question id of the opt-in install (the answer echoes it back). */
export const OPT_IN_QUESTION_ID = 'opt-in-agents'
/** Question id of the standalone agy switch (the answer echoes it back). */
export const AGY_QUESTION_ID = 'agy-switch'

/** Structural `ctx.commands.register` surface (guarded — older hosts omit it). */
interface CommandsSeam {
  register(definition: {
    name: string
    description: string
    handler: (invocation: SubagentsCommandInvocation) => Promise<SubagentsCommandResult>
  }): unknown
}

/** The host command name (satisfies the host's `/^[a-z][a-z0-9_-]*$/` rule). */
export const REGISTRY_CONFIG_COMMAND_NAME = 'registry-config'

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
export function registerSubagentsCommand(deps: SubagentsCommandDeps): void {
  // Read defensively through ctx.get: a property access (`ctx.commands`)
  // throws on an undeclared inject in cordis, and 'commands' stays off this
  // plugin's inject on purpose — a host without the service must keep
  // mounting (the command then degrades to the manual config recipe).
  const commands = (deps.ctx as unknown as { get?(name: string): unknown }).get?.('commands') as CommandsSeam | undefined
  if (commands === undefined || typeof commands.register !== 'function') return
  const strings = loadSubagentsStrings(deps.language)
  deps.ctx.effect(() => {
    // register() returns the disposer (same shape as ctx.tools.register) and
    // throws synchronously on a duplicate name. Wrap it: on any registration
    // refusal warn and skip (a stable no-op teardown) instead of failing the
    // effect — the host's duplicate throw must never take down TUI startup.
    let dispose: unknown
    try {
      dispose = commands.register({
        name: REGISTRY_CONFIG_COMMAND_NAME,
        description: strings.commandDescription,
        handler: (invocation) => handleSubagentsCommand(deps, invocation),
      }) as unknown
    } catch (error) {
      console.warn(
        `[dsh-subagent-registry] '/${REGISTRY_CONFIG_COMMAND_NAME}' command not registered: ` +
          `${error instanceof Error ? error.message : String(error)} — ` +
          'the name is likely taken by another plugin/host command; the wizard stays reachable via the manual config recipe (README).',
      )
      return () => {}
    }
    return () => {
      if (typeof dispose === 'function') (dispose as () => unknown)()
    }
  }, 'dsh-subagent-registry:/registry-config')
}

/** Build the disable-toggle question (roster snapshot + current state marks). */
export function buildDisableQuestion(
  strings: SubagentsStrings,
  agents: readonly AgentFile[],
  currentlyDisabled: readonly string[],
  builtinAgy?: { name: string; displayName: string },
): AskQuestionItem {
  const disabled = new Set(currentlyDisabled)
  const options = agents.map((agent) => ({
    label: agent.meta.name,
    description: disabled.has(agent.meta.name) ? strings.markDisabled : strings.markEnabled,
  }))
  // Callers pass the built-in definition resolved WITHOUT the roster toggle,
  // so a disabled agy stays in this question (marked) and can be re-enabled.
  if (builtinAgy !== undefined) {
    options.push({
      label: builtinAgy.name,
      description: disabled.has(builtinAgy.name) ? strings.markDisabled : strings.markEnabled,
    })
  }
  return {
    id: DISABLE_QUESTION_ID,
    header: strings.qDisableHeader,
    question: strings.qDisableQuestion,
    detail: strings.qDisableDetail,
    multiSelect: true,
    options,
  }
}

/**
 * Build the opt-in install question (installed/enabled state marks).
 * Deliberately takes no agy input: its two option rows stay byte-for-byte
 * identical whether or not agy is wired, so answering it can never flip agy.
 */
export function buildOptInQuestion(
  strings: SubagentsStrings,
  agentsDir: string,
  ptcEnabled: boolean,
): AskQuestionItem {
  const ptcInstalled = existsSync(join(agentsDir, 'ptc-subagent.md'))
  const minimalInstalled = existsSync(join(agentsDir, 'minimal-subagent.md'))
  const options: AskOptionItem[] = [
    {
      label: 'ptc-subagent',
      description: `${strings.ptcBlurb} [${ptcInstalled ? strings.stateInstalled : strings.stateMissing} · ${ptcEnabled ? strings.ptcOnNow : strings.ptcOffNow}]`,
    },
    {
      label: 'minimal-subagent',
      description: `${strings.minimalBlurb} [${minimalInstalled ? strings.stateInstalled : strings.stateMissing}]`,
    },
  ]
  return {
    id: OPT_IN_QUESTION_ID,
    header: strings.qOptInHeader,
    question: strings.qOptInQuestion,
    detail: strings.qOptInDetail,
    multiSelect: true,
    options,
  }
}

/**
 * The two Q3 option labels, shared by the builder and the answer handler so
 * the comparison uses exactly the labels this question generated (never a
 * hardcoded zh/en literal). The TUI echoes the chosen label back in `selected`.
 */
export function agyQuestionLabels(strings: SubagentsStrings): { enable: string; disable: string } {
  return { enable: strings.qAgyEnableLabel, disable: strings.qAgyDisableLabel }
}

/**
 * Build the standalone agy switch question (only when agy is wired). A
 * single-select pair of locale-labeled options: "on" / "off". Since T20 treats
 * an empty selection as "not answered", the off path needs its own option.
 * The live switch state and command resolution are carried in the detail.
 */
export function buildAgyQuestion(strings: SubagentsStrings, agy: AgyCommandState): AskQuestionItem {
  const labels = agyQuestionLabels(strings)
  const state = agy.enabled ? strings.agyOnNow : strings.agyOffNow
  const command = agy.resolved
    ? strings.agyFound
    : format(strings.agyNotFound, { reason: agy.reason ?? strings.stateMissing })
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
  }
}

/**
 * The selected labels of one answered question; undefined when that question
 * was not answered. A blank selection (`selected: []`, whether or not a
 * `custom` note rides along — the TUI's declined envelope uses exactly this
 * shape) means "not answered", never "uncheck everything": the wizard cannot
 * express "clear disabledAgents / turn codemode off" with an empty check.
 * Those intents need a manual config edit (see the README recipe).
 */
function selectedOf(answers: readonly AskAnswerItem[] | undefined, id: string): readonly string[] | undefined {
  const item = answers?.find((candidate) => candidate.id === id)
  if (item === undefined) return undefined
  const selected = item.selected ?? []
  return selected.length > 0 ? selected : undefined
}

/** The wizard body: ask, resolve, install, persist, refresh, report. */
export async function handleSubagentsCommand(
  deps: SubagentsCommandDeps,
  invocation: SubagentsCommandInvocation,
): Promise<SubagentsCommandResult> {
  const strings = loadSubagentsStrings(deps.language)
  const ask = (deps.ctx as unknown as { get?(name: string): unknown }).get?.('userQuestions') as AskSeam | undefined
  if (ask === undefined || typeof ask.ask !== 'function') {
    return { kind: 'error', text: `${strings.askUnavailable}\n\n${strings.manualHint}` }
  }

  // Snapshot the roster + current toggle state for the questions. Q2 never
  // carries an agy row; Q3 is separate and only exists when agy is wired. The
  // roster question uses the toggle-agnostic definition so a stopped agy can
  // be re-enabled there.
  const { agents } = listAgentFiles(deps.agentsDir)
  const currentDisabled = [...currentDisabledAgents(deps.disabledAgents)]
  const agy = deps.agy?.()
  const questions: AskQuestionItem[] = []
  if (agents.length > 0) {
    questions.push(buildDisableQuestion(strings, agents, currentDisabled, agy?.definitionIgnoringToggle))
  }
  questions.push(buildOptInQuestion(strings, deps.agentsDir, deps.isPtcEnabled()))
  if (agy !== undefined) questions.push(buildAgyQuestion(strings, agy))

  let answers: readonly AskAnswerItem[] | undefined
  try {
    const reply = await ask.ask({
      questions,
      ...(invocation.agent !== undefined ? { agent: invocation.agent } : {}),
      signal: invocation.signal,
    })
    answers = reply.answers
  } catch (error) {
    // NO_PROVIDER (headless, no answerer) or an aborted/failed ask: degrade to
    // the manual recipe instead of a raw error dump.
    const detail = error instanceof Error ? error.message : String(error)
    return { kind: 'error', text: `${format(strings.askFailed, { error: detail })}\n\n${strings.manualHint}` }
  }

  // A declined panel or a blank answer changes nothing. An empty selection
  // (declined envelope with custom text, or a user who only typed custom text)
  // is NOT an answer: selectedOf maps it to undefined so no question silently
  // clears disabledAgents or flips ptcEnabled / agyEnabled. Enable/disable is
  // expressed by checked rows; clearing the list or turning codemode off needs
  // a manual config edit.
  const disableSelected = selectedOf(answers, DISABLE_QUESTION_ID)
  const optInSelected = selectedOf(answers, OPT_IN_QUESTION_ID)
  const agyAnswer = selectedOf(answers, AGY_QUESTION_ID)
  if (disableSelected === undefined && optInSelected === undefined && agyAnswer === undefined) {
    return { kind: 'success', text: strings.noChanges }
  }

  // Resolve the desired state. Q1's checked set IS the new disabledAgents
  // list; a blank Q1 leaves the current list alone. Q2's ptc selection
  // overrides the ptc-subagent entry (ptc checked = enabled; an answered Q2
  // with other rows checked parks ptc-subagent when the file exists); a blank
  // Q2 leaves both ptcEnabled and the disabled list alone.
  const desiredDisabled = new Set(disableSelected ?? currentDisabled)
  const ptcSelected = (optInSelected ?? []).includes('ptc-subagent')
  if (ptcSelected) {
    desiredDisabled.delete('ptc-subagent')
  } else if (optInSelected !== undefined && existsSync(join(deps.agentsDir, 'ptc-subagent.md'))) {
    desiredDisabled.add('ptc-subagent')
  }

  const sameSet = (a: Iterable<string>, b: Iterable<string>): boolean => {
    const left = [...a].sort()
    const right = [...b].sort()
    return left.length === right.length && left.every((v, i) => v === right[i])
  }
  // Q3 owns agy: its two locale-labeled options map to on / off. A blank
  // selection (or custom text only) is not an answer and flips nothing — T20
  // made "empty" mean "unchanged", so off has its own option. The labels come
  // from the same strings the builder used, never a hardcoded literal. Q3
  // never reads Q2, so an opt-in-only answer cannot flip agy either.
  const agyLabels = agyQuestionLabels(strings)
  const agyPick = agyAnswer ?? []
  const desiredAgy = agyAnswer === undefined
    ? undefined
    : agyPick.includes(agyLabels.enable)
      ? true
      : agyPick.includes(agyLabels.disable)
        ? false
        : undefined
  // Q3 disable with a run in flight is refused BEFORE ANY side effect — the
  // same agy_busy basis the RPC-side agy branch uses (provider active count +
  // the process-level abandoned counter; agy review 补C). This precedes the
  // opt-in installs below so a refused wizard leaves no new files on disk
  // (New P1-3).
  if (desiredAgy === false && deps.isAgyBusy?.() === true) {
    return { kind: 'error', text: strings.agyBusyRefuse }
  }

  // Install the selected opt-in templates (never overwrite; never delete).
  const installed: string[] = []
  const alreadyPresent: string[] = []
  const installFailures: string[] = []
  for (const raw of optInSelected ?? []) {
    if (!(OPT_IN_AGENT_IDS as readonly string[]).includes(raw)) continue
    const result = installOptInAgent(deps.agentsDir, raw as OptInAgentId, deps.language)
    if (result.kind === 'installed') installed.push(raw)
    else if (result.kind === 'already-present') alreadyPresent.push(raw)
    else installFailures.push(format(strings.installFailedLine, { id: raw, error: result.message }))
  }

  // Keep Q3 aligned with the web switch writer's two-key semantics (one write,
  // no toggle gap): agyEnabled=true also unparks agy from disabledAgents,
  // false parks it there (P1-4: Q3 used to write only agyEnabled, so an
  // enable could flip the config key while the roster entry stayed hidden).
  // Applied BEFORE the disabledAgents op below is materialized.
  if (desiredAgy !== undefined) {
    if (desiredAgy) desiredDisabled.delete('agy')
    else desiredDisabled.add('agy')
  }
  const desiredPtc = ptcSelected
  // Only consult the switch when Q2 was actually answered — a declined
  // opt-in question never flips ptcEnabled.
  const ptcChanged = optInSelected !== undefined && desiredPtc !== deps.isPtcEnabled()
  const agyChanged = agy !== undefined && desiredAgy !== undefined && desiredAgy !== agy.enabled
  // Persist: one settings write carrying only the changed keys. Plan form re-reads
  // the newest committed `disabledAgents` on every attempt (including a
  // SETTINGS_CONFLICT retry), so a static wizard-start snapshot cannot overwrite
  // a concurrent writer's list (New P1-3).
  const disabledTouched = !sameSet(desiredDisabled, currentDisabled)
  // Apply only the wizard's delta so a concurrent writer's entries survive.
  const toEnable = currentDisabled.filter((name) => !desiredDisabled.has(name))
  const toDisable = [...desiredDisabled].filter((name) => !currentDisabled.includes(name))
  const registryPlan: RegistryConfigPlan = (current) => {
    const planOps: SettingsPathOpLike[] = []
    const latestDisabled = Array.isArray(current.disabledAgents)
      ? current.disabledAgents.filter((name): name is string => typeof name === 'string')
      : []
    // Only the wizard's own decisions trigger a write: a blank Q1 with no Q2/Q3
    // toggle leaves the list alone even if the host snapshot looks different.
    if (disabledTouched) {
      // Stable order: keep the newest list's order for surviving entries, then
      // append this wizard's additions. Nothing else is dropped.
      const next = new Set(latestDisabled.filter((name) => !toEnable.includes(name)))
      for (const name of toDisable) next.add(name)
      planOps.push({ op: 'set', path: ['disabledAgents'], value: [...next] })
    }
    if (ptcChanged) planOps.push({ op: 'set', path: ['ptcEnabled'], value: desiredPtc })
    if (agyChanged) planOps.push({ op: 'set', path: ['agyEnabled'], value: desiredAgy })
    return planOps
  }
  const ops = registryPlan({ disabledAgents: currentDisabled })
  if (ops.length > 0) {
    const persistMessage = await writeRegistryConfig(deps.ctx, registryPlan)
    if (persistMessage !== undefined) {
      return {
        kind: 'error',
        text: `${format(strings.persistFailed, { error: persistMessage })}\n\n${strings.manualHint}`,
      }
    }
    // The wizard's own agyEnabled write persisted: trigger the T7b hot sync
    // directly (design §3.4 plugin-own-write rule). The loader volatile-update
    // event for this write is idempotent against it.
    if (agyChanged) deps.onAgySwitchWritten?.()
  }

  // Report. The desired-vs-current diff drives the summary lines; an answer
  // that repeats the current state is a reported no-op (nothing was written,
  // so no refresh is triggered either).
  const newlyDisabled = [...desiredDisabled].filter((name) => !currentDisabled.includes(name)).sort()
  const newlyEnabled = currentDisabled.filter((name) => !desiredDisabled.has(name)).sort()
  const changed = ops.length > 0
    || newlyDisabled.length > 0
    || newlyEnabled.length > 0
    || installed.length > 0
    || alreadyPresent.length > 0
    || installFailures.length > 0
    || ptcChanged
    || agyChanged
  if (!changed) return { kind: 'success', text: strings.noChanges }

  // Apply the hot toggle to the tool descriptions (the volatile write swapped
  // the value in place; the refresh just re-reads it). Best-effort.
  const notes: string[] = [strings.savedHeader]
  try {
    await deps.refreshRoster()
    notes.push(strings.rosterRefreshed)
  } catch (error) {
    notes.push(format(strings.rosterRefreshFailed, { error: error instanceof Error ? error.message : String(error) }))
  }
  if (newlyDisabled.length > 0) notes.push(format(strings.disabledLine, { names: newlyDisabled.join(', ') }))
  if (newlyEnabled.length > 0) notes.push(format(strings.enabledLine, { names: newlyEnabled.join(', ') }))
  if (installed.length > 0) notes.push(format(strings.installedLine, { ids: installed.join(', ') }))
  if (alreadyPresent.length > 0) notes.push(format(strings.presentLine, { ids: alreadyPresent.join(', ') }))
  notes.push(...installFailures)
  if (ptcChanged) notes.push(desiredPtc ? strings.ptcEnabledLine : strings.ptcDisabledLine)
  // Show the warning on the enabling run too: the live state read at question
  // build time still says "off" when the switch was just switched on.
  if (agy?.enabled === true || (agyChanged && desiredAgy === true)) notes.push(strings.agyStatusLine)
  if (agyChanged) notes.push(desiredAgy === true ? strings.agyEnabledLine : strings.agyDisabledLine)
  return { kind: 'success', text: notes.join('\n') }
}
