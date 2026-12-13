import { useState, type ReactNode } from 'react'
import type { ModelCatalog } from '@deepseek-ai/dsh-api-settings-controller/types'
import type { BuiltinMemberRow, Language, SwitchPatch } from '../preset-contract.ts'
import { switchDisableRules, type AgentSwitchView, type ClientSwitchKey } from './presets-state.ts'
import { stringsFor } from './strings.ts'
import styles from './AgentSwitchStrip.module.css'

/** Safe view for rows the controller has not seen yet. */
export const EMPTY_AGENT_SWITCH_VIEW: AgentSwitchView = {
  values: {}, pending: [], saving: false, updatedElsewhere: false,
}

export interface AgentSwitchStripProps {
  row: { id: string; broken?: boolean; displayName?: string }
  view: AgentSwitchView
  catalog?: ModelCatalog
  catalogStatus?: 'idle' | 'loading' | 'ready' | 'error'
  builtin?: BuiltinMemberRow
  onChange(patch: SwitchPatch): void
  /** In-flight patch count; defaults to `view.pending.length`. */
  pending?: number
  language?: Language
}

/** Reasoning levels accepted for file agents (agents-dir.ts THINKING_LEVELS). */
const FILE_THINKING_LEVELS: readonly string[] = ['off', 'low', 'medium', 'high', 'xhigh', 'max']

