import type { ModelCatalog } from '@deepseek-ai/dsh-api-session-controller/types';
import type { Language, SwitchPatch } from '../preset-contract.ts';
import { type AgentSwitchView } from './presets-state.ts';
/** Safe view for rows the controller has not seen yet. */
export declare const EMPTY_AGENT_SWITCH_VIEW: AgentSwitchView;
/**
 * Minimal local stand-in for line ①'s `BuiltinMemberRow`. Line ① owns that type
 * in preset-contract.ts; after merge replace this interface with a type alias
 * to it so the two shapes cannot drift.
 */
export interface BuiltinMemberRowShape {
    fixed?: Partial<Record<string, true>>;
    switches?: SwitchPatch;
    availability?: {
        ok: boolean;
        reason?: string;
    };
    displayName?: string;
    modelOptions?: readonly string[];
    thinkingOptions?: readonly string[];
}
export interface AgentSwitchStripProps {
    row: {
        id: string;
        broken?: boolean;
        displayName?: string;
    };
    view: AgentSwitchView;
    catalog?: ModelCatalog;
    catalogStatus?: 'idle' | 'loading' | 'ready' | 'error';
    builtin?: BuiltinMemberRowShape;
    onChange(patch: SwitchPatch): void;
    /** In-flight patch count; defaults to `view.pending.length`. */
    pending?: number;
    language?: Language;
}
export declare function AgentSwitchStrip({ row, view, catalog, catalogStatus, builtin, onChange, pending, language, }: AgentSwitchStripProps): import("react").JSX.Element;
