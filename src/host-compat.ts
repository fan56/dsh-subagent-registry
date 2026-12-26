/** Public host seams used only when managed activations are absent — plus the out-of-band child composition for activation hosts. */
import type { Context } from '@deepseek-ai/cordis'
import type { Agent } from '@deepseek-ai/dsh-agent'
import type { SessionId } from '@deepseek-ai/dsh-session'
import type { SubagentResult, SubagentRunInfo, SubagentStartRequest } from '@deepseek-ai/dsh-subagent'
import type { ToolRestriction } from '@deepseek-ai/dsh-tools'
import { createUserMessage } from '@deepseek-ai/dsh-llm'
import {
  RoundCapController,
  type RoundCapEntry,
  type RoundCapHookCause,
  type RoundCapSessionEvent,
} from './round-cap.ts'
import { recordRegistryChild, releaseRegistryChild } from './caller-guard.ts'

export interface LegacyRun {
  readonly id: SessionId
  readonly localAgent: Agent | undefined
  readonly result: Promise<SubagentResult>
  dispose(): Promise<void>
}

interface LegacyDescendant {
  readonly kind: 'child' | 'diagnostic'
  readonly id: SessionId
  readonly parentId: SessionId
  readonly mode?: 'one-shot' | 'continuable'
  readonly reason?: string
}

/** The old service remains the receiver of every legacy method. */
export interface LegacySubagents {
  start(provider: string, request: SubagentStartRequest & ChildComposition): Promise<LegacyRun>
  startContinuable(spec: {
    provider: string
    label: string
    request: Omit<SubagentStartRequest, 'label' | 'signal'> & ChildComposition
    signal: AbortSignal
  }): Promise<{ childId: SessionId }>
  /** Direct-child catalog read (rc.2): the resume picker cuts this to depth 1. */
  listDescendants(id: SessionId, signal?: AbortSignal): Promise<readonly LegacyDescendant[]>
  /** The pre-rc.2 direct-child catalog read. */
  listChildren?(parentSessionId: SessionId, signal?: AbortSignal): Promise<readonly DirectChildEntry[]>
}

export const legacySubagents = (ctx: Context): LegacySubagents => ctx.subagents as unknown as LegacySubagents

/** Whether the host's subagents service speaks the 0.2.2-rc.2 flattened/listDescendants surface. */
export function rc2ChildSurface(ctx: Context): boolean {
  return typeof (ctx.subagents as unknown as { waitForTreeWork?: unknown }).waitForTreeWork === 'function'
}

/** Structural minimum of a direct-child catalog row the pickers read. */
export interface DirectChildEntry {
  readonly id: unknown
  readonly mode?: 'one-shot' | 'continuable' | 'external' | 'unknown'
  readonly label?: string
}

/**
 * Read the parent's durable direct-child catalog in catalog event order.
 * Pre-rc.2 hosts answer through `SubagentRuntime.listChildren`; rc.2 hosts
 * through `listDescendants(parentId)` cut to the depth-1 rows (every row
 * carries its `depth`; the pre-order keeps the parent catalog's order).
 */
export async function listDirectChildren(ctx: Context, parentId: SessionId, signal?: AbortSignal): Promise<DirectChildEntry[]> {
  if (!rc2ChildSurface(ctx)) {
    const legacy = legacySubagents(ctx)
    if (typeof legacy.listChildren !== 'function') throw new Error('the subagents service exposes no child catalog read')
    return [...(await legacy.listChildren(parentId, signal))]
  }
  const rows = await ctx.subagents.listDescendants(parentId, signal)
  return rows.filter((row): row is typeof row & { kind: 'child'; depth: 1 } => row.kind === 'child' && row.depth === 1)
}

/** Out-of-band child composition installed at `subagent/start` on activation hosts. */

/** A fresh custom-agent child's persona and optional tool scoping. */
export interface ChildComposition {
  readonly persona: string
  readonly toolFilter?: ToolRestriction
}

/** The start-request shape this plugin dispatches: the host fields plus the inline composition the 0.2.0 line reads. */
export type DispatchRequest = Omit<SubagentStartRequest, 'label' | 'signal'> & ChildComposition

const pendingChildCompositions = new Map<SessionId, { composition: ChildComposition; parentId: SessionId }>()

/**
 * Park the composition a fresh activation-host dispatch installs on its child
 * at the start edge. The entry lives until the delegating parent session is
 * disposed: an activation-model child materializes a fresh agent scope per
 * run, so the composition must survive every per-run settlement and stay
 * available for each later wake.
 */
