import type { Context } from '@deepseek-ai/cordis';
import type { MainPanelId } from '@deepseek-ai/dsh-client-ui-layout/client';
import type { ConnectionHandle } from '@deepseek-ai/dsh-client-connection/client';
import { type Language } from '../preset-contract.ts';
import { PresetsController } from './presets-state.ts';
import { AgyController } from './agy-state.ts';
export declare const PANEL_ID: MainPanelId;
export declare const PANEL_LABEL = "\u5B50\u667A\u80FD\u4F53";
export declare const inject: string[];
interface PanelVisibility {
    showPresets: boolean;
    showAgy: boolean;
    showInSidebar: boolean;
    language: Language;
}
export type SubagentTab = 'presets' | 'agy';
/** An out-of-band request to show one tab, e.g. the dock jumping to External tasks. */
export interface TabRequest {
    readonly tab: SubagentTab;
    readonly seq: number;
}
export interface TabRequestSource {
    subscribe(listener: () => void): () => void;
    getSnapshot(): TabRequest;
}
export interface SubagentPageProps extends PanelVisibility {
    controller: PresetsController;
    agyController: AgyController;
    /** Present in the live registration so an already-mounted panel still switches tabs. */
    tabRequest?: TabRequestSource;
    /** Tab to start on after a conditional re-registration; kept outside the panel so a remount does not lose it. */
    initialActive?: SubagentTab;
    /** Reports the active tab back to the registration effect for the next remount. */
    onActiveChange?: (tab: SubagentTab) => void;
}
export declare function SubagentIcon({ size }: {
    size?: number;
}): import("react").ReactSVGElement;
/** Single sidebar entry with two accessible tabs; PresetsPage stays unchanged. */
export declare function SubagentPage({ controller, agyController, tabRequest, showPresets, showAgy, language, initialActive, onActiveChange }: SubagentPageProps): import("react").DetailedReactHTMLElement<{
    style: {
        display: "flex";
        flexDirection: "column";
        height: string;
        minWidth: number;
    };
}, HTMLElement> | null;
export declare function apply(ctx: Context & {
    readonly connection: ConnectionHandle;
}): void;
export {};
