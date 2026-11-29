import { useSyncExternalStore, useState } from 'react'
import type { PanelVisibilityField, PanelVisibilityTabFace } from './panel-visibility-state.ts'
import {
  checkedOf,
  maxRowsOf,
  PANEL_VISIBILITY_FIELDS,
  WIDGET_MAX_ROWS_FIELD,
  WIDGET_MAX_ROWS_OPTIONS,
} from './panel-visibility-state.ts'
import { panelVisibilityStringsFor } from './strings.ts'
import styles from './PanelVisibilityTab.module.css'

export type { PanelVisibilityTabFace } from './panel-visibility-state.ts'

export function PanelVisibilityTab({ subscribe, getSnapshot, set, language }: PanelVisibilityTabFace) {
  const t = panelVisibilityStringsFor(language)
  const snapshot = useSyncExternalStore(subscribe, getSnapshot)
  // Transient in-flight write count for aria-busy ONLY. It never carries a
  // config value: `checked` is derived from the live snapshot on every render,
  // so a refused write simply falls back to whatever the snapshot still says.
  const [inFlight, setInFlight] = useState(0)
  // Error state only: it never caches a switch value. The checkbox stays a pure
  // projection of the snapshot; the alert clears on the next successful write.
  const [writeFailed, setWriteFailed] = useState(false)
  const unavailable = snapshot.status !== 'ready' || !snapshot.writable
  const busy = inFlight > 0
  const rows: readonly { field: PanelVisibilityField; title: string; desc: string }[] = [
    { field: PANEL_VISIBILITY_FIELDS[0], title: t.hidePresetsTitle, desc: t.hidePresetsDesc },
    { field: PANEL_VISIBILITY_FIELDS[1], title: t.hideAgyTitle, desc: t.hideAgyDesc },
  ]
  const commit = (field: string, next: unknown): void => {
    if (unavailable) return
    setInFlight(count => count + 1)
    void Promise.resolve(set(field, next))
      .then(ok => { setWriteFailed(ok === false) }, () => { setWriteFailed(true) })
      .finally(() => { setInFlight(count => Math.max(0, count - 1)) })
  }
  return (
    <div className={styles.tab} data-panel-visibility="" aria-busy={busy}>
      {rows.map(row => (
        <div className={styles.row} key={row.field} data-field={row.field}>
          <label className={styles.control}>
            <input
              type="checkbox"
              data-visibility-field={row.field}
              aria-label={row.title}
              aria-busy={busy}
              disabled={unavailable}
              checked={checkedOf(snapshot, row.field)}
              onChange={event => { commit(row.field, event.target.checked) }}
            />
            <span className={styles.title}>{row.title}</span>
          </label>
          <p className={styles.desc}>{row.desc}</p>
        </div>
      ))}
      <div className={styles.row} data-field={WIDGET_MAX_ROWS_FIELD}>
        <label className={styles.control}>
          <span className={styles.title}>{t.maxRowsTitle}</span>
          <select
            className={styles.select}
            data-max-rows-field={WIDGET_MAX_ROWS_FIELD}
            aria-label={t.maxRowsTitle}
            aria-busy={busy}
            disabled={unavailable}
            value={maxRowsOf(snapshot)}
            onChange={event => { commit(WIDGET_MAX_ROWS_FIELD, Number(event.target.value)) }}
          >
            {WIDGET_MAX_ROWS_OPTIONS.map(count => <option key={count} value={count}>{count}</option>)}
          </select>
        </label>
        <p className={styles.desc}>{t.maxRowsDesc}</p>
      </div>
      {writeFailed && <p className={styles.hint} role="alert">{t.writeFailed}</p>}
      {unavailable && <p className={styles.hint} role="status">{t.disabledHint}</p>}
    </div>
  )
}
