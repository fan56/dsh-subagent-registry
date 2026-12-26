/**
 * The `registry-acp` provider: a one-shot dispatcher for the built-in `agy`
 * member. It advertises no start capabilities, owns a small
 * serialisation counter for agy's SQLite contention, and never reads the
 * working directory — the host manager already resolved `request.cwd`.
 *
 * @module acp/provider
 */
import { NO_START_CAPABILITIES, } from '@deepseek-ai/dsh-subagent';
import { assertTopLevelCaller } from "../caller-guard.js";
import { ACP_CODES, classifyAcpError } from "./errors.js";
import { startAgyRun } from "./run.js";
import { errorMessage } from "../shared.js";
/**
 * Max concurrent agy processes. The host does not queue over-cap calls; this
 * counter follows the same rule so a parallel tool step cannot wedge behind a
 * chain of ten-minute tasks.
 */
export const DEFAULT_MAX_CONCURRENT = 1;
/**
 * Process-level count of agy runs that outlived an unload's bounded cancel
 * window (design §3.4 mount reconciliation): they were disposed but had not
 * settled when the 9s cap hit, so their processes may still be running. The
 * counter survives provider replacement (plugin remount), and each run
 * decrements it when its result finally settles. A fresh provider counts
 * local in-flight runs PLUS this counter against its cap, so a remount can
 * never bypass agy's concurrency limit via unload.
 */
