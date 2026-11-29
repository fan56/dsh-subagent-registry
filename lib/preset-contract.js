export const PRESETS_CHANNEL = '/api';
export const PRESETS_ENDPOINT_PREFIX = 'subagent-presets/';
// `deep` stays as an inert compatibility field (accepted/round-tripped by the
// UI and storage; no nesting semantics — children cannot spawn subagents).
export const PRESET_KEYS = ['name', 'display_name', 'description', 'model', 'thinking', 'deep', 'background', 'maxRounds'];
/** Bounds of the dock row cap, shared by the config schema, the RPC and the widget. */
export const SUBAGENT_WIDGET_ROW_MIN = 1;
export const SUBAGENT_WIDGET_ROW_MAX = 10;
export const SUBAGENT_WIDGET_MAX_ROWS_DEFAULT = 3;
/** Clamp any config/RPC value into the dock's row-cap range; junk falls back to the default. */
export function normalizeWidgetMaxRows(value) {
    const numeric = typeof value === 'string' ? Number(value) : value;
    if (typeof numeric !== 'number' || !Number.isFinite(numeric))
        return SUBAGENT_WIDGET_MAX_ROWS_DEFAULT;
    return Math.min(SUBAGENT_WIDGET_ROW_MAX, Math.max(SUBAGENT_WIDGET_ROW_MIN, Math.round(numeric)));
}
//# sourceMappingURL=preset-contract.js.map