/**
 * Pure read-side resolution for per-agent inline switches.
 *
 * The module performs no IO and knows nothing about the host. Callers supply
 * the already-composed model profile, agent frontmatter, deployment defaults,
 * and (when available) the effective model's supported reasoning efforts.
 * Omitted switch fields mean "follow"; malformed hand-edited values degrade to
 * "follow" instead of throwing.
 *
 * @module dsh-subagent-registry/agent-switches
 */
/** Kept aligned with agents-dir.ts; type-only import keeps this module IO-free. */
const THINKING_LEVELS = ['off', 'low', 'medium', 'high', 'xhigh', 'max'];
/** Prefix identifying the profile-local inline settings in a downgrade notice. */
export const AGENT_SWITCH_NOTICE_PREFIX = 'Inline switch settings for this profile: ';
/** Reason appended when the effective model does not support the selected effort. */
export const AGENT_SWITCH_THINKING_UNSUPPORTED_NOTICE = 'the effective model does not support the selected thinking level, so the thinking setting was ignored.';
function isRecord(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}
function nonEmptyString(value) {
    if (typeof value !== 'string')
        return undefined;
    const trimmed = value.trim();
    return trimmed === '' ? undefined : trimmed;
}
/** Match splitModel's first-slash convention, but require both route parts. */
function completeModel(value) {
    const model = nonEmptyString(value);
    if (model === undefined)
        return undefined;
    const slash = model.indexOf('/');
    if (slash <= 0 || slash === model.length - 1)
        return undefined;
    const provider = model.slice(0, slash).trim();
    const modelId = model.slice(slash + 1).trim();
    return provider === '' || modelId === '' ? undefined : `${provider}/${modelId}`;
}
function thinkingLevel(value) {
    return typeof value === 'string' && THINKING_LEVELS.includes(value)
        ? value
        : undefined;
}
function positiveInteger(value) {
    return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : undefined;
}
function resumeMode(value) {
    return value === 'auto' || value === 'opt-in' || value === 'off' ? value : undefined;
}
/**
 * Normalize one raw agentSwitches entry. Invalid fields are omitted (follow),
 * while valid sibling fields survive. The built-in agy row uses its own keys,
 * so an agentSwitches.agy entry is always ignored.
 */
export function normalizeAgentSwitch(raw, agentName) {
    if (agentName === 'agy' || !isRecord(raw))
        return {};
    const normalized = {};
    const model = completeModel(raw.model);
    const thinking = thinkingLevel(raw.thinking);
    const maxRounds = positiveInteger(raw.maxRounds);
    if (model !== undefined)
        normalized.model = model;
    if (thinking !== undefined)
        normalized.thinking = thinking;
    if (raw.dispatch === 'foreground' || raw.dispatch === 'background')
        normalized.dispatch = raw.dispatch;
    if (raw.resume === 'on' || raw.resume === 'off')
        normalized.resume = raw.resume;
    if (maxRounds !== undefined)
        normalized.maxRounds = maxRounds;
    return normalized;
}
function profileModel(profile) {
    return nonEmptyString(profile?.model);
}
function profileThinking(profile) {
    return thinkingLevel(profile?.thinking);
}
function isEffortList(efforts) {
    return Array.isArray(efforts);
}
function effortIsSupported(thinking, efforts) {
    if (thinking === undefined || efforts === undefined || efforts === null)
        return true;
    return isEffortList(efforts) ? efforts.includes(thinking) : efforts.has(thinking);
}
/**
 * Resolve one agent's effective switch values.
 *
 * Priority: inline switch > composed model profile > frontmatter > deployment
 * default. Dispatch falls back to foreground; cap falls back to null. Explicit
 * tool arguments are deliberately not accepted here: T3 merges background and
 * resume/fresh at the call site. Orphan dictionary entries are never read.
 */
export function resolveAgentSwitches(agentName, input) {
    const switchMap = isRecord(input.switches) ? input.switches : undefined;
    const rawSwitch = switchMap !== undefined && Object.prototype.hasOwnProperty.call(switchMap, agentName)
        ? switchMap[agentName]
        : undefined;
    const agentSwitch = normalizeAgentSwitch(rawSwitch, agentName);
    const model = agentSwitch.model
        ?? profileModel(input.modelProfile)
        ?? profileModel(input.frontmatter)
        ?? profileModel(input.defaults);
    let thinking = agentSwitch.thinking
        ?? profileThinking(input.modelProfile)
        ?? profileThinking(input.frontmatter)
        ?? profileThinking(input.defaults);
    let notice;
    if (!effortIsSupported(thinking, input.efforts)) {
        notice = AGENT_SWITCH_NOTICE_PREFIX
            + `thinking level "${thinking}" is not supported by effective model "${model ?? '(inherited)'}"; `
            + AGENT_SWITCH_THINKING_UNSUPPORTED_NOTICE;
        thinking = undefined;
    }
    const frontmatterBackground = input.frontmatter?.background;
    const dispatch = agentSwitch.dispatch
        ?? (typeof frontmatterBackground === 'boolean'
            ? (frontmatterBackground ? 'background' : 'foreground')
            : 'foreground');
    const dispatchSource = agentSwitch.dispatch !== undefined
        ? 'switch'
        : typeof frontmatterBackground === 'boolean' ? 'frontmatter' : 'default';
    const pluginResume = resumeMode(input.defaults?.resume) ?? 'auto';
    const resumeFollowOptIn = agentSwitch.resume === undefined && pluginResume === 'opt-in';
    const resume = agentSwitch.resume === 'on'
        ? 'auto'
        : agentSwitch.resume === 'off' ? 'off' : pluginResume;
    const cap = agentSwitch.maxRounds ?? positiveInteger(input.frontmatter?.maxRounds) ?? null;
    const disabledByBackground = dispatch === 'background';
    return {
        ...(model === undefined ? {} : { model }),
        ...(thinking === undefined ? {} : { thinking }),
        dispatch,
        dispatchSource,
        resume,
        resumeFollowOptIn,
        disabledByBackground,
        cap,
        ...(notice === undefined ? {} : { notice }),
    };
}
//# sourceMappingURL=agent-switches.js.map