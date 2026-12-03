/** Controller for the compact subagent dock: live session facts plus bounded settlement history. */
import type { SubagentCatalogEntry } from '@deepseek-ai/dsh-subagent/client'
import type { Language } from '../preset-contract.ts'
import { normalizeWidgetMaxRows } from '../preset-contract.ts'
import { AGY_STALE_GRACE_MS, type AgySettlement } from './agy-status.ts'
import type { AgySettlementPage } from './agy-state.ts'
import {
  SUBAGENT_WIDGET_ENDED_LINGER_MS,
  SUBAGENT_WIDGET_MAX_ROWS,
  reduceSubagentWidget,
  type SubagentSessionFact,
  type SubagentWidgetRow,
} from './subagent-widget-status.ts'

/** A child's own projections, read without opening its conversation. */
export interface SubagentWidgetProjection {
  /** Display label from the Host model catalog, or the raw model id as a fallback. */
  readonly model?: string
  readonly effort?: string
  readonly turns?: number
  readonly steps?: number
}

export interface SubagentWidgetClient {
  catalog(sessionId: string): readonly SubagentCatalogEntry[]
  session(sessionId: string): SubagentSessionFact | undefined
  /** One non-activating projection read of a direct child; failures stay best-effort. */
  projections(sessionId: string): Promise<SubagentWidgetProjection>
  page(sessionId: string): Promise<AgySettlementPage>
  refresh(sessionId: string): Promise<void>
  backgroundTimeoutMs(): number | undefined
  /** In-flight agy runs for one parent Session; undefined = host did not report it. */
  activeExternalRuns(sessionId: string): number | undefined
  subscribe(listener: () => void): () => void
}

export interface SubagentWidgetSnapshot {
  readonly sessionId?: string
  readonly rows: readonly SubagentWidgetRow[]
  readonly hiddenCount: number
  readonly totalCount: number
  readonly runningCount: number
  readonly language: Language
  readonly observedAt: number
  readonly error?: string
}

const TICK_MS = 1_000
const EVENT_DEBOUNCE_MS = 250
const PAGE_MIN_INTERVAL_MS = 3_000
/** A running child's model/turn/step figures refresh at this cadence, not per tick. */
const PROJECTION_POLL_MS = 4_000

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** Spread only the fields a projection read actually returned. */
function definedOnly(projection: SubagentWidgetProjection): Partial<SubagentSessionFact> {
  const patch: { model?: string; effort?: string; turns?: number; steps?: number } = {}
  if (projection.model !== undefined) patch.model = projection.model
  if (projection.effort !== undefined) patch.effort = projection.effort
  if (projection.turns !== undefined) patch.turns = projection.turns
  if (projection.steps !== undefined) patch.steps = projection.steps
  return patch
}

function catalogKey(catalog: readonly SubagentCatalogEntry[]): string {
  return catalog.map(row => `${row.id}:${row.createdAt}:${row.mode}`).join('|')
}

/** Compare the fields that affect rendering, not the ticking `observedAt`. */
function sameRows(left: readonly SubagentWidgetRow[], right: readonly SubagentWidgetRow[]): boolean {
  if (left.length !== right.length) return false
  for (let index = 0; index < left.length; index += 1) {
    const a = left[index]
    const b = right[index]
    if (a.id !== b.id || a.status !== b.status || a.title !== b.title
      || a.detail !== b.detail || a.createdAt !== b.createdAt || a.evidenceAt !== b.evidenceAt
      || a.model !== b.model || a.effort !== b.effort || a.turns !== b.turns || a.steps !== b.steps) return false
  }
  return true
}

export class SubagentWidgetController {
  private snapshot: SubagentWidgetSnapshot
  private readonly listeners = new Set<() => void>()
  private readonly settlements = new Map<string, AgySettlement>()
  /** Latest child projection per row; the session list itself carries no stats. */
  private readonly projections = new Map<string, SubagentWidgetProjection>()
  private readonly projectionReadAt = new Map<string, number>()
  private readonly projectionFinal = new Set<string>()
  /** Children this dock saw running; only their stop edge is admissible evidence. */
  private readonly seenRunning = new Set<string>()
  private readonly projectionPending = new Set<string>()
  private readonly client: SubagentWidgetClient
  /** Clock seam: tests drive throttling and expiry without waiting in real time. */
  private readonly now: () => number
  private sessionId?: string
  private active = false
  private disposed = false
  private loading?: Promise<void>
  private loadingSessionId?: string
  private pendingEvent?: ReturnType<typeof setTimeout>
  private tick?: ReturnType<typeof setInterval>
  private unsubscribe?: () => void
  private lastCatalog?: readonly SubagentCatalogEntry[]
  private lastSessions: Readonly<Record<string, SubagentSessionFact | undefined>> = {}
  private lastCatalogKey?: string
  private pageLoadedSession?: string
  private lastParentUpdatedAt?: number
  private lastPageAttemptAt = 0
  /** Configured visible-row cap; the settings page can change it live. */
  private maxRows = SUBAGENT_WIDGET_MAX_ROWS
  /** Latched first "host reports zero external runs" observation; cleared when runs reappear. */
  private externalIdleHint?: number
  /** A parent update asked for a page read that the throttle deferred. */
  private pendingSoftPage = false
  /**
   * When this controller first saw a child stop running. The Host's session-list
   * `updatedAt` is not a stop signal (it tracks prompt activity, and catalog rows
   * can report `0`), so the proof window is anchored to our own observation.
   */
  private readonly stoppedAt = new Map<string, number>()

