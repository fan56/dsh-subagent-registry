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
import { isRecord } from "./shared.js";
function nonNegativeInteger(value, fallback) {
    return typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : fallback;
}
/** Bounded in-memory ownership ledger. Ended entries remain queryable until removal. */
export class RoundCapLedger {
    maxEntries;
    #entries = new Map();
    #now;
    constructor(options) {
        if (typeof options.now !== 'function')
            throw new TypeError('RoundCapLedger requires an injected now clock');
        this.#now = options.now;
        this.maxEntries = nonNegativeInteger(options.maxEntries, 200);
        if (this.maxEntries === 0)
            throw new RangeError('RoundCapLedger maxEntries must be positive');
    }
    get size() {
        return this.#entries.size;
    }
    /** Reserve a budget before activation. Re-registration deliberately resets all stage state. */
    register(input) {
        if (typeof input.childId !== 'string' || input.childId.length === 0) {
            throw new TypeError('RoundCapLedger childId must be a non-empty string');
        }
        if (!Number.isInteger(input.cap) || input.cap <= 0) {
            throw new RangeError('RoundCapLedger cap must be a positive integer');
        }
        const boundarySeq = nonNegativeInteger(input.boundarySeq, 0);
        const entry = {
            childId: input.childId,
            ...(input.parentId === undefined ? {} : { parentId: input.parentId }),
            agent: input.agent ?? null,
            cap: input.cap,
            grace: nonNegativeInteger(input.grace, 0),
            boundarySeq,
            count: 0,
            injected: false,
            hardStopped: false,
            ended: false,
            lastEventSeq: boundarySeq,
            injectionPending: false,
            registeredAt: this.#now(),
        };
        // Map insertion order is the oldest-first tiebreaker. A replacement is a new
        // activation and therefore becomes the newest entry.
        this.#entries.delete(input.childId);
        this.#entries.set(input.childId, entry);
        this.#evictOverflow();
        return entry;
    }
    /** Alias used by activation failure rollback. */
    unregister(childId) {
        return this.remove(childId);
    }
    get(childId) {
        return this.#entries.get(childId);
    }
    /** Snapshot for the low-frequency polling fallback. */
    snapshot() {
        return [...this.#entries.values()];
    }
    /** agent/disposed marks the child but preserves evidence for result routing. */
    markEnded(childId) {
        const entry = this.#entries.get(childId);
        if (entry === undefined)
            return false;
        entry.ended = true;
        return true;
    }
    /** Remove only after end notification/result routing, or on foreground finally. */
    remove(childId) {
        return this.#entries.delete(childId);
    }
    /** Parent agent/disposed removes every child owned by that parent. */
    clearParent(parentId) {
        let removed = 0;
        for (const [childId, entry] of this.#entries) {
            if (entry.parentId === parentId) {
                this.#entries.delete(childId);
                removed += 1;
            }
        }
        return removed;
    }
    clear() {
        this.#entries.clear();
    }
    #evictOverflow() {
        while (this.#entries.size > this.maxEntries) {
            let victim;
            let first;
            for (const entry of this.#entries.values()) {
                if (first === undefined)
                    first = entry;
                if (entry.ended) {
                    victim = entry;
                    break;
                }
            }
            this.#entries.delete((victim ?? first).childId);
        }
    }
}
/** English model-facing reminder template. */
export const ROUND_CAP_REMINDER_TEMPLATE = 'Round cap reached (cap {cap}, grace {grace}); stop starting new work and return your partial results.';
/** English marker prepended to capped foreground/background output. */
export const ROUND_CAP_STOPPED_MARKER_TEMPLATE = 'Round cap reached (cap {cap}, grace {grace}); partial output follows.';
/** Persistent hook reasons emitted by this module share this exact prefix. */
export const ROUND_CAP_STOP_REASON_PREFIX = 'Round cap reached (cap ';
/** Inbox routing for the background marker; wakeup is intentionally false. */
export const ROUND_CAP_NOTICE_TARGET = 'next-step';
export const ROUND_CAP_NOTICE_WAKEUP = false;
/** Maximum number of partial-output characters embedded in a background notice. */
export const ROUND_CAP_NOTICE_OUTPUT_LIMIT = 2000;
export function roundCapReminder(cap, grace) {
    return ROUND_CAP_REMINDER_TEMPLATE
        .replace('{cap}', String(cap))
        .replace('{grace}', String(grace));
}
export function roundCapStoppedMarker(cap, grace) {
    return ROUND_CAP_STOPPED_MARKER_TEMPLATE
        .replace('{cap}', String(cap))
        .replace('{grace}', String(grace));
}
export function roundCapStopReason(cap, grace) {
    return `${roundCapStoppedMarker(cap, grace)} Stopped by the round-cap policy.`;
}
/**
 * State machine shared by event and polling paths. Both paths merge with max and
 * then evaluate the same ladder, so duplicate delivery cannot skip a stage.
 */
