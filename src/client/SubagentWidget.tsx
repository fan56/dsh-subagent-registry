import { useEffect, useState, useSyncExternalStore } from 'react'
import type { SubagentAddress } from '@deepseek-ai/dsh-subagent/client'
// Type-only: contributes the `conversation.input.dock` SlotMap entry this dock registers into.
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
import { StateDot, type StateDotState } from '@deepseek-ai/dsh-client-ui-primitives'
import type { SubagentWidgetController } from './subagent-widget-state.ts'
import type { SubagentWidgetRow, SubagentWidgetStatus } from './subagent-widget-status.ts'
import { subagentWidgetStringsFor } from './subagent-widget-strings.ts'
import css from './SubagentWidget.module.css'

export interface SubagentWidgetInjected {
  controller: SubagentWidgetController
  canOpenLocal: () => boolean
  openLocal: (address: SubagentAddress) => void
  canOpenAgy: () => boolean
  openAgy: () => void
}

/** The dock slot injects `sessionId` as a standard prop (session scope). */
export type SubagentWidgetDockProps = { readonly sessionId: string } & SubagentWidgetInjected

export function formatDuration(milliseconds: number): string {
  const seconds = Math.max(0, Math.floor(milliseconds / 1_000))
  if (seconds < 60) return `${seconds}s`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ${seconds % 60}s`
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`
}

function dotState(status: SubagentWidgetStatus): StateDotState {
  // Running rows spin through the host primitive's animation; a finished run is
  // not a state change to animate but a result, so it gets a check mark instead.
  if (status === 'running') return 'ongoing'
  return 'idle'
}

/** A 12px result mark for settled rows: the glyph slot's answer, not another dot. */
function CheckGlyph() {
  return (
    <svg className={css.check} viewBox="0 0 12 12" width="12" height="12" aria-hidden="true" focusable="false">
      <path d="M2.5 6.4 5 8.9 9.6 3.5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** A finished run's duration is frozen; only live rows keep counting. */
function elapsedOf(row: SubagentWidgetRow, now: number): number {
  const until = row.status === 'running' ? now : row.evidenceAt
  return Math.max(0, until - row.createdAt)
}

/** Session-scoped dock entry; the controller owns all reads and timers. */
export function SubagentWidgetDock({
  sessionId,
  controller,
  canOpenLocal,
  openLocal,
  canOpenAgy,
  openAgy,
}: SubagentWidgetDockProps) {
  const [notice, setNotice] = useState<string>()
  useEffect(() => {
    controller.setSession(sessionId)
    controller.open()
    return () => { controller.close() }
  }, [controller, sessionId])
  const snapshot = useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getSnapshot)
  if (snapshot.rows.length === 0) return null
  const t = subagentWidgetStringsFor(snapshot.language)
  const statusLabel = (status: SubagentWidgetStatus): string => status === 'running' ? t.running : status === 'ended' ? t.ended : t.unknown
  // One line per child, so each field keeps its own span: a long roster label
  // truncates first and the live figures stay readable.
  const modelLabel = (row: SubagentWidgetRow): string | undefined => {
    if (row.model === undefined) return undefined
    return row.effort === undefined ? row.model : `${row.model} · ${row.effort}`
  }
  const counts = (row: SubagentWidgetRow): string | undefined =>
    row.turns === undefined || row.steps === undefined ? undefined : t.turnsAndSteps(row.turns, row.steps)

  return (
    <section className={css.root} data-testid="subagent-widget" aria-label={t.title}>
      <div className={css.body}>
        <div className={css.header}>
          <span className={css.title}>{t.title}</span>
          <span className={css.count} aria-live="polite">{t.count(snapshot.runningCount, snapshot.totalCount)}</span>
        </div>
        {notice !== undefined && <div className={css.notice} role="status">{notice}</div>}
        <div className={css.list}>
          {snapshot.rows.map(row => {
            const external = row.mode === 'external'
            const canOpen = external ? canOpenAgy() : canOpenLocal()
            const unavailable = external ? t.agyDetailsHidden : t.detailsUnavailable
            const open = (): void => {
              if (!canOpen) { setNotice(unavailable); return }
              setNotice(undefined)
              try {
                if (external) openAgy()
                else openLocal({ parentSessionId: sessionId, childSessionId: row.id, mode: row.mode } as SubagentAddress)
              } catch {
                setNotice(unavailable)
              }
            }
            return (
              <button
                key={row.id}
                type="button"
                className={css.card}
                data-status={row.status}
                aria-disabled={canOpen ? undefined : true}
                title={canOpen ? (row.status === 'unknown' ? t.unknownHint : undefined) : unavailable}
                onClick={open}
              >
                <span className={css.glyph} aria-hidden="true">
                  {row.status === 'ended' ? <CheckGlyph /> : <StateDot state={dotState(row.status)} />}
                </span>
                <span className={css.identity}>
                  <span className={css.rowTitle}>{row.title}</span>
                  {row.detail !== undefined && row.detail.trim() !== '' && <span className={css.detail} title={row.detail}>{row.detail}</span>}
                  {modelLabel(row) !== undefined && <span className={css.model} title={modelLabel(row)}>{modelLabel(row)}</span>}
                </span>
                <span className={css.meta}>
                  <span className={css.status}>{statusLabel(row.status)}</span>
                  <span className={css.elapsed}>{formatDuration(elapsedOf(row, snapshot.observedAt))}</span>
                  {counts(row) !== undefined && <span className={css.counts}>{counts(row)}</span>}
                </span>
              </button>
            )
          })}
          {snapshot.hiddenCount > 0 && <div className={css.more}>{t.more(snapshot.hiddenCount)}</div>}
        </div>
      </div>
    </section>
  )
}
