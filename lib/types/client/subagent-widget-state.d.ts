/** Controller for the compact subagent dock: live session facts plus bounded settlement history. */
import type { SubagentCatalogEntry } from '@deepseek-ai/dsh-subagent/client';
import type { Language } from '../preset-contract.ts';
import type { AgySettlementPage } from './agy-state.ts';
import { type SubagentSessionFact, type SubagentWidgetRow } from './subagent-widget-status.ts';
export interface SubagentWidgetClient {
    catalog(sessionId: string): readonly SubagentCatalogEntry[];
    session(sessionId: string): SubagentSessionFact | undefined;
    page(sessionId: string): Promise<AgySettlementPage>;
    refresh(sessionId: string): Promise<void>;
    backgroundTimeoutMs(): number | undefined;
    subscribe(listener: () => void): () => void;
}
export interface SubagentWidgetSnapshot {
    readonly sessionId?: string;
    readonly rows: readonly SubagentWidgetRow[];
    readonly hiddenCount: number;
    readonly totalCount: number;
    readonly runningCount: number;
    readonly language: Language;
    readonly observedAt: number;
    readonly error?: string;
}
export declare class SubagentWidgetController {
    private snapshot;
    private readonly listeners;
    private readonly settlements;
    private readonly client;
    /** Clock seam: tests drive throttling and expiry without waiting in real time. */
    private readonly now;
    private sessionId?;
    private active;
    private disposed;
    private loading?;
    private loadingSessionId?;
    private pendingEvent?;
    private tick?;
    private unsubscribe?;
    private lastCatalog?;
    private lastSessions;
    private lastCatalogKey?;
    private pageLoadedSession?;
    private lastParentUpdatedAt?;
    private lastPageReadAt;
    /** A parent update asked for a page read that the throttle deferred. */
    private pendingSoftPage;
    constructor(client: SubagentWidgetClient, language?: Language, now?: () => number);
    getSnapshot: () => SubagentWidgetSnapshot;
    subscribe: (listener: () => void) => (() => void);
    setLanguage: (language: Language) => void;
    private publish;
    setSession(sessionId: string | undefined): void;
    open(): void;
    close(): void;
    dispose(): void;
    private scheduleLoad;
    private factsOf;
    private timeoutMs;
    private reduce;
    /**
     * A local child that stopped running without a settlement yet: only the history
     * page can prove it ended. The host does not bump the parent's `updatedAt` when
     * a settlement notice lands, so this edge (and a still-listed unknown row) is
     * the only signal the controller gets; retrying stops when the row expires.
     */
    private proofPending;
    private repaint;
    load(withRefresh: boolean): Promise<void>;
}
