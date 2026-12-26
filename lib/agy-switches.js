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
import { AGY_THINKING_LEVELS_WITH_DEFAULT, AGY_THINKING_TIERS, codedError, isRecord } from "./shared.js";
import { disabledAgentsOp } from "./subagents-command.js";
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
export const STATIC_AGY_THINKING_OPTIONS = AGY_THINKING_LEVELS_WITH_DEFAULT;
export const AGY_FIXED_KEYS = new Set(['dispatch', 'resume', 'maxRounds']);
const FIXED_FIELD_LABELS = {
    dispatch: '运行方式',
    resume: '断点续跑',
    maxRounds: '轮次上限',
};
/** Validate an agy switch patch; shared by createAgySwitchWriter and presets-rpc. */
export function validateAgySwitchPatch(patch, opts = {}) {
    if (!isRecord(patch))
        throw codedError('invalid_input', 'patch 必须是对象');
    for (const key of Object.keys(patch)) {
        if (AGY_FIXED_KEYS.has(key)) {
            const label = opts.labelFixed ? FIXED_FIELD_LABELS[key] : key;
            throw codedError('fixed_switch', `agy 的「${label}」由配置固定，不可修改`, key);
        }
        if (key !== 'enable' && key !== 'model' && key !== 'thinking') {
            throw codedError('invalid_input', `不支持的开关字段：${key}`, key);
        }
    }
    if (patch.enable !== undefined && patch.enable !== null && typeof patch.enable !== 'boolean') {
        throw codedError('invalid_input', 'enable 必须是布尔或 null', 'enable');
    }
    if (patch.model !== undefined && patch.model !== null) {
        if (typeof patch.model !== 'string')
            throw codedError('invalid_input', 'model 必须是字符串或 null', 'model');
        if (!opts.allowEmptyModel && patch.model.trim() === '') {
            throw codedError('invalid_input', 'model 必须是非空字符串', 'model');
        }
    }
    if (patch.thinking !== undefined && patch.thinking !== null) {
        if (typeof patch.thinking !== 'string')
            throw codedError('invalid_input', 'thinking 必须是字符串或 null', 'thinking');
        if (patch.thinking !== '' && patch.thinking !== 'default'
            && !AGY_THINKING_TIERS.includes(patch.thinking)) {
            throw codedError('invalid_input', 'thinking 必须是 default、low、medium、high、xhigh 或 null', 'thinking');
        }
    }
}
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
export function createAgySwitchWriter(deps) {
    return async (patch) => {
        validateAgySwitchPatch(patch, { allowEmptyModel: true, labelFixed: true });
        const record = patch;
        const thinking = record.thinking;
        // Busy check BEFORE any persist: refuse a disable while runs are in
        // flight. `enable: null` also maps to off below (the schema-default
        // reset), so it must clear the same refusal — not just an explicit false.
        if ((record.enable === false || record.enable === null) && deps.providerActive() > 0) {
            throw codedError('agy_busy', 'agy 有任务在运行，先停止再关闭');
        }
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
                const op = disabledAgentsOp(current, enabled ? [] : ['agy'], enabled ? ['agy'] : []);
                if (op !== undefined)
                    ops.push(op);
            }
            if (record.model !== undefined)
                ops.push({ op: 'set', path: ['agyModel'], value: record.model ?? '' });
            if (thinking !== undefined) {
                ops.push({ op: 'set', path: ['agyThinking'], value: thinking === 'default' ? '' : thinking });
            }
            return ops;
        });
        if (failure !== undefined)
            throw codedError('write_failed', `agy 开关写入失败：${failure}`);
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