/**
 * Per-activation round-cap ledger and two-stage ladder.
 *
 * This module performs no host IO. T5a/T5b supply the clock, microtask scheduler,
 * liveness predicate, and agent operations. Session events and polling counts are
 * passed in explicitly so deployments that miss session/event can use the higher
 * of the two counts.
 *
 * @module dsh-subagent-registry/round-cap
 */
/** The only agent state needed to choose steer versus followup. */
export interface RoundCapAgent {
    readonly status?: string;
}
/** A live ledger item. Registering the same child starts a fresh activation budget. */
export interface RoundCapEntry {
    readonly childId: string;
    readonly parentId?: string;
    agent: RoundCapAgent | null;
    readonly cap: number;
    readonly grace: number;
    readonly boundarySeq: number;
    count: number;
    injected: boolean;
    hardStopped: boolean;
    ended: boolean;
    /** @internal Last event sequence folded into count; polling does not change it. */
    lastEventSeq: number;
    /** @internal Prevents duplicate reminder jobs in one microtask window. */
    injectionPending: boolean;
    /** @internal Injected-clock registration timestamp, used for deterministic eviction. */
    registeredAt: number;
    /** @internal Injected-clock timestamp of the most recent count evaluation. */
    lastEvaluatedAt?: number;
}
/** Input accepted before startActivation, when the child handle may not exist yet. */
export interface RoundCapRegistration {
    childId: string;
    parentId?: string;
    agent?: RoundCapAgent | null;
    cap: number;
    grace?: number;
    boundarySeq?: number;
}
export interface RoundCapLedgerOptions {
    /** Injected clock; never sample Date.now inside the module. */
    now: () => number;
    /** Hard upper bound. Oldest ended entries are evicted first, then oldest entries. */
    maxEntries?: number;
}
/** Bounded in-memory ownership ledger. Ended entries remain queryable until removal. */
export declare class RoundCapLedger {
    #private;
    readonly maxEntries: number;
    constructor(options: RoundCapLedgerOptions);
    get size(): number;
    /** Reserve a budget before activation. Re-registration deliberately resets all stage state. */
    register(input: RoundCapRegistration): RoundCapEntry;
    /** Alias used by activation failure rollback. */
    unregister(childId: string): boolean;
    get(childId: string): RoundCapEntry | undefined;
    /** Snapshot for the low-frequency polling fallback. */
    snapshot(): readonly RoundCapEntry[];
    /** agent/disposed marks the child but preserves evidence for result routing. */
    markEnded(childId: string): boolean;
    /** Remove only after end notification/result routing, or on foreground finally. */
    remove(childId: string): boolean;
    /** Parent agent/disposed removes every child owned by that parent. */
    clearParent(parentId: string): number;
    clear(): void;
}
/** English model-facing reminder template. */
export declare const ROUND_CAP_REMINDER_TEMPLATE = "Round cap reached (cap {cap}, grace {grace}); stop starting new work and return your partial results.";
/** English marker prepended to capped foreground/background output. */
export declare const ROUND_CAP_STOPPED_MARKER_TEMPLATE = "Round cap reached (cap {cap}, grace {grace}); partial output follows.";
/** Persistent hook reasons emitted by this module share this exact prefix. */
export declare const ROUND_CAP_STOP_REASON_PREFIX = "Round cap reached (cap ";
/** Inbox routing for the background marker; wakeup is intentionally false. */
export declare const ROUND_CAP_NOTICE_TARGET: "next-step";
export declare const ROUND_CAP_NOTICE_WAKEUP: false;
/** Maximum number of partial-output characters embedded in a background notice. */
export declare const ROUND_CAP_NOTICE_OUTPUT_LIMIT = 2000;
export declare function roundCapReminder(cap: number, grace: number): string;
export declare function roundCapStoppedMarker(cap: number, grace: number): string;
export declare function roundCapStopReason(cap: number, grace: number): string;
export interface RoundCapHookCause {
    kind: 'hook';
    reason: string;
}
export interface RoundCapControllerOptions extends RoundCapLedgerOptions {
    /** Injected scheduler; reminder delivery must run after the observer stack unwinds. */
    queueMicrotask: (callback: () => void) => void;
    /** Includes ended/handle-replaced checks supplied by the host adapter. */
    isSettled: (entry: RoundCapEntry) => boolean;
    steer: (entry: RoundCapEntry, reminder: string) => void;
    followup: (entry: RoundCapEntry, reminder: string) => void;
    /** Receives only the hook cause. There is no keepInbox option by construction. */
    cancel: (entry: RoundCapEntry, cause: RoundCapHookCause) => void;
}
/** Minimal session/event shape consumed by the counter. */
export interface RoundCapSessionEvent {
    readonly type?: unknown;
    readonly seq?: unknown;
    readonly data?: unknown;
}
/**
 * State machine shared by event and polling paths. Both paths merge with max and
 * then evaluate the same ladder, so duplicate delivery cannot skip a stage.
 */
export declare class RoundCapController {
    #private;
    readonly ledger: RoundCapLedger;
    constructor(options: RoundCapControllerOptions);
    register(input: RoundCapRegistration): RoundCapEntry;
    unregister(childId: string): boolean;
    /** Bind the handle returned by startActivation/resume and evaluate any polled count. */
    bindAgent(childId: string, agent: RoundCapAgent): RoundCapEntry | undefined;
    /** Fold one assistant/message event. The first argument is session.id, not event.data. */
    observeEvent(sessionId: string, event: RoundCapSessionEvent): boolean;
    /** Polling fallback. Counts only move forward; the event route keeps its own cursor. */
    setCount(childId: string, count: number): boolean;
    markEnded(childId: string): boolean;
    remove(childId: string): boolean;
    clearParent(parentId: string): number;
}
/** All three ownership conditions must hold before a child enters the ledger. */
export declare function shouldArm(input: {
    registryDispatched: boolean;
    webMounted: boolean;
    callerIsTui: boolean;
}): boolean;
/**
 * Ledger hardStopped wins. Historical callers can pass turn/end events (or one
 * event/data.reason) after the ledger item has been removed.
 */
export declare function wasRoundCapped(entry: RoundCapEntry | null | undefined, evidence?: unknown): boolean;
export declare function wasRoundCapped(events: readonly unknown[]): boolean;
export interface RoundCapTextBlock {
    type: 'text';
    text: string;
}
/** Prepend the marker to partial output for either foreground fresh or resumed runs. */
export declare function buildCappedOutput<T>(entry: RoundCapEntry | null | undefined, output: readonly T[] | null | undefined, evidence?: unknown): Array<RoundCapTextBlock | T> | undefined;
export interface RoundCapNotice {
    readonly text: string;
    readonly target: typeof ROUND_CAP_NOTICE_TARGET;
    readonly wakeup: typeof ROUND_CAP_NOTICE_WAKEUP;
}
/**
 * Build the background marker payload. T5b creates the host UserMessage and
 * calls parent.send(notice.text, notice.target, notice.wakeup) after result
 * routing and before ledger removal.
 */
export declare function buildCappedNotice(entry: RoundCapEntry | null | undefined, lastAssistantMessage?: string | readonly unknown[] | null, evidence?: unknown): RoundCapNotice | undefined;
