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
import z from '@deepseek-ai/schemastery';
import type { Context } from '@deepseek-ai/cordis';
import { type RunAgentConfig } from './tool-run-agent.ts';
export { agentsDir, dshHome } from './agents-dir.ts';
export { readAgentMaxRounds } from './agent-caps.ts';
export { assertTopLevelCaller, isRegistryChild, NestedDelegationError, NESTED_DELEGATION_ERROR_CODE, REGISTRY_DELEGATION_ENTRY_POINTS, } from './caller-guard.ts';
export { foregroundLabel, stripForegroundLabel } from './resume.ts';
export { wasRoundCapped } from './round-cap.ts';
export { composeAgentRuntime, readModelProfilesDoc, workspaceProfileName } from './profile-resolution.ts';
export { AGENT_PRESET_REGISTRY_ROW, SUBAGENT_MODEL_SELECTION_ROW, PRESET_SUPPORT_ROWS, mountPresetSupportRows, } from './preset-mount.ts';
export declare const name = "dsh-subagent-registry";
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
export declare function stripFrontmatter(raw: string): string;
/**
 * Tool injection seam + the subagent (provider) seam + the agent factory seam
 * (`ctx.agents.resume` drives interrupted-run continuation), like
 * dsh-tool-subagent plus the resume dependency — plus the skill registry that
 * serves the bundled usage/config guide.
 */
export declare const inject: string[];
export declare const Config: z<Schemastery.ObjectS<NoInfer<{
    agentsDir: z<string, string, "defined">;
    provider: z<string, string, "defined">;
    toolName: z<string, string, "defined">;
    askToolName: z<string, string, "defined">;
    leafDenyTools: z<string[], string[], "defined">;
    resume: z<"off" | "auto" | "opt-in", "off" | "auto" | "opt-in", "defined">;
    language: z<"zh" | "en" | "ru" | "es", "zh" | "en" | "ru" | "es", "defined">;
    disabledAgents: z<NoInfer<string[]>, NoInfer<string[]>, "volatile-defined">;
    agentSwitches: z<NoInfer<import("@deepseek-ai/cosmokit").Dict<{
        model?: string | null | undefined;
        thinking?: string | null | undefined;
        dispatch?: string | null | undefined;
        resume?: string | null | undefined;
        maxRounds?: number | null | undefined;
    } & import("@deepseek-ai/cosmokit").Dict, string>>, NoInfer<import("@deepseek-ai/cosmokit").Dict<Schemastery.ObjectT<NoInfer<{
        model: z<string, string, "plain">;
        thinking: z<string, string, "plain">;
        dispatch: z<string, string, "plain">;
        resume: z<string, string, "plain">;
        maxRounds: z<number, number, "plain">;
    }>>, string>>, "volatile-defined">;
    roundCapGrace: z<number, number, "volatile-defined">;
    hidePresetsEntry: z<boolean, boolean, "volatile-defined">;
    ptcEnabled: z<boolean, boolean, "defined">;
    jevEnabled: z<boolean, boolean, "volatile-defined">;
    jevBackend: z<"zen" | "native" | "openrouter", "zen" | "native" | "openrouter", "volatile-defined">;
    jevModel: z<string, string, "volatile-defined">;
    jevTimeoutMs: z<number, number, "volatile-defined">;
    jevSecretFile: z<string, string, "volatile-defined">;
    storageDir: z<string, string, "volatile-defined">;
    agyEnabled: z<boolean, boolean, "volatile-defined">;
    agyBackground: z<boolean, boolean, "volatile-defined">;
    agyThinking: z<"" | "low" | "medium" | "high" | "xhigh", "" | "low" | "medium" | "high" | "xhigh", "volatile-defined">;
    agyBackgroundTimeoutMs: z<number, number, "volatile-defined">;
    agyModel: z<string, string, "volatile-defined">;
    agyPermission: z<"allow" | "reject", "allow" | "reject", "volatile-defined">;
    agyTimeoutMs: z<number, number, "volatile-defined">;
    agyHandshakeTimeoutMs: z<number, number, "volatile-defined">;
    agyMaxConcurrent: z<number, number, "volatile-defined">;
    hideAgyEntry: z<boolean, boolean, "volatile-defined">;
    widgetMaxRows: z<number, number, "volatile-defined">;
}>>, Schemastery.ObjectT<NoInfer<{
    agentsDir: z<string, string, "defined">;
    provider: z<string, string, "defined">;
    toolName: z<string, string, "defined">;
    askToolName: z<string, string, "defined">;
    leafDenyTools: z<string[], string[], "defined">;
    resume: z<"off" | "auto" | "opt-in", "off" | "auto" | "opt-in", "defined">;
    language: z<"zh" | "en" | "ru" | "es", "zh" | "en" | "ru" | "es", "defined">;
    disabledAgents: z<NoInfer<string[]>, NoInfer<string[]>, "volatile-defined">;
    agentSwitches: z<NoInfer<import("@deepseek-ai/cosmokit").Dict<{
        model?: string | null | undefined;
        thinking?: string | null | undefined;
        dispatch?: string | null | undefined;
        resume?: string | null | undefined;
        maxRounds?: number | null | undefined;
    } & import("@deepseek-ai/cosmokit").Dict, string>>, NoInfer<import("@deepseek-ai/cosmokit").Dict<Schemastery.ObjectT<NoInfer<{
        model: z<string, string, "plain">;
        thinking: z<string, string, "plain">;
        dispatch: z<string, string, "plain">;
        resume: z<string, string, "plain">;
        maxRounds: z<number, number, "plain">;
    }>>, string>>, "volatile-defined">;
    roundCapGrace: z<number, number, "volatile-defined">;
    hidePresetsEntry: z<boolean, boolean, "volatile-defined">;
    ptcEnabled: z<boolean, boolean, "defined">;
    jevEnabled: z<boolean, boolean, "volatile-defined">;
    jevBackend: z<"zen" | "native" | "openrouter", "zen" | "native" | "openrouter", "volatile-defined">;
    jevModel: z<string, string, "volatile-defined">;
    jevTimeoutMs: z<number, number, "volatile-defined">;
    jevSecretFile: z<string, string, "volatile-defined">;
    storageDir: z<string, string, "volatile-defined">;
    agyEnabled: z<boolean, boolean, "volatile-defined">;
    agyBackground: z<boolean, boolean, "volatile-defined">;
    agyThinking: z<"" | "low" | "medium" | "high" | "xhigh", "" | "low" | "medium" | "high" | "xhigh", "volatile-defined">;
    agyBackgroundTimeoutMs: z<number, number, "volatile-defined">;
    agyModel: z<string, string, "volatile-defined">;
    agyPermission: z<"allow" | "reject", "allow" | "reject", "volatile-defined">;
    agyTimeoutMs: z<number, number, "volatile-defined">;
    agyHandshakeTimeoutMs: z<number, number, "volatile-defined">;
    agyMaxConcurrent: z<number, number, "volatile-defined">;
    hideAgyEntry: z<boolean, boolean, "volatile-defined">;
    widgetMaxRows: z<number, number, "volatile-defined">;
}>>, "plain">;
export declare function apply(ctx: Context, config: RunAgentConfig): void;
