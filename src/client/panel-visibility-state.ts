/** Pure derivation shared by the settings tab and its tests — no React, no UI state. */
import type { ConfigFormSnapshot } from '@deepseek-ai/dsh-client-ui-settings/client'
import type { Language } from '../preset-contract.ts'
import {
  SUBAGENT_WIDGET_MAX_ROWS_DEFAULT,
  SUBAGENT_WIDGET_ROW_MAX,
  SUBAGENT_WIDGET_ROW_MIN,
  normalizeWidgetMaxRows,
} from '../preset-contract.ts'

/** Each switch maps to exactly one config key — the only source of its value. */
export const PANEL_VISIBILITY_FIELDS = ['hidePresetsEntry', 'hideAgyEntry'] as const
export type PanelVisibilityField = typeof PANEL_VISIBILITY_FIELDS[number]

/** Config key that toggles the left-sidebar entry itself (default true). */
export const SHOW_IN_SIDEBAR_FIELD = 'showInSidebar'

/** Section shape of our settings namespace. */
export interface PanelVisibilityConfig {
  showInSidebar?: boolean
  hidePresetsEntry?: boolean
  hideAgyEntry?: boolean
  /** Row cap of the in-conversation dock (1–10, default 3). */
  widgetMaxRows?: number
  /** Plugin-level UI language; the browser locale is only a fallback. */
  language?: Language
}

/** Bound face of the shared Host config form; no config value is cached here. */
export interface PanelVisibilityTabFace {
  subscribe(listener: () => void): () => void
  getSnapshot(): ConfigFormSnapshot<PanelVisibilityConfig>
  set(field: string, value: unknown): Promise<boolean>
  language: Language
}

/** Read a config-form field with explicit user-layer precedence over schema value. */
export function readConfigField(
  snapshot: ConfigFormSnapshot<PanelVisibilityConfig>,
  field: keyof PanelVisibilityConfig,
): unknown {
  const read = (layer: unknown): unknown => layer !== null && typeof layer === 'object'
    ? (layer as PanelVisibilityConfig)[field]
    : undefined
  return read(snapshot.user) ?? read(snapshot.value)
}

/**
 * The one derivation of a switch value: an explicit user-layer value wins, then
 * the schema-resolved value, then false. Recomputed on every render from the
 * delivered snapshot, so a manual config edit and a snapshot refresh both show
 * through without any local state to go stale.
 */
export function checkedOf(snapshot: ConfigFormSnapshot<PanelVisibilityConfig>, field: PanelVisibilityField): boolean {
  const { user, value } = snapshot
  if (user !== null && typeof user === 'object') {
    const override = (user as PanelVisibilityConfig)[field]
    if (typeof override === 'boolean') return override
  }
  if (value !== null && typeof value === 'object') {
    const effective = value[field]
    if (typeof effective === 'boolean') return effective
  }
  return false
}

/**
 * Whether the left-sidebar entry is visible: an explicit user-layer value wins,
 * then the schema-resolved value, then true (visible by default).
 */
export function showInSidebarOf(snapshot: ConfigFormSnapshot<PanelVisibilityConfig> | undefined): boolean {
  if (snapshot === undefined) return true
  const raw = readConfigField(snapshot, SHOW_IN_SIDEBAR_FIELD)
  return typeof raw === 'boolean' ? raw : true
}

/** The dock row-cap config key and its selectable values. */
export const WIDGET_MAX_ROWS_FIELD = 'widgetMaxRows'
export const WIDGET_MAX_ROWS_OPTIONS: readonly number[] = Array.from(
  { length: SUBAGENT_WIDGET_ROW_MAX - SUBAGENT_WIDGET_ROW_MIN + 1 },
  (_, index) => SUBAGENT_WIDGET_ROW_MIN + index,
)

/**
 * The one derivation of the row cap: an explicit user-layer value wins, then
 * the schema-resolved value, then the schema default. Junk clamps instead of
 * throwing, so a hand-edited config never breaks the settings page.
 */
export function maxRowsOf(snapshot: ConfigFormSnapshot<PanelVisibilityConfig>): number {
  const raw = readConfigField(snapshot, WIDGET_MAX_ROWS_FIELD)
  return raw === undefined ? SUBAGENT_WIDGET_MAX_ROWS_DEFAULT : normalizeWidgetMaxRows(raw)
}
