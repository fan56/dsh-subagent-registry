import type { SubagentAddress } from '@deepseek-ai/dsh-subagent/client';
import type { SubagentWidgetController } from './subagent-widget-state.ts';
export interface SubagentWidgetInjected {
    controller: SubagentWidgetController;
    canOpenLocal: () => boolean;
    openLocal: (address: SubagentAddress) => void;
    canOpenAgy: () => boolean;
    openAgy: () => void;
}
/** The dock slot injects `sessionId` as a standard prop (session scope). */
export type SubagentWidgetDockProps = {
    readonly sessionId: string;
} & SubagentWidgetInjected;
export declare function formatDuration(milliseconds: number): string;
/** Session-scoped dock entry; the controller owns all reads and timers. */
export declare function SubagentWidgetDock({ sessionId, controller, canOpenLocal, openLocal, canOpenAgy, openAgy, }: SubagentWidgetDockProps): import("react").JSX.Element | null;
