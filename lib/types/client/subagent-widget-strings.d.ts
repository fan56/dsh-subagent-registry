import type { Language } from '../preset-contract.ts';
export interface SubagentWidgetStrings {
    title: string;
    running: string;
    ended: string;
    unknown: string;
    count: (running: number, total: number) => string;
    more: (count: number) => string;
    detailsUnavailable: string;
    agyDetailsHidden: string;
    /** Closed turns and steps of the child run, mirroring the composer footer. */
    turnsAndSteps: (turns: number, steps: number) => string;
    unknownHint: string;
}
export declare function subagentWidgetStringsFor(language: Language): SubagentWidgetStrings;
