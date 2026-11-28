/**
 * Server-side data layer for the built-in agy member row (subagents page).
 * No UI here: the presets `list` handler consumes {@link createAgyMemberReader}'s
 * `readBuiltinMembers()`, and the line-2 `switch-set` endpoint (plus T7b's hot
 * sync) calls {@link createAgySwitchWriter}'s `setAgySwitch()`. All host seams
 * are injected so roster-shape reads stay synchronous and every decision is
 * unit-testable without a live host.
 *
 * Values shown are the volatile config live values (`agyEnabled`, `agyModel`,
 * `agyThinking`, `agyBackground`); nothing is hardcoded. Model suggestions are
 * advisory, never a whitelist (arbitration A2) — validation happens at
 * dispatch time under the 0.25.1 semantics.
 *
 * @module agy-switches
 */
import { builtinAgyEdition } from "./builtin-agy.js";
/**
 * Static fallback model families, same content as the test fixture's
 * MODEL_FAMILIES (fake-acp-agent.mjs). Advisory only: three of these families
 * are being decommissioned by agy, so the observed list always wins when
 * non-empty and arbitrary free text is never rejected here (A2).
 */
export const STATIC_AGY_MODEL_FAMILIES = [
    'gemini-4-neon', 'gemini-4-carbon', 'gemini-4-argon', 'gemini-4-hydrogen',
    'gemini-pro-orchestrator-neon', 'gemini-pro-orchestrator', 'gemini-pro-orchestrator-argon',
    'gemini-3.8-flash', 'claude-opus-5-5', 'claude-sonnet-5-5', 'gpt-oss-120b-medium',
];
/** Suggestion list for the thinking control: the reset choice plus the four tiers. */
export const STATIC_AGY_THINKING_OPTIONS = ['default', 'low', 'medium', 'high', 'xhigh'];
/** Switch fields the agy member never accepts (`fixed_switch` on write). */
const AGY_FIXED_KEYS = new Set(['dispatch', 'resume', 'maxRounds']);
/** Build an RPC-shaped error: a `code`, an optional `field`, a zh message. */
function agySwitchError(code, message, field) {
    return Object.assign(new Error(message), { code, ...(field === undefined ? {} : { field }) });
}
const FIXED_FIELD_LABELS = {
    dispatch: '运行方式',
    resume: '断点续跑',
    maxRounds: '轮次上限',
};
/** The agy availability verdict, evaluated independently of the enable toggle. */
function availabilityOf(deps) {
    if (deps.resolveAgyCommand() === undefined) {
        const reason = deps.resolveAgyCommandFailureReason() ?? 'command not resolved';
        return { ok: false, reason };
    }
    if (!deps.hasSubprocessService())
        return { ok: false, reason: 'subprocess service unavailable' };
    if (deps.hasUserAgyFile())
        return { ok: false, reason: 'user agy.md shadows the built-in member' };
    return { ok: true };
}
/** Model suggestions: the observed list when non-empty, else the static families. */
export function agyModelOptions(observed) {
    return observed.length > 0 ? observed : STATIC_AGY_MODEL_FAMILIES.map((value) => ({ value }));
}
/** Build one `BuiltinMemberRow` from the live values; only `agy` exists today. */
function agyRow(deps) {
    const live = deps.readLive();
    const dispatch = live.background ? 'background' : 'foreground';
    const disabled = live.disabledAgents.includes('agy');
    return {
        id: 'agy',
        displayName: builtinAgyEdition(deps.language).displayName,
        enabled: live.enabled && !disabled,
        // An empty config value means "follow agy's default": the key is omitted
        // instead of carrying an explicit undefined.
        // Fixed entries (dispatch/resume/maxRounds) are not "user set" values:
        // echoing them in `switches` would mark a greyed control as "已指定".
        // `effective` below still reports the dispatch the row actually uses.
        switches: {
            ...(live.model === '' ? {} : { model: live.model }),
            ...(live.thinking === '' ? {} : { thinking: live.thinking }),
        },
        effective: {
            ...(live.model === '' ? {} : { model: live.model }),
            ...(live.thinking === '' ? {} : { thinking: live.thinking }),
            dispatch,
            resume: live.resume,
        },
        fixed: { dispatch: true, resume: true, maxRounds: true },
        availability: availabilityOf(deps),
        modelOptions: agyModelOptions(deps.observedModelOptions()),
        thinkingOptions: STATIC_AGY_THINKING_OPTIONS,
    };
}
/** `readBuiltinMembers()` for the presets `list` reply (one row: agy). */
export function createAgyMemberReader(deps) {
    return () => [agyRow(deps)];
}
/** Merge `agy` out of the disabled list; returns undefined when already absent. */
function withoutAgy(disabled) {
    if (!disabled.includes('agy'))
        return undefined;
    return disabled.filter((name) => name !== 'agy');
}
/** Merge `agy` into the disabled list; returns undefined when already present. */
function withAgy(disabled) {
    if (disabled.includes('agy'))
        return undefined;
    return [...disabled, 'agy'];
}
/**
 * Write the agy switches into the volatile config keys. `null` resets a key to
 * its schema default (`agyEnabled` false, `agyModel`/`agyThinking` '').
 * `enable: true` also removes agy from `disabledAgents`; `enable: false` moves
 * it in. Fixed fields (dispatch/resume/maxRounds) are refused with
 * `fixed_switch`; a disable while runs are in flight is refused with
 * `agy_busy` and nothing is persisted. On success the T7b hot-sync hook runs
 * first, then the roster refresh, and the fresh row is returned as the
 * authoritative post-write snapshot.
 */
