/** Controller behind the agy panel: reads the host projection face, folds it, and owns stop feedback. */
import type { Language } from '../preset-contract.ts'
import { agyStringsFor } from './strings.ts'
import {
  createSettlementCache, reduceAgyStatus,
  type AgyCatalogRow, type AgyHistoryWindow, type AgySettlement, type AgySettlementCache, type AgyStatusRow,
} from './agy-status.ts'

/** Fallback when the presets `list` reply has no `agyBackgroundTimeoutMs` field yet (T7a). */
export const DEFAULT_AGY_BACKGROUND_TIMEOUT_MS = 3_600_000
/** Field T7a adds to the presets `list` reply; T6 maps it onto `AgyClient.backgroundTimeoutMs`. */
export const AGY_LIST_TIMEOUT_FIELD = 'agyBackgroundTimeoutMs'

/** One parent-history page: settlement notices plus the window facts from the same read. */
export interface AgySettlementPage {
  readonly settlements: readonly AgySettlement[]
  /** Host `SessionPage.hasMore`: older records are outside the loaded window. */
  readonly hasMore: boolean
  /** Minimum `record.event.time` over all loaded records, or null when the page is empty. */
  readonly earliestTime: number | null
}

export interface AgySnapshot {
  status: 'idle' | 'loading' | 'ready' | 'error'
  rows: readonly AgyStatusRow[]
  language: Language
  /** Session that owns rows/historyWindow; kept with the rows during a session switch. */
  sessionId?: string
  /** Last successful page window for sessionId, retained when a later page read fails. */
  historyWindow?: AgyHistoryWindow
  /** Time used by the last row reduction; rendering must not recompute unknown/timeout facts. */
  observedAt: number
  /** Visible result of the last stop attempt; failures are never silent. */
  notice?: string
  error?: string
  busy: Readonly<Record<string, boolean>>
  /** Timeout actually handed to reduceAgyStatus on the last published load. */
  backgroundTimeoutMs: number
  /** Expansion keys are `${sessionId}\0${rowId}`; T6 reads them through isExpanded. */
  expanded: Readonly<Record<string, boolean>>
}

/** The narrow host face the panel needs; index.ts adapts ctx onto it. */
export interface AgyClient {
  /** Main-view Session id: the row retained under the `mainView` source. */
  currentSessionId(): string | undefined
  /** External catalog rows in that Session's projection. */
  catalog(sessionId: string): readonly AgyCatalogRow[]
  /** Durable `subagent-settled` notices only; used when `page` is not supplied. */
  settlements(sessionId: string): Promise<readonly AgySettlement[]>
  /** Enriched single page read; when present it replaces `settlements` for one RPC per poll. */
  page?(sessionId: string): Promise<AgySettlementPage>
  /** `list` reply's `agyBackgroundTimeoutMs` (T7a); absent until T6 wires it. */
  backgroundTimeoutMs?(): number | undefined
  /** Re-read the Host-authoritative projections. */
  refresh(sessionId: string): Promise<void>
  /** The Remote stop path; failures come back as a visible message. */
  interrupt(id: string): Promise<{ ok: boolean; error?: string }>
  /** Incremental projection/list changes. */
  subscribe(listener: () => void): () => void
}

const POLL_MS = 3_000

const expansionKey = (sessionId: string, rowId: string): string => `${sessionId}\u0000${rowId}`

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** One instance per plugin activation; React mount/unmount only starts and stops polling. */
export class AgyController {
  private snapshot: AgySnapshot
  private readonly listeners = new Set<() => void>()
  private readonly cache: AgySettlementCache = createSettlementCache()
  private readonly expanded = new Set<string>()
  private disposed = false
  private active = false
  private loading?: Promise<void>
  private loadingSessionId?: string
  private lastCatalogKey?: string
  private lastLoadedSessionId?: string
  private readonly historyWindows = new Map<string, AgyHistoryWindow>()
  private poll?: ReturnType<typeof setInterval>
  private unsubscribe?: () => void
  private readonly client: AgyClient

