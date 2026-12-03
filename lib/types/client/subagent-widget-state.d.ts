/** Controller for the compact subagent dock: live session facts plus bounded settlement history. */
import type { SubagentCatalogEntry } from '@deepseek-ai/dsh-subagent/client';
import type { Language } from '../preset-contract.ts';
import type { AgySettlementPage } from './agy-state.ts';
import { type SubagentSessionFact, type SubagentWidgetRow } from './subagent-widget-status.ts';
/** A child's own projections, read without opening its conversation. */
export interface SubagentWidgetProjection {
    /** Display label from the Host model catalog, or the raw model id as a fallback. */
    readonly model?: string;
    readonly effort?: string;
    readonly turns?: number;
    readonly steps?: number;
}
export interface SubagentWidgetClient {
    catalog(sessionId: string): readonly SubagentCatalogEntry[];
    session(sessionId: string): SubagentSessionFact | undefined;
    /** One non-activating projection read of a direct child; failures stay best-effort. */
    projections(sessionId: string): Promise<SubagentWidgetProjection>;
    page(sessionId: string): Promise<AgySettlementPage>;
    refresh(sessionId: string): Promise<void>;
    backgroundTimeoutMs(): number | undefined;
    /** In-flight agy runs for one parent Session; undefined = host did not report it. */
    activeExternalRuns(sessionId: string): number | undefined;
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
    /** Latest child projection per row; the session list itself carries no stats. */
    private readonly projections;
    private readonly projectionReadAt;
    private readonly projectionFinal;
    /** Children this dock saw running; only their stop edge is admissible evidence. */
    private readonly seenRunning;
    private readonly projectionPending;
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
    private lastPageAttemptAt;
    /** Configured visible-row cap; the settings page can change it live. */
    private maxRows;
    /** Latched first "host reports zero external runs" observation; cleared when runs reappear. */
    private externalIdleHint?;
    /** A parent update asked for a page read that the throttle deferred. */
    private pendingSoftPage;
    /**
     * When this controller first saw a child stop running. The Host's session-list
     * `updatedAt` is not a stop signal (it tracks prompt activity, and catalog rows
     * can report `0`), so the proof window is anchored to our own observation.
     */
    private readonly stoppedAt;
    constructor(client: SubagentWidgetClient, language?: Language, now?: () => number);
    getSnapshot: () => SubagentWidgetSnapshot;
    subscribe: (listener: () => void) => (() => void);
    setLanguage: (language: Language) => void;
    /** Apply the configured row cap; a live change re-renders the open dock at once. */
    setMaxRows: (rows: unknown) => void;
    private publish;
    setSession(sessionId: string | undefined): void;
    open(): void;
    close(): void;
    dispose(): void;
    private scheduleLoad;
    private factsOf;
    private timeoutMs;
    /**
     * Whether the host still shows in-flight agy runs for this Session. The hint
     * is optional and untrusted: a missing method, an unknown Session, or a junk
     * value all mean "unknown", never "running" or "idle".
     */
    private externalRunning;
    /**
     * Latches the FIRST "this Session reports zero in-flight external runs"
     * observation so the retired row's expiry cannot be pushed away by later
     * re-reduces; any other answer clears the latch.
     */
    private externalIdleAt;
    private reduce;
    /**
     * Record the stop edge of a child this dock actually watched run. First sight
     * of an already-idle child is NOT a stop: that would stamp a fresh timestamp
     * on hours-old history and keep resurrecting `unknown` rows on every mount.
     */
    private trackStops;
    /**
     * A local child that stopped running without a settlement yet: only the history
     * page can prove it ended. The Host neither bumps the parent's `updatedAt` when
     * a settlement notice lands nor reports a trustworthy child `updatedAt`, so the
     * window runs from the stop this controller observed. It ends with the row
     * itself: once the linger is over there is nothing left to label.
     */
    private proofPending;
    /**
     * External rows have no local session fact, so {@link proofPending} skips
     * them and their settlement notice is the ONLY terminal proof. If the
     * parent-update event that carried the notice was missed — or an earlier
     * page read raced ahead of the durable write — the event-driven triggers
     * never fire again and the card would sit at "running" forever (observed on
     * a real agy run). While a live external row is still inside its background
     * deadline, keep re-reading the page at the same throttled cadence as the
     * panel instead of trusting events alone.
     */
    private externalProofPending;
    /**
     * Read the child's own projections (model selection and whole-log turn/step
     * counts) without opening its conversation. The session list carries neither,
     * so a running child is re-read at {@link PROJECTION_POLL_MS} and a stopped one
     * exactly once, to freeze its final totals.
     */
    private hydrate;
    private repaint;
    load(withRefresh: boolean): Promise<void>;
}
