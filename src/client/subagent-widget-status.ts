/** Pure row reduction for the compact current-session subagent widget. */
import type { SubagentCatalogEntry } from '@deepseek-ai/dsh-subagent/client'
import { AGY_STALE_GRACE_MS, type AgySettlement } from './agy-status.ts'

export type SubagentWidgetStatus = 'running' | 'ended' | 'unknown'

/** Only the session-list facts the widget consumes; cold sessions may be absent. */
export interface SubagentSessionFact {
  readonly running: boolean
  readonly updatedAt: number
}

export interface SubagentWidgetRow {
  readonly id: string
  readonly title: string
  readonly detail?: string
  readonly mode: SubagentCatalogEntry['mode']
  readonly status: SubagentWidgetStatus
  readonly createdAt: number
  /** End time for settled rows; last evidence time for unknown rows. */
  readonly evidenceAt: number
  /** Running rows never expire; ended/unknown rows disappear after one minute. */
  readonly expiresAt?: number
}

export interface SubagentWidgetReduction {
  readonly rows: readonly SubagentWidgetRow[]
  readonly hiddenCount: number
  readonly totalCount: number
  readonly runningCount: number
}

export const SUBAGENT_WIDGET_MAX_ROWS = 5
export const SUBAGENT_WIDGET_RETENTION_MS = 60_000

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
      // A projected child can report `updatedAt: 0`; without the caller's stop
      // observation such a row would expire before anyone could see it.
      evidenceAt = Math.max(finiteTime(fact?.updatedAt) ?? row.createdAt, stoppedAt.get(row.id) ?? 0)
    }

    // No expiry without evidence: a local child missing from the session list
    // may simply be cold, and hiding a possibly-running row is worse than a
    // lingering unknown row (the single-instance session list backfills children).
    const known = row.mode === 'external' || fact !== undefined || settlement !== undefined
    const expiresAt = status !== 'running' && known ? evidenceAt + SUBAGENT_WIDGET_RETENTION_MS : undefined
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
    visible.push({ id: row.id, title, detail, mode: row.mode, status, createdAt: row.createdAt, evidenceAt, expiresAt })
  }

  const rank = (row: SubagentWidgetRow): number => row.status === 'running' ? 0 : row.status === 'ended' ? 1 : 2
  visible.sort((left, right) => rank(left) - rank(right)
    || right.evidenceAt - left.evidenceAt
    || right.createdAt - left.createdAt
    || left.id.localeCompare(right.id))
  return {
    rows: visible.slice(0, SUBAGENT_WIDGET_MAX_ROWS),
    hiddenCount: Math.max(0, visible.length - SUBAGENT_WIDGET_MAX_ROWS),
    totalCount: visible.length,
    runningCount: visible.filter(row => row.status === 'running').length,
  }
}
