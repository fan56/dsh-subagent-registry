/**
 * Pure reduction of the host's external subagent catalog plus the parent
 * Session's durable settlement notices into the agy panel's rows.
 *
 * No Remote calls and no host types live here: the client adapter supplies
 * plain rows and parsed notices, so this file is directly unit-testable.
 */

/** The four terminal states plus the live/stale-inference buckets. */
export type AgyOutcome = 'running' | 'completed' | 'failed' | 'cancelled' | 'unknown'

/** One `subagentCatalog` projection row, narrowed to external members. */
export interface AgyCatalogRow {
  readonly id: string
  readonly createdAt: number
  readonly mode: 'external'
  readonly label?: string
  readonly name?: string
}

/** A `subagent-settled` notice attributed to one catalog id. */
export interface AgySettlement {
  readonly senderSessionId: string
  readonly stopReason?: string
  /** Durable event time of the parent notice, when supplied by the history adapter. */
  readonly settledAt?: number
  /** First text block: the host's one-line settlement summary. */
  readonly summary?: string
  /**
   * Text blocks after the summary block, in original order. Includes partial
   * output, the closing-message marker and diagnostic; this module does not
   * try to recognise diagnostic formats.
   */
  readonly body: readonly string[]
}

/** One rendered row; `label` is always a non-empty display name. */
export interface AgyStatusRow {
  readonly id: string
  readonly label: string
  readonly name?: string
  readonly createdAt: number
  readonly outcome: AgyOutcome
}

/** Grace after the caller-supplied background deadline before a silent row becomes "unknown". */
export const AGY_STALE_GRACE_MS = 60_000
/** Keep the panel bounded; the catalog itself is append-only. */
export const AGY_MAX_ROWS = 20

/** History facts needed to distinguish "settled outside the window" from "still running". */
export interface AgyHistoryWindow {
  /** The current page has more (older) messages — the settlement may be outside the window. */
  readonly truncated: boolean
  /** `record.event.time` of the oldest loaded message (Unix ms), or null when none loaded. */
  readonly earliestTime: number | null
}

/**
 * Seen-settlement cache, keyed by (sessionId, senderSessionId). Lives for the
 * page lifetime, so a settlement read once cannot regress to "running" when a
 * later page no longer contains it (R7).
 */
export interface AgySettlementCache {
  /** Remember a settlement; for the same pair the latest one wins. */
  see(sessionId: string, settlement: AgySettlement): void
  /** O(1) lookup for one remembered settlement. */
  get(sessionId: string, senderSessionId: string): AgySettlement | undefined
  /** All remembered settlements for a session, in first-seen key order. */
  list(sessionId: string): readonly AgySettlement[]
  /** Forget one session's entries, or all of them when omitted. */
  clear(sessionId?: string): void
}

/** Create an empty in-memory settlement cache. */
export function createSettlementCache(): AgySettlementCache {
  const bySession = new Map<string, Map<string, AgySettlement>>()
  return {
    see(sessionId, settlement) {
      if (typeof sessionId !== 'string' || typeof settlement?.senderSessionId !== 'string') return
      let bySender = bySession.get(sessionId)
      if (bySender === undefined) { bySender = new Map(); bySession.set(sessionId, bySender) }
      bySender.set(settlement.senderSessionId, settlement)
    },
    get(sessionId, senderSessionId) {
      return bySession.get(sessionId)?.get(senderSessionId)
    },
    list(sessionId) {
      const bySender = bySession.get(sessionId)
      return bySender === undefined ? [] : [...bySender.values()]
    },
    clear(sessionId) {
      if (sessionId === undefined) bySession.clear()
      else bySession.delete(sessionId)
    },
  }
}

/** Same stopReason triad the TUI panel uses (T25/externalStopOutcome). */
export function outcomeOf(stopReason: string | undefined): 'completed' | 'failed' | 'cancelled' {
  if (stopReason === 'completed') return 'completed'
  if (stopReason === 'aborted') return 'cancelled'
  // error / max-tokens / refusal / missing: the run did not complete cleanly.
  return 'failed'
}

/** Read one text block, ignoring non-text content. */
function textOf(block: unknown): string | undefined {
  if (block === null || typeof block !== 'object') return undefined
  const candidate = block as { type?: unknown; text?: unknown }
  return candidate.type === 'text' && typeof candidate.text === 'string' ? candidate.text : undefined
}