  constructor(client: SubagentWidgetClient, language: Language = 'zh', now: () => number = () => Date.now()) {
    this.client = client
    this.now = now
    this.snapshot = { rows: [], hiddenCount: 0, totalCount: 0, runningCount: 0, language, observedAt: 0 }
  }

  getSnapshot = (): SubagentWidgetSnapshot => this.snapshot
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  setLanguage = (language: Language): void => {
    if (this.snapshot.language !== language) this.publish({ language })
  }

  /** Apply the configured row cap; a live change re-renders the open dock at once. */
  setMaxRows = (rows: unknown): void => {
    const next = normalizeWidgetMaxRows(rows)
    if (next === this.maxRows) return
    this.maxRows = next
    if (this.lastCatalog === undefined) return
    this.reduce(this.now())
    this.hydrate()
  }

  private publish(patch: Partial<SubagentWidgetSnapshot>): void {
    if (this.disposed) return
    this.snapshot = { ...this.snapshot, ...patch }
    for (const listener of this.listeners) listener()
  }

  setSession(sessionId: string | undefined): void {
    if (sessionId === this.sessionId) return
    this.sessionId = sessionId
    this.settlements.clear()
    this.stoppedAt.clear()
    this.projections.clear()
    this.projectionReadAt.clear()
    this.projectionFinal.clear()
    this.projectionPending.clear()
    this.seenRunning.clear()
    this.lastCatalog = undefined
    this.lastSessions = {}
    this.lastCatalogKey = undefined
    this.pageLoadedSession = undefined
    this.lastParentUpdatedAt = undefined
    this.lastPageAttemptAt = 0
    this.pendingSoftPage = false
    this.externalIdleHint = undefined
    this.publish({ sessionId, rows: [], hiddenCount: 0, totalCount: 0, runningCount: 0, observedAt: this.now(), error: undefined })
    if (this.active) void this.load(true)
  }

  open(): void {
    if (this.disposed || this.active) return
    this.active = true
    this.unsubscribe = this.client.subscribe(() => this.scheduleLoad())
    this.tick = setInterval(() => this.repaint(), TICK_MS)
    void this.load(true)
  }

  close(): void {
    this.active = false
    this.unsubscribe?.()
    this.unsubscribe = undefined
    if (this.tick !== undefined) { clearInterval(this.tick); this.tick = undefined }
    if (this.pendingEvent !== undefined) { clearTimeout(this.pendingEvent); this.pendingEvent = undefined }
  }

  dispose(): void {
    this.close()
    this.disposed = true
    this.listeners.clear()
  }

  private scheduleLoad(): void {
    if (!this.active || this.pendingEvent !== undefined) return
    this.pendingEvent = setTimeout(() => {
      this.pendingEvent = undefined
      void this.load(false)
    }, EVENT_DEBOUNCE_MS)
  }

  private factsOf(catalog: readonly SubagentCatalogEntry[]): Readonly<Record<string, SubagentSessionFact | undefined>> {
    const facts: Record<string, SubagentSessionFact | undefined> = {}
    for (const row of catalog) {
      const base = this.client.session(row.id)
      const projection = this.projections.get(row.id)
      if (base === undefined) { facts[row.id] = undefined; continue }
      facts[row.id] = projection === undefined ? base : { ...base, ...definedOnly(projection) }
    }
    return facts
  }

  private timeoutMs(): number {
    const supplied = this.client.backgroundTimeoutMs()
    return typeof supplied === 'number' && Number.isFinite(supplied) && supplied > 0 ? supplied : Number.POSITIVE_INFINITY
  }

  /**
   * Whether the host still shows in-flight agy runs for this Session. The hint
   * is optional and untrusted: a missing method, an unknown Session, or a junk
   * value all mean "unknown", never "running" or "idle".
   */
  private externalRunning(sessionId: string | undefined): boolean | undefined {
    if (sessionId === undefined) return undefined
    const supplied = this.client.activeExternalRuns?.(sessionId)
    return typeof supplied === 'number' && Number.isFinite(supplied) && supplied >= 0 ? supplied > 0 : undefined
  }

