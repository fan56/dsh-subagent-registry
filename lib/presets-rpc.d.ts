import type { Context } from '@deepseek-ai/cordis';
import { type AgySwitchPatch, type BuiltinMemberRow, type Language, type SwitchPatch, type SwitchSetEffective } from './preset-contract.ts';
import type { RegistryConfigPlan } from './subagents-command.ts';
/**
 * Root-ctx seams for the agy branch. Structurally mirrors line ①'s
 * `PresetsRpcAgyDeps` (readBuiltinMembers / setAgySwitch /
 * getAgyBackgroundTimeoutMs / isAgyTabVisible) under a distinct name so a merge
 * keeps both declarations instead of raising a duplicate-identifier error.
 * The row/patch shapes are deliberately loose: line ①'s richer types are
 * assignable to them, so its injected object drops in unchanged post-merge.
 */
export interface AgySwitchDelegate {
    readBuiltinMembers: () => readonly {
        id: string;
        enabled: boolean;
        effective: SwitchSetEffective;
    }[];
    setAgySwitch: (patch: SwitchPatch) => Promise<{
        id: string;
        enabled: boolean;
        effective: SwitchSetEffective;
    }>;
    getAgyBackgroundTimeoutMs: () => number;
    isAgyTabVisible: () => boolean;
}
/** Root-ctx config seams for file agents (the handler runs on a web sub-ctx). */
export interface SwitchSetDeps {
    /** `writeRegistryConfig(ctx, plan)` bound to the plugin root ctx. */
    writeConfig: (plan: RegistryConfigPlan) => Promise<string | undefined>;
    /** Latest committed config snapshot (value + revision) from the root ctx. */
    readConfig: () => {
        current: Record<string, unknown>;
        revision?: number;
    };
}
/**
 * Root-ctx closures for the agy member row (injected from index.ts's inject
 * call site — the handler's shadow context cannot read them). `setAgySwitch`
 * is the write seam for the line-2 `switch-set` agy branch, which the
 * switch-set endpoint now calls (post-merge wiring).
 */
export interface PresetsRpcAgyDeps {
    readBuiltinMembers: () => readonly BuiltinMemberRow[];
    setAgySwitch: (patch: AgySwitchPatch) => Promise<BuiltinMemberRow>;
    getAgyBackgroundTimeoutMs: () => number;
    /** false when `hideAgyEntry` is set (the External tasks tab is hidden). */
    isAgyTabVisible: () => boolean;
}
/** Public exact Connection routes inherit the /api authentication and Host/Origin fence. */
export declare function registerPresetsRpc(ctx: Context, directory: string, refreshRoster: () => Promise<void>, getLanguage: () => Language, agyDeps?: PresetsRpcAgyDeps, switchDeps?: SwitchSetDeps): Promise<void>;
