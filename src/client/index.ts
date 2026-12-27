import { createElement, useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent } from 'react'
import type { Context } from '@deepseek-ai/cordis'
import type { MainPanelId } from '@deepseek-ai/dsh-client-ui-layout/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type { ConnectionHandle } from '@deepseek-ai/dsh-client-connection/client'
import type {} from '@deepseek-ai/dsh-api-session-controller/client'
import type { SubagentAddress, SubagentCatalogEntry } from '@deepseek-ai/dsh-subagent/client'
// Type-only: pulls the SlotMap entry for `settings.section` and the
// ctx.configForms Context merge (the form service is a cordis service, never a
// value import from the settings plugin).
import type { ConfigForm, ConfigFormSnapshot } from '@deepseek-ai/dsh-client-ui-settings/client'
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
import { PRESETS_CHANNEL, PRESETS_ENDPOINT_PREFIX, type Language, type PresetReply, type SubagentList } from '../preset-contract.ts'
import { PresetsPage } from './PresetsPage.tsx'
import { PresetsController, type PresetsClient } from './presets-state.ts'
import { AgyPage } from './AgyPage.tsx'
import { AGY_LIST_TIMEOUT_FIELD, AgyController, type AgyClient, type AgySettlementPage } from './agy-state.ts'
import { parseSettlement, type AgySettlement } from './agy-status.ts'
import { agyStringsFor, panelVisibilityStringsFor } from './strings.ts'
import { resolveLanguage } from './helpers.ts'
import { PanelVisibilityTab } from './PanelVisibilityTab.tsx'
import { readConfigField, showInSidebarOf, type PanelVisibilityConfig, type PanelVisibilityTabFace } from './panel-visibility-state.ts'
import { SubagentWidgetDock } from './SubagentWidget.tsx'
import { SubagentWidgetController, type SubagentWidgetClient, type SubagentWidgetProjection } from './subagent-widget-state.ts'

// Supplied by build-client.mjs inside the ModuleLoader factory, never a global stylesheet.
declare const __PRESETS_CSS__: string
declare const __AGY_CSS__: string
declare const __SETTINGS_CSS__: string
declare const __WIDGET_CSS__: string
export const PANEL_ID = 'subagent-presets' as MainPanelId
export const PANEL_LABEL = '子智能体'
/** Settings namespace, spelled here rather than imported: client code must not pull a Host module into the browser bundle. */
const SETTINGS_NAMESPACE = 'dsh-subagent-registry'
/** Bundle package name, key for DSH 0.4.0-rc.1 `plugins.bundle.config`. */
const BUNDLE_PACKAGE_NAME = '@aiwayds/dsh-subagent-registry'
const UNAVAILABLE_FORM_SNAPSHOT: ConfigFormSnapshot<PanelVisibilityConfig> = {
  status: 'unavailable',
  value: undefined,
  user: undefined,
  base: undefined,
  revision: 0,
  writable: false,
}
/** Minimal structural shape of the rc.1 `remote.models.catalog()` result, so
 * the client also typechecks without a linked Host type closure (CI host matrix). */
type ModelCatalogResult = {
  ok: boolean
  value?: { groups: readonly {
    id: string
    models: readonly {
      id: string
      name: string
      reasoning?: { efforts?: readonly { id: string; name?: string }[]; defaultEffort?: string }
    }[]
  }[] }
}
/** Visibility re-read rhythm, aligned with the agy controller's own background poll. */
const RESYNC_MS = 3_000
const NOOP_SUBSCRIBE = (): (() => void) => () => {}
const IDLE_TAB_REQUEST: TabRequest = { tab: 'presets', seq: 0 }
const GET_IDLE_TAB_REQUEST = (): TabRequest => IDLE_TAB_REQUEST
// `configForms` is deliberately NOT a top-level dependency: hosts without the
// optional settings package must still activate both main panels. The settings
// tab is registered through an optional sub-injection below.
export const inject = ['slots', 'layout', 'connection', 'remote', 'remote:session', 'remote:models', 'remote:subagents', 'sessions']

interface PanelVisibility {
  showPresets: boolean
  showAgy: boolean
  showInSidebar: boolean
  language: Language
}

export type SubagentTab = 'presets' | 'agy'

/** An out-of-band request to show one tab, e.g. the dock jumping to External tasks. */
export interface TabRequest {
  readonly tab: SubagentTab
  readonly seq: number
}

export interface TabRequestSource {
  subscribe(listener: () => void): () => void
  getSnapshot(): TabRequest
}

export interface SubagentPageProps extends PanelVisibility {
  controller: PresetsController
  agyController: AgyController
  /** Present in the live registration so an already-mounted panel still switches tabs. */
  tabRequest?: TabRequestSource
  /** Tab to start on after a conditional re-registration; kept outside the panel so a remount does not lose it. */
  initialActive?: SubagentTab
  /** Reports the active tab back to the registration effect for the next remount. */
  onActiveChange?: (tab: SubagentTab) => void
}

