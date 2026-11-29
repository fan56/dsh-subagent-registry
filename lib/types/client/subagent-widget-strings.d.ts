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
    updatedAgo: (duration: string) => string;
    endedAgo: (duration: string) => string;
    unknownHint: string;
}
export declare function subagentWidgetStringsFor(language: Language): SubagentWidgetStrings;
