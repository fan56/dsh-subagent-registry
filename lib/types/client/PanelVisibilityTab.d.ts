import type { Language } from '../preset-contract.ts';
import type { PanelVisibilityTabFace } from './panel-visibility-state.ts';
export type { PanelVisibilityTabFace } from './panel-visibility-state.ts';
export interface PanelVisibilityTabProps {
    subscribe?: PanelVisibilityTabFace['subscribe'];
    getSnapshot?: PanelVisibilityTabFace['getSnapshot'];
    set?: PanelVisibilityTabFace['set'];
    language?: Language;
    /** Optional PluginManager slot props; `form` is intentionally optional and never assumed present. */
    readonly view?: 'summary' | 'page';
    readonly form?: unknown;
}
export declare function PanelVisibilityTab(props: PanelVisibilityTabProps): import("react").JSX.Element | null;