export function SubagentIcon({ size }: { size?: number }) {
  const edge = typeof size === 'number' && size > 0 ? size : 16
  return createElement(
    'svg',
    {
      width: edge,
      height: edge,
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: 1.8,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
      'aria-hidden': 'true',
    },
    createElement('circle', { cx: 6.5, cy: 5, r: 2 }),
    createElement('path', { d: 'M6.5 7v12' }),
    createElement('path', { d: 'M6.5 11c3.5 0 3.5-4.5 7-4.5' }),
    createElement('path', { d: 'M6.5 11c3.5 0 3.5 4.5 7 4.5' }),
    createElement('circle', { cx: 16.5, cy: 6.5, r: 2 }),
    createElement('circle', { cx: 16.5, cy: 15.5, r: 2 }),
  )
}

const failureText = (error: unknown): string => {
  if (error && typeof error === 'object' && typeof (error as { message?: unknown }).message === 'string') return (error as { message: string }).message
  if (error && typeof error === 'object' && typeof (error as { code?: unknown }).code === 'string') return (error as { code: string }).code
  return String(error)
}

function currentSessionIdOf(ctx: Context & { readonly connection: ConnectionHandle }): string | undefined {
  // Host precedent: the Session retained under the `mainView` source is the current one.
  const list = ctx.sessions.list.getSnapshot()
  const rows = Object.values(list.byId) as readonly { id: string; retainedBy: { mainView?: number } }[]
  return rows.find(row => (row.retainedBy.mainView ?? 0) > 0)?.id
}

/** Validate the browser-safe direct-child projection at the host boundary. */
function readSubagentCatalog(ctx: Context, sessionId: string): SubagentCatalogEntry[] {
  const values = ctx.sessions.list.getSnapshot().projectionsBySession[sessionId]?.values as unknown as Record<string, unknown> | undefined
  const raw = values?.subagentCatalog
  if (!Array.isArray(raw)) return []
  const rows: SubagentCatalogEntry[] = []
  for (const value of raw) {
    if (value === null || typeof value !== 'object') continue
    const candidate = value as { id?: unknown; createdAt?: unknown; mode?: unknown; label?: unknown; name?: unknown }
    if (typeof candidate.id !== 'string' || candidate.id === '') continue
    if (typeof candidate.createdAt !== 'number' || !Number.isFinite(candidate.createdAt)) continue
    const label = typeof candidate.label === 'string' ? candidate.label : undefined
    const name = typeof candidate.name === 'string' ? candidate.name : undefined
    const base = { id: candidate.id as SubagentCatalogEntry['id'], createdAt: candidate.createdAt }
    switch (candidate.mode) {
      case 'one-shot': rows.push({ ...base, mode: 'one-shot', ...label === undefined ? {} : { label } }); break
      case 'continuable': rows.push({ ...base, mode: 'continuable', label: label ?? '', ...name === undefined ? {} : { name } }); break
      case 'external': rows.push({ ...base, mode: 'external', ...label === undefined ? {} : { label }, ...name === undefined ? {} : { name } }); break
      case 'unknown': rows.push({ ...base, mode: 'unknown', ...label === undefined ? {} : { label } }); break
      default: break
    }
  }
  return rows
}

/** One events RPC supplies both settlement bodies and the loaded-history window. */
async function readSettlementPage(ctx: Context & { readonly connection: ConnectionHandle }, sessionId: string): Promise<AgySettlementPage> {
  const request = { address: { kind: 'session', sessionId }, maxMessages: 200 } as Parameters<typeof ctx.remote.session.events>[0]
  const result = await ctx.remote.session.events(request)
  if (!result.ok) throw new Error(failureText(result.error))
  const found: AgySettlement[] = []
  let earliestTime: number | null = null
  for (const record of result.value.records) {
    const time = record.event.time
    if (typeof time === 'number' && Number.isFinite(time) && (earliestTime === null || time < earliestTime)) earliestTime = time
    if (record.event.type !== 'user/message') continue
    const settlement = parseSettlement(record.event.data)
    if (settlement !== undefined) found.push({
      ...settlement,
      ...typeof time === 'number' && Number.isFinite(time) ? { settledAt: time } : {},
    })
  }
  return { settlements: found, hasMore: result.value.hasMore, earliestTime }
}

