import { type ReactNode } from 'react';
import type { ModelCatalog, ModelCatalogModel, ModelProviderGroup } from '@deepseek-ai/dsh-api-settings-controller/types';
import type { Language } from '../preset-contract.ts';
export declare const LANGUAGES: readonly Language[];
export declare const resolveLanguage: (value: unknown, fallback?: Language) => Language;
export declare const pickStrings: <T>(tables: Record<Language, T>, lang: Language | undefined) => T;
/** Tiny external-store base; snapshots listeners so unsubscribes never skip siblings. */
export declare class ExternalStore<S> {
    protected snapshot: S;
    private readonly listeners;
    protected disposed: boolean;
    constructor(initial: S);
    getSnapshot: () => S;
    subscribe: (listener: () => void) => (() => void);
    protected publish(patch: Partial<S>): void;
    dispose(): void;
}
/** WeakMap-cached `provider/model` -> model metadata lookup. */
export declare function indexCatalog(catalog?: ModelCatalog): ReadonlyMap<string, ModelCatalogModel>;
/** Shared `<optgroup>` choices for PresetsPage and AgentSwitchStrip. */
export declare const renderCatalogOptgroups: (groups: readonly ModelProviderGroup[]) => ReactNode[];