  /**
   * Latches the FIRST "this Session reports zero in-flight external runs"
   * observation so the retired row's expiry cannot be pushed away by later
   * re-reduces; any other answer clears the latch.
   */
  private externalIdleAt(): number | undefined {
    const live = this.externalRunning(this.sessionId)
    if (live === false) return this.externalIdleHint ??= this.now()
    this.externalIdleHint = undefined
    return undefined
  }

  private reduce(now: number): void {
    const catalog = this.lastCatalog ?? []
    const reduced = reduceSubagentWidget(catalog, this.lastSessions, [...this.settlements.values()], now, this.timeoutMs(), this.stoppedAt, this.maxRows, this.externalIdleAt())
    const next: SubagentWidgetSnapshot = {
      ...this.snapshot,
      rows: reduced.rows,
      hiddenCount: reduced.hiddenCount,
      totalCount: reduced.totalCount,
      runningCount: reduced.runningCount,
      observedAt: now,
    }
    // A running row's elapsed clock moves every second, so it re-publishes on the
    // tick even when nothing else changed. Settled rows stay silent: their clock
    // is frozen, and an idle dock must not re-render per second.
    if (sameRows(this.snapshot.rows, next.rows)) {
      if (next.rows.some(row => row.status === 'running')) { this.publish({ observedAt: now }); return }
      this.snapshot = next
      return
    }
    this.publish(next)
  }

  /**
   * Record the stop edge of a child this dock actually watched run. First sight
   * of an already-idle child is NOT a stop: that would stamp a fresh timestamp
   * on hours-old history and keep resurrecting `unknown` rows on every mount.
   */
  private trackStops(catalog: readonly SubagentCatalogEntry[], facts: Readonly<Record<string, SubagentSessionFact | undefined>>): void {
    const now = this.now()
    for (const row of catalog) {
      const fact = facts[row.id]
      if (fact === undefined) continue
      if (fact.running === true) {
        this.seenRunning.add(row.id)
        this.stoppedAt.delete(row.id)
      } else if (this.seenRunning.has(row.id) && !this.stoppedAt.has(row.id)) {
        this.stoppedAt.set(row.id, now)
        // The last live read trails the stop by seconds; ask once more so the
        // ended card freezes final turn/step totals instead of a running snapshot.
        this.projectionFinal.delete(row.id)
      }
    }
  }

  /**
   * A local child that stopped running without a settlement yet: only the history
   * page can prove it ended. The Host neither bumps the parent's `updatedAt` when
   * a settlement notice lands nor reports a trustworthy child `updatedAt`, so the
   * window runs from the stop this controller observed. It ends with the row
   * itself: once the linger is over there is nothing left to label.
   */
  private proofPending(
    catalog: readonly SubagentCatalogEntry[] | undefined = this.lastCatalog,
    facts: Readonly<Record<string, SubagentSessionFact | undefined>> = this.lastSessions,
  ): boolean {
    if (catalog === undefined) return false
    const now = this.now()
    for (const row of catalog) {
      const fact = facts[row.id]
      if (fact === undefined || fact.running === true) continue
      if (this.settlements.has(row.id)) continue
      const stoppedAt = this.stoppedAt.get(row.id)
      if (stoppedAt !== undefined && now < stoppedAt + SUBAGENT_WIDGET_ENDED_LINGER_MS) return true
    }
    return false
  }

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
  private externalProofPending(catalog: readonly SubagentCatalogEntry[] | undefined = this.lastCatalog): boolean {
    if (catalog === undefined) return false
    // This Session reports zero in-flight agy runs: there is nothing left to
    // prove, so stop spending the throttled RPC — the reducer retires the row.
    if (this.externalRunning(this.sessionId) === false) return false
    const deadline = this.timeoutMs()
    const now = this.now()
    for (const row of catalog) {
      if (row.mode !== 'external' || this.settlements.has(row.id)) continue
      if (now <= row.createdAt + deadline + AGY_STALE_GRACE_MS) return true
    }
    return false
  }

