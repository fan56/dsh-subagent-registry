import { useEffect, useId, useSyncExternalStore } from 'react'
import { Button } from '@deepseek-ai/dsh-client-ui-primitives'
import { parseAgyResultHeader, type ParsedAgyResultHeader } from '../acp/result-header.ts'
import { AGY_STALE_GRACE_MS, type AgyHistoryWindow, type AgyStatusRow } from './agy-status.ts'
import type { AgyController } from './agy-state.ts'
import { agyStringsFor, type AgyStrings } from './strings.ts'
import styles from './AgyPage.module.css'

export interface AgyPageProps {
  controller: AgyController
  currentSessionId: () => string | undefined
  historyWindow?: () => AgyHistoryWindow | undefined
}

/** Catalog `createdAt` is real on web; render it as a coarse relative age. */
function createdAgo(createdAt: number, now: number, t: AgyStrings): string {
  const minutes = Math.max(0, Math.floor((now - createdAt) / 60_000))
  if (minutes < 1) return t.justNow
  if (minutes < 60) return t.agoMinutes(minutes)
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return t.agoHours(hours)
  return t.agoDays(Math.floor(hours / 24))
}

function duration(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1_000))
  if (seconds < 60) return `${seconds}s`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ${seconds % 60}s`
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`
}

function resultHeader(controller: AgyController, sessionId: string | undefined, rowId: string): ParsedAgyResultHeader | null {
  if (sessionId === undefined) return null
  for (const text of controller.settlementBody(sessionId, rowId)) {
    const header = parseAgyResultHeader(text)
    if (header !== null) return header
  }
  return null
}

function unknownText(row: AgyStatusRow, now: number, timeoutMs: number, history: AgyHistoryWindow | undefined, t: AgyStrings): string {
  if (history?.truncated === true && history.earliestTime !== null && row.createdAt < history.earliestTime) return t.unknownOutsideHistory
  if (now > row.createdAt + timeoutMs + AGY_STALE_GRACE_MS) return t.unknownClosed
  return t.unknownOutsideHistory
}

function Metrics({ row, header, now, t }: { row: AgyStatusRow; header: ParsedAgyResultHeader | null; now: number; t: AgyStrings }) {
  const pending = row.outcome === 'running' || row.outcome === 'unknown'
  const value = (value: string | number | null): string => pending || value === null ? t.fallback : String(value)
  const elapsed = row.outcome === 'running'
    ? duration(now - row.createdAt)
    : header?.elapsedSeconds !== null && header?.elapsedSeconds !== undefined
      ? duration(header.elapsedSeconds * 1_000)
      : t.fallback
  const thinking = !pending && header?.thinking
    ? header.thinking === 'default' ? t.defaultValue : header.thinking
    : t.fallback
  const metrics: readonly [string, string][] = [
    [t.tokens, value(header?.tokens ?? null)],
    [t.toolCalls, value(header?.toolCalls ?? null)],
    [t.model, value(header?.model ?? null)],
    [t.thinking, thinking],
  ]
  return <>
    <p className={styles.hint}>{t.elapsed}: {elapsed}</p>
    <dl style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: '12px 20px', margin: '16px 0 0' }}>
      {metrics.map(([label, metric]) => <div key={label}>
        <dt style={{ color: 'var(--dsw-alias-label-secondary)', fontSize: 12 }}>{label}</dt>
        <dd style={{ margin: '3px 0 0', fontSize: 13, overflowWrap: 'anywhere' }} title={pending ? t.shownAfterSettlement : undefined}>{metric}</dd>
      </div>)}
    </dl>
  </>
}