/** Adapt the injected host services to the narrow face AgyController consumes. */
function agyClientOf(
  ctx: Context & { readonly connection: ConnectionHandle },
  backgroundTimeoutMs: () => number | undefined,
): AgyClient {
  return {
    currentSessionId: () => currentSessionIdOf(ctx),
    catalog(sessionId) {
      return readSubagentCatalog(ctx, sessionId).flatMap(row =>
        row.mode === 'external' ? [{ id: row.id, createdAt: row.createdAt, mode: 'external' as const, label: row.label, name: row.name }] : [])
    },
    async page(sessionId) {
      return readSettlementPage(ctx, sessionId)
    },
    async settlements(sessionId) {
      return (await readSettlementPage(ctx, sessionId)).settlements
    },
    backgroundTimeoutMs,
    async refresh(sessionId) {
      await ctx.sessions.refreshProjections(sessionId as Parameters<typeof ctx.sessions.refreshProjections>[0])
    },
    async interrupt(id) {
      try {
        const result = await ctx.remote.subagents.interruptByUser(id as Parameters<typeof ctx.remote.subagents.interruptByUser>[0])
        return result.ok ? { ok: true } : { ok: false, error: failureText(result.error) }
      } catch (cause) { return { ok: false, error: failureText(cause) } }
    },
    subscribe(listener) { return ctx.sessions.list.subscribe(listener) },
  }
}


/** Resolve a child's recorded model route to the catalog's own display labels. */
function modelLabelReader(ctx: Context & { readonly connection: ConnectionHandle }) {
  // The Host-generation model catalog is the `models` Typert namespace owned by
  // @deepseek-ai/dsh-api-settings-controller (`models/catalog`); rc.1 moved it
  // off `session`, which has no catalog member any more. Both namespaces are
  // mounted by @deepseek-ai/dsh-api-remotes, so the read needs no cast here.
  // It stays lazy: a fixture Context may carry no `remote` until the first
  // projection asks.
  // Annotated structurally: the host-matrix job compiles without the linked
  // type closure, where ctx.remote.models is untyped and `result` would be any.
  const catalog = (): Promise<ModelCatalogResult> =>
    ctx.remote.models.catalog() as unknown as Promise<ModelCatalogResult>
  let loading: Promise<ReadonlyMap<string, { name: string; effort: (id: string | undefined) => string | undefined }>> | undefined
  const load = () => loading ??= catalog().then(result => {
    if (!result.ok || result.value === undefined) {
      loading = undefined
      return new Map<string, { name: string; effort: (id: string | undefined) => string | undefined }>()
    }
    const labels = new Map<string, { name: string; effort: (id: string | undefined) => string | undefined }>()
    for (const group of result.value.groups) {
      for (const entry of group.models) {
        const efforts = new Map((entry.reasoning?.efforts ?? []).map((item: { id: string; name?: string }) => [item.id, item.name]))
        const fallback = entry.reasoning?.defaultEffort
        labels.set(`${group.id}\u0000${entry.id}`, {
          name: entry.name,
          effort: id => {
            const wanted = id ?? fallback
            return wanted === undefined ? undefined : efforts.get(wanted) ?? wanted
          },
        })
      }
    }
    return labels
  }).catch(() => {
    loading = undefined
    return new Map<string, { name: string; effort: (id: string | undefined) => string | undefined }>()
  })
  return async (provider: string, model: string, effortId: string | undefined): Promise<{ model: string; effort?: string }> => {
    const entry = (await load()).get(`${provider}\u0000${model}`)
    const effort = entry?.effort(effortId)
    return { model: entry?.name ?? model, ...effort === undefined ? {} : { effort } }
  }
}

function readModelSelection(value: unknown): { provider: string; model: string; reasoningEffort?: string } | undefined {
  if (value === null || typeof value !== 'object') return undefined
  const record = value as Record<string, unknown>
  const candidate: unknown = record.lastUsed ?? record.next
  if (candidate === null || typeof candidate !== 'object') return undefined
  const selection = candidate as Record<string, unknown>
  if (typeof selection.provider !== 'string' || typeof selection.model !== 'string') return undefined
  return {
    provider: selection.provider,
    model: selection.model,
    ...typeof selection.reasoningEffort === 'string' ? { reasoningEffort: selection.reasoningEffort } : {},
  }
}

function readSessionStats(value: unknown): { turns?: number; steps?: number } {
  if (value === null || typeof value !== 'object') return {}
  const record = value as Record<string, unknown>
  const count = (field: string): number | undefined => {
    const raw = record[field]
    return typeof raw === 'number' && Number.isFinite(raw) ? raw : undefined
  }
  const turns = count('turns')
  const steps = count('steps')
  return { ...turns === undefined ? {} : { turns }, ...steps === undefined ? {} : { steps } }
}

