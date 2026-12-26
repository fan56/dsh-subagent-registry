/**
 * Pure reduction of the host's external subagent catalog plus the parent
 * Session's durable settlement notices into the agy panel's rows.
 *
 * No Remote calls and no host types live here: the client adapter supplies
 * plain rows and parsed notices, so this file is directly unit-testable.
 */
/** The four terminal states plus the live/stale-inference buckets. */
export type AgyOutcome = 'running' | 'completed' | 'failed' | 'cancelled' | 'unknown';
/** One `subagentCatalog` projection row, narrowed to external members. */
export interface AgyCatalogRow {
    readonly id: string;
    readonly createdAt: number;
    readonly mode: 'external';
    readonly label?: string;
    readonly name?: string;
}
/** A `subagent-settled` notice attributed to one catalog id. */
export interface AgySettlement {
    readonly senderSessionId: string;
    readonly stopReason?: string;
    /** Durable event time of the parent notice, when supplied by the history adapter. */
    readonly settledAt?: number;
    /** First text block: the host's one-line settlement summary. */
    readonly summary?: string;
    /**
     * Text blocks after the summary block, in original order. Includes partial
     * output, the closing-message marker and diagnostic; this module does not
     * try to recognise diagnostic formats.
     */
    readonly body: readonly string[];
}
/** One rendered row; `label` is always a non-empty display name. */
export interface AgyStatusRow {
    readonly id: string;
    readonly label: string;
    readonly name?: string;
    readonly createdAt: number;
    readonly outcome: AgyOutcome;
}
/** Grace after the caller-supplied background deadline before a silent row becomes "unknown". */
export declare const AGY_STALE_GRACE_MS = 60000;
/** Keep the panel bounded; the catalog itself is append-only. */
export declare const AGY_MAX_ROWS = 20;
/** History facts needed to distinguish "settled outside the window" from "still running". */
export interface AgyHistoryWindow {
    /** The current page has more (older) messages — the settlement may be outside the window. */
    readonly truncated: boolean;
    /** `record.event.time` of the oldest loaded message (Unix ms), or null when none loaded. */
    readonly earliestTime: number | null;
}
/**
 * Seen-settlement cache, keyed by (sessionId, senderSessionId). Lives for the
 * page lifetime, so a settlement read once cannot regress to "running" when a
 * later page no longer contains it (R7).
 */
export interface AgySettlementCache {
    /** Remember a settlement; for the same pair the latest one wins. */
    see(sessionId: string, settlement: AgySettlement): void;
    /** O(1) lookup for one remembered settlement. */
    get(sessionId: string, senderSessionId: string): AgySettlement | undefined;
    /** All remembered settlements for a session, in first-seen key order. */
    list(sessionId: string): readonly AgySettlement[];
    /** Forget one session's entries, or all of them when omitted. */
    clear(sessionId?: string): void;
}
/** Create an empty in-memory settlement cache. */
export declare function createSettlementCache(): AgySettlementCache;
/** Same stopReason triad the TUI panel uses (T25/externalStopOutcome). */
export declare function outcomeOf(stopReason: string | undefined): 'completed' | 'failed' | 'cancelled';
/**
 * Parse the payload of one `user/message` event. The host's settlement notice
 * is a durable user message whose `source.kind` is `subagent-settled`; only
 * notices carrying a sender id can be reconciled with a catalog row. Its body
 * is every text block after the summary block, kept in original order.
 */
export declare function parseSettlement(eventData: unknown): AgySettlement | undefined;
/**
 * Fold catalog discoveries and settlements into at most `AGY_MAX_ROWS` rows.
 * Rows are de-duplicated by id (newest `createdAt` wins), sorted newest first.
 * `settlements` must already include cached settlements seen on earlier pages
 * plus the current page's notices; a settlement always wins over both stale
 * inferences. With no settlement: a truncated page whose oldest message is
 * newer than the row means the notice fell outside the window (unknown);
 * otherwise a row stays "running" until
 * `createdAt + backgroundTimeoutMs + AGY_STALE_GRACE_MS`, then "unknown".
 * `backgroundTimeoutMs` is supplied by the caller (the `list` response's
 * `agyBackgroundTimeoutMs`): no 600_000 default lives here. When omitted the
 * deadline inference is simply disabled rather than guessed.
 */
export declare function reduceAgyStatus(catalog: readonly AgyCatalogRow[], settlements: readonly AgySettlement[], now: number, backgroundTimeoutMs?: number, history?: AgyHistoryWindow): AgyStatusRow[];
