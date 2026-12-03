/**
 * The `registry-acp` provider: a one-shot dispatcher for the built-in `agy`
 * member. It advertises no start capabilities, owns a small
 * serialisation counter for agy's SQLite contention, and never reads the
 * working directory — the host manager already resolved `request.cwd`.
 *
 * @module acp/provider
 */
import { type ResolvedSubagentStartRequest, type SubagentRun, type SubagentProvider, type SubagentStopReason } from '@deepseek-ai/dsh-subagent';
import type { SubprocessHandle, SubprocessSpawnSpec } from '@deepseek-ai/dsh-subprocess';
import { type AgyPermissionPolicy, type AgyRunDeps } from './run.ts';
export interface AgyAcpProviderOptions {
    /** Executable and arguments (defaults: `agy`, `['acp']`). */
    command?: string;
    args?: readonly string[];
    /** Concurrency cap for agy's database; default 1. Over-cap calls fail, never queue. */
    maxConcurrent?: number;
    /** `agyPermission`; default `reject`. */
    permission?: AgyPermissionPolicy;
    handshakeTimeoutMs?: number;
    /** `agyTimeoutMs`; foreground task deadline. */
    agyTimeoutMs?: number;
    /** `agyBackgroundTimeoutMs`; background task deadline. */
    agyBackgroundTimeoutMs?: number;
    /** Legacy task-deadline fallback for callers that have not adopted the split keys. */
    timeoutMs?: number;
    eofGraceMs?: number;
    graceMs?: number;
    model?: string;
    /** `agyThinking`; empty/undefined leaves agy's default unchanged. */
    thinking?: string;
    env?: NodeJS.ProcessEnv;
    /** Subprocess seam supplied by the host (`ctx.subprocess.spawn`). */
    spawn: (spec: SubprocessSpawnSpec) => SubprocessHandle;
    /** Diagnostic sink for post-publication failures. */
    onError?: (error: Error, stopReason: SubagentStopReason) => void;
    /** Log sink (tests capture it; production passes `ctx.logger`). */
    log?: AgyRunDeps;
    /**
     * Fired when `active` transitions to 0 (a start failed before publication,
     * or a run settled). The registry's delayed unregister (design §3.4: the
     * settings-page disable path) consumes this to resume `syncAgyProvider`
     * without polling. Adding an observer changes no external semantics.
     */
    onIdle?: () => void;
}
/**
 * Max concurrent agy processes. The host does not queue over-cap calls; this
 * counter follows the same rule so a parallel tool step cannot wedge behind a
 * chain of ten-minute tasks.
 */
export declare const DEFAULT_MAX_CONCURRENT = 1;
/** Current process-level abandoned count (mount reconciliation reads). */
export declare function abandonedAgyRunCount(): number;
export declare class AgyAcpProvider implements SubagentProvider {
    readonly name = "registry-acp";
    readonly capabilities: import("@deepseek-ai/dsh-subagent").SubagentCapabilities;
    readonly inheritsParentContext = false;
    active: number;
    private readonly options;
    private readonly deps;
    private readonly inFlight;
    /**
     * In-flight runs per parent Session. The dock renders rows per parent
     * session, so a process-level "any agy running" flag would keep a finished
     * row in session A running just because session B dispatched a new one.
     * Keyed by the parent Agent's session id; the entry is deleted at zero.
     */
    private readonly activeByParent;
    constructor(options: AgyAcpProviderOptions);
    /** Read per start: `agyMaxConcurrent` is volatile and must apply without a remount. */
    get maxConcurrent(): number;
    /** In-flight agy runs keyed by the parent Agent's session id. */
    activeRunsByParent(): ReadonlyMap<string, number>;
    /**
     * Concurrency verdict (design §3.4 mount reconciliation): local in-flight
     * runs PLUS the process-level abandoned counter (runs whose processes may
     * still be alive after a previous unload's bounded cancel window).
     */
    private get overCap();
    /**
     * Unload cancellation (design §3.4): dispose every in-flight run — each
     * settles as `aborted` with a result header (requestCancel → settle) — wait
     * up to `capMs` (the child's worst-case exit grace, EOF 6s + SIGTERM 3s) for
     * the settlements, and park the stragglers in the process-level abandoned
     * counter; their eventual result settlement decrements it. The caller warns
     * the returned counts before unregistering the provider.
     */
    cancelInFlight(capMs?: number): Promise<{
        cancelled: number;
        abandoned: number;
    }>;
    start(request: ResolvedSubagentStartRequest): Promise<SubagentRun>;
}