/** Collect the text values of the content blocks after the summary block (index 0). */
function bodyAfterSummary(content: unknown): readonly string[] {
  if (!Array.isArray(content)) return []
  const body: string[] = []
  for (let index = 1; index < content.length; index++) {
    const text = textOf(content[index])
    if (text !== undefined) body.push(text)
  }
  return body
}

/**
 * Parse the payload of one `user/message` event. The host's settlement notice
 * is a durable user message whose `source.kind` is `subagent-settled`; only
 * notices carrying a sender id can be reconciled with a catalog row. Its body
 * is every text block after the summary block, kept in original order.
 */
export function parseSettlement(eventData: unknown): AgySettlement | undefined {
  if (eventData === null || typeof eventData !== 'object') return undefined
  const source = (eventData as { source?: unknown }).source
  if (source === null || typeof source !== 'object') return undefined
  const candidate = source as { kind?: unknown; senderSessionId?: unknown; stopReason?: unknown }
  if (candidate.kind !== 'subagent-settled' || typeof candidate.senderSessionId !== 'string' || candidate.senderSessionId === '') return undefined
  const content = (eventData as { content?: unknown }).content
  const summary = Array.isArray(content) ? textOf(content[0]) : undefined
  return {
    senderSessionId: candidate.senderSessionId,
    stopReason: typeof candidate.stopReason === 'string' ? candidate.stopReason : undefined,
    ...summary === undefined ? {} : { summary },
    body: bodyAfterSummary(content),
  }
}

/**
 * Fold catalog discoveries and settlements into at most `AGY_MAX_ROWS` rows.
 * Rows are de-duplicated by id (newest `createdAt` wins), sorted newest first.
 * `settlements` must already include cached settlements seen on earlier pages
 * plus the current page's notices; a settlement always wins over both stale
 * inferences. With no settlement: a truncated page whose oldest message is
 * newer than the row means the notice fell outside the window (unknown);
 * otherwise a row stays "running" until
 * `createdAt + backgroundTimeoutMs + AGY_STALE_GRACE_MS`, then "unknown".
 * `backgroundTimeoutMs` is supplied by the caller (the `list` response's
 * `agyBackgroundTimeoutMs`): no 600_000 default lives here. When omitted the
 * deadline inference is simply disabled rather than guessed.
 */
export function reduceAgyStatus(
  catalog: readonly AgyCatalogRow[],
  settlements: readonly AgySettlement[],
  now: number,
  backgroundTimeoutMs: number = Number.POSITIVE_INFINITY,
  history?: AgyHistoryWindow,
): AgyStatusRow[] {
  const byId = new Map<string, AgyCatalogRow>()
  for (const row of catalog) {
    if (row.mode !== 'external' || typeof row.id !== 'string' || row.id === '') continue
    if (typeof row.createdAt !== 'number' || !Number.isFinite(row.createdAt)) continue
    const previous = byId.get(row.id)
    if (previous === undefined || row.createdAt >= previous.createdAt) byId.set(row.id, row)
  }

  const settledById = new Map<string, AgySettlement>()
  for (const settlement of settlements) {
    if (typeof settlement?.senderSessionId !== 'string') continue
    // notices arrive in log order; the latest one for an id is authoritative.
    settledById.set(settlement.senderSessionId, settlement)
  }

  const rows: AgyStatusRow[] = []
  for (const row of byId.values()) {
    const settlement = settledById.get(row.id)
    let outcome: AgyOutcome
    if (settlement !== undefined) {
      outcome = outcomeOf(settlement.stopReason)
    } else if (history?.truncated === true && history.earliestTime !== null && row.createdAt < history.earliestTime) {
      // First entry already newer than the row: a settlement, if any, is above the window.
      outcome = 'unknown'
    } else if (now > row.createdAt + backgroundTimeoutMs + AGY_STALE_GRACE_MS) {
      outcome = 'unknown'
    } else {
      outcome = 'running'
    }
    rows.push({
      id: row.id,
      label: row.label || row.name || row.id,
      name: row.name,
      createdAt: row.createdAt,
      outcome,
    })
  }
  rows.sort((left, right) => right.createdAt - left.createdAt || left.id.localeCompare(right.id))
  return rows.slice(0, AGY_MAX_ROWS)
}
