/** Pure row reduction for the compact current-session subagent widget. */
import type { SubagentCatalogEntry } from '@deepseek-ai/dsh-subagent/client'
import { SUBAGENT_WIDGET_MAX_ROWS_DEFAULT } from '../preset-contract.ts'
import { AGY_STALE_GRACE_MS, type AgySettlement } from './agy-status.ts'

export type SubagentWidgetStatus = 'running' | 'ended' | 'unknown'

/** Only the session-list facts the widget consumes; cold sessions may be absent. */
export interface SubagentSessionFact {
  readonly running: boolean
  readonly updatedAt: number
  /** Display label resolved from the Host model catalog, when a projection reports it. */
  readonly model?: string
  /** Display label of the effort that selection carries, when the model advertises one. */
  readonly effort?: string
  /** Whole-log closed turns; absent until a projection read lands. */
  readonly turns?: number
  /** Whole-log closed steps (model rounds); absent until a projection read lands. */
  readonly steps?: number
}

export interface SubagentWidgetRow {
  readonly id: string
  readonly title: string
  readonly detail?: string
  /** Model label the child actually ran on, when the Host reports it. */
  readonly model?: string
  /** Effort label beside the model; omitted when the route has no reasoning knob. */
  readonly effort?: string
  readonly turns?: number
  readonly steps?: number
  readonly mode: SubagentCatalogEntry['mode']
  readonly status: SubagentWidgetStatus
  readonly createdAt: number
  /** End time for settled rows; last evidence time for unknown rows. */
  readonly evidenceAt: number
  /** Running rows never expire; a settled row lingers only a few seconds. */
  readonly expiresAt?: number
}

export interface SubagentWidgetReduction {
  readonly rows: readonly SubagentWidgetRow[]
  readonly hiddenCount: number
  readonly totalCount: number
  readonly runningCount: number
}

/** Default cap; the dock passes the configured value (clamped by the caller). */
export const SUBAGENT_WIDGET_MAX_ROWS = SUBAGENT_WIDGET_MAX_ROWS_DEFAULT
/**
 * How long a row that is no longer running stays visible after its evidence.
 * The dock answers "what is running right now", so a finished child is shown
 * just long enough to register ("it ended"), then it leaves the composer alone.
 */
export const SUBAGENT_WIDGET_ENDED_LINGER_MS = 5_000

function finiteTime(value: number | undefined): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

/**
 * Fold direct children, session status and durable settlement notices.
 *
 * `running=false` is deliberately not a settlement signal: a continuable child
 * can be idle between turns. Only a notice at least as new as the child's last
 * session update proves it ended. External rows have no local Session, so the
 * caller's background deadline provides their only stale inference.
 */
