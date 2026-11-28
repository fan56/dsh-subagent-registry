/** Shared JSON contract for the authenticated Connection RPC and client. */
/** UI language the server delivers with the preset list; clients fall back to zh. */
export type Language = 'zh' | 'en' | 'ru' | 'es'
export const PRESETS_CHANNEL = '/api'
export const PRESETS_ENDPOINT_PREFIX = 'subagent-presets/'
// `deep` stays as an inert compatibility field (accepted/round-tripped by the
// UI and storage; no nesting semantics — children cannot spawn subagents).
export const PRESET_KEYS = ['name', 'display_name', 'description', 'model', 'thinking', 'deep', 'background', 'maxRounds'] as const
export type PresetKey = (typeof PRESET_KEYS)[number]
export type PresetFields = Partial<Record<PresetKey, string>>
export interface PresetEntry {
  id: string
  version: string
  fields: PresetFields
  source: string
  body: string
  error?: string
  structured: boolean
}
export interface PresetList { directory: string; entries: PresetEntry[]; language?: Language }

// --- Built-in member row (agy line of the subagents page; D2 §3.5 + A2) -------

/** Switch keys a per-agent switch strip can address; `fixed` marks the inert ones. */
export type SwitchKey = 'enable' | 'model' | 'thinking' | 'dispatch' | 'resume' | 'maxRounds'

/** Configured switch values as the user set them (`undefined` = follow the default). */
export interface AgentSwitchValues {
  model?: string
  thinking?: string
  dispatch?: 'foreground' | 'background'
  resume?: 'on' | 'off'
  maxRounds?: number
}

/** Values actually in force at reply time (dispatch/resume always present). */
export interface EffectiveSwitches {
  model?: string
  thinking?: string
  dispatch: 'foreground' | 'background'
  resume: 'auto' | 'opt-in' | 'off'
  maxRounds?: number
}

/** One model suggestion. Advisory only, NOT a whitelist (arbitration A2). */
export interface AgyModelOption { value: string; name?: string }

/** Whether the member can actually dispatch; evaluated independently of the enable toggle. */
export interface BuiltinMemberAvailability { ok: boolean; reason?: string }

/** One built-in member row for the subagents page. Only `agy` today. */
export interface BuiltinMemberRow {
  id: string
  displayName: string
  enabled: boolean
  switches: AgentSwitchValues
  effective: EffectiveSwitches
  fixed: Partial<Record<SwitchKey, true>>
  availability: BuiltinMemberAvailability
  modelOptions?: readonly AgyModelOption[]
  thinkingOptions?: readonly string[]
}

/** `switch-set` agy-branch patch (A1); the write helper takes exactly these keys. */
export interface AgySwitchPatch {
  enable?: boolean | null
  model?: string | null
  thinking?: string | null
}

/** `list` reply extensions: the built-in member row(s), the background task
 *  deadline for the panel's timeout inference, and tab visibility (A6/A7). */
export interface PresetListReply extends PresetList {
  builtinMembers?: readonly BuiltinMemberRow[]
  /** `agyBackgroundTimeoutMs` live value; clients fall back to 3_600_000. */
  agyBackgroundTimeoutMs?: number
  /** Whether each tab of the merged subagents panel shows (true = visible). */
  sidebar?: { presets: boolean; agy: boolean }
}

/** Client-side tolerant view of the `list` reply: new fields are read without
 *  trusting the server shape, so the extensions stay `unknown` here. Lives in
 *  the shared contract so the server and the client cannot drift apart. */
export interface SubagentList extends PresetList {
  agyBackgroundTimeoutMs?: unknown
  sidebar?: { presets?: unknown; agy?: unknown }
}

export interface SavePreset {
  id: string
  /** null creates a file; a read revision updates that exact file. */
  version: string | null
  patch?: Partial<Record<PresetKey, string | null>>
  body?: string
  /** Full original-text repair, exclusive of patch/body. */
  source?: string
  confirmDisplayName?: boolean
}
export interface DeletePreset { id: string; version: string }
export type PresetReply<T> = { ok: true; value: T } | { ok: false; error: string; code: string; field?: string }