export function reserveChildComposition(childId: SessionId, parentId: SessionId, composition: ChildComposition): void {
  pendingChildCompositions.set(childId, { composition, parentId })
  recordRegistryChild(childId)
}

/** Drop a reserved composition whose dispatch failed before the start edge. */
export function releaseChildComposition(childId: SessionId): void {
  pendingChildCompositions.delete(childId)
  releaseRegistryChild(childId)
}

/** The persona section name and order the host itself uses for a child's shadowing persona (`applyChildOverrides`, the dsh-persona preset row). */
const CHILD_PERSONA_SECTION = 'deployment:persona-prefix'

/** Install one child's persona section and tool scoping on its own agent scope. */
function installChildComposition(child: Agent, composition: ChildComposition): void {
  child.ctx.systemPrompt.section({
    name: CHILD_PERSONA_SECTION,
    order: child.ctx.systemPrompt.getSectionOrder('DEPLOYMENT_PERSONA_PREFIX'),
    text: composition.persona,
  })
  if (composition.toolFilter !== undefined) child.ctx.tools.restrict(composition.toolFilter)
}

/**
 * Install this plugin's reserved child compositions on activation hosts.
 * Returns a no-op disposer on legacy hosts (the 0.2.0 line keeps the inline
 * request fields, so nothing is parked and no start edge can match a reserved
 * id). The activation model materializes a fresh agent scope for every run of
 * a parked child — first dispatch, each follow-up wake, each manager-driven
 * resume — and agent-scoped contributions unwind with that scope, so the
 * listener re-installs the composition at every start edge of a reserved
 * child (mirroring the host's own per-materialization composition) and prunes
 * the reservation when the delegating parent session is disposed.
 */
export function installChildCompositionListener(ctx: Context): () => void {
  if (typeof ctx.subagents.startActivation !== 'function') return () => {}
  const releases = [
    ctx.on('subagent/start', (info: SubagentRunInfo) => {
      const reserved = pendingChildCompositions.get(info.id)
      if (reserved === undefined) return
      const child = ctx.agents.get(info.id)
      if (child === undefined) return
      installChildComposition(child, reserved.composition)
    }),
    // Prune when the delegating parent session is disposed (its children are
    // disposed with it). The child's own `agent/disposed` fires at every run
    // settlement — pruning there would drop the composition a later wake
    // still needs.
    ctx.on('agent/disposed', (payload: { agent: Agent }) => {
      for (const [childId, reserved] of pendingChildCompositions) {
        if (reserved.parentId === payload.agent.id) {
          pendingChildCompositions.delete(childId)
          releaseRegistryChild(childId)
        }
      }
    }),
  ]
  return () => {
    for (const release of releases) release()
  }
}

// ---------------------------------------------------------------------------
// Round-cap host adapter (T5a)
// ---------------------------------------------------------------------------

/** Sink invoked after the child handle receives the policy hook cancellation. */
export type RoundCapHardStopSink = (entry: RoundCapEntry, cause: RoundCapHookCause) => void

export interface RoundCapRuntimeOptions {
  /** T5b replaces the no-op registered by index.ts with result/notice routing. */
  onHardStop?: RoundCapHardStopSink
  now?: () => number
  queueMicrotask?: (callback: () => void) => void
  maxEntries?: number
  /** Low-frequency live-session fallback; defaults to five seconds. */
  pollIntervalMs?: number
  /** Injectable timers keep wiring tests deterministic. */
  setInterval?: (callback: () => void, delayMs: number) => unknown
  clearInterval?: (handle: unknown) => void
}

export interface RoundCapRuntime {
  readonly controller: RoundCapController
  /** Live effect-owned web-mount state, read at dispatch time. */
  readonly isWebMounted: () => boolean
  /** Call inside the web inject effect; its disposer clears the flag. */
  mountWeb(): () => void
  /** Install root-scope event listeners and the polling fallback. */
  install(): () => void
}

export interface LiveSessionLike {
  readonly seq?: number
  snapshotEvents?(fromSeq?: number): readonly RoundCapSessionEvent[]
}

/** Build a registry-authored notice UserMessage shared across steer/followup/send. */
export function createRegistryNoticeMessage(text: string, summary: string) {
  return createUserMessage({
    content: [{ type: 'text', text }],
    source: { kind: 'dsh-subagent-registry', form: 'notice', summary },
  })
}

function liveAgent(ctx: Context, childId: string): Agent | undefined {
  const agents = (ctx as unknown as { agents?: { get?: (id: string) => Agent | undefined } }).agents
  if (typeof agents?.get !== 'function') return undefined
  try {
    return agents.get(childId)
  } catch {
    return undefined
  }
}