export function reduceSubagentWidget(
  catalog: readonly SubagentCatalogEntry[],
  sessions: Readonly<Record<string, SubagentSessionFact | undefined>>,
  settlements: readonly AgySettlement[],
  now: number,
  backgroundTimeoutMs: number = Number.POSITIVE_INFINITY,
  /** When the caller first saw each child stop; the Host's `updatedAt` is not a stop clock. */
  stoppedAt: ReadonlyMap<string, number> = new Map(),
  /** Visible rows before the `+N` overflow line; configured, default 3. */
  maxRows: number = SUBAGENT_WIDGET_MAX_ROWS,
  /**
   * When the host process first reported zero in-flight external runs.
   * `undefined` = the host has not confirmed idle (older server, or runs are
   * alive), so an unproven external row keeps the background-deadline logic;
   * a timestamp proves the run ended by then, so the row becomes `unknown`
   * with that moment as its evidence instead of waiting out the deadline.
   */
  externalIdleAt: number | undefined = undefined,
): SubagentWidgetReduction {
  const byId = new Map<string, SubagentCatalogEntry>()
  for (const row of catalog) {
    if (typeof row.id !== 'string' || row.id === '') continue
    if (finiteTime(row.createdAt) === undefined) continue
    const previous = byId.get(row.id)
    if (previous === undefined || row.createdAt >= previous.createdAt) byId.set(row.id, row)
  }

  const settledById = new Map<string, AgySettlement>()
  for (const settlement of settlements) {
    if (typeof settlement?.senderSessionId !== 'string' || settlement.senderSessionId === '') continue
    const previous = settledById.get(settlement.senderSessionId)
    const previousAt = finiteTime(previous?.settledAt) ?? Number.NEGATIVE_INFINITY
    const nextAt = finiteTime(settlement.settledAt) ?? Number.NEGATIVE_INFINITY
    if (previous === undefined || nextAt >= previousAt) settledById.set(settlement.senderSessionId, settlement)
  }

  const visible: SubagentWidgetRow[] = []
  for (const row of byId.values()) {
    const settlement = settledById.get(row.id)
    const fact = sessions[row.id]
    const settledAt = finiteTime(settlement?.settledAt) ?? row.createdAt
    let status: SubagentWidgetStatus
    let evidenceAt: number

    if (row.mode === 'external') {
      if (settlement !== undefined) {
        status = 'ended'
        evidenceAt = settledAt
      } else if (externalIdleAt !== undefined) {
        // The host process confirmed no external run is alive: the settlement
        // notice either slid out of the page window or was never delivered,
        // and waiting out the background deadline would keep a finished run
        // at "running" for up to an hour. Retire it as evidence-backed unknown,
        // anchored to the FIRST idle observation so later re-reduces cannot
        // push the expiry away.
        status = 'unknown'
        evidenceAt = externalIdleAt
      } else {
        const staleAt = row.createdAt + backgroundTimeoutMs + AGY_STALE_GRACE_MS
        if (now > staleAt) {
          status = 'unknown'
          evidenceAt = staleAt
        } else {
          status = 'running'
          evidenceAt = row.createdAt
        }
      }
    } else if (fact?.running === true) {
      status = 'running'
      evidenceAt = finiteTime(fact.updatedAt) ?? row.createdAt
    } else if (settlement !== undefined && (finiteTime(fact?.updatedAt) ?? 0) <= settledAt) {
      // A notice at least as new as the child's last update proves the end;
      // equality is deliberately "ended" (one clock, host event times).
      status = 'ended'
      evidenceAt = settledAt
    } else {
      status = 'unknown'
      // Evidence only — never `createdAt`: a projected child can report
      // `updatedAt: 0`, and trusting creation time would resurrect every old
      // child as a fresh "unknown" row on every mount. The caller's own stop
      // observation is the other admissible source.
      evidenceAt = Math.max(finiteTime(fact?.updatedAt) ?? 0, stoppedAt.get(row.id) ?? 0)
      if (evidenceAt === 0) continue
    }

    const expiresAt = status === 'running' ? undefined : evidenceAt + SUBAGENT_WIDGET_ENDED_LINGER_MS
    if (expiresAt !== undefined && now >= expiresAt) continue
    const title = ('name' in row ? row.name : undefined) || row.label || row.id
    // A settlement summary describes the ENDED run only; a resumed child must
    // not show its previous round's result as live detail. Local children carry
    // the host's fixed "… finished and will do no further work …" sentence in that
    // slot, which is boilerplate in whichever language the UI is not, so only an
    // external (agy) task keeps its notice text as the second line.
    const summary = row.mode === 'external' ? settlement?.summary : undefined
    const detail = status === 'ended'
      ? summary ?? (row.label !== undefined && row.label !== title ? row.label : undefined)
      : row.label !== undefined && row.label !== title ? row.label : undefined
    visible.push({
      id: row.id, title, detail, mode: row.mode, status, createdAt: row.createdAt, evidenceAt, expiresAt,
      ...finiteTime(fact?.turns) === undefined ? {} : { turns: fact?.turns },
      ...finiteTime(fact?.steps) === undefined ? {} : { steps: fact?.steps },
      ...typeof fact?.model === 'string' && fact.model !== '' ? { model: fact.model } : {},
      ...typeof fact?.effort === 'string' && fact.effort !== '' ? { effort: fact.effort } : {},
    })
  }

  const rank = (row: SubagentWidgetRow): number => row.status === 'running' ? 0 : row.status === 'ended' ? 1 : 2
  visible.sort((left, right) => rank(left) - rank(right)
    || right.evidenceAt - left.evidenceAt
    || right.createdAt - left.createdAt
    || left.id.localeCompare(right.id))
  const cap = Number.isSafeInteger(maxRows) && maxRows >= 1 ? maxRows : SUBAGENT_WIDGET_MAX_ROWS
  return {
    rows: visible.slice(0, cap),
    hiddenCount: Math.max(0, visible.length - cap),
    totalCount: visible.length,
    runningCount: visible.filter(row => row.status === 'running').length,
  }
}