/** One child's model route and whole-log counts, read without opening its history. */
async function readChildProjection(
  ctx: Context & { readonly connection: ConnectionHandle },
  labels: ReturnType<typeof modelLabelReader>,
  sessionId: string,
): Promise<SubagentWidgetProjection> {
  const request = { sessionId } as Parameters<typeof ctx.remote.session.projections>[0]
  const result = await ctx.remote.session.projections(request)
  if (!result.ok || result.value === null) return {}
  const values = result.value.values as unknown as Record<string, unknown>
  const selection = readModelSelection(values.modelSelection)
  const stats = readSessionStats(values.sessionStats)
  return { ...stats, ...selection === undefined ? {} : await labels(selection.provider, selection.model, selection.reasoningEffort) }
}

/** Adapt the same live session face for the compact widget, without log polling. */
function widgetClientOf(
  ctx: Context & { readonly connection: ConnectionHandle },
  backgroundTimeoutMs: () => number | undefined,
  activeExternalRuns: (sessionId: string) => number | undefined,
): SubagentWidgetClient {
  const labels = modelLabelReader(ctx)
  return {
    catalog: sessionId => readSubagentCatalog(ctx, sessionId),
    projections: sessionId => readChildProjection(ctx, labels, sessionId),
    session(sessionId) {
      const row = ctx.sessions.list.getSnapshot().byId[sessionId]
      return row === undefined ? undefined : { running: row.running, updatedAt: row.updatedAt }
    },
    page: sessionId => readSettlementPage(ctx, sessionId),
    async refresh(sessionId) {
      await ctx.sessions.refreshProjections(sessionId as Parameters<typeof ctx.sessions.refreshProjections>[0])
    },
    backgroundTimeoutMs,
    activeExternalRuns,
    subscribe: listener => ctx.sessions.list.subscribe(listener),
  }
}

/** Single sidebar entry with two accessible tabs; PresetsPage stays unchanged. */
export function SubagentPage({ controller, agyController, tabRequest, showPresets, showAgy, language, initialActive, onActiveChange }: SubagentPageProps) {
  type TabKey = SubagentTab
  const resolveActive = (wanted: TabKey): TabKey => {
    if (wanted === 'presets' && !showPresets) return showAgy ? 'agy' : 'presets'
    if (wanted === 'agy' && !showAgy) return showPresets ? 'presets' : 'agy'
    return wanted
  }
  const [active, setActive] = useState<TabKey>(() => resolveActive(initialActive ?? (showPresets ? 'presets' : 'agy')))
  const [focusedTab, setFocusedTab] = useState<TabKey>()
  const tabRefs = useRef<Partial<Record<TabKey, HTMLElement | null>>>({})
  const choose = (next: TabKey): void => { setActive(next); onActiveChange?.(next) }
  useEffect(() => {
    const next = resolveActive(active)
    if (next !== active) { setActive(next); onActiveChange?.(next) }
  }, [active, showPresets, showAgy])
  // A dock click can target this panel while it is already mounted: the request
  // counter (not a boolean) re-fires for repeated clicks on the same tab.
  const requested = useSyncExternalStore(
    tabRequest?.subscribe ?? NOOP_SUBSCRIBE,
    tabRequest?.getSnapshot ?? GET_IDLE_TAB_REQUEST,
    tabRequest?.getSnapshot ?? GET_IDLE_TAB_REQUEST,
  )
  const requestedSeq = requested.seq
  useEffect(() => {
    if (requestedSeq === 0) return
    const next = resolveActive(requested.tab)
    setActive(next)
    onActiveChange?.(next)
  }, [requestedSeq])
  if (!showPresets && !showAgy) return null
  const t = agyStringsFor(language)
  const tabKeys: TabKey[] = []
  if (showPresets) tabKeys.push('presets')
  if (showAgy) tabKeys.push('agy')
  const tab = (key: TabKey, label: string) => createElement('button', {
    key,
    type: 'button',
    role: 'tab',
    id: `${PANEL_ID}-${key}-tab`,
    'aria-selected': active === key,
    'aria-controls': active === key ? `${PANEL_ID}-${key}-panel` : undefined,
    tabIndex: active === key ? 0 : -1,
    ref: button => { tabRefs.current[key] = button },
    onFocus: () => setFocusedTab(key),
    onBlur: () => setFocusedTab(current => current === key ? undefined : current),
    onClick: () => choose(key),
    onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => {
      const index = tabKeys.indexOf(key)
      let next: TabKey | undefined
      if (event.key === 'ArrowRight') next = tabKeys[(index + 1) % tabKeys.length]
      else if (event.key === 'ArrowLeft') next = tabKeys[(index - 1 + tabKeys.length) % tabKeys.length]
      else if (event.key === 'Home') next = tabKeys[0]
      else if (event.key === 'End') next = tabKeys.at(-1)
      if (next === undefined) return
      event.preventDefault()
      choose(next)
      tabRefs.current[next]?.focus()
    },
    style: {
      appearance: 'none',
      border: 0,
      borderBottom: active === key ? '2px solid var(--dsw-alias-brand-primary)' : '2px solid transparent',
      background: 'transparent',
      color: active === key ? 'var(--dsw-alias-label-primary)' : 'var(--dsw-alias-label-secondary)',
      font: 'inherit',
      fontSize: 13,
      padding: '8px 4px',
      cursor: 'pointer',
      outline: focusedTab === key ? '2px solid var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary))' : undefined,
      outlineOffset: focusedTab === key ? 2 : undefined,
    },
  }, label)
  return createElement('div', { style: { display: 'flex', flexDirection: 'column', height: '100%', minWidth: 0 } },
    createElement('div', { role: 'tablist', 'aria-label': `${t.tabPresets} / ${t.tabAgy}`, style: { display: 'flex', gap: 20, padding: '0 24px', borderBottom: '1px solid var(--dsw-alias-border-l1)' } },
      showPresets && tab('presets', t.tabPresets),
      showAgy && tab('agy', t.tabAgy),
    ),
    active === 'presets' && showPresets && createElement('div', {
      role: 'tabpanel', id: `${PANEL_ID}-presets-panel`, 'aria-labelledby': `${PANEL_ID}-presets-tab`,
      style: { flex: 1, minHeight: 0, minWidth: 0 },
    }, createElement(PresetsPage, { controller })),
    active === 'agy' && showAgy && createElement('div', {
      role: 'tabpanel', id: `${PANEL_ID}-agy-panel`, 'aria-labelledby': `${PANEL_ID}-agy-tab`,
      style: { flex: 1, minHeight: 0, minWidth: 0 },
    }, createElement(AgyPage, { controller: agyController })),
  )
}

