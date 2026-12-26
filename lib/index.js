/**
 * dsh-subagent-registry — register locally-defined custom agents.
 *
 * At session startup this plugin registers two tools (both names
 * configurable): `use_agent` calls any agent defined in
 * `~/.dsh/agents/<name>.md` by name — foreground activation with interrupted-run
 * resume, or (since dsh v0.1.2-alpha.4) a durable `background` conversation
 * that returns the child's id immediately; and `ask_agent` sends a follow-up
 * to a background run and waits for its reply, closing the parent↔child
 * interaction loop on top of the continuation manager's bidirectional
 * `sendMessage`. Each custom agent runs as its own subagent with the file
 * body as its persona, through the already-assembled `spawn` provider. No
 * patch to the dsh base's own tool-subagent; the roster is surfaced directly
 * in the tool description so the model can dispatch by name.
 *
 * @module dsh-subagent-registry
 */
import { readFile } from 'node:fs/promises';
import { statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import z from '@deepseek-ai/schemastery';
import { SUBAGENT_WIDGET_MAX_ROWS_DEFAULT, SUBAGENT_WIDGET_ROW_MAX, SUBAGENT_WIDGET_ROW_MIN, normalizeWidgetMaxRows } from "./preset-contract.js";
import { createUserMessage } from '@deepseek-ai/dsh-llm';
import { asVolatileRef } from "./ptc/config.js";
import { ACP_CODES, classifyAcpError } from "./acp/errors.js";
import { AgyAcpProvider, abandonedAgyRunCount } from "./acp/provider.js";
import { lastSeenModelOptions } from "./acp/run.js";
import { createCodemodeTool } from "./ptc/runner.js";
import { createUsageLog } from "./ptc/usage.js";
import { ptcConfigOf } from "./ptc/config.js";
import { resolveUsageDir } from "./ptc/paths.js";
import { makePtcEnabledReader, registerSubagentsCommand, writeRegistryConfig, SUBAGENTS_SETTINGS_NAMESPACE } from "./subagents-command.js";
import { createAgyMemberReader, createAgySwitchWriter } from "./agy-switches.js";
/** Mirrors dsh-skill's bundled-skill rank (a non-load-bearing ordering hint;
 *  the constant is hardcoded there too). Local copy — see the type-import
 *  note above for why dsh-skill is not loaded at runtime here. */
const BUNDLED_SKILL_RANK = 600;
import { agentsDir, expandHome, THINKING_LEVELS } from "./agents-dir.js";
import { seedBundledAgents } from "./seed-defaults.js";
import { builtinAgyIgnoringToggle, isForegroundRoundCapChild, runAgentTool, visibleBuiltinAgy, } from "./tool-run-agent.js";
import { askAgentTool } from "./interactive.js";
import { registerDelegationGuidance } from "./delegation-guidance.js";
import { registerPresetsRpc } from "./presets-rpc.js";
import { composeAgentRuntime } from "./profile-resolution.js";
import { mountPresetSupportRows } from "./preset-mount.js";
import { createRoundCapRuntime, installChildCompositionListener } from "./host-compat.js";
import { buildCappedNotice } from "./round-cap.js";
// Profile-aware runtime synthesis (the read side of the model-profile
// feature): dsh-tui-pi imports these from this package.
export { agentsDir, dshHome } from "./agents-dir.js";
export { readAgentMaxRounds } from "./agent-caps.js";
// Nested-delegation guard: exported so hosts and tests can assert the stable
// error code and the guarded call-site manifest.
export { assertTopLevelCaller, isRegistryChild, NestedDelegationError, NESTED_DELEGATION_ERROR_CODE, REGISTRY_DELEGATION_ENTRY_POINTS, } from "./caller-guard.js";
export { foregroundLabel, stripForegroundLabel } from "./resume.js";
// R3 entry point: ledger hardStopped first, persisted turn/end hook reason second.
export { wasRoundCapped } from "./round-cap.js";
export { composeAgentRuntime, readModelProfilesDoc, workspaceProfileName } from "./profile-resolution.js";
// Issue #9 seam: the runtime-mounted agent-preset support rows and the
// mount/unmount function, exported for the preset-mount regression test.
export { AGENT_PRESET_REGISTRY_ROW, SUBAGENT_MODEL_SELECTION_ROW, PRESET_SUPPORT_ROWS, mountPresetSupportRows, } from "./preset-mount.js";
// ---------------------------------------------------------------------------
// Entry surface: agent tools only
// ---------------------------------------------------------------------------
// Dispatch/resume is reachable ONLY through the agent tools this plugin
// registers (`use_agent` / `ask_agent`, names configurable). The handler
// modules (`tool-run-agent.ts`, `resume.ts`, `caller-guard.ts`) are internal:
// there is no CLI binary, HTTP/API route, or public package export that calls
// them directly — the package `exports` map exposes no start/resume subpath.
// A host CLI/API delegation therefore travels through the same tool and the
// same top-level caller guard. Do not open a second entry point.
export const name = 'dsh-subagent-registry';
// --- Bundled skill -----------------------------------------------------------
/** Provider name under `ctx.skills`; doubles as the skill name. */
const SKILL_PROVIDER_NAME = 'dsh-subagent-registry-config';
/** Packaged skill body per language; `../skills/` resolves to the package root
 *  from both lib/ and src/. `zh` keeps the plain `SKILL.md` filename for
 *  backward compatibility (existing installs and the GitHub/manual path). */
const SKILL_BODY_URLS = {
    zh: new URL('../skills/dsh-subagent-registry-config/SKILL.md', import.meta.url),
    en: new URL('../skills/dsh-subagent-registry-config/SKILL.en.md', import.meta.url),
    ru: new URL('../skills/dsh-subagent-registry-config/SKILL.ru.md', import.meta.url),
    es: new URL('../skills/dsh-subagent-registry-config/SKILL.es.md', import.meta.url),
};
/** Resource base served with the skill so its relative links resolve. */
const SKILL_RESOURCE_BASE = {
    kind: 'directory',
    path: fileURLToPath(new URL('../skills/dsh-subagent-registry-config/', import.meta.url)),
};
const SKILL_INVOCATION = { modelInvocable: true, userInvocable: true };
/**
 * Routing descriptions, one per language; each must stay identical to the
 * frontmatter of the matching SKILL.<lang>.md file (asserted in tests) and
 * within the 500-char routing budget.
 */
const SKILL_DESCRIPTIONS = {
    zh: 'dsh 子代理注册表插件（@aiwayds/dsh-subagent-registry）使用与配置指南。凡涉及自定义子代理、use_agent/ask_agent、/registry-config 命令、agents 目录、agent .md 编写、子代理续跑，或要调整本插件配置时先读本指南：~/.dsh/agents/*.md frontmatter 全键、entry config 全键（agentsDir…language/disabledAgents/ptcEnabled/jev*）、opt-in agent 安装（ptc-subagent/minimal-subagent，试验性，默认关闭）、ask_user_question 代写向导、中断续跑、接入与使用体检。触发词：子代理、agent、use_agent、ask_agent、/registry-config、停用、disabledAgents、ptc、codemode、续跑、resume、体检、调试、没调用、语言。',
    en: 'Guide to the dsh subagent registry plugin. Covers custom subagents, use_agent/ask_agent, /registry-config, the agents dir, agent .md, resume, plugin config: ~/.dsh/agents/*.md frontmatter keys, entry config keys (agentsDir…/language/disabledAgents/ptcEnabled/jev*), opt-in installs (ptc-subagent/minimal-subagent; experimental, default off), ask_user_question wizard, diagnostics. Triggers: subagent, agent, /registry-config, disable, disabledAgents, ptc, codemode, resume, debug, язык.',
    ru: 'Руководство по плагину @aiwayds/dsh-subagent-registry: суб-агенты, use_agent/ask_agent, /registry-config, каталог agents, agent .md, resume, настройка: frontmatter ~/.dsh/agents/*.md, ключи entry config (disabledAgents/ptcEnabled/jev*), opt-in агенты (ptc-subagent/minimal-subagent; экспериментальные, по умолчанию выключены), ask_user_question, диагностика. Триггеры: суб-агент, agent, /registry-config, отключить, disabledAgents, ptc, codemode, resume, отладка, не вызывается, язык.',
    es: 'Guía de subagentes de dsh: use_agent/ask_agent, /registry-config, directorio agents, agent .md, reanudación; config: frontmatter de ~/.dsh/agents/*.md, entry config (agentsDir…/language/disabledAgents/ptcEnabled/jev*), agentes opcionales (ptc-subagent/minimal-subagent; experimentales, desactivados por defecto), asistente ask_user_question, diagnóstico. Activadores: subagente, agent, /registry-config, desactivar, disabledAgents, ptc, codemode, reanudar, depurar, no se invoca, idioma.',
};
/**
 * Build the bundled-skill provider for one language: the routing description
 * and the served body both follow the configured `language` (zh serves the
 * plain SKILL.md for backward compatibility). Built inside `apply` so the
 * language is read from the run config captured there.
 */
function buildSkillProvider(language) {
    const candidate = {
        name: SKILL_PROVIDER_NAME,
        description: SKILL_DESCRIPTIONS[language],
        invocation: SKILL_INVOCATION,
        provider: SKILL_PROVIDER_NAME,
        source: 'bundled',
        resourceBase: SKILL_RESOURCE_BASE,
        rank: BUNDLED_SKILL_RANK,
        locator: SKILL_BODY_URLS[language],
    };
    return {
        name: SKILL_PROVIDER_NAME,
        list: () => Promise.resolve([candidate]),
        async get(_candidate) {
            return {
                name: candidate.name,
                description: candidate.description,
                invocation: candidate.invocation,
                provider: candidate.provider,
                source: candidate.source,
                resourceBase: SKILL_RESOURCE_BASE,
                content: stripFrontmatter(await readFile(SKILL_BODY_URLS[language], 'utf8')),
            };
        },
    };
}
/**
 * Strip a leading YAML frontmatter block (`---` / body / `---`) from a skill
 * markdown file. `SkillDefinition.content` must be the instruction body after
 * metadata removal — the same shape the filesystem provider serves — so the
 * bundled SKILL.md, which keeps its frontmatter for the GitHub/manual install
 * paths, has the block removed when served through {@link skillProvider.get}.
 * Tolerant by design: input that does not open with a `---` line, or whose
 * frontmatter block is never closed, is returned unchanged. Mirrors the
 * delimiter semantics of the upstream skill-filesystem provider.
 */
export function stripFrontmatter(raw) {
    const firstLineEnd = raw.indexOf('\n');
    if (firstLineEnd < 0 || raw.slice(0, firstLineEnd).replace(/\r$/, '') !== '---')
        return raw;
    let lineStart = firstLineEnd + 1;
    while (lineStart <= raw.length) {
        const nextNewline = raw.indexOf('\n', lineStart);
        const lineEnd = nextNewline < 0 ? raw.length : nextNewline;
        if (raw.slice(lineStart, lineEnd).replace(/\r$/, '') === '---') {
            return raw.slice(nextNewline < 0 ? raw.length : nextNewline + 1).trim();
        }
        if (nextNewline < 0)
            return raw;
        lineStart = nextNewline + 1;
    }
    return raw;
}
/**
 * Tool injection seam + the subagent (provider) seam + the agent factory seam
 * (`ctx.agents.resume` drives interrupted-run continuation), like
 * dsh-tool-subagent plus the resume dependency — plus the skill registry that
 * serves the bundled usage/config guide.
 */
export const inject = ['tools', 'subagents', 'agents', 'skills', 'systemPrompt'];
/**
 * Plugin config. The seven registry keys first: `agentsDir` defaults to the
 * dsh-home agents dir (`$DSH_HOME/agents`, i.e. `~/.dsh/agents`), `provider`
 * reuses dsh-base's already-assembled `spawn` provider, `toolName` names the
 * dispatch tool, `askToolName` names the follow-up tool, `leafDenyTools`
 * adds extra deny names to every child's spawn-tool deny list
 * (mandatory: all agent-spawning tools in the dsh base distribution plus
 * `toolName` itself — children cannot spawn subagents), `resume` selects when `use_agent` continues a
 * prior interrupted run of the same agent (default `auto`), and
 * `language` selects the UI/skill/seed language (`zh` Chinese default,
 * `en`, `ru`, `es`).
 *
 * The roster toggle: `disabledAgents` (volatile, default `[]`) lists agent
 * names excluded from the roster — the `/registry-config` command and a direct
 * settings edit both write it. Volatile, so a write hot-swaps the value and
 * the next roster refresh applies it without remounting; agent files are
 * never touched.
 *
 * The opt-in PTC toolchain (migrated from `@aiwayds/dsh-ptc-subagent`):
 * `ptcEnabled` (default `false`) gates the `codemode` tool registration —
 * false means the tool never registers; true registers it at standing scope
 * like the standalone plugin did. It is deliberately NOT volatile: flipping
 * it remounts the plugin, which is exactly the register/unregister act. The
 * six `jev*`/`storageDir` keys are volatile and hot-reload per call; defaults
 * are the standalone plugin's (jev OFF, zen backend, 3000 ms, usage sink
 * `<dsh home>/storages/ptc-subagent`).
 *
 * The experimental external ACP member (`agy`) and its panel use ten volatile
 * keys: `agyEnabled`, `agyBackground`, `agyThinking`, `agyBackgroundTimeoutMs`,
 * `agyModel`, `agyPermission`, `agyTimeoutMs`, `agyHandshakeTimeoutMs`,
 * `agyMaxConcurrent`, and `hideAgyEntry`. Tuning values are read per dispatch
 * through the loader's live refs, so a settings edit never disturbs a running
 * task; the `agyEnabled` switch drives provider registration/unregistration
 * through the event-driven syncAgyProvider state machine.
 *
 * Per-agent overrides (`agentSwitches`, default `{}`), round-cap grace
 * (`roundCapGrace`, default `7`), and the Subagents-tab visibility switch
 * (`hidePresetsEntry`, default `false`) are volatile. Agent-switch values stay
 * schema-wide; strict value validation belongs to the switch-set RPC and the
 * read-side normalizer. `widgetMaxRows` (volatile, default `3`, 1–10) caps the
 * in-conversation dock's rows. Twenty-nine keys in total.
 */
const AgentSwitch = z.object({
    model: z.string().description('Non-empty provider/model route; strict validation occurs in switch-set RPC.'),
    thinking: z.string().description(`Thinking level: ${THINKING_LEVELS.join('/')}; strict validation occurs in switch-set RPC.`),
    dispatch: z.string().description('Dispatch mode: foreground or background; strict validation occurs in switch-set RPC.'),
    resume: z.string().description('Resume mode: on or off; strict validation occurs in switch-set RPC.'),
    maxRounds: z.number().description('Positive integer round cap; strict validation occurs in switch-set RPC.'),
});
// Explicit schema type annotation: without it, declaration emit expands the
// object/dict helper types into a reference to cosmokit resolved through a
// nested dependency path (TS2742 under the isolated host closure), which is not
// a portable public type.
export const Config = z.object({
    agentsDir: z.string().default('~/.dsh/agents'),
    provider: z.string().default('spawn'),
    toolName: z.string().default('use_agent'),
    askToolName: z.string().default('ask_agent'),
    leafDenyTools: z.array(z.string()).default([]),
    resume: z.union(['auto', 'opt-in', 'off']).default('auto'),
    language: z.union(['zh', 'en', 'ru', 'es']).default('zh'),
    disabledAgents: z.array(z.string()).default([]).volatile(),
    agentSwitches: z.dict(AgentSwitch).default({}).description('Per-agent switch overrides; omitted fields inherit.').volatile(),
    roundCapGrace: z.natural().min(0).default(7).description('Round-cap grace period; 0 reports without forcing a stop.').volatile(),
    hidePresetsEntry: z.boolean().default(false).description('Hide the Subagents tab; host-owned entries are unaffected.').volatile(),
    ptcEnabled: z.boolean().default(false),
    jevEnabled: z.boolean().default(false).volatile(),
    jevBackend: z.union([z.const('zen'), z.const('native'), z.const('openrouter')]).default('zen').volatile(),
    jevModel: z.string().default('').volatile(),
    jevTimeoutMs: z.natural().min(1).default(3000).volatile(),
    jevSecretFile: z.string().default('').volatile(),
    storageDir: z.string().default('').volatile(),
    agyEnabled: z.boolean().default(false).description('Enable the built-in agy member.').volatile(),
    agyBackground: z.boolean().default(true).description('Default dispatch mode when an agy call omits background.').volatile(),
    agyThinking: z.union(['', 'low', 'medium', 'high', 'xhigh']).default('').description('Thinking tier for agy; empty leaves agy\'s default unchanged.').volatile(),
    agyBackgroundTimeoutMs: z.natural().min(1).default(3600000).description('Task timeout in milliseconds for background agy runs.').volatile(),
    agyModel: z.string().default('').description('Default agy model family; empty uses agy\'s default.').volatile(),
    agyPermission: z.union(['allow', 'reject']).default('reject').description('Automatically allow or reject agy permission requests.').volatile(),
    agyTimeoutMs: z.natural().min(1).default(600000).description('Task timeout in milliseconds for foreground agy runs only.').volatile(),
    agyHandshakeTimeoutMs: z.natural().min(1).default(20000).description('Timeout in milliseconds for the agy ACP handshake.').volatile(),
    agyMaxConcurrent: z.natural().min(1).default(1).description('Maximum number of concurrent agy runs.').volatile(),
    hideAgyEntry: z.boolean().default(false).description('Hide the External tasks tab; host-owned entries are unaffected.').volatile(),
    widgetMaxRows: z.natural().min(SUBAGENT_WIDGET_ROW_MIN).max(SUBAGENT_WIDGET_ROW_MAX).default(SUBAGENT_WIDGET_MAX_ROWS_DEFAULT)
        .description('Maximum subagent rows the in-conversation dock shows before the +N overflow line.').volatile(),
});
/** Emit a non-fatal agy wiring warning through the host logger when present. */
function warnAgy(ctx, message) {
    const logger = ctx.logger;
    if (logger != null && typeof logger.warn === 'function')
        logger.warn(message);
    else
        console.warn(message);
}
/**
 * Whether a `loader/volatile-update` payload names the agyEnabled key. The
 * loader dispatches the changed config paths; the shape has varied across
 * host builds (flat dot-path strings, arrays of key segments), so match
 * tolerantly: any string element or nested path segment naming the key.
 */
function volatilePayloadTouchesAgyEnabled(payload) {
    if (typeof payload === 'string')
        return payload === 'agyEnabled' || payload.includes('agyEnabled');
    if (Array.isArray(payload))
        return payload.some((item) => volatilePayloadTouchesAgyEnabled(item));
    return false;
}
export function apply(ctx, config) {
    // Agent-preset support rows (issue #9): mount `agent-preset-registry`
    // (default: native) and `subagent-model-selection-settings` on the include
    // tree, ONLY where no same-id entry exists — a profile that also selects
    // @deepseek-ai/dsh-web-app already mounts both, and a static same-id
    // insert from this patch would flip the web default preset and wedge
    // `dsh plugin remove` into `bundle-in-use` forever. See src/preset-mount.ts
    // for why the static-patch and ctx.plugin-subtree alternatives cannot
    // express this. No-op when the tree is unreachable (bare ctx.plugin).
    mountPresetSupportRows(ctx);
    // The UI/skill/seed language: read once at apply time (the schema default
    // keeps `zh` when the key is absent). The runConfig-wide type keeps working
    // whether or not the shared RunAgentConfig interface already carries the
    // field.
    const language = config.language ?? 'zh';
    // `inject = ['skills']` guarantees the service exists on every real host;
    // register unconditionally so a missing service fails loud instead of
    // silently dropping the bundled skill. The provider is built per apply so
    // the routing description and served body follow the configured language.
    ctx.skills.registerProvider(() => buildSkillProvider(language));
    // Resolve the agents dir against the dsh home: the schema default literal
    // means "the agents dir under the dsh home", so `$DSH_HOME` is honored by
    // the same resolution the host uses (dshHome) — this keeps seeding, the
    // tool's roster and the profile store (`$DSH_HOME/model-profiles.json`)
    // under one root. A configured custom path is taken verbatim (after `~`
    // expansion).
    const dir = config.agentsDir === '~/.dsh/agents' ? agentsDir() : expandHome(config.agentsDir);
    // Experimental agy member: the switch is volatile. T3 normalizes the live
    // ref at apply time; T7b drives provider registration/unregistration through
    // syncAgyProvider below. The resolver seam is synchronous so the roster
    // build stays synchronous; the async host lookup fills the cache at inject
    // time.
    const agyRaw = config;
    let subprocessService;
    let agyExecutable;
    let agyResolutionReason = 'command not resolved';
    const agyResolver = (_name) => agyExecutable;
    const readSubprocess = () => subprocessService ?? ctx.get?.('subprocess');
    const agySpawn = (spec) => {
        const service = readSubprocess();
        if (service === undefined || typeof service.spawn !== 'function') {
            throw classifyAcpError({ code: ACP_CODES.NO_SUBPROCESS }, 'process');
        }
        return service.spawn(spec);
    };
    const backgroundHardStops = new Map();
    const roundCapRuntime = createRoundCapRuntime(ctx, {
        onHardStop: (entry, cause) => {
            // Foreground callers keep their entry until settle and return the marker
            // inline. Background continuable children are notified at subagent/end,
            // after the host has selected lastAssistantMessage.
            if (isForegroundRoundCapChild(entry.childId))
                return;
            backgroundHardStops.set(entry.childId, { parentId: entry.parentId, cause });
        },
    });
    const runConfig = {
        ...config,
        agentsDir: dir,
        language,
        // Live volatile read (T7b hot effect): a hot agyEnabled flip must reach
        // the dispatch routing, the roster build and the execute-time recheck
        // without a remount — a plain apply-time snapshot would pin the value
        // forever (oldfox P0-3: the roster stopped following the toggle).
        agy: {
            get enabled() { return asVolatileRef(agyRaw.agyEnabled).get() === true; },
            resolveExecutable: agyResolver,
        },
        roundCapController: roundCapRuntime.controller,
        isWebMounted: roundCapRuntime.isWebMounted,
        // Per-dispatch default model family; a `use_agent` agyModel argument wins.
        get agyModel() { return asVolatileRef(agyRaw.agyModel).get(); },
        // Defense in depth for the remaining volatile agy keys: expose the plain
        // value, never the VolatileRef object (a ref is truthy even when the
        // setting is false, so a consumer reading it as a boolean would misfire).
        // asVolatileRef passes an already-plain value through unchanged, so this
        // composes with consumer-side unwrapping.
        get agyBackground() { return asVolatileRef(agyRaw.agyBackground).get(); },
        get agyThinking() { return asVolatileRef(agyRaw.agyThinking).get(); },
    };
    // Live volatile values for the agy member row and its switch writer (T7a):
    // read fresh on every call so a settings-page edit shows without a remount.
    const readAgyLive = () => ({
        enabled: asVolatileRef(agyRaw.agyEnabled).get() === true,
        background: asVolatileRef(agyRaw.agyBackground).get() !== false,
        model: asVolatileRef(agyRaw.agyModel).get() ?? '',
        thinking: asVolatileRef(agyRaw.agyThinking).get() ?? '',
        disabledAgents: asVolatileRef(agyRaw.disabledAgents).get() ?? [],
        backgroundTimeoutMs: asVolatileRef(agyRaw.agyBackgroundTimeoutMs).get() ?? 3_600_000,
        resume: (config.resume ?? 'auto'),
    });
    // A user-owned `agy.md` shadows the built-in member whether it parses or is
    // broken (builtin-agy.ts); existence is the whole test.
    const hasUserAgyFile = () => {
        try {
            return statSync(join(dir, 'agy.md')).isFile();
        }
        catch {
            return false;
        }
    };
    // --- Experimental agy: ONE provider instance, hot enable/disable (§3.4) -----
    // The provider is constructed once at apply time; registration and
    // unregistration are driven exclusively by syncAgyProvider(). The single
    // event source is the loader's `loader/volatile-update` on THIS plugin's own
    // apply ctx (T0a: entry.ts:191-194 dispatches to the owning fiber only — a
    // listener on entry.ctx or the root scope never fires). The wizard, the
    // subagents RPC and the host settings page all write `agyEnabled` as a
    // volatile key, so all three write paths converge on one sync.
    let agyDispose;
    let agyRegistered = false;
    let agyUnloadRequested = false;
    let agyPendingUnregister = false;
    let agySyncRunning = false;
    let agySyncRerun = false;
    let agySyncTail = Promise.resolve();
    // Generation token: bumped per executed pass. Concurrent sync calls coalesce
    // into one rerun (agySyncRerun), and a delayed unregister is re-validated
    // against the LIVE value when it resumes — never by comparing tokens — so
    // the off→on→off sequence (agy review 9.2) ends unregistered while an
    // off→on keeps the provider alive.
    let agySyncGeneration = 0;
    const registerAgyProvider = () => {
        if (agyRegistered || agyUnloadRequested)
            return;
        // Duplicate-name check (formerly index.ts:537-541), single-instance form:
        // syncAgyProvider is the only registration path, so a provider already
        // sitting under 'registry-acp' can only be a foreign twin. Warn and keep
        // mounting; a self-collision is impossible with one instance.
        const existing = ctx.subagents.getProvider?.('registry-acp');
        if (existing !== undefined && existing !== provider) {
            warnAgy(ctx, '[dsh-subagent-registry] registry-acp provider name is already taken (agyEnabled stays on) — ' +
                'not registering a second provider; check for a host or plugin provider using that name');
            return;
        }
        try {
            agyDispose = ctx.subagents.registerProvider(provider);
            agyRegistered = true;
        }
        catch (error) {
            warnAgy(ctx, `[dsh-subagent-registry] registry-acp provider registration failed: ` +
                `${error instanceof Error ? error.message : String(error)} — the registry keeps mounting`);
        }
    };
    const unregisterAgyProvider = async () => {
        if (!agyRegistered)
            return;
        agyRegistered = false;
        agyPendingUnregister = false;
        const dispose = agyDispose;
        agyDispose = undefined;
        if (typeof dispose === 'function')
            await dispose();
    };
    const applyAgySync = async () => {
        if (agyUnloadRequested)
            return;
        agySyncGeneration++;
        if (readAgyLive().enabled === true) {
            // On: (re)arm registration and drop any armed delayed unregister — a
            // re-enable while a run is in flight must keep the provider.
            agyPendingUnregister = false;
            registerAgyProvider();
            await refreshRoster();
        }
        else {
            // Off: hide the roster FIRST (the dispatch-time live-value recheck
            // refuses any call that raced in), then unregister only when idle.
            await refreshRoster();
            if (agyRegistered) {
                if (provider.active === 0)
                    await unregisterAgyProvider();
                else
                    agyPendingUnregister = true; // the provider's idle callback resumes the sync
            }
        }
    };
    // Mutex with coalescing (the serialization the design asks for): a call
    // landing while a pass executes is merged into that pass's rerun, so N
    // concurrent volatile-update events converge on the final live value
    // instead of queueing N passes. Every caller's promise resolves only after
    // its requested state change has been applied.
    const syncAgyProvider = () => {
        if (agySyncRunning) {
            agySyncRerun = true;
            return agySyncTail;
        }
        agySyncRunning = true;
        agySyncTail = (async () => {
            try {
                do {
                    agySyncRerun = false;
                    await applyAgySync();
                } while (agySyncRerun);
            }
            finally {
                agySyncRunning = false;
            }
        })();
        return agySyncTail;
    };
    const onAgyIdle = () => {
        // Delayed-unregister consumption: the armed flag plus the LIVE value
        // (re-read inside the sync) decide, so a lost or duplicated event can
        // neither strand the provider registered nor unregister a re-enabled one.
        if (agyPendingUnregister && !agyUnloadRequested)
            void syncAgyProvider();
    };
    const provider = new AgyAcpProvider({
        command: 'agy',
        args: ['acp'],
        spawn: agySpawn,
        get model() { return asVolatileRef(agyRaw.agyModel).get(); },
        get thinking() { return asVolatileRef(agyRaw.agyThinking).get(); },
        get permission() { return asVolatileRef(agyRaw.agyPermission).get(); },
        get handshakeTimeoutMs() { return asVolatileRef(agyRaw.agyHandshakeTimeoutMs).get(); },
        get agyTimeoutMs() { return asVolatileRef(agyRaw.agyTimeoutMs).get(); },
        get agyBackgroundTimeoutMs() { return asVolatileRef(agyRaw.agyBackgroundTimeoutMs).get(); },
        get maxConcurrent() { return asVolatileRef(agyRaw.agyMaxConcurrent).get(); },
        onIdle: () => onAgyIdle(),
        log: {
            log: (line) => {
                const logger = ctx.logger;
                logger?.info?.(line);
            },
            warn: (line) => warnAgy(ctx, line),
        },
    });
    // Plugin unload (design §3.4 unload semantics): cancel every in-flight run
    // (each settles aborted with a result header), warn the counts, park the
    // stragglers in the process-level abandoned counter, then unregister. The
    // effect is unconditional — it is the unload duty of the single instance;
    // its disposer is a no-op while the provider was never registered.
    ctx.effect(() => async () => {
        agyUnloadRequested = true;
        agyPendingUnregister = false;
        const { cancelled, abandoned } = await provider.cancelInFlight();
        if (cancelled > 0) {
            warnAgy(ctx, `[dsh-subagent-registry] unload cancelled ${cancelled} in-flight agy run(s); they settle as aborted with result headers`);
        }
        if (abandoned > 0) {
            warnAgy(ctx, `[dsh-subagent-registry] unload: ${abandoned} agy run(s) did not settle within the 9s grace; counted as abandoned until their results settle`);
        }
        await unregisterAgyProvider();
    }, 'dsh-subagent-registry:acp-provider');
    // Host seams for the agy data layer. `onSwitchWritten` is the T7a hook now
    // wired to the T7b hot sync: the RPC writer's own write syncs the provider
    // (the writer refreshes the roster itself right after — one sync, one
    // refresh; the volatile-update event that follows is idempotent).
    const agySwitchDeps = {
        language,
        readLive: readAgyLive,
        resolveAgyCommand: () => agyExecutable,
        resolveAgyCommandFailureReason: () => agyExecutable === undefined ? agyResolutionReason : undefined,
        hasSubprocessService: () => readSubprocess() !== undefined,
        hasUserAgyFile,
        observedModelOptions: lastSeenModelOptions,
        // In-flight agy runs (provider active count) plus the process-level
        // abandoned counter (§3.4 mount reconciliation): the RPC-side `agy_busy`
        // refusal must not miss a run that outlived a previous unload.
        providerActive: () => provider.active + abandonedAgyRunCount(),
        // Plan form: a conflict retry re-reads the newest disabledAgents snapshot
        // instead of replaying a stale toggle over a concurrent write (P1-2.4).
        persistOps: (plan) => writeRegistryConfig(ctx, plan),
        refreshRoster: () => refreshRoster(),
        // Awaited by the writer: the reply returns only after the provider has
        // converged and the roster was refreshed once. Errors are NOT swallowed —
        // the agy branch can report `roster_refresh_failed`. Only an enable flip
        // re-registers the provider; model/thinking changes are read live by the
        // dispatch tools and only need the roster tool descriptions refreshed.
        onSwitchWritten: async ({ enable }) => {
            try {
                await (enable ? syncAgyProvider() : refreshRoster());
            }
            catch (error) {
                throw Object.assign(new Error(`名册刷新失败，请刷新重试：${error instanceof Error ? error.message : String(error)}`), { code: 'roster_refresh_failed' });
            }
        },
    };
    // One-time seeding of the bundled default roster (workhorse / oldfox /
    // rubber-duck) into the configured agents dir: a fresh install starts
    // with a usable roster. Runs synchronously BEFORE the tool registers, so
    // the roster the model sees already includes the defaults; runs only
    // while the dir holds no agents, so existing files and deletions are
    // always user-owned. Best-effort: an unwritable dir must not break the
    // plugin mount, so failures are swallowed.
    try {
        seedBundledAgents(dir, runConfig.language);
    }
    catch {
        // Seeding is an install convenience, never a hard dependency.
    }
    // Opt-in PTC toolchain (migrated from @aiwayds/dsh-ptc-subagent): the
    // `codemode` tool registers ONLY when `ptcEnabled` is true — the default
    // install mounts nothing extra. When enabled, the standing scope matches
    // the standalone plugin: the tool registers on the global tool registry,
    // visible to the main agent AND every dispatched subagent. `ptcRuntime` is
    // read at call time (the runner throws a friendly misconfiguration error
    // when absent) instead of a static inject — an inject here would make the
    // whole plugin unmountable on hosts without the PTC runtime line even with
    // ptcEnabled false. The six jev keys ride the volatile refs, so a
    // settings-page edit applies to the next classify without remounting.
    if (runConfig.ptcEnabled === true) {
        const jevConfig = ptcConfigOf(runConfig);
        const usage = createUsageLog(resolveUsageDir(jevConfig.storageDir.get()));
        const deps = {
            ctx,
            jev: {
                config: jevConfig,
                log: usage,
                env: process.env,
            },
        };
        ctx.effect(() => ctx.tools.register(createCodemodeTool(deps)), 'dsh-subagent-registry:codemode');
    }
    // Register the dispatch + follow-up tools as soon as the configured subagent provider
    // (e.g. `spawn`) is available. Cordis activates mutually independent
    // plugins in parallel, so the provider backend plugin's `apply` may run
    // *after* this plugin's apply; a synchronous fail-early pre-check here would
    // therefore lose the race and drop the tool. Instead we register
    // immediately when the provider already exists, and otherwise wait for the
    // `subagent/provider-added` event (emitted by ctx.subagents.registerProvider)
    // before registering. The tool's execute always re-resolves the provider at
    // call time through ctx.subagents.startActivation, so no further check is needed.
    let refreshRoster = async () => { };
    // switch-set's file-agent writer runs on the web sub-ctx, so the config seams
    // are bound here to the root ctx (settings.mutate/describe live there).
    const readSwitchConfig = () => {
        const settings = ctx.get?.('settings');
        try {
            const descriptor = settings?.describe().find((row) => row.ns === SUBAGENTS_SETTINGS_NAMESPACE);
            return { current: (descriptor?.value ?? {}), revision: descriptor?.revision };
        }
        catch {
            return { current: {} };
        }
    };
    // The agy closures are built from the ROOT ctx (readBuiltinMembers reads the
    // resolver closures above; setAgySwitch persists through writeRegistryConfig):
    // rpc.handle runs on the provider's shadow context, so only this inject call
    // site — which closes over the root scope — can hand them to presets-rpc.
    const switchSetAgyDeps = {
        readBuiltinMembers: createAgyMemberReader(agySwitchDeps),
        setAgySwitch: createAgySwitchWriter(agySwitchDeps),
        getAgyBackgroundTimeoutMs: () => readAgyLive().backgroundTimeoutMs,
        // Same basis as `providerActive` (agy_busy) but keyed by the parent Agent's
        // session id: the dock renders rows per parent session, so a run another
        // session dispatched must never keep this session's finished row alive.
        getAgyActiveRuns: () => Object.fromEntries(provider.activeRunsByParent()),
        // Both tabs read their hide switches live (oldfox P0-1: hidePresetsEntry
        // was a server-side dead key — the presets tab stayed advertised even when
        // the switch hid it).
        getWidgetMaxRows: () => normalizeWidgetMaxRows(asVolatileRef(agyRaw.widgetMaxRows).get()),
        isPresetsTabVisible: () => !(asVolatileRef(agyRaw.hidePresetsEntry).get() === true),
        isAgyTabVisible: () => !(asVolatileRef(agyRaw.hideAgyEntry).get() === true),
    };
    // Web is optional: CLI/TUI mounts must keep their dispatch tools without Connection.
    ctx.inject?.(['connection', 'webServer'], web => {
        // The flag follows the inject effect, not an apply-time service snapshot.
        web.effect(() => roundCapRuntime.mountWeb(), 'dsh-subagent-registry:web-mounted');
        return registerPresetsRpc(web, dir, () => refreshRoster(), () => runConfig.language, switchSetAgyDeps, {
            writeConfig: (plan) => writeRegistryConfig(ctx, plan),
            readConfig: readSwitchConfig,
            // issue#41-2 panel seam: the closure deliberately does NOT pass a
            // startDir/opts third argument — it must stay parameter-identical to
            // the runtime side's composeAgentRuntime call in tool-run-agent.ts
            // (run-agent path). 两处取数必须同参，改一处必改另一处。
            composeProfile: (agent, base) => composeAgentRuntime(agent, base),
        });
    });
    // The /registry-config management command (roster toggle + opt-in installs + the
    // codemode switch). Guarded on the host's commands service: a host without
    // it keeps the manual config recipe as the only surface. The command shares
    // the roster refresh seam with the web panel — the trailing refresh applies
    // a volatile disabledAgents write to the tool descriptions immediately,
    // while a ptcEnabled flip takes effect through the loader's remount.
    registerSubagentsCommand({
        ctx,
        agentsDir: dir,
        language,
        disabledAgents: runConfig.disabledAgents,
        refreshRoster: () => refreshRoster(),
        isPtcEnabled: makePtcEnabledReader(ctx, runConfig.ptcEnabled === true),
        // The wizard writes agyEnabled as a volatile key (settings.mutate); this
        // hook is its belt-and-braces hot sync (design §3.4: the plugin's own
        // write calls the sync directly, the loader event is idempotent).
        onAgySwitchWritten: () => { void syncAgyProvider().catch(() => { }); },
        // In-flight agy runs plus the process-level abandoned counter: the same
        // basis the RPC-side agy_busy refusal uses, so the wizard's Q3 disable is
        // refused with the same copy while a run is out there (agy review 补C).
        isAgyBusy: () => provider.active + abandonedAgyRunCount() > 0,
        agy: () => {
            const routing = {
                enabled: runConfig.agy?.enabled === true,
                resolveExecutable: runConfig.agy?.resolveExecutable ?? (() => undefined),
                disabledAgents: runConfig.disabledAgents,
                language: runConfig.language,
            };
            const definition = visibleBuiltinAgy(dir, routing);
            // The disable question needs the toggle-agnostic definition: a stopped
            // agy must stay listed (and marked disabled) so it can be re-enabled.
            const ignoringToggle = builtinAgyIgnoringToggle(dir, routing);
            return {
                // Live volatile read: the wizard status line follows a hot flip
                // without a remount (T7a; oldfox P0-3 ②).
                enabled: readAgyLive().enabled,
                resolved: agyExecutable !== undefined,
                reason: agyExecutable === undefined ? agyResolutionReason : undefined,
                definition: definition === undefined ? undefined : { name: definition.name, displayName: definition.displayName },
                definitionIgnoringToggle: ignoringToggle === undefined
                    ? undefined
                    : { name: ignoringToggle.name, displayName: ignoringToggle.displayName },
            };
        },
    });
    // Activation hosts (the 0.2.1 line) carry a fresh child's persona and leaf
    // scoping out-of-band: the start request no longer holds `persona` /
    // `toolFilter`, so each dispatch reserves them under the child's durable id
    // and this listener installs them on the child scope at the `subagent/start`
    // edge — before the first prompt is queued. No-op on the 0.2.0 line (the
    // request fields exist there; nothing is ever parked).
    ctx.effect(() => {
        const releaseComposition = installChildCompositionListener(ctx);
        const releaseRoundCap = roundCapRuntime.install();
        const releaseRoundCapEnd = ctx.on('subagent/end', (info) => {
            const entry = roundCapRuntime.controller.ledger.get(info.id);
            if (entry === undefined)
                return;
            const hardStop = backgroundHardStops.get(info.id);
            try {
                // A foreground holder consumes result.output in tool-run-agent.ts and
                // removes the entry in its finally block. Only background children send
                // a parent notice here.
                if (!isForegroundRoundCapChild(info.id)) {
                    const notice = buildCappedNotice(entry, info.lastAssistantMessage, hardStop?.cause);
                    if (notice !== undefined && entry.parentId !== undefined) {
                        try {
                            const parent = ctx.agents.get(entry.parentId);
                            if (parent !== undefined) {
                                parent.send(createUserMessage({
                                    content: [{ type: 'text', text: notice.text }],
                                    source: {
                                        kind: 'dsh-subagent-registry',
                                        form: 'notice',
                                        summary: 'Round cap reached; partial output follows.',
                                    },
                                }), notice.target, notice.wakeup);
                            }
                        }
                        catch {
                            // Teardown/root mismatch makes the parent undeliverable; cleanup still proceeds.
                        }
                    }
                }
            }
            finally {
                backgroundHardStops.delete(info.id);
                if (!isForegroundRoundCapChild(info.id))
                    roundCapRuntime.controller.remove(info.id);
            }
        });
        const releaseHardStopParents = ctx.on('agent/disposed', ({ agent }) => {
            for (const [childId, hardStop] of backgroundHardStops) {
                if (hardStop.parentId === agent.id)
                    backgroundHardStops.delete(childId);
            }
        });
        return () => {
            releaseHardStopParents();
            releaseRoundCapEnd();
            releaseRoundCap();
            releaseComposition();
            backgroundHardStops.clear();
        };
    }, 'dsh-subagent-registry:child-composition');
    // Registering the experimental provider below emits `subagent/provider-added`;
    // when the spawn provider is already live that event can run the deferred
    // listener before the synchronous tail check. Keep registration idempotent.
    let toolRegistered = false;
    const registerTool = () => {
        if (toolRegistered)
            return;
        toolRegistered = true;
        ctx.effect(() => {
            let definition = runAgentTool(ctx, runConfig);
            let followUpDefinition = buildFollowUp();
            let dispatch = ctx.tools.register(definition);
            let followUp = ctx.tools.register(followUpDefinition);
            let guidance = registerDelegationGuidance(ctx, definition, config.askToolName ?? 'ask_agent');
            let active = true;
            let pending = Promise.resolve();
            function buildFollowUp() {
                return askAgentTool(ctx, {
                    agentsDir: dir,
                    toolName: config.askToolName ?? 'ask_agent',
                    dispatchToolName: config.toolName,
                    disabledAgents: runConfig.disabledAgents,
                    agy: runConfig.agy,
                    language,
                    agentSwitches: runConfig.agentSwitches,
                    roundCapGrace: runConfig.roundCapGrace,
                    roundCapController: roundCapRuntime.controller,
                    isWebMounted: roundCapRuntime.isWebMounted,
                });
            }
            const replace = async () => {
                const next = runAgentTool(ctx, runConfig);
                const nextFollowUp = buildFollowUp();
                // Roster refresh replaces BOTH tools: the dispatch description carries
                // the roster, and the follow-up description carries the same (toggled)
                // name list — one refresh, one swap.
                if (!active || (next.description === definition.description
                    && JSON.stringify(next.parameters) === JSON.stringify(definition.parameters)
                    && nextFollowUp.description === followUpDefinition.description))
                    return;
                const previous = definition;
                const previousFollowUp = followUpDefinition;
                guidance();
                await dispatch();
                await followUp();
                if (!active)
                    return;
                try {
                    dispatch = ctx.tools.register(next);
                    definition = next;
                    followUp = ctx.tools.register(nextFollowUp);
                    followUpDefinition = nextFollowUp;
                }
                catch (error) {
                    dispatch = ctx.tools.register(previous);
                    definition = previous;
                    followUp = ctx.tools.register(previousFollowUp);
                    followUpDefinition = previousFollowUp;
                    guidance = registerDelegationGuidance(ctx, previous, config.askToolName ?? 'ask_agent');
                    throw error;
                }
                guidance = registerDelegationGuidance(ctx, definition, config.askToolName ?? 'ask_agent');
            };
            refreshRoster = () => {
                const operation = pending.then(replace);
                pending = operation.catch(() => { });
                return operation;
            };
            return async () => {
                active = false;
                refreshRoster = async () => { };
                await pending;
                guidance();
                await dispatch();
                await followUp();
            };
        }, `dsh-subagent-registry:${config.toolName}`);
    };
    // TODO(upstream): upstream added a read-only `list_subagent_models`
    // tool on the 0.1.2 alpha line (model-selection policy; spawns nothing, so
    // it cannot occupy the official subagent capacity budget). Investigated
    // against the 0.1.2-rc.1 closure — still NOT attachable from
    // a third-party plugin today: `registerListSubagentModels(ctx, policy)` is a
    // module-private function of @deepseek-ai/dsh-tool-subagent (its entry
    // exports only `Config/apply/inject/name`), its required `policy` argument is
    // the route list that plugin itself projects into each Session
    // (`subagentModelSelectionPolicy` state key, fed by the host
    // `subagent-model-selection` setting), and the global tool name is owned by
    // that plugin's delegation-tool instances ("at most one instance in a tool
    // scope may own model selection"). Revisit only if upstream exports a public
    // discovery seam; until then the roster's frontmatter `model` routes stay
    // the model-visible surface for where a pinned subagent may land.
    //
    // Concurrency and depth limits are OFFICIAL-owned as of 0.1.7: this plugin
    // keeps no concurrency counter or queue of its own. dsh-subagent enforces
    // `maxActiveSubagents` (volatile, default 8) through its ActivationManager
    // and `maxDepth` (volatile, default 1) at start; tune them from a profile
    // patch (`subagent: { maxActiveSubagents: N, maxDepth: M }`) or
    // `settings.update('subagent', …)` — see README. The per-agent `maxRounds`
    // frontmatter key stays: the official seam has no round budget.
    //
    // The async executable lookup uses the SAME resolver the subprocess seam
    // spawns with. Until it settles the built-in member stays out of the roster;
    // a successful resolution triggers the existing refreshRoster swap.
    ctx.inject?.(['subprocess'], (subCtx) => {
        const service = subCtx.subprocess;
        subprocessService = service;
        if (service === undefined || typeof service.resolveExecutable !== 'function') {
            agyResolutionReason = 'subprocess.resolveExecutable unavailable';
            return;
        }
        void service.resolveExecutable('agy').then((resolved) => { agyExecutable = resolved; return refreshRoster(); }, (error) => {
            agyResolutionReason = error instanceof Error ? error.message : String(error);
            return refreshRoster();
        }).catch(() => { });
    });
    // The SINGLE event source (design §3.4): the loader emits
    // `loader/volatile-update` on the plugin's own fiber ctx only — T0a
    // confirmed listeners on entry.ctx or the root scope never fire
    // (cordis-plugin-loader/src/entry.ts:191-194 filters owner.fiber === fiber).
    // Only an update that touches agyEnabled triggers a provider sync; the
    // other volatile keys are read per dispatch and need no action here.
    // T0-findings §A — six situations where the event does NOT fire; the sync
    // must not depend on it, and each is covered as noted:
    //   ① a batch mixing a non-volatile field remounts the entry — the remount
    //     re-runs apply, whose initial sync re-reads the live value;
    //   ② the entry fiber is not ACTIVE (context prototype swapped) — the
    //     plugin is being replaced; the new instance syncs at its own apply;
    //   ③ resolveConfig threw (warn, update aborted) — the write failed, the
    //     live value did not change, nothing to converge on;
    //   ④ the value did not actually change / no volatile ref — no state
    //     change, the sync is idempotent;
    //   ⑤ entry disabled or no fiber → dispose/init — same as ②, apply re-syncs;
    //   ⑥ cold start with no running fiber → init, no event — apply's initial
    //     sync covers startup.
    // Belt-and-braces beyond the event: the plugin's OWN write paths call the
    // sync directly (setAgySwitch → onSwitchWritten, wizard → onAgySwitchWritten),
    // and the delayed unregister re-reads the live value when the idle callback
    // resumes the sync, so a lost event cannot strand the provider registered.
    ctx.on('loader/volatile-update', (payload) => {
        if (!volatilePayloadTouchesAgyEnabled(payload))
            return;
        return syncAgyProvider().catch(() => { });
    });
    // Initial convergence: apply constructs the provider once; registration
    // happens ONLY through syncAgyProvider — enabled registers here, disabled
    // leaves it unregistered (nothing registers at apply time).
    void syncAgyProvider().catch(() => { });
    if (ctx.subagents.getProvider(config.provider) !== undefined) {
        registerTool();
        return;
    }
    let removeListener;
    removeListener = ctx.on('subagent/provider-added', () => {
        if (ctx.subagents.getProvider(config.provider) !== undefined) {
            registerTool();
            removeListener?.();
        }
    });
}
//# sourceMappingURL=index.js.map