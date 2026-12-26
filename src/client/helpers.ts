import { createElement, type ReactNode } from 'react'
import type { ModelCatalog, ModelCatalogModel, ModelProviderGroup } from '@deepseek-ai/dsh-api-settings-controller/types'
import type { Language } from '../preset-contract.ts'

export const LANGUAGES: readonly Language[] = ['zh', 'en', 'ru', 'es']

export const resolveLanguage = (value: unknown, fallback: Language = 'zh'): Language =>
  typeof value === 'string' && (LANGUAGES as readonly string[]).includes(value) ? value as Language : fallback

export const pickStrings = <T>(tables: Record<Language, T>, lang: Language | undefined): T =>
  tables[resolveLanguage(lang)]

/** Tiny external-store base; snapshots listeners so unsubscribes never skip siblings. */
export class ExternalStore<S> {
  protected snapshot: S
  private readonly listeners = new Set<() => void>()
  protected disposed = false
  constructor(initial: S) { this.snapshot = initial }
  getSnapshot = (): S => this.snapshot
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }
  protected publish(patch: Partial<S>): void {
    if (this.disposed) return
    this.snapshot = { ...this.snapshot, ...patch }
    for (const listener of [...this.listeners]) listener()
  }
  dispose(): void { this.disposed = true; this.listeners.clear() }
}

const catalogCache = new WeakMap<ModelCatalog, ReadonlyMap<string, ModelCatalogModel>>()
const EMPTY_CATALOG: ReadonlyMap<string, ModelCatalogModel> = new Map()

/** WeakMap-cached `provider/model` -> model metadata lookup. */
export function indexCatalog(catalog?: ModelCatalog): ReadonlyMap<string, ModelCatalogModel> {
  if (!catalog) return EMPTY_CATALOG
  let index = catalogCache.get(catalog)
  if (index === undefined) {
    const map = new Map<string, ModelCatalogModel>()
    for (const g of catalog.groups ?? []) for (const m of g.models) map.set(`${g.id}/${m.id}`, m)
    catalogCache.set(catalog, map)
    index = map
  }
  return index
}

/** Shared `<optgroup>` choices for PresetsPage and AgentSwitchStrip. */
export const renderCatalogOptgroups = (groups: readonly ModelProviderGroup[]): ReactNode[] =>
  groups.map(g => createElement('optgroup', { key: g.id, label: g.name },
    g.models.map((m: { id: string; name?: string }) =>
      createElement('option', { key: `${g.id}/${m.id}`, value: `${g.id}/${m.id}` }, `${m.name} (${g.id}/${m.id})`))))
