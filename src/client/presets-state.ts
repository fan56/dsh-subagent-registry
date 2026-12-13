import {
  PRESET_KEYS, type Language, type PresetEntry, type PresetFields, type PresetKey, type PresetList, type PresetReply, type SavePreset,
  type SwitchPatch, type SwitchSetEffective, type SwitchSetReply,
} from '../preset-contract.ts'
import { stringsFor } from './strings.ts'
import type { ModelCatalog } from '@deepseek-ai/dsh-api-settings-controller/types'

export type DraftMode = 'create' | 'copy' | 'edit' | 'repair'
export interface Draft {
  mode: DraftMode
  original?: PresetEntry
  fields: PresetFields
  body: string
  source: string
  advanced: boolean
}
export interface Failure { error: string; code: string; field?: string }
type DiscardAction = 'list' | 'refresh' | 'repair'
export type Confirmation =
  | { kind: 'discard'; action: DiscardAction }
  | { kind: 'delete'; entry: PresetEntry }
  | { kind: 'display'; request: SavePreset }
export interface PresetsSnapshot {
  status: 'idle' | 'loading' | 'ready' | 'error'
  list?: PresetList
  draft?: Draft
  failure?: Failure
  listError?: Failure
  busy: boolean
  confirmation?: Confirmation
  notice?: string
  catalog?: ModelCatalog
  catalogStatus: 'idle' | 'loading' | 'ready' | 'error'
  catalogError?: string
  language?: Language
  /** Per-agent switch state, keyed by agent name; built-in members live
   *  under their own `builtin:`-prefixed keys (e.g. `builtin:agy`) so a user
   *  `agy.md` and the built-in member never share a record. */
  switches: Readonly<Record<string, AgentSwitchView>>
}
export interface PresetsClient {
  call<T>(endpoint: 'list' | 'save' | 'remove' | 'switch-set', payload: unknown): Promise<PresetReply<T>>
  models(): Promise<ModelCatalog>
}

// --- 线② switch state -------------------------------------------------------
// Names here are prefixed `Client*` where line ①'s preset-contract.ts will add
// equally named types, so a merge cannot produce duplicate identifiers.

/** The six switches rendered by AgentSwitchStrip (T13). */
export type ClientSwitchKey = 'enable' | 'model' | 'thinking' | 'dispatch' | 'resume' | 'maxRounds'
export const CLIENT_SWITCH_KEYS: readonly ClientSwitchKey[] = ['enable', 'model', 'thinking', 'dispatch', 'resume', 'maxRounds']

export interface AgentSwitchView {
  /** What the strip shows: confirmed values with all in-flight patches reapplied. */
  values: SwitchPatch
  /** Queued or in-flight writes, in submission order; each is optimistic until acknowledged. */
  pending: readonly SwitchPatch[]
  /** True while `pending` is non-empty; drives aria-busy and whole-row greying. */
  saving: boolean
  /** Server-computed effective values at the last list/write snapshot. */
  effective?: SwitchSetEffective
  /** True when the server reported that the caller's own patch diverged from the final value. */
  updatedElsewhere: boolean
  /** Last failed write; cleared by the next acknowledged write. */
  failure?: Failure
  serverRevision?: number
}

/** Shape of a list row that carries the server-computed switch snapshot (§3.4). */
interface ListSwitchRow {
  switches?: SwitchPatch
  effective?: SwitchSetEffective
  /** Built-in member rows carry the enable toggle here, not in `switches`. */
  enabled?: boolean
  fixed?: Readonly<Partial<Record<ClientSwitchKey, true>>>
  /** issue#41-2: the model-profile layer (`composeAgentRuntime`), present only
   *  when the host injected the optional composeProfile seam. */
  modelProfile?: { model?: string; thinking?: string }
}
type ListWithSwitches = PresetList & {
  entries: (PresetEntry & ListSwitchRow)[]
  builtinMembers?: (ListSwitchRow & { id: string })[]
}

/**
 * "已由另一方更新" baseline is the caller's own patch (T6 note, agy-H-11.2-4),
 * never a cached local value. `null` and absence both mean "follow".
 */