export function AgentSwitchStrip({
  row, view, catalog, catalogStatus, builtin, onChange, pending, language,
}: AgentSwitchStripProps) {
  const t = stringsFor(language)
  const [customModel, setCustomModel] = useState(false)
  // Edit-only drafts: text/number fields stay local while typing so a keystroke
  // never triggers switchSet (which would grey out and blur the input). `undefined`
  // means "no draft"; the confirmed snapshot is the value then.
  const [modelDraft, setModelDraft] = useState<string | undefined>(undefined)
  const [roundsDraft, setRoundsDraft] = useState<string | undefined>(undefined)
  const name = row.displayName ?? row.id
  const count = pending ?? view.pending.length
  const saving = view.saving || count > 0
  const fixed = builtin?.fixed as Readonly<Partial<Record<ClientSwitchKey, true>>> | undefined
  const effectiveModel = view.effective?.model
  let effectiveModelSupportsEfforts: boolean | undefined
  if (builtin) {
    effectiveModelSupportsEfforts = builtin.thinkingOptions ? builtin.thinkingOptions.length > 0 : true
  } else if (effectiveModel) {
    for (const group of catalog?.groups ?? []) {
      const match = group.models.find(model => `${group.id}/${model.id}` === effectiveModel)
      if (match) { effectiveModelSupportsEfforts = (match.reasoning?.efforts?.length ?? 0) > 0; break }
    }
  }
  const rules = switchDisableRules({
    brokenFile: row.broken,
    // A built-in row draws its model list from `builtin`; the dsh catalog is irrelevant.
    catalogStatus: builtin ? 'ready' : (catalogStatus ?? (catalog ? 'ready' : 'error')),
    effortsSupported: effectiveModelSupportsEfforts,
    effectiveDispatch: view.effective?.dispatch,
    saving,
    fixed,
  })
  const unavailable = builtin?.availability?.ok === false
  const disabled = (key: ClientSwitchKey) => rules.disabled[key] || (unavailable && key !== 'enable')
  const current = (key: ClientSwitchKey) => view.values[key] ?? null
  // `enable` is a binary toggle with no "follow" state: its value is always
  // present in a list reply, so it must never light up the "已指定" override mark.
  const isSet = (key: ClientSwitchKey) => key !== 'enable' && current(key) !== null
  const stringValue = (key: 'model' | 'thinking' | 'dispatch' | 'resume'): string => {
    const value = view.values[key]
    return value === undefined || value === null ? '' : String(value)
  }
  const followText = (key: ClientSwitchKey): string | undefined => {
    const effective = view.effective
    if (!effective) return undefined
    switch (key) {
      case 'model': return effective.model ? t.switchFollows(effective.model) : undefined
      case 'thinking': return effective.thinking ? t.switchFollows(effective.thinking) : undefined
      case 'dispatch': return t.switchFollows(effective.dispatch === 'background' ? t.switchBackground : t.switchForeground)
      case 'resume': return t.switchFollows(effective.resume === 'auto' ? t.switchResumeAuto : effective.resume === 'opt-in' ? t.switchResumeOptIn : t.switchResumeOff)
      case 'maxRounds': return t.switchFollows(effective.maxRounds ? String(effective.maxRounds) : t.switchNoCap)
      default: return undefined
    }
  }

  const hints: string[] = []
  if (saving) hints.push(t.switchSaving)
  if (rules.reasons.includes('broken')) hints.push(t.switchBrokenHint)
  if (rules.thinkingFollowOnly) hints.push(t.switchEffortUnsupported(effectiveModel ?? ''))
  if (rules.reasons.includes('background')) hints.push(t.switchResumeBgHint)
  if (rules.reasons.includes('fixed')) hints.push(t.switchFixed)
  if (builtin?.availability?.reason) hints.push(builtin.availability.reason)

  const field = (key: ClientSwitchKey, label: string, control: ReactNode) => {
    const overridden = isSet(key)
    return (
      <div
        className={styles.field}
        data-switch-field={key}
        data-overridden={overridden ? 'true' : undefined}
        data-set={overridden ? 'true' : undefined}
      >
        <span className={styles.label}>{label}</span>
        {control}
        {overridden && <span className={styles.overridden}>{t.switchSet}</span>}
        {!overridden && followText(key) && <span className={styles.follow}>{followText(key)}</span>}
      </div>
    )
  }
  const aria = (label: string) => `${name} · ${label}`

  const catalogModelValues: readonly string[] = (catalog?.groups ?? []).flatMap(group => group.models.map(model => `${group.id}/${model.id}`))
  const builtinModelValues: readonly string[] = (builtin?.modelOptions ?? []).map(option => option.value)
  const modelValue = stringValue('model')
  const commitModel = (): void => {
    if (modelDraft === undefined) return
    setModelDraft(undefined)
    if (modelDraft === modelValue) return
    onChange({ model: modelDraft === '' ? null : modelDraft })
  }
  const modelSelect = (
    <select
      data-switch-key="model"
      aria-label={aria(t.switchModel)}
      aria-busy={saving}
      disabled={disabled('model')}
      className={styles.control}
      value={modelValue}
      onChange={event => { const value = event.target.value; onChange({ model: value === '' ? null : value }) }}
    >
      <option value="">{t.switchFollow}</option>
      {builtin?.modelOptions?.length
        ? builtin.modelOptions.map(option => (
          <option key={option.value} value={option.value}>{option.name ? `${option.name} (${option.value})` : option.value}</option>
        ))
        : (catalog?.groups ?? []).map(group => (
          <optgroup key={group.id} label={group.name}>
            {group.models.map(model => <option key={`${group.id}/${model.id}`} value={`${group.id}/${model.id}`}>{model.name} ({group.id}/{model.id})</option>)}
          </optgroup>
        ))}
      {modelValue !== '' && !builtinModelValues.includes(modelValue) && !catalogModelValues.includes(modelValue) && <option value={modelValue}>{modelValue}</option>}
    </select>
  )
  // A built-in member's suggestions are advisory, never a whitelist (A2): the
  // custom-input toggle stays available even when the server suggests models.
  const modelControl = builtin && customModel
    ? <input
      type="text"
      data-switch-key="model"
      aria-label={aria(t.switchModel)}
      aria-busy={saving}
      disabled={disabled('model')}
      className={styles.control}
      value={modelDraft ?? modelValue}
      onChange={event => setModelDraft(event.target.value)}
      onBlur={commitModel}
      onKeyDown={event => {
        if (event.key === 'Enter') { event.preventDefault(); commitModel() }
        else if (event.key === 'Escape') { event.preventDefault(); setModelDraft(undefined) }
      }}
    />
    : modelSelect
  const thinkingValues: readonly string[] = rules.thinkingFollowOnly ? [] : (builtin?.thinkingOptions ?? FILE_THINKING_LEVELS)
  const thinkingValue = stringValue('thinking')
  const dispatchValue = stringValue('dispatch')
  const resumeValue = stringValue('resume')
  const roundsValue = view.values.maxRounds ?? ''
  const commitRounds = (): void => {
    if (roundsDraft === undefined) return
    setRoundsDraft(undefined)
    if (roundsDraft === String(roundsValue)) return
    const parsed = Number(roundsDraft)
    onChange({ maxRounds: roundsDraft.trim() === '' || !Number.isInteger(parsed) || parsed < 1 ? null : parsed })
  }

  return (
    <div
      className={styles.strip}
      data-switch-strip=""
      data-switch-row={row.id}
      data-saving={saving ? 'true' : undefined}
      aria-busy={saving}
    >
      {field('enable', t.switchEnable, (
        <label className={styles.toggle}>
          <input
            type="checkbox"
            data-switch-key="enable"
            aria-label={t.switchEnableAria(name, Boolean(view.values.enable))}
            aria-busy={saving}
            disabled={disabled('enable')}
            checked={Boolean(view.values.enable)}
            onChange={event => { onChange({ enable: event.target.checked }) }}
          />
          <span>{t.switchEnable}</span>
        </label>
      ))}
      {field('model', t.switchModel, modelControl)}
      {builtin && (
        <button type="button" className={styles.customToggle} disabled={disabled('model')} onClick={() => { setModelDraft(undefined); setCustomModel(!customModel) }}>
          {customModel ? t.selectFromList : t.customInputButton}
        </button>
      )}
      {field('thinking', t.switchThinking, (
        <select
          data-switch-key="thinking"
          aria-label={aria(t.switchThinking)}
          aria-busy={saving}
          disabled={disabled('thinking')}
          className={styles.control}
          value={thinkingValue}
          onChange={event => { const value = event.target.value; onChange({ thinking: value === '' ? null : value }) }}
        >
          <option value="">{t.switchFollow}</option>
          {thinkingValues.map(value => <option key={value} value={value}>{value}</option>)}
          {thinkingValue !== '' && !thinkingValues.includes(thinkingValue) && <option value={thinkingValue}>{thinkingValue}</option>}
        </select>
      ))}
      {field('dispatch', t.switchDispatch, (
        <select
          data-switch-key="dispatch"
          aria-label={aria(t.switchDispatch)}
          aria-busy={saving}
          disabled={disabled('dispatch')}
          className={styles.control}
          value={dispatchValue}
          onChange={event => { const value = event.target.value; onChange({ dispatch: value === '' ? null : value as 'foreground' | 'background' }) }}
        >
          <option value="">{t.switchFollow}</option>
          <option value="foreground">{t.switchForeground}</option>
          <option value="background">{t.switchBackground}</option>
        </select>
      ))}
      {field('resume', t.switchResume, (
        <select
          data-switch-key="resume"
          aria-label={aria(t.switchResume)}
          aria-busy={saving}
          disabled={disabled('resume')}
          className={styles.control}
          value={resumeValue}
          onChange={event => { const value = event.target.value; onChange({ resume: value === '' ? null : value as 'on' | 'off' }) }}
        >
          <option value="">{t.switchFollow}</option>
          <option value="on">{t.switchResumeOn}</option>
          <option value="off">{t.switchResumeOff}</option>
        </select>
      ))}
      {field('maxRounds', t.switchRounds, (
        <input
          type="number"
          min={1}
          step={1}
          data-switch-key="maxRounds"
          aria-label={aria(t.switchRounds)}
          aria-busy={saving}
          disabled={disabled('maxRounds')}
          className={styles.control}
          value={roundsDraft ?? roundsValue}
          onChange={event => setRoundsDraft(event.target.value)}
          onBlur={commitRounds}
          onKeyDown={event => {
            if (event.key === 'Enter') { event.preventDefault(); commitRounds() }
            else if (event.key === 'Escape') { event.preventDefault(); setRoundsDraft(undefined) }
          }}
        />
      ))}
      {hints.length > 0 && <p className={styles.hint} role="status">{hints.join(' · ')}</p>}
      {view.failure && <p className={styles.error} role="alert">{t.switchSaveFailed(name, view.failure.error)}</p>}
      {view.updatedElsewhere && <p className={styles.notice} role="status">{t.switchUpdatedElsewhere}</p>}
      <p className={styles.scope}>{t.switchEffectiveHint}</p>
    </div>
  )
}
