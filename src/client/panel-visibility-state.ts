/** Pure derivation shared by the settings tab and its tests — no React, no UI state. */
import type { ConfigFormSnapshot } from '@deepseek-ai/dsh-client-ui-settings/client'
import type { Language } from '../preset-contract.ts'

/** Each switch maps to exactly one config key — the only source of its value. */
export const PANEL_VISIBILITY_FIELDS = ['hidePresetsEntry', 'hideAgyEntry'] as const
export type PanelVisibilityField = typeof PANEL_VISIBILITY_FIELDS[number]

/** Section shape of our settings namespace. */
export interface PanelVisibilityConfig {
  hidePresetsEntry?: boolean
  hideAgyEntry?: boolean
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
