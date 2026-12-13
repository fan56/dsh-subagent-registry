import type { ModelCatalog } from '@deepseek-ai/dsh-api-settings-controller/types';
import type { BuiltinMemberRow, Language, SwitchPatch } from '../preset-contract.ts';
import { type AgentSwitchView } from './presets-state.ts';
/** Safe view for rows the controller has not seen yet. */
export declare const EMPTY_AGENT_SWITCH_VIEW: AgentSwitchView;
export interface AgentSwitchStripProps {
    row: {
        id: string;
        broken?: boolean;
        displayName?: string;
    };
    view: AgentSwitchView;
    catalog?: ModelCatalog;
    catalogStatus?: 'idle' | 'loading' | 'ready' | 'error';
    builtin?: BuiltinMemberRow;
    onChange(patch: SwitchPatch): void;
    /** In-flight patch count; defaults to `view.pending.length`. */
    pending?: number;
    language?: Language;
}
export declare function AgentSwitchStrip({ row, view, catalog, catalogStatus, builtin, onChange, pending, language, }: AgentSwitchStripProps): import("react").JSX.Element;