export function switchUpdatedElsewhere(patch: SwitchPatch, authoritative: SwitchPatch): boolean {
  for (const key of CLIENT_SWITCH_KEYS) {
    const wanted = patch[key]
    if (wanted === undefined) continue
    if ((authoritative[key] ?? null) !== (wanted ?? null)) return true
  }
  return false
}

export type SwitchRuleReason = 'broken' | 'catalog' | 'efforts' | 'background' | 'saving' | 'fixed'
export interface SwitchRulesInput {
  /** File is unparsed (`entry.error` / `!structured`): only `enable` stays live. */
  brokenFile?: boolean
  /** Model catalog state; only `loading` and `error` disable the model picker. */
  catalogStatus?: 'idle' | 'loading' | 'ready' | 'error'
  /** False when the effective model exposes no reasoning efforts. */
  effortsSupported?: boolean
  /** Effective dispatch from the server snapshot. */
  effectiveDispatch?: 'foreground' | 'background'
  /** A write is queued or in flight for this agent. */
  saving?: boolean
  /** Fields fixed by line ① for built-in members. */
  fixed?: Readonly<Partial<Record<ClientSwitchKey, true>>>
}
export interface SwitchRules {
  disabled: Readonly<Record<ClientSwitchKey, boolean>>
  /** Thinking picker must offer only "follow" (plus the inline hint). */
  thinkingFollowOnly: boolean
  /** Machine-readable reasons for T13's inline hints. */
  reasons: readonly SwitchRuleReason[]
}

/**
 * Pure greying rules for AgentSwitchStrip (§3.4). No controller state, no I/O,
 * no translations — T13 feeds it a snapshot and renders the returned decisions.
 */
export function switchDisableRules(input: SwitchRulesInput): SwitchRules {
  const disabled: Record<ClientSwitchKey, boolean> = {
    enable: false, model: false, thinking: false, dispatch: false, resume: false, maxRounds: false,
  }
  const reasons: SwitchRuleReason[] = []
  const { brokenFile, catalogStatus, effortsSupported, effectiveDispatch, saving, fixed } = input
  if (saving === true) {
    for (const key of CLIENT_SWITCH_KEYS) disabled[key] = true
    reasons.push('saving')
  }
  if (brokenFile === true) {
    for (const key of CLIENT_SWITCH_KEYS) if (key !== 'enable') disabled[key] = true
    reasons.push('broken')
  }
  if (catalogStatus === 'loading' || catalogStatus === 'error') {
    disabled.model = true
    reasons.push('catalog')
  }
  const thinkingFollowOnly = effortsSupported === false
  if (thinkingFollowOnly) reasons.push('efforts')
  if (effectiveDispatch === 'background') {
    disabled.resume = true
    reasons.push('background')
  }
  if (fixed !== undefined) {
    for (const key of CLIENT_SWITCH_KEYS) if (fixed[key] === true) disabled[key] = true
    if (CLIENT_SWITCH_KEYS.some(key => fixed[key] === true)) reasons.push('fixed')
  }
  return { disabled, thinkingFollowOnly, reasons }
}

/** Convenience for T13 when greying a single control. */
export function isSwitchDisabled(key: ClientSwitchKey, input: SwitchRulesInput): boolean {
  return switchDisableRules(input).disabled[key]
}

/** Internal record: `confirmed` is the last authoritative field state. */
interface SwitchRecord {
  confirmed: SwitchPatch
  pending: SwitchPatch[]
  effective?: SwitchSetEffective
  updatedElsewhere: boolean
  failure?: Failure
  serverRevision?: number
}
const emptySwitchRecord = (): SwitchRecord => ({ confirmed: {}, pending: [], updatedElsewhere: false })

/** Confirmed values plus every in-flight patch, in submission order. */
function visibleSwitches(record: SwitchRecord): SwitchPatch {
  let values: SwitchPatch = { ...record.confirmed }
  for (const patch of record.pending) values = { ...values, ...patch }
  return values
}

/** Freeze a record into the public view React reads. */
function switchView(record: SwitchRecord): AgentSwitchView {
  return {
    values: visibleSwitches(record),
    pending: [...record.pending],
    saving: record.pending.length > 0,
    ...(record.effective === undefined ? {} : { effective: record.effective }),
    updatedElsewhere: record.updatedElsewhere,
    ...(record.failure === undefined ? {} : { failure: record.failure }),
    ...(record.serverRevision === undefined ? {} : { serverRevision: record.serverRevision }),
  }
}