export function AgyPage({ controller, currentSessionId, historyWindow }: AgyPageProps) {
  const state = useSyncExternalStore(controller.subscribe, controller.getSnapshot)
  const t = agyStringsFor(state.language)
  const id = useId()
  useEffect(() => {
    controller.open()
    return () => controller.close()
  }, [controller])
  const now = Date.now()
  const loading = state.status === 'loading'
  const sessionId = currentSessionId()

  return <section className={styles.page} aria-label={t.title} aria-busy={loading}>
    <div className={styles.content}>
      <header className={styles.header}>
        <div className={styles.headingGroup}>
          <h1 className={styles.title}>{t.title}</h1>
          <p className={styles.subtitle}>{t.description}</p>
        </div>
        <Button type="button" className={styles.action} variant="outline" aria-label={t.refresh} disabled={loading} onClick={() => controller.refresh()}>{loading ? t.refreshing : t.refresh}</Button>
      </header>
      {state.notice && <p className={styles.notice} role="status">{state.notice}</p>}
      {state.error && <p className={styles.error} role="alert">{state.error}</p>}
      {state.rows.length === 0
        ? <div className={styles.empty} role="status">
          <h2 className={styles.emptyTitle}>{t.emptyTitle}</h2>
          <p className={styles.hint}>{t.emptyHint}</p>
        </div>
        : <div className={styles.list}>
          {state.rows.map(row => {
            const terminal = row.outcome === 'completed' || row.outcome === 'failed' || row.outcome === 'cancelled'
            const expanded = terminal && sessionId !== undefined && controller.isExpanded(sessionId, row.id)
            const header = terminal ? resultHeader(controller, sessionId, row.id) : null
            const body = expanded && sessionId !== undefined ? controller.settlementBody(sessionId, row.id) : []
            const detailLabel = row.outcome === 'completed' ? t.viewResult : t.viewDetails
            const detailId = `${id}-${row.id}-details`
            const titleId = `${id}-${row.id}-title`
            return <article
              key={row.id}
              className={styles.card}
              data-status={row.outcome}
              aria-labelledby={titleId}
              style={{ alignItems: 'flex-start', flexWrap: 'wrap' }}
            >
              <div style={{ flex: '1 1 420px', minWidth: 0 }}>
                <div className={styles.identity}>
                  <div className={styles.avatar} aria-hidden="true">{row.label.trim().slice(0, 1).toUpperCase() || '?'}</div>
                  <div className={styles.meta}>
                    <div className={styles.rowHeading}>
                      <h2 id={titleId} className={styles.rowTitle}>{row.label}</h2>
                      <span className={styles.badge} data-status={row.outcome}>
                        <span className={styles.dot} aria-hidden="true" />
                        {t.outcome[row.outcome]}
                      </span>
                    </div>
                    <span className={styles.identifier}>{row.id}</span>
                    <span className={styles.hint}>{createdAgo(row.createdAt, now, t)}</span>
                    {row.outcome === 'unknown' && <span className={styles.hint}>{unknownText(row, now, state.backgroundTimeoutMs, historyWindow?.(), t)}</span>}
                  </div>
                </div>
                <Metrics row={row} header={header} now={now} t={t} />
                {expanded && <div
                  id={detailId}
                  role="region"
                  aria-label={`${detailLabel} ${row.label}`}
                  style={{ maxHeight: 'min(50vh, 480px)', overflow: 'auto', marginTop: 16, padding: 12, border: '1px solid var(--dsw-alias-border-l1)', borderRadius: 'var(--dsw-radius-md)', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}
                >
                  {body.length > 0
                    ? body.map((text, index) => <p key={`${index}-${text.slice(0, 24)}`} style={{ margin: index === 0 ? 0 : '8px 0 0' }}>{text}</p>)
                    : <p style={{ margin: 0 }}>{t.shownAfterSettlement}</p>}
                </div>}
              </div>
              <div className={styles.actions} role="group" aria-label={t.title}>
                {terminal && <Button
                  type="button"
                  className={styles.action}
                  variant="outline"
                  aria-expanded={expanded}
                  aria-controls={detailId}
                  aria-label={`${expanded ? t.collapse : detailLabel} ${row.label}`}
                  onClick={() => { if (sessionId !== undefined) controller.toggleExpanded(sessionId, row.id) }}
                >
                  {expanded ? t.collapse : detailLabel}
                </Button>}
                {row.outcome === 'running' && <Button
                  type="button"
                  className={`${styles.action} ${styles.danger}`}
                  variant="outline"
                  aria-label={t.stopAria(row.label)}
                  disabled={Boolean(state.busy[row.id])}
                  onClick={() => { void controller.stop(row.id) }}
                >
                  {state.busy[row.id] ? t.stopping : t.stop}
                </Button>}
              </div>
            </article>
          })}
        </div>}
    </div>
  </section>
}