export function createAgySwitchWriter(deps) {
    return async (patch) => {
        if (patch === null || typeof patch !== 'object' || Array.isArray(patch)) {
            throw agySwitchError('invalid_input', 'patch 必须是对象');
        }
        for (const key of Object.keys(patch)) {
            if (AGY_FIXED_KEYS.has(key)) {
                throw agySwitchError('fixed_switch', `agy 的「${FIXED_FIELD_LABELS[key]}」由配置固定，不可修改`, key);
            }
            if (key !== 'enable' && key !== 'model' && key !== 'thinking') {
                throw agySwitchError('invalid_input', `不支持的开关字段：${key}`, key);
            }
        }
        const record = patch;
        if (record.enable !== undefined && record.enable !== null && typeof record.enable !== 'boolean') {
            throw agySwitchError('invalid_input', 'enable 必须是布尔或 null', 'enable');
        }
        if (record.model !== undefined && record.model !== null && typeof record.model !== 'string') {
            throw agySwitchError('invalid_input', 'model 必须是字符串或 null', 'model');
        }
        if (record.thinking !== undefined && record.thinking !== null && typeof record.thinking !== 'string') {
            throw agySwitchError('invalid_input', 'thinking 必须是字符串或 null', 'thinking');
        }
        const thinking = record.thinking;
        if (typeof thinking === 'string' && thinking !== '' && thinking !== 'default'
            && !STATIC_AGY_THINKING_OPTIONS.slice(1).includes(thinking)) {
            throw agySwitchError('invalid_input', `thinking 必须是 default、low、medium、high、xhigh 或 null`, 'thinking');
        }
        // Busy check BEFORE any persist: refuse a disable while runs are in
        // flight. `enable: null` also maps to off below (the schema-default
        // reset), so it must clear the same refusal — not just an explicit false.
        if ((record.enable === false || record.enable === null) && deps.providerActive() > 0) {
            throw agySwitchError('agy_busy', 'agy 有任务在运行，先停止再关闭');
        }
        const live = deps.readLive();
        const enable = record.enable;
        if (enable === undefined && record.model === undefined && thinking === undefined)
            return agyRow(deps);
        const failure = await deps.persistOps((current) => {
            const ops = [];
            if (enable !== undefined) {
                // null resets to the schema default (false); false also parks agy in
                // disabledAgents; true also unparks it (one write, no toggle gap).
                // Merge against the COMMITTED snapshot on every attempt so a conflict
                // retry cannot overwrite a concurrent writer's disabledAgents (P1-2.4).
                const enabled = enable === true;
                ops.push({ op: 'set', path: ['agyEnabled'], value: enabled });
                const disabled = Array.isArray(current.disabledAgents)
                    ? current.disabledAgents.filter((name) => typeof name === 'string')
                    : live.disabledAgents;
                const nextDisabled = enabled ? withoutAgy(disabled) : withAgy(disabled);
                if (nextDisabled !== undefined)
                    ops.push({ op: 'set', path: ['disabledAgents'], value: nextDisabled });
            }
            if (record.model !== undefined)
                ops.push({ op: 'set', path: ['agyModel'], value: record.model ?? '' });
            if (thinking !== undefined) {
                ops.push({ op: 'set', path: ['agyThinking'], value: thinking === 'default' ? '' : thinking });
            }
            return ops;
        });
        if (failure !== undefined)
            throw agySwitchError('write_failed', `agy 开关写入失败：${failure}`);
        // The wired hook (syncAgyProvider) registers/unregisters the provider and
        // refreshes the roster exactly once. Await it so the reply only returns
        // after the provider has converged; deployments without the hook fall back
        // to the plain roster refresh.
        if (deps.onSwitchWritten !== undefined)
            await deps.onSwitchWritten({ enable: enable !== undefined });
        else
            await deps.refreshRoster();
        return agyRow(deps);
    };
}
//# sourceMappingURL=agy-switches.js.map