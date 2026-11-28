/**
 * Drive one `agy acp` child through a fresh ACP session and publish it as a
 * host `SubagentRun`. The wire driver lives in `acp/ndjson`; this module owns
 * process lifecycle, cancellation, two timeouts, output folding, permission
 * replies and the one diagnostic line the registry settle branch reads.
 *
 * Nothing here fetches the working directory or validates capabilities — the
 * host manager already resolved `request.cwd` and preflighted the provider.
 *
 * @module acp/run
 */
import { type SubagentRun, type SubagentStartRequest, type SubagentStopReason } from '@deepseek-ai/dsh-subagent';
import type { SubprocessHandle, SubprocessSpawnSpec } from '@deepseek-ai/dsh-subprocess';
import type { AgyModelOption } from '../preset-contract.ts';
/** How to answer the child's `session/request_permission` prompts. */
export type AgyPermissionPolicy = 'allow' | 'reject';
/** Resolved configuration for one agy child. Timeouts/graces are in ms. */
export interface AgyRunSpec {
    /** Absolute directory already computed by the host manager. */
    cwd: string;
    /** Executable, default `agy` (tests point it at the fake agent). */
    command?: string;
    /** Arguments, default `['acp']`. */
    args?: readonly string[];
    /** Permission auto-answer; default `reject` (`agyPermission`). */
    permission?: AgyPermissionPolicy;
    /** Whether this dispatch uses the background task deadline. */
    background?: boolean;
    /** Deadline for initialize + session/new + config from `agyHandshakeTimeoutMs`; default 20s. */
    handshakeTimeoutMs?: number;
    /** Foreground task deadline from `agyTimeoutMs`; default 10min. */
    agyTimeoutMs?: number;
    /** Background task deadline from `agyBackgroundTimeoutMs`; default 60min. */
    agyBackgroundTimeoutMs?: number;
    /** Legacy task-deadline fallback for callers that have not adopted the split keys. */
    timeoutMs?: number;
    /** stdin EOF grace before escalating; default 6s. */
    eofGraceMs?: number;
    /** SIGTERM → SIGKILL grace; default 3s. */
    graceMs?: number;
    /** Session model to confirm through `session/set_config_option`. */
    model?: string;
    /** Thinking tier to confirm through `session/set_config_option`. */
    thinking?: string;
    env?: NodeJS.ProcessEnv;
    /** Subprocess seam — the host's managed-range spawn. */
    spawn: (spec: SubprocessSpawnSpec) => SubprocessHandle;
    /** Host diagnostic sink; the original error (including its rpc message) goes here. */
    onError?: (error: Error, stopReason: SubagentStopReason) => void;
}
/** Optional log seam; defaults to a no-op so a library caller never writes to a terminal. */
export interface AgyRunDeps {
    log?: (line: string) => void;
    warn?: (line: string) => void;
}
export declare const DEFAULT_HANDSHAKE_TIMEOUT_MS = 20000;
export declare const DEFAULT_TASK_TIMEOUT_MS = 600000;
/** Background task deadline default (§2.1): 60 minutes, unlike the 10-minute foreground default. */
export declare const DEFAULT_BACKGROUND_TASK_TIMEOUT_MS = 3600000;
export declare const DEFAULT_EOF_GRACE_MS = 6000;
export declare const DEFAULT_GRACE_MS = 3000;
/** Transport deadlines derived from the two host-level deadlines. */
export interface AgyTimeoutPlan {
    readonly taskTimeoutMs: number;
    readonly handshakeRequestTimeoutMs: number;
    readonly promptRequestTimeoutMs: number;
    readonly connectionTimeoutMs: number;
}
/**
 * Keep every transport timer longer than its host-level counterpart. In
 * particular, a short background task deadline must not replace the longer
 * handshake deadline while initialize/session/new are still in flight.
 */
export declare function timeoutPlan(spec: Pick<AgyRunSpec, 'background' | 'handshakeTimeoutMs' | 'agyTimeoutMs' | 'agyBackgroundTimeoutMs' | 'timeoutMs'>): AgyTimeoutPlan;
/** Last 4 KB of child stderr, for logs only (never a diagnostic). */
export declare const STDERR_TAIL_BYTES = 4096;
/** Cap on the tool-trace block appended to `output` on a failed/aborted run. */
export declare const MAX_TOOL_TRACE = 50;
/** Bound on the available-family list in a "bad model" rejection (all 11 current families fit). */
export declare const MODEL_OPTIONS_MAX_BYTES = 320;
/** Guidance when agy reports no model families (observed on real `agy acp`). */
export declare const EMPTY_MODEL_OPTIONS_HINT = "agy \u672A\u8FD4\u56DE\u53EF\u9009\u5217\u8868\uFF08\u672C\u673A agy \u7248\u672C\u884C\u4E3A\uFF09\uFF0C\u8BF7\u7528 agy models \u6838\u5BF9\u6A21\u578B\u65CF\u540D";
/** The most recent non-empty model options (session/new or set_config_option reply); empty until a run observes any. */
export declare function lastSeenModelOptions(): readonly AgyModelOption[];
/**
 * Start one agy child. Startup failures reject after process cleanup; after
 * publication all failures travel through `result` (which never rejects).
 */
export declare function startAgyRun(request: SubagentStartRequest, spec: AgyRunSpec, deps?: AgyRunDeps): Promise<SubagentRun>;
