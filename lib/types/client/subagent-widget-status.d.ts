/** Pure row reduction for the compact current-session subagent widget. */
import type { SubagentCatalogEntry } from '@deepseek-ai/dsh-subagent/client';
import { type AgySettlement } from './agy-status.ts';
export type SubagentWidgetStatus = 'running' | 'ended' | 'unknown';
/** Only the session-list facts the widget consumes; cold sessions may be absent. */
export interface SubagentSessionFact {
    readonly running: boolean;
    readonly updatedAt: number;
}
export interface SubagentWidgetRow {
    readonly id: string;
    readonly title: string;
    readonly detail?: string;
    readonly mode: SubagentCatalogEntry['mode'];
    readonly status: SubagentWidgetStatus;
    readonly createdAt: number;
    /** End time for settled rows; last evidence time for unknown rows. */
    readonly evidenceAt: number;
    /** Running rows never expire; ended/unknown rows disappear after one minute. */
    readonly expiresAt?: number;
}
export interface SubagentWidgetReduction {
    readonly rows: readonly SubagentWidgetRow[];
    readonly hiddenCount: number;
    readonly totalCount: number;
    readonly runningCount: number;
}
export declare const SUBAGENT_WIDGET_MAX_ROWS = 5;
export declare const SUBAGENT_WIDGET_RETENTION_MS = 60000;
/**
 * Fold direct children, session status and durable settlement notices.
 *
 * `running=false` is deliberately not a settlement signal: a continuable child
 * can be idle between turns. Only a notice at least as new as the child's last
 * session update proves it ended. External rows have no local Session, so the
 * caller's background deadline provides their only stale inference.
 */
export declare function reduceSubagentWidget(catalog: readonly SubagentCatalogEntry[], sessions: Readonly<Record<string, SubagentSessionFact | undefined>>, settlements: readonly AgySettlement[], now: number, backgroundTimeoutMs?: number, 
/** When the caller first saw each child stop; the Host's `updatedAt` is not a stop clock. */
stoppedAt?: ReadonlyMap<string, number>): SubagentWidgetReduction;
