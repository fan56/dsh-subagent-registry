/**
 * The `registry-acp` provider: a one-shot dispatcher for the built-in `agy`
 * member. It advertises no start capabilities, owns a small
 * serialisation counter for agy's SQLite contention, and never reads the
 * working directory — the host manager already resolved `request.cwd`.
 *
 * @module acp/provider
 */

import {
  NO_START_CAPABILITIES,
  type ResolvedSubagentStartRequest,
  type SubagentRun,
  type SubagentProvider,
  type SubagentStopReason,
} from '@deepseek-ai/dsh-subagent'
import type { SubprocessHandle, SubprocessSpawnSpec } from '@deepseek-ai/dsh-subprocess'
import { assertTopLevelCaller } from '../caller-guard.ts'
import { ACP_CODES, classifyAcpError } from './errors.ts'
import { startAgyRun, type AgyPermissionPolicy, type AgyRunDeps, type AgyRunSpec } from './run.ts'

export interface AgyAcpProviderOptions {
  /** Executable and arguments (defaults: `agy`, `['acp']`). */
  command?: string
  args?: readonly string[]
  /** Concurrency cap for agy's database; default 1. Over-cap calls fail, never queue. */
  maxConcurrent?: number
  /** `agyPermission`; default `reject`. */
  permission?: AgyPermissionPolicy
  handshakeTimeoutMs?: number
  /** `agyTimeoutMs`; foreground task deadline. */
  agyTimeoutMs?: number
  /** `agyBackgroundTimeoutMs`; background task deadline. */
  agyBackgroundTimeoutMs?: number
  /** Legacy task-deadline fallback for callers that have not adopted the split keys. */
  timeoutMs?: number
  eofGraceMs?: number
  graceMs?: number
  model?: string
  /** `agyThinking`; empty/undefined leaves agy's default unchanged. */
  thinking?: string
  env?: NodeJS.ProcessEnv
  /** Subprocess seam supplied by the host (`ctx.subprocess.spawn`). */
  spawn: (spec: SubprocessSpawnSpec) => SubprocessHandle
  /** Diagnostic sink for post-publication failures. */
  onError?: (error: Error, stopReason: SubagentStopReason) => void
  /** Log sink (tests capture it; production passes `ctx.logger`). */
  log?: AgyRunDeps
  /**
   * Fired when `active` transitions to 0 (a start failed before publication,
   * or a run settled). The registry's delayed unregister (design §3.4: the
   * settings-page disable path) consumes this to resume `syncAgyProvider`
   * without polling. Adding an observer changes no external semantics.
   */
  onIdle?: () => void
}

/**
 * Max concurrent agy processes. The host does not queue over-cap calls; this
 * counter follows the same rule so a parallel tool step cannot wedge behind a
 * chain of ten-minute tasks.
 */
export const DEFAULT_MAX_CONCURRENT = 1

/**
 * Process-level count of agy runs that outlived an unload's bounded cancel
 * window (design §3.4 mount reconciliation): they were disposed but had not
 * settled when the 9s cap hit, so their processes may still be running. The
 * counter survives provider replacement (plugin remount), and each run
 * decrements it when its result finally settles. A fresh provider counts
 * local in-flight runs PLUS this counter against its cap, so a remount can
 * never bypass agy's concurrency limit via unload.
 */
let abandonedRuns = 0

/** Current process-level abandoned count (mount reconciliation reads). */
export function abandonedAgyRunCount(): number {
  return abandonedRuns
}

/** One in-flight run as tracked for unload cancellation. */
interface InFlightRun {
  dispose: () => Promise<void>
  abandoned: boolean
}

export class AgyAcpProvider implements SubagentProvider {
  readonly name = 'registry-acp'
  readonly capabilities = NO_START_CAPABILITIES
  readonly inheritsParentContext = false
  // Intentionally no `prepareContinuable`: the host routes this provider
  // through the external start path, which never reserves a childId/persona.

  active = 0
  private readonly options: AgyAcpProviderOptions
  private readonly deps: AgyRunDeps
  // Every published run registers here so a plugin unload can cancel it
  // (design §3.4: unload disposes each in-flight run instead of waiting).
  private readonly inFlight = new Set<InFlightRun>()
  /**
   * In-flight runs per parent Session. The dock renders rows per parent
   * session, so a process-level "any agy running" flag would keep a finished
   * row in session A running just because session B dispatched a new one.
   * Keyed by the parent Agent's session id; the entry is deleted at zero.
   */
  private readonly activeByParent = new Map<string, number>()

  constructor(options: AgyAcpProviderOptions) {
    this.options = options
    this.deps = options.log ?? {}
  }

  /** Read per start: `agyMaxConcurrent` is volatile and must apply without a remount. */
  get maxConcurrent(): number {
    return this.options.maxConcurrent ?? DEFAULT_MAX_CONCURRENT
  }

  /** In-flight agy runs keyed by the parent Agent's session id. */
  activeRunsByParent(): ReadonlyMap<string, number> {
    return this.activeByParent
  }

  /**
   * Concurrency verdict (design §3.4 mount reconciliation): local in-flight
   * runs PLUS the process-level abandoned counter (runs whose processes may
   * still be alive after a previous unload's bounded cancel window).
   */
  private get overCap(): boolean {
    return this.active + abandonedRuns >= this.maxConcurrent
  }

