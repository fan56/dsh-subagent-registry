import type { Context } from '@deepseek-ai/cordis';
import { type AgySwitchPatch, type BuiltinMemberRow, type Language } from './preset-contract.ts';
import type { RegistryConfigPlan } from './subagents-command.ts';
/** Root-ctx config seams for file agents (the handler runs on a web sub-ctx). */
export interface SwitchSetDeps {
    /** `writeRegistryConfig(ctx, plan)` bound to the plugin root ctx. */
    writeConfig: (plan: RegistryConfigPlan) => Promise<string | undefined>;
    /** Latest committed config snapshot (value + revision) from the root ctx. */
    readConfig: () => {
        current: Record<string, unknown>;
        revision?: number;
    };
    /**
     * Optional `composeAgentRuntime` seam (issue#41-2). When present it fills the
     * model-profile layer into file-effective resolution and the `list` rows'
     * `modelProfile` field; when absent both stay profile-blind — byte-identical
     * to the pre-seam behavior. The panel closure must call it exactly like the
     * runtime side does (see index.ts's inject site).
     */
    composeProfile?: (agent: string, base: {
        model?: string | null;
        thinking?: string | null;
    }) => {
        model?: string;
        thinking?: string;
    };
}
/**
 * Root-ctx closures for the agy member row (injected from index.ts's inject
 * call site — the handler's shadow context cannot read them). `setAgySwitch`
 * is the write seam for the `switch-set` agy branch, which the endpoint calls.
 */
export interface PresetsRpcAgyDeps {
    readBuiltinMembers: () => readonly BuiltinMemberRow[];
    setAgySwitch: (patch: AgySwitchPatch) => Promise<BuiltinMemberRow>;
    getAgyBackgroundTimeoutMs: () => number;
    /** In-flight agy runs keyed by the parent Agent's session id. */
    getAgyActiveRuns: () => Record<string, number>;
    /** Live cap on the in-conversation dock's rows (1–10, default 3). */
    getWidgetMaxRows: () => number;
    /** false when `hidePresetsEntry` is set (the Subagents tab is hidden). */
    isPresetsTabVisible: () => boolean;
    /** false when `hideAgyEntry` is set (the External tasks tab is hidden). */
    isAgyTabVisible: () => boolean;
}
/** Public exact Connection routes inherit the /api authentication and Host/Origin fence. */
export declare function registerPresetsRpc(ctx: Context, directory: string, refreshRoster: () => Promise<void>, getLanguage: () => Language, agyDeps?: PresetsRpcAgyDeps, switchDeps?: SwitchSetDeps): Promise<void>;