export function liveSession(ctx: Context, childId: string): LiveSessionLike | undefined {
  const get = (ctx as unknown as { get?: (name: string) => unknown }).get
  if (typeof get !== 'function') return undefined
  try {
    const sessions = get.call(ctx, 'sessions') as { get?: (id: string) => LiveSessionLike | undefined } | undefined
    return sessions?.get?.(childId)
  } catch {
    return undefined
  }
}

/** Build the IO adapter around T4's pure controller without changing its contract. */
export function createRoundCapRuntime(ctx: Context, options: RoundCapRuntimeOptions = {}): RoundCapRuntime {
  let webMounted = false
  const currentAgent = (entry: RoundCapEntry): Agent | undefined => {
    const agent = liveAgent(ctx, entry.childId)
    return agent === entry.agent ? agent : undefined
  }
  const controller = new RoundCapController({
    now: options.now ?? Date.now,
    maxEntries: options.maxEntries,
    queueMicrotask: options.queueMicrotask ?? globalThis.queueMicrotask,
    isSettled: entry => entry.ended || (entry.agent !== null && currentAgent(entry) === undefined),
    steer: (entry, reminder) => {
      const agent = currentAgent(entry)
      if (agent === undefined) return
      agent.steer(createRegistryNoticeMessage(reminder, 'Round cap reached; return partial results.'))
    },
    followup: (entry, reminder) => {
      const agent = currentAgent(entry)
      if (agent === undefined) return
      agent.followup(createRegistryNoticeMessage(reminder, 'Round cap reached; return partial results.'))
    },
    cancel: (entry, cause) => {
      const agent = currentAgent(entry)
      if (agent === undefined) return
      try {
        // Deliberately no options argument: keepInbox would prevent foreground settlement.
        agent.cancel(cause)
      } finally {
        options.onHardStop?.(entry, cause)
      }
    },
  })

  return {
    controller,
    isWebMounted: () => webMounted,
    mountWeb: () => {
      webMounted = true
      let active = true
      return () => {
        if (!active) return
        active = false
        webMounted = false
      }
    },
    install: () => {
      // T5a pre-registration exists only on activation hosts; legacy dispatch
      // has no reserved id and therefore needs no observers or polling timer.
      if (typeof (ctx as unknown as { subagents?: { startActivation?: unknown } }).subagents?.startActivation !== 'function') {
        return () => {}
      }
      let disposed = false
      const releases = [
        ctx.on('session/event', (session: unknown, event: RoundCapSessionEvent) => {
          const sessionId = typeof session === 'string'
            ? session
            : (session as { id?: unknown } | null)?.id
          if (typeof sessionId === 'string') controller.observeEvent(sessionId, event)
        }),
        ctx.on('agent/disposed', ({ agent }: { agent: Agent }) => {
          if (agent === undefined) return
          // A parent disposal drops every owned entry; a child disposal only
          // marks its evidence ended so T5b can still route the final result.
          controller.clearParent(agent.id)
          controller.markEnded(agent.id)
        }),
      ]
      const poll = (): void => {
        if (disposed || controller.ledger.size === 0) return
        for (const entry of controller.ledger.snapshot()) {
          if (entry.ended) continue
          const session = liveSession(ctx, entry.childId)
          if (typeof session?.snapshotEvents !== 'function') continue
          try {
            const count = session.snapshotEvents(entry.boundarySeq)
              .filter(event => event.type === 'assistant/message'
                && typeof event.seq === 'number'
                && event.seq > entry.boundarySeq).length
            // RoundCapController merges with max, so a stale poll cannot
            // erase rounds already observed through session/event.
            controller.setCount(entry.childId, count)
          } catch {
            // A child may leave the live registry between snapshot and read.
          }
        }
      }
      const pollIntervalMs = options.pollIntervalMs ?? 5000
      const clear = options.clearInterval ?? ((handle: unknown) => globalThis.clearInterval(handle as ReturnType<typeof setInterval>))
      let timer: unknown
      if (pollIntervalMs > 0) {
        const schedule = options.setInterval ?? ((callback: () => void, delayMs: number) => globalThis.setInterval(callback, delayMs))
        timer = schedule(poll, pollIntervalMs)
      }
      return () => {
        if (disposed) return
        disposed = true
        for (const release of releases) release()
        if (timer !== undefined) clear(timer)
        controller.ledger.clear()
      }
    },
  }
}
