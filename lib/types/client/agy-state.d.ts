/** Controller behind the agy panel: reads the host projection face, folds it, and owns stop feedback. */
import type { Language } from '../preset-contract.ts';
import { type AgyCatalogRow, type AgyHistoryWindow, type AgySettlement, type AgyStatusRow } from './agy-status.ts';
/** Fallback when the presets `list` reply has no `agyBackgroundTimeoutMs` field yet (T7a). */
export declare const DEFAULT_AGY_BACKGROUND_TIMEOUT_MS = 3600000;
/** Field T7a adds to the presets `list` reply; T6 maps it onto `AgyClient.backgroundTimeoutMs`. */
export declare const AGY_LIST_TIMEOUT_FIELD = "agyBackgroundTimeoutMs";
/** One parent-history page: settlement notices plus the window facts from the same read. */
export interface AgySettlementPage {
    readonly settlements: readonly AgySettlement[];
    /** Host `SessionPage.hasMore`: older records are outside the loaded window. */
    readonly hasMore: boolean;
    /** Minimum `record.event.time` over all loaded records, or null when the page is empty. */
    readonly earliestTime: number | null;
}
export interface AgySnapshot {
    status: 'idle' | 'loading' | 'ready' | 'error';
    rows: readonly AgyStatusRow[];
    language: Language;
    /** Session that owns rows/historyWindow; kept with the rows during a session switch. */
    sessionId?: string;
    /** Last successful page window for sessionId, retained when a later page read fails. */
    historyWindow?: AgyHistoryWindow;
    /** Time used by the last row reduction; rendering must not recompute unknown/timeout facts. */
    observedAt: number;
    /** Visible result of the last stop attempt; failures are never silent. */
    notice?: string;
    error?: string;
    busy: Readonly<Record<string, boolean>>;
    /** Timeout actually handed to reduceAgyStatus on the last published load. */
    backgroundTimeoutMs: number;
    /** Expansion keys are `${sessionId}\0${rowId}`; T6 reads them through isExpanded. */
    expanded: Readonly<Record<string, boolean>>;
}
/** The narrow host face the panel needs; index.ts adapts ctx onto it. */
export interface AgyClient {
    /** Main-view Session id: the row retained under the `mainView` source. */
    currentSessionId(): string | undefined;
    /** External catalog rows in that Session's projection. */
    catalog(sessionId: string): readonly AgyCatalogRow[];
    /** Durable `subagent-settled` notices only; used when `page` is not supplied. */
    settlements(sessionId: string): Promise<readonly AgySettlement[]>;
    /** Enriched single page read; when present it replaces `settlements` for one RPC per poll. */
    page?(sessionId: string): Promise<AgySettlementPage>;
    /** `list` reply's `agyBackgroundTimeoutMs` (T7a); absent until T6 wires it. */
    backgroundTimeoutMs?(): number | undefined;
    /** Re-read the Host-authoritative projections. */
    refresh(sessionId: string): Promise<void>;
    /** The Remote stop path; failures come back as a visible message. */
    interrupt(id: string): Promise<{
        ok: boolean;
        error?: string;
    }>;
    /** Incremental projection/list changes. */
    subscribe(listener: () => void): () => void;
}
/** One instance per plugin activation; React mount/unmount only starts and stops polling. */
export declare class AgyController {
    private snapshot;
    private readonly listeners;
    private readonly cache;
    private readonly expanded;
    private disposed;
    private active;
    private loading?;
    private loadingSessionId?;
    private lastCatalogKey?;
    private lastLoadedSessionId?;
    private readonly historyWindows;
    private poll?;
    private unsubscribe?;
    private readonly client;
    constructor(client: AgyClient, language?: Language);
    setLanguage: (language: Language) => void;
    getSnapshot: () => AgySnapshot;
    subscribe: (listener: () => void) => (() => void);
    private publish;
    /** Expansion is per (sessionId, row.id): the same id in another session stays collapsed. */
    isExpanded: (sessionId: string, rowId: string) => boolean;
    toggleExpanded: (sessionId: string, rowId: string) => void;
    /** Settlement body already loaded for a row; expanding never issues a second RPC. */
    settlementBody: (sessionId: string, rowId: string) => readonly string[];
    private stillCurrent;
    private backgroundTimeout;
    /** P2-9: once every visible row is terminal and the catalog did not move, no re-page is needed. */
    private canSkipPage;
    /** Mount: one full refresh, then incremental + short polling fallback. */
    open(): void;
    /** Unmount: keep the controller (and any in-flight stop) but stop background reads. */
    close(): void;
    dispose(): void;
    refresh(): void;
    load(withRefresh: boolean): Promise<void>;
    /** Remote interrupt with explicit success/failure text; never a silent no-op. */
    stop(id: string): Promise<void>;
}