  /**
   * Read the child's own projections (model selection and whole-log turn/step
   * counts) without opening its conversation. The session list carries neither,
   * so a running child is re-read at {@link PROJECTION_POLL_MS} and a stopped one
   * exactly once, to freeze its final totals.
   */
  private hydrate(): void {
    // `load()` runs before the dock mounts in tests, so hydration keys off the
    // session and the controller's own disposal, not the mount flag.
    if (this.disposed || this.sessionId === undefined) return
    const catalog = this.lastCatalog
    if (catalog === undefined) return
    const now = this.now()
    const visible = new Set(this.snapshot.rows.map(row => row.id))
    const wanted = catalog.filter(row => {
      if (row.mode === 'external' || !visible.has(row.id)) return false
      const fact = this.lastSessions[row.id]
      if (fact === undefined || this.projectionPending.has(row.id)) return false
      if (fact.running === true) {
        const readAt = this.projectionReadAt.get(row.id)
        return readAt === undefined || now - readAt >= PROJECTION_POLL_MS
      }
      return !this.projectionFinal.has(row.id)
    })
    if (wanted.length === 0) return
    for (const row of wanted) this.projectionPending.add(row.id)
    void Promise.all(wanted.map(async row => {
      // A read failure is not fatal: the row keeps whatever it last showed.
      const value = await Promise.resolve()
        .then(() => this.client.projections(row.id))
        .catch(() => undefined)
      if (this.disposed) return
      this.projectionPending.delete(row.id)
      this.projectionReadAt.set(row.id, this.now())
      if (value === undefined) return
      this.projections.set(row.id, value)
      if (this.lastSessions[row.id]?.running !== true) this.projectionFinal.add(row.id)
    })).then(() => {
      if (this.disposed || this.lastCatalog === undefined) return
      this.lastSessions = this.factsOf(this.lastCatalog)
      this.reduce(this.now())
    })
  }

  private repaint(): void {
    if (!this.active) return
    const now = this.now()
    // Age the rows first: a settled row's short linger must end on time even when
    // this tick also owes the history page a read.
    if (this.sessionId !== undefined && this.lastCatalog !== undefined && this.snapshot.rows.length > 0) {
      this.reduce(now)
      this.hydrate()
    }
    if (now - this.lastPageAttemptAt >= PAGE_MIN_INTERVAL_MS
      && (this.pendingSoftPage || this.proofPending() || this.externalProofPending())) {
      void this.load(false)
    }
  }

  load(withRefresh: boolean): Promise<void> {
    const sessionId = this.sessionId
    if (this.disposed || sessionId === undefined) return Promise.resolve()
    if (this.loading !== undefined && this.loadingSessionId === sessionId) return this.loading
    this.loadingSessionId = sessionId
    const run = (async () => {
      try {
        if (withRefresh) await this.client.refresh(sessionId)
        if (this.disposed || sessionId !== this.sessionId) return
        const catalog = this.client.catalog(sessionId)
        const facts = this.factsOf(catalog)
        const nextCatalogKey = catalogKey(catalog)
        const parentUpdatedAt = this.client.session(sessionId)?.updatedAt
        const now = this.now()
        // A parent-session update means a settlement notice may have landed; the
        // read is throttled because streaming updates would otherwise paginate
        // continuously. Remember the debt so the tick retries once the window
        // opens instead of dropping the signal.
        if (parentUpdatedAt !== this.lastParentUpdatedAt) this.pendingSoftPage = true
        this.trackStops(catalog, facts)
        const shouldPage = this.pageLoadedSession !== sessionId
          || this.lastCatalogKey !== nextCatalogKey
          || (this.pendingSoftPage || this.proofPending(catalog, facts) || this.externalProofPending(catalog)) && now - this.lastPageAttemptAt >= PAGE_MIN_INTERVAL_MS
        let error = this.snapshot.error
        if (shouldPage) {
          try {
            const page = await this.client.page(sessionId)
            if (this.disposed || sessionId !== this.sessionId) return
            for (const settlement of page.settlements) {
              const previous = this.settlements.get(settlement.senderSessionId)
              const previousAt = previous?.settledAt ?? Number.NEGATIVE_INFINITY
              const nextAt = settlement.settledAt ?? Number.NEGATIVE_INFINITY
              if (previous === undefined || nextAt >= previousAt) this.settlements.set(settlement.senderSessionId, settlement)
            }
            this.pageLoadedSession = sessionId
            this.lastPageAttemptAt = this.now()
            this.pendingSoftPage = false
            error = undefined
          } catch (cause) {
            // A failed attempt still spends the throttle window: the stop-proof
            // retry would otherwise hammer a failing RPC once per tick.
            this.lastPageAttemptAt = this.now()
            error = messageOf(cause)
          }
        }
        if (this.disposed || sessionId !== this.sessionId) return
        this.lastCatalog = catalog
        this.lastSessions = facts
        this.lastCatalogKey = nextCatalogKey
        // Only a successful page read clears the debt; the update marker is
        // recorded for comparison, never as proof the notice was read.
        this.lastParentUpdatedAt = parentUpdatedAt
        this.publish({ sessionId, error, observedAt: this.now() })
        this.reduce(this.now())
        this.hydrate()
      } catch (cause) {
        if (!this.disposed && sessionId === this.sessionId) this.publish({ error: messageOf(cause) })
      }
    })()
    this.loading = run
    return run.finally(() => {
      if (this.loading === run) {
        this.loading = undefined
        this.loadingSessionId = undefined
      }
    })
  }
}