  /**
   * Unload cancellation (design §3.4): dispose every in-flight run — each
   * settles as `aborted` with a result header (requestCancel → settle) — wait
   * up to `capMs` (the child's worst-case exit grace, EOF 6s + SIGTERM 3s) for
   * the settlements, and park the stragglers in the process-level abandoned
   * counter; their eventual result settlement decrements it. The caller warns
   * the returned counts before unregistering the provider.
   */
  async cancelInFlight(capMs = 9000): Promise<{ cancelled: number; abandoned: number }> {
    const entries = [...this.inFlight]
    for (const entry of entries) {
      try {
        void entry.dispose()
      } catch (error: unknown) {
        // A synchronous dispose failure surfaces through the run's result
        // path; the unload must keep going for the remaining runs.
        this.deps.warn?.(`[agy-acp] unload dispose failed: ${error instanceof Error ? error.message : String(error)}`)
      }
    }
    const deadline = Date.now() + capMs
    while (this.inFlight.size > 0 && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 25))
    }
    const stragglers = [...this.inFlight]
    for (const entry of stragglers) {
      if (!entry.abandoned) {
        entry.abandoned = true
        abandonedRuns++
      }
    }
    return { cancelled: entries.length - stragglers.length, abandoned: stragglers.length }
  }

  async start(request: ResolvedSubagentStartRequest): Promise<SubagentRun> {
    // Reuse the existing identity check verbatim; a nested caller (including a
    // native tool that somehow selects this provider) is refused before spawn.
    assertTopLevelCaller({ agent: request.parent })
    if (request.signal.aborted) throw classifyAcpError({ code: ACP_CODES.ABORTED }, 'process')
    if (this.overCap) {
      throw classifyAcpError({ code: ACP_CODES.BUSY }, 'process')
    }
    this.active++

    let run: SubagentRun
    try {
      // Per-dispatch fields ride the activation spec as untyped host extras.
      // They override the volatile config defaults; omitted new fields retain
      // the legacy foreground behavior and `timeoutMs` fallback.
      const perCall = request as ResolvedSubagentStartRequest & Pick<AgyRunSpec,
        'background' | 'thinking' | 'agyTimeoutMs' | 'agyBackgroundTimeoutMs' | 'model'
      >
      const perCallModel = perCall.model
      const model = perCallModel !== undefined && perCallModel !== '' ? perCallModel : this.options.model
      const perCallThinking = perCall.thinking
      const configuredThinking = this.options.thinking
      const thinking = perCallThinking !== undefined && perCallThinking !== ''
        ? perCallThinking
        : configuredThinking === '' ? undefined : configuredThinking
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
      }, this.deps)
    } catch (error: unknown) {
      this.active--
      if (this.active === 0) this.options.onIdle?.()
      throw error
    }

    let released = false
    let inFlight: InFlightRun | undefined
    // The parent Agent's session id: the dock's rows are per parent session,
    // so its run count must be too (one key per dispatching session).
    const parentId: string = request.parent.id
    this.activeByParent.set(parentId, (this.activeByParent.get(parentId) ?? 0) + 1)
    const release = (): void => {
      if (released) return
      released = true
      if (inFlight !== undefined && this.inFlight.delete(inFlight) && inFlight.abandoned) {
        // The run outlived an unload's cancel window and has now settled:
        // reconcile the process-level abandoned counter (design §3.4).
        inFlight.abandoned = false
        abandonedRuns--
      }
      const remaining = (this.activeByParent.get(parentId) ?? 1) - 1
      if (remaining <= 0) this.activeByParent.delete(parentId)
      else this.activeByParent.set(parentId, remaining)
      this.active--
      if (this.active === 0) this.options.onIdle?.()
    }
    // Idempotent wrapper: the caller's dispose, the caller's abort signal and
    // unload cancellation can all target the same run — the first call wins,
    // the rest await the same settlement.
    let disposePromise: Promise<void> | undefined
    const dispose = (): Promise<void> => {
      if (disposePromise === undefined) {
        disposePromise = run.dispose().then(
          () => {},
          // The host's dispose() can reject during teardown; a delayed rejection
          // must not escape into an already-settled abort/settle path.
          (error: unknown) => {
            this.deps.warn?.(`[agy-acp] dispose failed: ${error instanceof Error ? error.message : String(error)}`)
          },
        ).finally(() => {
          request.signal.removeEventListener('abort', onAbort)
          release()
        })
      }
      return disposePromise
    }
    inFlight = { dispose, abandoned: false }
    this.inFlight.add(inFlight)
    const onAbort = (): void => {
      // The host forwards the caller's signal only during startup. After the
      // run is published nothing forwards it, so observe it here and dispose.
      // A rejected dispose must not become an unhandled rejection: release the
      // slot and finish the abort path regardless.
      void dispose().catch((error: unknown) => {
        this.deps.warn?.(`[agy-acp] dispose on abort failed: ${error instanceof Error ? error.message : String(error)}`)
      })
    }
    if (request.signal.aborted) onAbort()
    else request.signal.addEventListener('abort', onAbort, { once: true })

    return { id: run.id, result: run.result, dispose }
  }
}