  constructor(client: AgyClient, language: Language = 'zh') {
    this.client = client
    this.snapshot = {
      status: 'idle', rows: [], language, sessionId: undefined, historyWindow: undefined, observedAt: 0, busy: {},
      backgroundTimeoutMs: DEFAULT_AGY_BACKGROUND_TIMEOUT_MS, expanded: {},
    }
  }
  setLanguage = (language: Language): void => {
    if (this.snapshot.language !== language) this.publish({ language })
  }
  getSnapshot = (): AgySnapshot => this.snapshot
  subscribe = (listener: () => void): (() => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener) } }
  private publish(patch: Partial<AgySnapshot>): void {
    if (this.disposed) return
    this.snapshot = { ...this.snapshot, ...patch }
    for (const listener of this.listeners) listener()
  }

  /** Expansion is per (sessionId, row.id): the same id in another session stays collapsed. */
  isExpanded = (sessionId: string, rowId: string): boolean => this.expanded.has(expansionKey(sessionId, rowId))
  toggleExpanded = (sessionId: string, rowId: string): void => {
    const key = expansionKey(sessionId, rowId)
    if (this.expanded.has(key)) this.expanded.delete(key)
    else this.expanded.add(key)
    const expanded: Record<string, boolean> = {}
    for (const item of this.expanded) expanded[item] = true
    this.publish({ expanded })
  }
  /** Settlement body already loaded for a row; expanding never issues a second RPC. */
  settlementBody = (sessionId: string, rowId: string): readonly string[] =>
    this.cache.list(sessionId).find(settlement => settlement.senderSessionId === rowId)?.body ?? []

  private stillCurrent(sessionId: string | undefined): boolean {
    return !this.disposed && sessionId !== undefined && sessionId === this.client.currentSessionId()
  }
  private backgroundTimeout(): number {
    const supplied = this.client.backgroundTimeoutMs?.()
    return typeof supplied === 'number' && Number.isFinite(supplied) && supplied > 0 ? supplied : DEFAULT_AGY_BACKGROUND_TIMEOUT_MS
  }
  /** P2-9: once every visible row is terminal and the catalog did not move, no re-page is needed. */
  private canSkipPage(sessionId: string, catalogKey: string): boolean {
    if (sessionId === '' || this.snapshot.sessionId !== sessionId) return false
    if (this.lastLoadedSessionId !== sessionId || this.lastCatalogKey === undefined || this.lastCatalogKey !== catalogKey) return false
    return this.snapshot.status === 'ready'
      && this.snapshot.rows.every(row => row.outcome !== 'running' && row.outcome !== 'unknown')
  }

  /** Mount: one full refresh, then incremental + short polling fallback. */
  open(): void {
    if (this.disposed || this.active) return
    this.active = true
    this.unsubscribe = this.client.subscribe(() => { void this.load(false) })
    this.poll = setInterval(() => { void this.load(false) }, POLL_MS)
    void this.load(true)
  }
  /** Unmount: keep the controller (and any in-flight stop) but stop background reads. */
  close(): void {
    this.active = false
    if (this.poll !== undefined) { clearInterval(this.poll); this.poll = undefined }
    if (this.unsubscribe !== undefined) { this.unsubscribe(); this.unsubscribe = undefined }
  }
  dispose(): void {
    this.close()
    this.disposed = true
    this.listeners.clear()
  }
  refresh(): void { void this.load(true) }

  load(withRefresh: boolean): Promise<void> {
    const sessionId = this.client.currentSessionId()
    // A load from a previous session may be in flight; never let it block the new one.
    if (this.loading !== undefined && this.loadingSessionId === sessionId) return this.loading
    const switched = this.snapshot.sessionId !== sessionId
    if (sessionId === undefined || switched) {
      this.lastLoadedSessionId = undefined
      this.lastCatalogKey = undefined
      if (this.snapshot.notice !== undefined || this.snapshot.error !== undefined) {
        this.publish({ notice: undefined, error: undefined })
      }
    }
    if (sessionId === undefined) {
      this.publish({ status: 'ready', rows: [], sessionId: undefined, historyWindow: undefined, observedAt: Date.now(), error: undefined, notice: undefined })
      return Promise.resolve()
    }
    if (withRefresh) this.publish({ status: 'loading' })
    this.loadingSessionId = sessionId
    const run = (async () => {
      try {
        if (withRefresh) await this.client.refresh(sessionId)
        if (!this.stillCurrent(sessionId)) return
        const catalog = this.client.catalog(sessionId)
        const catalogKey = catalog.map(row => `${row.id}:${row.createdAt}`).join('|')
        const skipPage = this.canSkipPage(sessionId, catalogKey)
        const timeoutMs = this.backgroundTimeout()
        let error: string | undefined
        let historyWindow = this.historyWindows.get(sessionId) ?? { truncated: false, earliestTime: null }
        if (!skipPage) {
          try {
            if (this.client.page !== undefined) {
              const page = await this.client.page(sessionId)
              if (!this.stillCurrent(sessionId)) return
              for (const settlement of page.settlements) this.cache.see(sessionId, settlement)
              historyWindow = { truncated: page.hasMore === true, earliestTime: page.earliestTime }
            } else {
              const found = await this.client.settlements(sessionId)
              if (!this.stillCurrent(sessionId)) return
              for (const settlement of found) this.cache.see(sessionId, settlement)
            }
            this.historyWindows.set(sessionId, historyWindow)
          } catch (cause) { error = agyStringsFor(this.snapshot.language).settlementFailed(messageOf(cause)) }
        }
        if (!this.stillCurrent(sessionId)) return
        // `see` de-duplicates by senderSessionId (latest wins); the cache keeps
        // settlements from earlier pages so a terminal row cannot regress (R7).
        const settlements = this.cache.list(sessionId)
        const observedAt = Date.now()
        const rows = reduceAgyStatus(catalog, settlements, observedAt, timeoutMs, historyWindow)
        this.lastCatalogKey = catalogKey
        this.lastLoadedSessionId = sessionId
        this.publish({ status: 'ready', rows, sessionId, historyWindow, observedAt, error, backgroundTimeoutMs: timeoutMs })
      } catch (cause) {
        if (!this.stillCurrent(sessionId)) return
        this.publish({ status: 'error', error: messageOf(cause) })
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

  /** Remote interrupt with explicit success/failure text; never a silent no-op. */
  async stop(id: string): Promise<void> {
    if (this.snapshot.busy[id]) return
    const sessionId = this.client.currentSessionId()
    const t = agyStringsFor(this.snapshot.language)
    this.publish({ busy: { ...this.snapshot.busy, [id]: true }, notice: undefined })
    try {
      const result = await this.client.interrupt(id)
      // The user may have switched Sessions while the Remote call was in flight.
      if (!this.stillCurrent(sessionId)) return
      if (result.ok) {
        this.publish({ notice: t.stopAccepted(id) })
        await this.load(true)
      } else this.publish({ notice: t.stopFailed(id, result.error ?? '') })
    } catch (cause) {
      if (this.stillCurrent(sessionId)) this.publish({ notice: t.stopFailed(id, messageOf(cause)) })
    } finally {
      const busy = { ...this.snapshot.busy }
      delete busy[id]
      if (this.stillCurrent(sessionId)) this.publish({ busy })
      else this.snapshot = { ...this.snapshot, busy } // drop stale busy without notifying the new Session
    }
  }
}