export function apply(ctx: Context & { readonly connection: ConnectionHandle }): void {
  const client: PresetsClient = {
    async call<T>(endpoint: 'list' | 'save' | 'remove' | 'switch-set', payload: unknown): Promise<PresetReply<T>> {
      const result = await ctx.connection.rpc.call(PRESETS_CHANNEL, `${PRESETS_ENDPOINT_PREFIX}${endpoint}`, payload)
      if (!result.ok) throw new Error(result.error.message)
      return result.value as PresetReply<T>
    },
    async models() {
      const result = await ctx.remote.models.catalog()
      if (!result.ok) throw new Error(result.error.message)
      return result.value
    },
  }
  const controller = new PresetsController(client)
  const browserLanguage = typeof navigator === 'undefined' ? undefined : navigator.language
  const fallbackLanguage: Language = browserLanguage?.toLowerCase().startsWith('en') ? 'en' : 'zh'
  let agyBackgroundTimeoutMs: number | undefined
  let agyActiveRunsByParent: Record<string, number> | undefined
  const agyController = new AgyController(agyClientOf(ctx, () => agyBackgroundTimeoutMs), fallbackLanguage)
  // One controller per plugin activation: the dock is mounted by the single
  // Conversation root, and its open/close pair tracks that mount.
  const widgetController = new SubagentWidgetController(
    widgetClientOf(ctx, () => agyBackgroundTimeoutMs, sessionId => {
      // Keyed by parent Session id: a run another session dispatched must not
      // keep this session's finished row alive. A missing key means the host
      // has not reported this session (or runs an older server) — undefined,
      // never 0, so the deadline logic stays in charge.
      const runs = sessionId === undefined ? undefined : agyActiveRunsByParent?.[sessionId]
      return typeof runs === 'number' && Number.isFinite(runs) && runs >= 0 ? runs : undefined
    }),
    fallbackLanguage,
  )
  // One tab-request source for the whole entry: a seq counter makes a repeated
  // "show External tasks" click observable, even on an already-mounted panel.
  let tabRequest: TabRequest = { tab: 'presets', seq: 0 }
  const tabRequestListeners = new Set<() => void>()
  const tabRequestSource: TabRequestSource = {
    subscribe(listener) {
      tabRequestListeners.add(listener)
      return () => { tabRequestListeners.delete(listener) }
    },
    getSnapshot: () => tabRequest,
  }
  const requestTab = (tab: SubagentTab): void => {
    tabRequest = { tab, seq: tabRequest.seq + 1 }
    for (const listener of [...tabRequestListeners]) listener()
  }
  let openLocalSubagent: ((address: SubagentAddress) => void) | undefined
  // Optional: a host without the Workspace UI keeps the widget, with details disabled.
  ctx.inject?.(['uiWorkspace'], (workspaceCtx: Context) => {
    workspaceCtx.effect(() => {
      openLocalSubagent = address => (workspaceCtx as unknown as {
        readonly uiWorkspace: { openSession(target: SubagentAddress): void }
      }).uiWorkspace.openSession(address)
      return () => { openLocalSubagent = undefined }
    }, 'subagent-registry: widget detail navigation')
  })
  // Bridge from the optional config-form service to the unconditional sidebar
  // effect and Plugin Detail `设置` tab (`plugins.bundle.config`). Bound
  // accessors stay stable for useSyncExternalStore even before `configForms`
  // arrives or across slot re-injections.
  let visibilityForm: ConfigForm<PanelVisibilityConfig> | undefined
  const visibilityListeners = new Set<() => void>()
  const notifyVisibility = (): void => {
    for (const listener of [...visibilityListeners]) listener()
  }
  const subscribeVisibility = (listener: () => void): (() => void) => {
    visibilityListeners.add(listener)
    return () => { visibilityListeners.delete(listener) }
  }
  const getVisibilitySnapshot = (): ConfigFormSnapshot<PanelVisibilityConfig> =>
    visibilityForm === undefined ? UNAVAILABLE_FORM_SNAPSHOT : visibilityForm.getSnapshot()
  const setVisibilityField = (field: string, value: unknown): Promise<boolean> =>
    visibilityForm === undefined ? Promise.resolve(false) : visibilityForm.set(field, value)
  const configuredLanguage = (): Language =>
    resolveLanguage(readConfigField(getVisibilitySnapshot(), 'language'), fallbackLanguage)
  const readShowInSidebar = (): boolean => showInSidebarOf(getVisibilitySnapshot())

  // DSH 0.4.0-rc.1 Plugin Detail `设置` tab: registered unconditionally so the
  // bundle config page stays present and renders an unavailable hint instead of
  // throwing when `configForms` is not yet ready or absent. Cast locally so
  // compiling against a host closure that omits ui-plugin-manager types stays green.
  const bundleSlots = ctx.slots as unknown as {
    inject(name: string, factory: () => (() => void) | undefined): () => void
    register(
      options: { name: string; key: string; inject: () => PanelVisibilityTabFace },
      component: typeof PanelVisibilityTab,
    ): () => void
  }
  ctx.effect(() => {
    let activeLanguage = configuredLanguage()
    const registerBundleConfig = (language: Language) => bundleSlots.inject('plugins.bundle.config', () => bundleSlots.register({
      name: 'plugins.bundle.config',
      key: BUNDLE_PACKAGE_NAME,
      inject: (): PanelVisibilityTabFace => ({
        subscribe: subscribeVisibility,
        getSnapshot: getVisibilitySnapshot,
        set: setVisibilityField,
        language,
      }),
    }, PanelVisibilityTab))
    let disposeBundleConfig = registerBundleConfig(activeLanguage)
    const unsubLanguage = subscribeVisibility(() => {
      const next = configuredLanguage()
      if (next !== activeLanguage) {
        activeLanguage = next
        disposeBundleConfig?.()
        disposeBundleConfig = registerBundleConfig(next)
      }
    })
    return () => { unsubLanguage(); disposeBundleConfig?.() }
  }, 'subagent-registry: plugin bundle config tab')

  // The settings.section entry is OPTIONAL: a host without `configForms` keeps
  // the main panels, sidebar and bundle config hint. DSH `PluginManagerPage`
  // does not duplicate `settings.section` on the bundle page when
  // `plugins.bundle.config` is registered.
  ctx.inject?.(['configForms'], (settingsCtx: Context) => {
    const form = settingsCtx.configForms.get<PanelVisibilityConfig>(SETTINGS_NAMESPACE)
    const faceLanguage = (): Language => resolveLanguage(readConfigField(form.getSnapshot(), 'language'), fallbackLanguage)

    // Hiding both tabs only unregisters the sidebar entry, never this settings
    // page that lets a person bring them back. rc.1 removed the
    // `settings.plugins.tab` slot together with Settings → Built-in plugins;
    // its documented replacement for a plugin's own settings page is a
    // `settings.section` entry (Settings nav + the Plugins page row).
    settingsCtx.effect(() => {
      visibilityForm = form
      let activeLanguage = faceLanguage()
      const registerTab = (language: Language) => settingsCtx.slots.inject('settings.section', () => settingsCtx.slots.register({
        name: 'settings.section',
        id: SETTINGS_NAMESPACE,
        order: 60,
        label: panelVisibilityStringsFor(language).tabLabel,
        inject: (): PanelVisibilityTabFace => ({
          subscribe: subscribeVisibility,
          getSnapshot: getVisibilitySnapshot,
          set: setVisibilityField,
          language: faceLanguage(),
        }),
      }, PanelVisibilityTab))
      let disposeTab = registerTab(activeLanguage)
      // Snapshot changes also drive the sidebar; a late-arriving plugin language
      // re-registers the tab label so the configured language wins over the
      // browser fallback.
      const unsubForm = form.subscribe(() => {
        notifyVisibility()
        const next = faceLanguage()
        if (next !== activeLanguage) {
          activeLanguage = next
          disposeTab?.()
          disposeTab = registerTab(next)
        }
      })
      notifyVisibility()
      return () => {
        unsubForm()
        disposeTab?.()
        if (visibilityForm === form) {
          visibilityForm = undefined
          notifyVisibility()
        }
      }
    }, 'subagent-registry: plugin settings tab')
  })

  const mountStyle = (plugin: string, css: string, onDispose?: () => void) => {
    const style = document.createElement('style')
    style.dataset.plugin = plugin
    style.textContent = css
    document.head.append(style)
    return () => { style.remove(); onDispose?.() }
  }
  ctx.effect(() => mountStyle('@aiwayds/dsh-subagent-registry', __PRESETS_CSS__, () => controller.dispose()), 'subagent-presets: style and controller')
  ctx.effect(() => mountStyle('@aiwayds/dsh-subagent-registry:agy', __AGY_CSS__, () => agyController.dispose()), 'subagent-presets: agy style and controller')
  ctx.effect(() => mountStyle('@aiwayds/dsh-subagent-registry:settings', __SETTINGS_CSS__), 'subagent-registry: settings tab style')
  ctx.effect(() => mountStyle('@aiwayds/dsh-subagent-registry:widget', __WIDGET_CSS__, () => widgetController.dispose()), 'subagent-registry: widget style and controller')

  ctx.effect(() => {
    let disposed = false
    let poll: ReturnType<typeof setInterval> | undefined
    let mainRegistered = false
    let mainDisposers: (() => void)[] = []
    let sidebarRegistered = false
    let sidebarDispose: (() => void) | undefined
    let activeTab: SubagentTab = 'presets'
    let visibility: PanelVisibility = { showPresets: true, showAgy: true, showInSidebar: readShowInSidebar(), language: fallbackLanguage }
    let appliedMainKey: string | undefined
    const mainKeyOf = (value: PanelVisibility): string => `${value.showPresets}:${value.showAgy}`
    const shouldShowMain = (value: PanelVisibility): boolean => value.showPresets || value.showAgy
    const shouldShowSidebar = (value: PanelVisibility): boolean => shouldShowMain(value) && value.showInSidebar !== false

    const unregisterMain = (): void => {
      for (; mainDisposers.length > 0;) mainDisposers.pop()?.()
      mainRegistered = false
      appliedMainKey = undefined
    }

    const unregisterSidebar = (): void => {
      const dispose = sidebarDispose
      sidebarDispose = undefined
      sidebarRegistered = false
      dispose?.()
    }

    const unregisterAll = (): void => {
      unregisterSidebar()
      unregisterMain()
    }

    /** Register `main` and `conversation.input.dock`; independent from `sidebar.panellist`. */
    const registerMain = (): void => {
      if (disposed || !shouldShowMain(visibility)) return
      const disposeMain = ctx.slots.inject('main', () => ctx.slots.register({
        name: 'main', key: PANEL_ID,
        inject: () => ({
          controller, agyController, tabRequest: tabRequestSource,
          showPresets: visibility.showPresets, showAgy: visibility.showAgy, language: visibility.language,
          initialActive: activeTab,
          onActiveChange: (tab: SubagentTab) => { activeTab = tab },
        }),
      }, SubagentPage))
      if (typeof disposeMain === 'function') mainDisposers.push(disposeMain)
      // Wrapped: a host that never declares the composer dock must lose only this
      // widget, never the manager page or the sidebar entry beside it. rc.1 types
      // the injection callback as `() => SlotInjectionEffect`, so the caught
      // failure returns a no-op disposer instead of `undefined`: the injection
      // stays well-formed while nothing is registered.
      const disposeWidget = ctx.slots.inject('conversation.input.dock', () => { try { return ctx.slots.register({
        name: 'conversation.input.dock', id: 'subagent-status', order: 6,
        inject: () => ({
          controller: widgetController,
          canOpenLocal: () => openLocalSubagent !== undefined,
          openLocal: (address: SubagentAddress) => { openLocalSubagent?.(address) },
          canOpenAgy: () => visibility.showAgy,
          openAgy: () => {
            activeTab = 'agy'
            requestTab('agy')
            ctx.layout.selectPanel(PANEL_ID)
          },
        }),
      }, SubagentWidgetDock) } catch { return () => {} } })
      if (typeof disposeWidget === 'function') mainDisposers.push(disposeWidget)
      mainRegistered = true
      appliedMainKey = mainKeyOf(visibility)
    }

    const registerSidebar = (): void => {
      if (disposed || sidebarRegistered || !shouldShowSidebar(visibility)) return
      const disposeSidebar = ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
        name: 'sidebar.panellist', id: PANEL_ID, label: PANEL_LABEL, order: 50,
      }, SubagentIcon))
      if (typeof disposeSidebar === 'function') sidebarDispose = disposeSidebar
      sidebarRegistered = true
    }

    const sync = (next: PanelVisibility): void => {
      if (disposed) return
      visibility = next
      if (!shouldShowMain(next)) {
        unregisterAll()
        return
      }
      const nextMainKey = mainKeyOf(next)
      if (!mainRegistered || appliedMainKey !== nextMainKey) {
        if (mainRegistered) unregisterMain()
        registerMain()
      }
      if (shouldShowSidebar(next)) registerSidebar()
      else unregisterSidebar()
    }

    const sameRuns = (a: Record<string, number> | undefined, b: Record<string, number> | undefined): boolean => {
      if (a === b) return true
      if (a === undefined || b === undefined) return false
      const aKeys = Object.keys(a)
      const bKeys = Object.keys(b)
      return aKeys.length === bKeys.length && aKeys.every(key => a[key] === b[key])
    }
    /** Live timeout/language are refreshed on every read; `sidebar` is the registration fact. */
    const readFacts = (value: SubagentList): PanelVisibility => {
      const supplied = value[AGY_LIST_TIMEOUT_FIELD]
      const nextTimeoutMs = typeof supplied === 'number' && Number.isFinite(supplied) ? supplied : undefined
      // The dock retires an external row once the host reports its parent
      // session has zero in-flight agy runs. Keep only entries whose value is
      // a non-negative finite number; anything else (old server, junk) leaves
      // the whole dictionary undefined and keeps the deadline logic.
      const suppliedRuns = value.agyActiveRuns
      let nextRuns: Record<string, number> | undefined
      if (suppliedRuns !== null && typeof suppliedRuns === 'object') {
        const runs: Record<string, number> = {}
        for (const [key, runCount] of Object.entries(suppliedRuns as Record<string, unknown>)) {
          if (typeof runCount === 'number' && Number.isFinite(runCount) && runCount >= 0) runs[key] = runCount
        }
        nextRuns = runs
      }
      const widgetInputsChanged = nextTimeoutMs !== agyBackgroundTimeoutMs || !sameRuns(nextRuns, agyActiveRunsByParent)
      agyBackgroundTimeoutMs = nextTimeoutMs
      agyActiveRunsByParent = nextRuns
      const language = resolveLanguage(value.language, fallbackLanguage)
      agyController.setLanguage(language)
      widgetController.setLanguage(language)
      widgetController.setMaxRows(value.widgetMaxRows)
      // Trigger widget re-reduction only when the host's external-run hint or
      // timeout actually changed; otherwise avoid waking the dock every 3s.
      if (widgetInputsChanged) void widgetController.load(false)
      return {
        showPresets: value.sidebar?.presets !== false,
        showAgy: value.sidebar?.agy !== false,
        showInSidebar: readShowInSidebar(),
        language,
      }
    }

    let resyncInFlight = false
    const resync = async (): Promise<void> => {
      if (disposed || resyncInFlight) return
      resyncInFlight = true
      try {
        const reply = await client.call<SubagentList>('list', null)
        if (reply.ok && !disposed) sync(readFacts(reply.value))
      } catch {
        // A failed re-read keeps the last known visibility rather than tearing down the entry.
      } finally {
        resyncInFlight = false
      }
    }
    // Settings-page writes notify through the config form immediately: update
    // `showInSidebar` synchronously so only `sidebar.panellist` mounts/unmounts
    // without waiting for the RPC round-trip, and still refresh list facts.
    const unsubVisibility = subscribeVisibility(() => {
      if (disposed) return
      sync({ ...visibility, showInSidebar: readShowInSidebar() })
      void resync()
    })

    void (async () => {
      // First frame keeps the fail-open bootstrap: a failed read or a reply
      // without `sidebar` still registers both tabs (while honoring local showInSidebar).
      let initial: PanelVisibility = { showPresets: true, showAgy: true, showInSidebar: readShowInSidebar(), language: fallbackLanguage }
      try {
        const reply = await client.call<SubagentList>('list', null)
        if (reply.ok) initial = readFacts(reply.value)
      } catch {
        // A failed bootstrap must not block this or any other client feature.
      }
      if (disposed) return
      visibility = initial
      sync(initial)
      // The agy poll only runs while its tab is mounted, and the whole entry can
      // unregister, so recovery needs an independent lightweight list reader.
      if (typeof setInterval === 'function') {
        poll = setInterval(() => { void resync() }, RESYNC_MS)
        ;(poll as unknown as { unref?: () => void } | undefined)?.unref?.()
      }
    })()
    return () => {
      disposed = true
      unsubVisibility()
      if (poll !== undefined) clearInterval(poll)
      unregisterAll()
    }
  }, 'subagent-presets: live conditional tabbed registration')
}
