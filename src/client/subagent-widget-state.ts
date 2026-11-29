/** Controller for the compact subagent dock: live session facts plus bounded settlement history. */
import type { SubagentCatalogEntry } from '@deepseek-ai/dsh-subagent/client'
import type { Language } from '../preset-contract.ts'
import type { AgySettlement } from './agy-status.ts'
import type { AgySettlementPage } from './agy-state.ts'
import {
  SUBAGENT_WIDGET_RETENTION_MS,
  reduceSubagentWidget,
  type SubagentSessionFact,
  type SubagentWidgetRow,
} from './subagent-widget-status.ts'

export interface SubagentWidgetClient {
  catalog(sessionId: string): readonly SubagentCatalogEntry[]
  session(sessionId: string): SubagentSessionFact | undefined
  page(sessionId: string): Promise<AgySettlementPage>
  refresh(sessionId: string): Promise<void>
  backgroundTimeoutMs(): number | undefined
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

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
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
      || a.detail !== b.detail || a.createdAt !== b.createdAt || a.evidenceAt !== b.evidenceAt) return false
  }
  return true
}

export class SubagentWidgetController {
  private snapshot: SubagentWidgetSnapshot
  private readonly listeners = new Set<() => void>()
  private readonly settlements = new Map<string, AgySettlement>()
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
    this.lastCatalog = undefined
    this.lastSessions = {}
    this.lastCatalogKey = undefined
    this.pageLoadedSession = undefined
    this.lastParentUpdatedAt = undefined
    this.lastPageAttemptAt = 0
    this.pendingSoftPage = false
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
    for (const row of catalog) facts[row.id] = this.client.session(row.id)
    return facts
  }

  private timeoutMs(): number {
    const supplied = this.client.backgroundTimeoutMs()
    return typeof supplied === 'number' && Number.isFinite(supplied) && supplied > 0 ? supplied : Number.POSITIVE_INFINITY
  }

  private reduce(now: number): void {
    const catalog = this.lastCatalog ?? []
    const reduced = reduceSubagentWidget(catalog, this.lastSessions, [...this.settlements.values()], now, this.timeoutMs(), this.stoppedAt)
    const next: SubagentWidgetSnapshot = {
      ...this.snapshot,
      rows: reduced.rows,
      hiddenCount: reduced.hiddenCount,
      totalCount: reduced.totalCount,
      runningCount: reduced.runningCount,
      observedAt: now,
    }
    // The elapsed column and expiries move every second; only publish when the
    // visible rows actually change, so an idle dock does not re-render per tick.
    if (sameRows(this.snapshot.rows, next.rows)) { this.snapshot = next; return }
    this.publish(next)
  }

  /** Record the stop edge of every local child; a running child clears its window. */
  private trackStops(catalog: readonly SubagentCatalogEntry[], facts: Readonly<Record<string, SubagentSessionFact | undefined>>): void {
    const now = this.now()
    for (const row of catalog) {
      const fact = facts[row.id]
      if (fact === undefined) continue
      if (fact.running === true) this.stoppedAt.delete(row.id)
      else if (!this.stoppedAt.has(row.id)) this.stoppedAt.set(row.id, now)
    }
  }

  /**
   * A local child that stopped running without a settlement yet: only the history
   * page can prove it ended. The Host neither bumps the parent's `updatedAt` when
   * a settlement notice lands nor reports a trustworthy child `updatedAt`, so the
   * window runs from the stop this controller observed; after one retention window
   * an unprovable row stops asking.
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
      if (stoppedAt !== undefined && now < stoppedAt + SUBAGENT_WIDGET_RETENTION_MS) return true
    }
    return false
  }

  private repaint(): void {
    if (!this.active) return
    if (this.now() - this.lastPageAttemptAt >= PAGE_MIN_INTERVAL_MS
      && (this.pendingSoftPage || this.proofPending())) {
      void this.load(false)
      return
    }
    if (this.sessionId === undefined || this.lastCatalog === undefined) return
    // Nothing to age while the dock is empty or every card is running with no
    // expiring evidence: skip the publish entirely.
    if (this.snapshot.rows.length === 0) return
    this.reduce(this.now())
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
          || (this.pendingSoftPage || this.proofPending(catalog, facts)) && now - this.lastPageAttemptAt >= PAGE_MIN_INTERVAL_MS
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
