/** Pure row reduction for the compact current-session subagent widget. */
import type { SubagentCatalogEntry } from '@deepseek-ai/dsh-subagent/client';
import { type AgySettlement } from './agy-status.ts';
export type SubagentWidgetStatus = 'running' | 'ended' | 'unknown';
/** Only the session-list facts the widget consumes; cold sessions may be absent. */
export interface SubagentSessionFact {
    readonly running: boolean;
    readonly updatedAt: number;
    /** Display label resolved from the Host model catalog, when a projection reports it. */
    readonly model?: string;
    /** Display label of the effort that selection carries, when the model advertises one. */
    readonly effort?: string;
    /** Whole-log closed turns; absent until a projection read lands. */
    readonly turns?: number;
    /** Whole-log closed steps (model rounds); absent until a projection read lands. */
    readonly steps?: number;
}
export interface SubagentWidgetRow {
    readonly id: string;
    readonly title: string;
    readonly detail?: string;
    /** Model label the child actually ran on, when the Host reports it. */
    readonly model?: string;
    /** Effort label beside the model; omitted when the route has no reasoning knob. */
    readonly effort?: string;
    readonly turns?: number;
    readonly steps?: number;
    readonly mode: SubagentCatalogEntry['mode'];
    readonly status: SubagentWidgetStatus;
    readonly createdAt: number;
    /** End time for settled rows; last evidence time for unknown rows. */
    readonly evidenceAt: number;
    /** Running rows never expire; a settled row lingers only a few seconds. */
    readonly expiresAt?: number;
}
export interface SubagentWidgetReduction {
    readonly rows: readonly SubagentWidgetRow[];
    readonly hiddenCount: number;
    readonly totalCount: number;
    readonly runningCount: number;
}
/** Default cap; the dock passes the configured value (clamped by the caller). */
export declare const SUBAGENT_WIDGET_MAX_ROWS = 3;
/**
 * How long a row that is no longer running stays visible after its evidence.
 * The dock answers "what is running right now", so a finished child is shown
 * just long enough to register ("it ended"), then it leaves the composer alone.
 */
export declare const SUBAGENT_WIDGET_ENDED_LINGER_MS = 5000;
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
stoppedAt?: ReadonlyMap<string, number>, 
/** Visible rows before the `+N` overflow line; configured, default 3. */
maxRows?: number, 
/**
 * When the host process first reported zero in-flight external runs.
 * `undefined` = the host has not confirmed idle (older server, or runs are
 * alive), so an unproven external row keeps the background-deadline logic;
 * a timestamp proves the run ended by then, so the row becomes `unknown`
 * with that moment as its evidence instead of waiting out the deadline.
 */
externalIdleAt?: number | undefined): SubagentWidgetReduction;