export function saveRequest(draft: Draft): SavePreset {
  const { original, mode } = draft
  const updating = mode === 'edit' || mode === 'repair'
  const request: SavePreset = { id: updating ? original!.id : draft.fields.name ?? '', version: updating ? original!.version : null }
  if (mode === 'repair') return { ...request, source: draft.source }
  const patch: SavePreset['patch'] = {}
  for (const key of PRESET_KEYS) {
    if (updating && key === 'name') continue
    const value = draft.fields[key] ?? ''
    const before = updating ? original!.fields[key] ?? '' : ''
    if (value !== before) patch[key] = value === '' ? null : value
  }
  if (Object.keys(patch).length) request.patch = patch
  if (updating ? draft.body !== original!.body : draft.body !== '') request.body = draft.body
  return request
}

export function isDirty(draft?: Draft): boolean {
  if (!draft) return false
  if (draft.mode === 'repair') return draft.source !== draft.original!.source
  const request = saveRequest(draft)
  return Boolean(request.patch || (draft.mode === 'edit' ? request.body !== undefined : draft.body !== ''))
}

const caught = (error: unknown): Failure => ({ error: error instanceof Error ? error.message : String(error), code: 'transport' })

/** One instance per plugin activation: React mounting/unmounting never owns drafts. */
export class PresetsController {
  private snapshot: PresetsSnapshot = { status: 'idle', busy: false, catalogStatus: 'idle', switches: {} }
  private readonly listeners = new Set<() => void>()
  private disposed = false
  private loading?: Promise<void>
  private catalogLoading?: Promise<void>
  private readonly client: PresetsClient
  /** Authoritative + optimistic state, keyed by agent. */
  private readonly switchRecords = new Map<string, SwitchRecord>()
  /** One tail promise per agent: same-agent writes serialize, other agents run in parallel. */
  private readonly switchQueues = new Map<string, Promise<void>>()
  constructor(client: PresetsClient) { this.client = client }
  getSnapshot = (): PresetsSnapshot => this.snapshot
  subscribe = (listener: () => void): (() => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener) } }
  dispose(): void { this.disposed = true; this.listeners.clear() }
  private publish(patch: Partial<PresetsSnapshot>): void {
    if (this.disposed) return
    this.snapshot = { ...this.snapshot, ...patch }
    for (const listener of this.listeners) listener()
  }
  /** Opening refreshes the roster without replacing an in-progress draft or its revision. */
  open(): void { void this.load(); void this.loadModels() }
  load(): Promise<void> {
    if (this.loading) return this.loading
    this.publish({ status: 'loading' })
    this.loading = this.fetchList().finally(() => { this.loading = undefined })
    return this.loading
  }
  private async fetchList(): Promise<void> {
    try {
      const reply = await this.client.call<PresetList>('list', null)
      if (reply.ok) this.publish({
        status: 'ready', list: reply.value, listError: undefined, language: reply.value.language,
        switches: this.reconcileSwitches(reply.value as ListWithSwitches),
      })
      else this.publish({ status: 'error', listError: reply })
    } catch (error) { this.publish({ status: 'error', listError: caught(error) }) }
  }

  /**
   * A list arriving while a switch-set is in flight refreshes confirmed values
   * but keeps every queued patch applied on top (agy-H-11.2-4). Never a whole
   * table replacement: an agent with an in-flight write keeps its optimistic value.
   */
  private reconcileSwitches(list: ListWithSwitches): Readonly<Record<string, AgentSwitchView>> {
    // issue#41-4: built-in members get their own `builtin:`-prefixed map key.
    // The row order would otherwise let the builtin row clobber a same-named
    // file entry's confirmed/effective state (the `agy` key collision).
    const rows: { key: string; row: ListSwitchRow & { id: string } }[] = [
      ...list.entries.map(row => ({ key: row.id, row })),
      ...(Array.isArray(list.builtinMembers) ? list.builtinMembers : []).map(row => ({ key: `builtin:${row.id}`, row })),
    ]
    for (const { key, row } of rows) {
      if (typeof row.id !== 'string') continue
      const record = this.switchRecords.get(key) ?? emptySwitchRecord()
      if (row.switches !== undefined && typeof row.switches === 'object') {
        record.confirmed = {
          ...(typeof row.enabled === 'boolean' ? { enable: row.enabled } : {}),
          ...row.switches,
        }
      }
      if (row.effective !== undefined) record.effective = { ...row.effective }
      // The fresh snapshot supersedes a previous "另一方已更新" hint unless a
      // write is still outstanding.
      if (record.pending.length === 0) record.updatedElsewhere = false
      this.switchRecords.set(key, record)
    }
    const views: Record<string, AgentSwitchView> = {}
    for (const [agent, record] of this.switchRecords) views[agent] = switchView(record)
    return views
  }

  /** Current switch state for one agent; callers should prefer `getSnapshot().switches[agent]`. */
  switchView(agent: string): AgentSwitchView {
    const record = this.switchRecords.get(agent)
    return switchView(record ?? emptySwitchRecord())
  }

  /**
   * Write one switch patch. `agent` is the panel's map key: a bare agent name
   * addresses the file identity, a `builtin:`-prefixed key addresses the
   * built-in member (translated on the wire in {@link performSwitch}). The
   * optimistic value lands synchronously; the acknowledged value replaces it
   * on success, and a failure drops only that patch so any later queued
   * optimistic values survive.
   */
  switchSet(agent: string, patch: SwitchPatch): Promise<void> {
    if (this.disposed) return Promise.resolve()
    const record = this.switchRecords.get(agent) ?? emptySwitchRecord()
    const queued = { ...patch }
    record.pending.push(queued)
    record.failure = undefined
    this.switchRecords.set(agent, record)
    this.publishSwitches()

    const previous = this.switchQueues.get(agent) ?? Promise.resolve()
    const running = previous.then(() => this.performSwitch(agent, queued))
    const tail = running.then(() => {}, () => {})
    this.switchQueues.set(agent, tail)
    void tail.then(() => { if (this.switchQueues.get(agent) === tail) this.switchQueues.delete(agent) })
    return running
  }

  private async performSwitch(key: string, patch: SwitchPatch): Promise<void> {
    const record = this.switchRecords.get(key) ?? emptySwitchRecord()
    try {
      // issue#41-4 wire translation: the `builtin:` prefix is a panel map-key
      // convention only. On the wire, the built-in member travels under its
      // bare name plus `kind: 'builtin'`; file agents keep the bare name with
      // no kind (there is deliberately no `'file'` literal).
      const builtin = key.startsWith('builtin:')
      const payload = builtin
        ? { agent: key.slice('builtin:'.length), kind: 'builtin' as const, patch }
        : { agent: key, patch }
      const reply = await this.client.call<SwitchSetReply>('switch-set', payload)
      if (!reply.ok) {
        record.failure = reply
      } else {
        // Authoritative field values replace the optimistic ones; `null`
        // remains the representation of "follow".
        record.confirmed = { ...record.confirmed, ...reply.value.applied }
        record.effective = { ...reply.value.effective }
        record.serverRevision = reply.value.serverRevision
        record.updatedElsewhere = reply.value.updatedElsewhere === true
        record.failure = undefined
      }
    } catch (error) { record.failure = caught(error) }
    finally {
      const index = record.pending.findIndex(item => item === patch)
      if (index >= 0) record.pending.splice(index, 1)
      this.publishSwitches()
    }
  }

  private publishSwitches(): void {
    const views: Record<string, AgentSwitchView> = {}
    for (const [agent, record] of this.switchRecords) views[agent] = switchView(record)
    this.publish({ switches: views })
  }
  loadModels(): Promise<void> {
    if (this.catalogLoading) return this.catalogLoading
    this.publish({ catalogStatus: 'loading', catalogError: undefined })
    this.catalogLoading = this.client.models().then(
      catalog => this.publish({ catalogStatus: 'ready', catalog, catalogError: undefined }),
      error => this.publish({ catalogStatus: 'error', catalogError: caught(error).error }),
    ).finally(() => { this.catalogLoading = undefined })
    return this.catalogLoading
  }
  start(mode: DraftMode, original?: PresetEntry): void {
    if (this.snapshot.busy || this.snapshot.draft) return
    if (original && (!original.structured || original.error) && mode !== 'repair') mode = 'repair'
    const fields = mode === 'create' ? {} : { ...original!.fields }
    if (mode === 'copy') delete fields.name
    if (mode === 'edit' || mode === 'repair') fields.name = original!.id
    this.publish({ draft: { mode, original, fields, body: original?.body ?? '', source: original?.source ?? '', advanced: false }, failure: undefined, notice: undefined })
  }
  field(key: PresetKey, value: string): void {
    const draft = this.snapshot.draft
    if (!draft || this.snapshot.busy || this.snapshot.confirmation || ((draft.mode === 'edit' || draft.mode === 'repair') && key === 'name')) return
    this.publish({ draft: { ...draft, fields: { ...draft.fields, [key]: value } }, failure: undefined })
  }
  text(key: 'body' | 'source', value: string): void {
    if (!this.snapshot.draft || this.snapshot.busy || this.snapshot.confirmation) return
    this.publish({ draft: { ...this.snapshot.draft, [key]: value }, failure: undefined })
  }
  advanced(open: boolean): void {
    if (this.snapshot.draft) this.publish({ draft: { ...this.snapshot.draft, advanced: open } })
  }
  discard(action: DiscardAction): void {
    if (this.snapshot.busy || this.snapshot.confirmation) return
    if (isDirty(this.snapshot.draft)) this.publish({ confirmation: { kind: 'discard', action } })
    else this.finishDiscard(action)
  }
  private finishDiscard(action: DiscardAction): void {
    if (action === 'repair') {
      const original = this.snapshot.draft?.original
      this.publish({ draft: undefined, confirmation: undefined, failure: undefined })
      if (original) this.start('repair', original)
      return
    }
    this.publish({ draft: undefined, confirmation: undefined, failure: undefined, notice: undefined })
    if (action === 'refresh') this.open()
  }
  askDelete(entry: PresetEntry): void {
    if (!this.snapshot.busy && !this.snapshot.confirmation) this.publish({ confirmation: { kind: 'delete', entry }, failure: undefined })
  }
  cancelConfirmation(): void { if (!this.snapshot.busy) this.publish({ confirmation: undefined }) }
  async confirm(): Promise<void> {
    const confirmation = this.snapshot.confirmation
    if (!confirmation || this.snapshot.busy) return
    if (confirmation.kind === 'discard') this.finishDiscard(confirmation.action)
    else if (confirmation.kind === 'display') await this.persist({ ...confirmation.request, confirmDisplayName: true })
    else {
      this.publish({ busy: true, confirmation: undefined, failure: undefined })
      try {
        const reply = await this.client.call<null>('remove', { id: confirmation.entry.id, version: confirmation.entry.version })
        if (!reply.ok) this.publish({ failure: reply })
        else { this.publish({ notice: stringsFor(this.snapshot.language).deletedNotice(confirmation.entry.id) }); await this.loading; await this.load() }
      } catch (error) { this.publish({ failure: caught(error) }) }
      finally { this.publish({ busy: false }) }
    }
  }
  async save(): Promise<void> {
    const draft = this.snapshot.draft
    if (!draft || this.snapshot.busy || this.snapshot.confirmation) return
    const request = saveRequest(draft)
    const previous = draft.original?.fields.display_name ?? ''
    if (draft.mode === 'edit' && (draft.fields.display_name ?? '') !== previous) this.publish({ confirmation: { kind: 'display', request } })
    else await this.persist(request)
  }
  private async persist(request: SavePreset): Promise<void> {
    this.publish({ busy: true, confirmation: undefined, failure: undefined })
    try {
      const reply = await this.client.call<PresetEntry>('save', request)
      if (!reply.ok) {
        // Raw repair is parsed only by the host; it requests label confirmation after validation.
        if (reply.code === 'confirmation_required') this.publish({ confirmation: { kind: 'display', request } })
        else this.publish({ failure: reply })
      } else {
        this.publish({ draft: undefined, notice: stringsFor(this.snapshot.language).savedNotice(reply.value.id) })
        await this.loading
        await this.load()
      }
    } catch (error) { this.publish({ failure: caught(error) }) }
    finally { this.publish({ busy: false }) }
  }
}