let abandonedRuns = 0;
/** Current process-level abandoned count (mount reconciliation reads). */
export function abandonedAgyRunCount() {
    return abandonedRuns;
}
export class AgyAcpProvider {
    name = 'registry-acp';
    capabilities = NO_START_CAPABILITIES;
    inheritsParentContext = false;
    // Intentionally no `prepareContinuable`: the host routes this provider
    // through the external start path, which never reserves a childId/persona.
    active = 0;
    options;
    deps;
    // Every published run registers here so a plugin unload can cancel it
    // (design §3.4: unload disposes each in-flight run instead of waiting).
    inFlight = new Set();
    /**
     * In-flight runs per parent Session. The dock renders rows per parent
     * session, so a process-level "any agy running" flag would keep a finished
     * row in session A running just because session B dispatched a new one.
     * Keyed by the parent Agent's session id; the entry is deleted at zero.
     */
    activeByParent = new Map();
    constructor(options) {
        this.options = options;
        this.deps = options.log ?? {};
    }
    /** Read per start: `agyMaxConcurrent` is volatile and must apply without a remount. */
    get maxConcurrent() {
        return this.options.maxConcurrent ?? DEFAULT_MAX_CONCURRENT;
    }
    /** In-flight agy runs keyed by the parent Agent's session id. */
    activeRunsByParent() {
        return this.activeByParent;
    }
    /**
     * Concurrency verdict (design §3.4 mount reconciliation): local in-flight
     * runs PLUS the process-level abandoned counter (runs whose processes may
     * still be alive after a previous unload's bounded cancel window).
     */
    get overCap() {
        return this.active + abandonedRuns >= this.maxConcurrent;
    }
    /**
     * Unload cancellation (design §3.4): dispose every in-flight run — each
     * settles as `aborted` with a result header (requestCancel → settle) — wait
     * up to `capMs` (the child's worst-case exit grace, EOF 6s + SIGTERM 3s) for
     * the settlements, and park the stragglers in the process-level abandoned
     * counter; their eventual result settlement decrements it. The caller warns
     * the returned counts before unregistering the provider.
     */
    async cancelInFlight(capMs = 9000) {
        const entries = [...this.inFlight];
        const disposals = [];
        for (const entry of entries) {
            try {
                disposals.push(entry.dispose());
            }
            catch (error) {
                // A synchronous dispose failure surfaces through the run's result
                // path; the unload must keep going for the remaining runs.
                this.deps.warn?.(`[agy-acp] unload dispose failed: ${errorMessage(error)}`);
            }
        }
        // Keep capMs <= 0 immediate (no timer/microtask await before counting stragglers).
        if (capMs > 0 && this.inFlight.size > 0 && disposals.length > 0) {
            let timer;
            try {
                await Promise.race([
                    Promise.allSettled(disposals),
                    new Promise((resolve) => { timer = setTimeout(resolve, capMs); }),
                ]);
            }
            finally {
                if (timer !== undefined)
                    clearTimeout(timer);
            }
        }
        const stragglers = [...this.inFlight];
        for (const entry of stragglers) {
            if (!entry.abandoned) {
                entry.abandoned = true;
                abandonedRuns++;
            }
        }
        return { cancelled: entries.length - stragglers.length, abandoned: stragglers.length };
    }
    async start(request) {
        // Reuse the existing identity check verbatim; a nested caller (including a
        // native tool that somehow selects this provider) is refused before spawn.
        assertTopLevelCaller({ agent: request.parent });
        if (request.signal.aborted)
            throw classifyAcpError({ code: ACP_CODES.ABORTED }, 'process');
        if (this.overCap) {
            throw classifyAcpError({ code: ACP_CODES.BUSY }, 'process');
        }
        this.active++;
        let run;
        try {
            // Per-dispatch fields ride the activation spec as untyped host extras.
            // They override the volatile config defaults; omitted new fields retain
            // the legacy foreground behavior and `timeoutMs` fallback.
            const perCall = request;
            const perCallModel = perCall.model;
            const model = perCallModel !== undefined && perCallModel !== '' ? perCallModel : this.options.model;
            const perCallThinking = perCall.thinking;
            const configuredThinking = this.options.thinking;
            const thinking = perCallThinking !== undefined && perCallThinking !== ''
                ? perCallThinking
                : configuredThinking === '' ? undefined : configuredThinking;
            run = await startAgyRun(request, {
                cwd: request.cwd,
                command: this.options.command,
                args: this.options.args,
                permission: this.options.permission,
                background: perCall.background,
                handshakeTimeoutMs: this.options.handshakeTimeoutMs,
                agyTimeoutMs: perCall.agyTimeoutMs ?? this.options.agyTimeoutMs,
                agyBackgroundTimeoutMs: perCall.agyBackgroundTimeoutMs ?? this.options.agyBackgroundTimeoutMs,
                timeoutMs: this.options.timeoutMs,
                eofGraceMs: this.options.eofGraceMs,
                graceMs: this.options.graceMs,
                model,
                thinking,
                env: this.options.env,
                spawn: this.options.spawn,
                onError: this.options.onError,
            }, this.deps);
        }
        catch (error) {
            this.active--;
            if (this.active === 0)
                this.options.onIdle?.();
            throw error;
        }
        let released = false;
        let inFlight;
        // The parent Agent's session id: the dock's rows are per parent session,
        // so its run count must be too (one key per dispatching session).
        const parentId = request.parent.id;
        this.activeByParent.set(parentId, (this.activeByParent.get(parentId) ?? 0) + 1);
        const release = () => {
            if (released)
                return;
            released = true;
            if (inFlight !== undefined && this.inFlight.delete(inFlight) && inFlight.abandoned) {
                // The run outlived an unload's cancel window and has now settled:
                // reconcile the process-level abandoned counter (design §3.4).
                inFlight.abandoned = false;
                abandonedRuns--;
            }
            const remaining = (this.activeByParent.get(parentId) ?? 1) - 1;
            if (remaining <= 0)
                this.activeByParent.delete(parentId);
            else
                this.activeByParent.set(parentId, remaining);
            this.active--;
            if (this.active === 0)
                this.options.onIdle?.();
        };
        // Idempotent wrapper: the caller's dispose, the caller's abort signal and
        // unload cancellation can all target the same run — the first call wins,
        // the rest await the same settlement.
        let disposePromise;
        const dispose = () => {
            if (disposePromise === undefined) {
                disposePromise = run.dispose().then(() => { }, 
                // The host's dispose() can reject during teardown; a delayed rejection
                // must not escape into an already-settled abort/settle path.
                (error) => {
                    this.deps.warn?.(`[agy-acp] dispose failed: ${errorMessage(error)}`);
                }).finally(() => {
                    request.signal.removeEventListener('abort', onAbort);
                    release();
                });
            }
            return disposePromise;
        };
        inFlight = { dispose, abandoned: false };
        this.inFlight.add(inFlight);
        const onAbort = () => {
            // The host forwards the caller's signal only during startup. After the
            // run is published nothing forwards it, so observe it here and dispose.
            // A rejected dispose must not become an unhandled rejection: release the
            // slot and finish the abort path regardless.
            void dispose().catch((error) => {
                this.deps.warn?.(`[agy-acp] dispose on abort failed: ${errorMessage(error)}`);
            });
        };
        if (request.signal.aborted)
            onAbort();
        else
            request.signal.addEventListener('abort', onAbort, { once: true });
        return { id: run.id, result: run.result, dispose };
    }
}
//# sourceMappingURL=provider.js.map