export class RoundCapController {
    ledger;
    #queueMicrotask;
    #isSettled;
    #steer;
    #followup;
    #cancel;
    #now;
    constructor(options) {
        if (typeof options.queueMicrotask !== 'function') {
            throw new TypeError('RoundCapController requires an injected queueMicrotask scheduler');
        }
        this.#now = options.now;
        this.#queueMicrotask = options.queueMicrotask;
        this.#isSettled = options.isSettled;
        this.#steer = options.steer;
        this.#followup = options.followup;
        this.#cancel = options.cancel;
        this.ledger = new RoundCapLedger({ now: options.now, maxEntries: options.maxEntries });
    }
    register(input) {
        return this.ledger.register(input);
    }
    unregister(childId) {
        return this.ledger.unregister(childId);
    }
    /** Bind the handle returned by startActivation/resume and evaluate any polled count. */
    bindAgent(childId, agent) {
        const entry = this.ledger.get(childId);
        if (entry === undefined)
            return undefined;
        entry.agent = agent;
        this.#evaluate(entry);
        return entry;
    }
    /** Fold one assistant/message event. The first argument is session.id, not event.data. */
    observeEvent(sessionId, event) {
        const entry = this.ledger.get(sessionId);
        if (entry === undefined || event.type !== 'assistant/message')
            return false;
        if (typeof event.seq !== 'number' || !Number.isInteger(event.seq))
            return false;
        if (event.seq <= entry.boundarySeq || event.seq <= entry.lastEventSeq)
            return false;
        entry.lastEventSeq = event.seq;
        entry.count += 1;
        this.#evaluate(entry);
        return true;
    }
    /** Polling fallback. Counts only move forward; the event route keeps its own cursor. */
    setCount(childId, count) {
        const entry = this.ledger.get(childId);
        if (entry === undefined || !Number.isInteger(count) || count < 0)
            return false;
        entry.count = Math.max(entry.count, count);
        this.#evaluate(entry);
        return true;
    }
    markEnded(childId) {
        return this.ledger.markEnded(childId);
    }
    remove(childId) {
        return this.ledger.remove(childId);
    }
    clearParent(parentId) {
        return this.ledger.clearParent(parentId);
    }
    #evaluate(entry) {
        entry.lastEvaluatedAt = this.#now();
        if (entry.ended || entry.hardStopped || this.#isSettled(entry))
            return;
        if (entry.agent === null)
            return;
        // A polling jump can cross both thresholds before a reminder microtask runs.
        // Hard-stop immediately rather than injecting a now-pointless wrap-up prompt.
        if (entry.grace > 0 && entry.count >= entry.cap + entry.grace) {
            entry.hardStopped = true;
            this.#cancel(entry, {
                kind: 'hook',
                reason: roundCapStopReason(entry.cap, entry.grace),
            });
            return;
        }
        if (entry.count < entry.cap || entry.injected || entry.injectionPending)
            return;
        entry.injectionPending = true;
        try {
            this.#queueMicrotask(() => {
                if (this.ledger.get(entry.childId) !== entry)
                    return;
                entry.injectionPending = false;
                if (entry.ended || entry.hardStopped || entry.injected)
                    return;
                // Second liveness gate: the child may have settled while queued.
                if (this.#isSettled(entry) || entry.agent === null)
                    return;
                const reminder = roundCapReminder(entry.cap, entry.grace);
                try {
                    if (entry.agent.status === 'running')
                        this.#steer(entry, reminder);
                    else
                        this.#followup(entry, reminder);
                    entry.injected = true;
                }
                catch {
                    // Failed delivery stays eligible for retry on a later counted round.
                }
            });
        }
        catch {
            entry.injectionPending = false;
        }
    }
}
/** All three ownership conditions must hold before a child enters the ledger. */
export function shouldArm(input) {
    return input.registryDispatched && input.webMounted && !input.callerIsTui;
}
function isRoundCapHookReason(value) {
    return isRecord(value)
        && value.kind === 'hook'
        && typeof value.reason === 'string'
        && value.reason.startsWith(ROUND_CAP_STOP_REASON_PREFIX);
}
function containsRoundCapHookReason(value) {
    if (isRoundCapHookReason(value))
        return true;
    if (!isRecord(value))
        return false;
    if (containsRoundCapHookReason(value.reason))
        return true;
    return isRecord(value.data) && containsRoundCapHookReason(value.data.reason);
}
function evidenceWasRoundCapped(evidence) {
    if (Array.isArray(evidence)) {
        return evidence.some(event => isRecord(event)
            && event.type === 'turn/end'
            && containsRoundCapHookReason(event.data));
    }
    if (!isRecord(evidence))
        return false;
    if (evidence.type === 'turn/end')
        return containsRoundCapHookReason(evidence.data);
    return containsRoundCapHookReason(evidence);
}
export function wasRoundCapped(entryOrEvents, evidence) {
    if (Array.isArray(entryOrEvents))
        return evidenceWasRoundCapped(entryOrEvents);
    const entry = entryOrEvents;
    if (entry?.hardStopped === true)
        return true;
    return evidenceWasRoundCapped(evidence);
}
/** Prepend the marker to partial output for either foreground fresh or resumed runs. */
export function buildCappedOutput(entry, output, evidence) {
    if (entry == null || !wasRoundCapped(entry, evidence))
        return undefined;
    return [
        { type: 'text', text: roundCapStoppedMarker(entry.cap, entry.grace) },
        ...(output ?? []),
    ];
}
function partialOutputText(output) {
    if (typeof output === 'string')
        return output;
    if (!Array.isArray(output))
        return '';
    return output
        .filter(isRecord)
        .filter(block => block.type === 'text' && typeof block.text === 'string')
        .map(block => block.text)
        .join('\n');
}
function truncateNoticeOutput(text) {
    if (text.length <= ROUND_CAP_NOTICE_OUTPUT_LIMIT)
        return text;
    return `${text.slice(0, ROUND_CAP_NOTICE_OUTPUT_LIMIT)}\n...[truncated]`;
}
/**
 * Build the background marker payload. T5b creates the host UserMessage and
 * calls parent.send(notice.text, notice.target, notice.wakeup) after result
 * routing and before ledger removal.
 */
export function buildCappedNotice(entry, lastAssistantMessage, evidence) {
    if (entry == null || !wasRoundCapped(entry, evidence))
        return undefined;
    const marker = roundCapStoppedMarker(entry.cap, entry.grace);
    const partial = truncateNoticeOutput(partialOutputText(lastAssistantMessage).trim());
    const text = partial === ''
        ? marker
        : `${marker}\n\nPartial output:\n${partial}`;
    return { text, target: ROUND_CAP_NOTICE_TARGET, wakeup: ROUND_CAP_NOTICE_WAKEUP };
}
//# sourceMappingURL=round-cap.js.map