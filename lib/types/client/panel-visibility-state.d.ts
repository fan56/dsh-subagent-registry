/** Pure derivation shared by the settings tab and its tests — no React, no UI state. */
import type { ConfigFormSnapshot } from '@deepseek-ai/dsh-client-ui-settings/client';
import type { Language } from '../preset-contract.ts';
/** Each switch maps to exactly one config key — the only source of its value. */
export declare const PANEL_VISIBILITY_FIELDS: readonly ["hidePresetsEntry", "hideAgyEntry"];
export type PanelVisibilityField = typeof PANEL_VISIBILITY_FIELDS[number];
/** Config key that toggles the left-sidebar entry itself (default true). */
export declare const SHOW_IN_SIDEBAR_FIELD = "showInSidebar";
/** Section shape of our settings namespace. */
export interface PanelVisibilityConfig {
    showInSidebar?: boolean;
    hidePresetsEntry?: boolean;
    hideAgyEntry?: boolean;
    /** Row cap of the in-conversation dock (1–10, default 3). */
    widgetMaxRows?: number;
    /** Plugin-level UI language; the browser locale is only a fallback. */
    language?: Language;
}
/** Bound face of the shared Host config form; no config value is cached here. */
export interface PanelVisibilityTabFace {
    subscribe(listener: () => void): () => void;
    getSnapshot(): ConfigFormSnapshot<PanelVisibilityConfig>;
    set(field: string, value: unknown): Promise<boolean>;
    language: Language;
}
/** Read a config-form field with explicit user-layer precedence over schema value. */
export declare function readConfigField(snapshot: ConfigFormSnapshot<PanelVisibilityConfig>, field: keyof PanelVisibilityConfig): unknown;
/**
 * The one derivation of a switch value: an explicit user-layer value wins, then
 * the schema-resolved value, then false. Recomputed on every render from the
 * delivered snapshot, so a manual config edit and a snapshot refresh both show
 * through without any local state to go stale.
 */
export declare function checkedOf(snapshot: ConfigFormSnapshot<PanelVisibilityConfig>, field: PanelVisibilityField): boolean;
/**
 * Whether the left-sidebar entry is visible: an explicit user-layer value wins,
 * then the schema-resolved value, then true (visible by default).
 */
export declare function showInSidebarOf(snapshot: ConfigFormSnapshot<PanelVisibilityConfig> | undefined): boolean;
/** The dock row-cap config key and its selectable values. */
export declare const WIDGET_MAX_ROWS_FIELD = "widgetMaxRows";
export declare const WIDGET_MAX_ROWS_OPTIONS: readonly number[];
/**
 * The one derivation of the row cap: an explicit user-layer value wins, then
 * the schema-resolved value, then the schema default. Junk clamps instead of
 * throwing, so a hand-edited config never breaks the settings page.
 */
export declare function maxRowsOf(snapshot: ConfigFormSnapshot<PanelVisibilityConfig>): number;
