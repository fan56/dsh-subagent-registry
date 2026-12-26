# Configuration and reference (dsh-subagent-registry)

Technical reference for this plugin: every entry-config key, every agent-file frontmatter key, inline-switch and round-cap enforcement boundaries, the `/registry-config` command, the two optional capabilities (ptc and agy), web panel and dock behavior, and install/update/uninstall. Facts match the remote `main` branch (verified 2026-12-22).

> This document is the technical split from the README. The per-field agent-file format reference lives in [AGENT-FORMAT.md](./AGENT-FORMAT.md). 中文版：[configuration.md](./configuration.md)。

## Versions and host requirements

- Peer range `>=0.3.0-rc.1 <0.4.0` (`package.json`); CI and e2e verify against the published `0.3.0-rc.1` closure (the `SUPPORTED` constants in `.github/workflows/ci.yml` and `e2e-install.yml`).
- Node engines: `^24.22.3 || >=26.13.1`.
- All `@deepseek-ai/*` packages are optional peers: never auto-installed, so no second copy can shadow the host's bundled closure. Never turn them into hard dependencies — a hard dependency pinned to an old rc can render the supported host unbootable (a known community failure mode).

## Install / Update / Uninstall

Install (any one):

```sh
# npm package (web / desktop / tui — pick a profile)
dsh plugin --profile web add @aiwayds/dsh-subagent-registry

# or mount a local checkout
dsh plugin --profile tui add <local path>

# or install as an npm dependency and load it under the stable id
# dsh-subagent-registry in your profile config, or mount it through a
# bundle patch (pattern in this repo's cordis.patch.yml)
npm i @aiwayds/dsh-subagent-registry
```

Restart dsh after installing. Under exact pins a bare `update` never leaves its range and is a no-op; move to a specific version with:

```sh
dsh plugin --profile <name> add @aiwayds/dsh-subagent-registry@<version>
```

Uninstall:

```sh
dsh plugin --profile <name> remove @aiwayds/dsh-subagent-registry
```

After restarting dsh the `use_agent` / `ask_agent` tools are gone. **Your agent files in `~/.dsh/agents/` stay** — they are user-owned and never re-seeded or overwritten; dsh-tui-pi degrades gracefully without this plugin (you only lose custom-agent dispatch).

**Desktop GUI update stalls at "stop and remove <old version>" with `ERR_PNPM_RESOLUTION_POLICY_VIOLATIONS_UNHANDLED`?** That is pnpm 11's `minimumReleaseAge` supply-chain policy producing a violation in the update flow's removal / re-resolution step, which the DSH Desktop call path does not yet handle. Your profile is not corrupted — the install rolls back and you stay on the old version. Recovery (either works):

1. Restart DSH and click update in the GUI again (verified to work): on the retry pnpm appends the version to the profile `pnpm-workspace.yaml`'s `minimumReleaseAgeExclude` and completes the install.
2. Run the `add` command above in a terminal — same effect.

Set `minimumReleaseAgeStrict: true` in `pnpm-workspace.yaml` to make pnpm prompt per version instead of allowing automatically.

## Entry config keys

The config hangs on the patch mount block that loads the plugin (the `config:` section of the cordis.patch.yml `insert` entry), matching the `Config` schema in `src/index.ts` key for key. Keys marked **volatile** hot-apply without a restart.

| Key | Default | Volatile | Description |
| --- | --- | --- | --- |
| `agentsDir` | `~/.dsh/agents` | no | Agent file directory; the default literal is resolved against `$DSH_HOME`, custom values are used verbatim after `~` expansion |
| `provider` | `spawn` | no | Subagent provider (reuses dsh-base's `spawn`) |
| `toolName` | `use_agent` | no | Dispatch tool name |
| `askToolName` | `ask_agent` | no | Follow-up tool name |
| `leafDenyTools` | `[]` | no | Tool deny list for children (every child is a leaf); empty = static default intersected with the host's registered tools |
| `resume` | `auto` | no | Resume mode: `auto` / `opt-in` / `off` |
| `language` | `zh` | no | UI language: `zh` / `en` / `ru` / `es`. Affects the web panel texts, the bundled skill body and its model-facing routing description, and the agent templates seeded on first install; restart dsh after changing. Existing agent files are never rewritten |
| `disabledAgents` | `[]` | yes | The roster toggle: listed agents vanish from the `use_agent`/`ask_agent` rosters and calls by name are refused; a pure roster filter that never touches agent files. The `/registry-config` command writes it for you |
| `agentSwitches` | `{}` | yes | The inline-switch store: per agent name, `model`/`thinking`/`dispatch`/`resume`/`maxRounds`; omitted fields follow the effective values |
| `roundCapGrace` | `7` | yes | Wrap-up grace rounds after the round cap: one reminder fires at the cap, the child gets this many more rounds, then it is force-stopped with its marked partial output returned; `0` = remind only, never force-stop |
| `hidePresetsEntry` | `false` | yes | Hides the Subagents tab in the sidebar (host-owned entries unaffected); when both this and `hideAgyEntry` are true the sidebar entry is not registered. Applies live |
| `widgetMaxRows` | `3` | yes | Maximum subagent rows the in-conversation dock shows (1–10); the rest collapse into `+N` |
| `ptcEnabled` | `false` | yes | Gate for the codemode (PTC) tool registration: volatile, registers/unregisters live without restarting dsh. Optional, off by default |
| `jevEnabled` | `false` | yes | jev decision backend switch; false = zero jev calls |
| `jevBackend` | `zen` | yes | jev backend: `zen` / `native` / `openrouter` |
| `jevModel` | `''` | yes | jev model; empty = backend default |
| `jevTimeoutMs` | `3000` | yes | jev call deadline (ms, >=1) |
| `jevSecretFile` | `''` | yes | jev credential file path |
| `storageDir` | `''` | yes | ptc storage directory; empty = `<dsh home>/storages/ptc-subagent` |
| `agyEnabled` | `false` | yes | Master switch for the built-in `agy` member: true registers the ACP provider and puts `agy` in the `use_agent` roster. Since 0.26.0 the flip applies immediately (this write path affects the same config key for all profiles) |
| `agyBackground` | `true` | yes | Default dispatch mode when an agy `use_agent` call omits `background`: true = background (returns a task id right after the handshake); false = foreground (the 0.25.x behavior) |
| `agyThinking` | `''` | yes | Default agy thinking tier: empty = not set (agy decides); one of `low`/`medium`/`high`/`xhigh`. Overridden by a per-call `agyThinking`; validation failures error out, no silent fallback |
| `agyBackgroundTimeoutMs` | `3600000` | yes | Background task deadline (ms, 60 min); a timeout settles as a failure with partial output. Background only; foreground uses `agyTimeoutMs` |
| `agyModel` | `''` | yes | Default agy model family (e.g. `claude-sonnet-5-5`); empty = agy's current default. Only families listed in ACP `configOptions.model.options` are accepted (no `-high`/`-low` suffix). Overridden by a per-call `agyModel` |
| `agyPermission` | `reject` | yes | How the registry answers agy's ACP permission requests: `reject` = do not answer on the user's behalf (actual permissions are decided by the local agy's own settings); `allow` = answer with allow |
| `agyTimeoutMs` | `600000` | yes | Foreground task deadline (ms, 10 min), counted after the handshake |
| `agyHandshakeTimeoutMs` | `20000` | yes | `initialize` + `session/new` handshake deadline (ms) |
| `agyMaxConcurrent` | `1` | yes | Concurrent agy runs per dsh process; the second call fails immediately with `ACP_BUSY` (no queue) |
| `hideAgyEntry` | `false` | yes | true = hide the External tasks tab on the web Subagents page (applies live, no refresh) |

29 keys in total; everything except `agentsDir` / `provider` / `toolName` / `askToolName` / `leafDenyTools` / `resume` / `language` / `ptcEnabled` is volatile.

**Host concurrency key**: concurrency is owned by the official dsh-subagent service (the official ActivationManager schedules); this plugin keeps no counter or queue of its own. `maxActiveSubagents` (live-children cap, default `8`) is a host volatile field — set it via a profile patch `subagent: { maxActiveSubagents: N }` or at runtime with `settings.update('subagent', …)`. `maxDepth` (host key) and `deep` (frontmatter) are deprecated and ignored at runtime; nested delegation is not supported.

## Agent file frontmatter keys

Files live at `<agentsDir>/<name>.md`; `name` is required and must match the file name (without `.md`), otherwise the file is marked broken with its diagnostic kept. Unknown keys are silently ignored.

| Key | Description |
| --- | --- |
| `name` | Required. Must match the file identity |
| `description` | One-line subtitle shown in the `use_agent` roster |
| `display_name` | Optional display name shown before `name`; confirm the impact on older runs resumed/followed by name before changing it |
| `model` | A full `provider/model` route; absent = inherit. A provider-only value counts as "follow" |
| `thinking` | Whitelist: `off` / `low` / `medium` / `high` / `xhigh` / `max`; absent = inherit. A composed tier the effective model does not support is dropped automatically with a leading explanation |
| `background` | Strict `true`/`false`; `true` = dispatch in the background by default |
| `maxRounds` | Positive integer, a per-agent turn cap; run by this plugin's ladder on web profiles and by the host hard-stop ladder on TUI |
| `deep` | **Deprecated, retained for compatibility, ignored at runtime.** Every child is a leaf and may not spawn subagents; do not configure it for nested orchestration |

For the definition example see the README. The full per-key validation and failure modes, thinking semantics, resume mechanics, background dispatch and known limitations live in [AGENT-FORMAT.md](./AGENT-FORMAT.md).

### The three stock agents (the seed trio) + two opt-ins

Seeded into `~/.dsh/agents/` on first start (only while the directory holds no parsable agent; existing files are never overwritten, a deleted default stays deleted). Templates follow the `language` key (`templates/agents/<language>/`); the language is fixed at first seeding time. Verified template frontmatter (zh and en templates identical):

| Agent | Template `model` | Template `thinking` | Role |
| ----- | --- | --- | ------ |
| **workhorse** (牛马狗) | `volc-ark-plan/deepseek-v4-flash` | `high` | The workhorse: writes code, investigates, tests, deploys; guarded against dangerous operations and writes outside `$HOME` |
| **oldfox** (老法师) | `volc-ark-plan/glm-5.3` | `high` | The advisor who doesn't build: analysis, trouble shooting, review, audits — checks, never implements |
| **rubber-duck** (小黄鸭) | `digitalvolvo/kimi-k2.7-code` | `max` | Multimodal visual agent: reads screenshots / charts / handwriting, draws plotext / mermaid / matplotlib figures |

Two **opt-in agents** (not installed by default, optional): `ptc-subagent` (the batch decision-work specialist, linked to the codemode toolchain) and `minimal-subagent` (the terminal-only executor, a leaf). Enabled only via an explicit `/registry-config` check (or copying `templates/opt-in-agents/<language>/<name>.md` from the package by hand and writing the config keys); existing files are never overwritten, unchecking never deletes. The seed is the trio only — opt-ins are never installed automatically.

## Inline agent switches

Every agent card on the Subagents page carries a row of inline switches that apply as soon as they are written (each dispatch reads the live values; no restart): enable, model, thinking, dispatch mode, resume, round cap — six in total. Values live in the profile's `agentSwitches` key (volatile) and **never rewrite agent files**; an unset switch shows "Follow · <current effective value>". Deleting an agent from the page prunes its switch entries; re-creating the same name does not restore them.

- **Enable**: the roster toggle (writes `disabledAgents`) — a disabled agent vanishes from the rosters and hard-named calls are refused. Binary; no "Follow".
- **Model**: a full `provider/model`; a provider-only value counts as "Follow".
- **Thinking**: the same whitelist as the frontmatter (`off`–`max`, including `xhigh`); an unsupported composed tier is dropped automatically with a leading explanation.
- **Dispatch mode**: `foreground` / `background`; the call's explicit `background` still wins.
- **Resume**: on = `auto`, off = `off`; an explicit `resume: true` still continues a run force-stopped by the round cap. Background dispatches always start clean, so the switch has no say there.
- **Round cap**: a positive integer standing in for the file's `maxRounds`; "Follow" = uncapped (or the file's `maxRounds`).

**Priority** (highest to lowest): call arguments > inline switches > model profile > agent file > deployment defaults (asserted layer by layer in `test/agent-switches.test.mjs`).

## Round-cap enforcement boundaries

Ownership design: [ADR 0002](./adr/0002-round-cap-enforcement-ownership.md).

- **The ladder runs only on this plugin's web profile.** A child is armed only when this plugin dispatches it from a web-mounted profile with a non-TUI caller: at the cap a wrap-up reminder is injected once, the child gets `roundCapGrace` more rounds (default 7; `0` = remind only, never force-stop), then it is force-stopped and its partial output is handed back under an explicit "stopped at the round cap" marker (background runs report it through the host settlement notice). The budget is per activation: resume and `ask_agent` follow-ups each register afresh.
- **TUI is unaffected** (the host tui-pi hard-stop ladder); ownership gating keeps the two ladders from double-running. Within the same process and profile, the five value switches still apply to this plugin's dispatches; ladder enforcement is decided separately by ownership.
- **agy (external tasks) is outside the round cap**: dispatch mode and round cap are fixed entries on the agy row; background tasks are bounded only by `agyBackgroundTimeoutMs` (default 60 min), foreground by `agyTimeoutMs`.
- **Known limitation: children woken through non-plugin host paths are uncapped** (host `send_message`, cold resume — they bypass this plugin's registration point); the ledger is memory-only, so in-flight children are also uncapped after a remount (deliberately not cancelling runs the user is working with).
- Other boundaries: a child stuck in a single long tool call stops accumulating rounds and never expires (a wall-clock timeout is a different feature); a force-stopped run is no longer auto-resumed, though an explicit `resume: true` still resumes it with a fresh budget; a switch only substitutes the effective value and cannot clear the agent file's configuration; "Enable" is binary; the "effective value" shown in the UI is a snapshot computed against the service process's working directory.

## Web panel: Subagents and External tasks (one entry, two tabs)

- One sidebar entry "Subagents": tab 1 = the preset agent list (inline switches), tab 2 = the agy external task panel; the standalone agy sidebar entry is removed (pins pointing at it are lost). Changing `hideAgyEntry` / `hidePresetsEntry` adds or removes the corresponding tab immediately, no refresh; with both true the sidebar entry is not registered at all (decision record: [ADR 0001](./adr/0001-external-tasks-default-background.md)).
- "Settings → Plugins → Subagent panel" adds two switches strictly same-sourced with the config keys, mapped both ways: a manual key edit moves the switch, flipping the switch writes the same key. No local cache.
- **Preset management**: the page reads the configured `agentsDir` and supports creating, copying, editing, repairing complete source, and deleting presets. Broken files keep their diagnostics; refreshing an empty directory does not seed files. Internal names are fixed; display-name changes require confirmation because older runs may no longer be found by name. Saving, deleting, opening or refreshing updates the roster for subsequent model requests without touching running calls or their personas; after manual file edits, reopen or refresh the page. Updates preserve unknown fields, comments and untouched body text, and fall back to full source editing when local changes cannot be preserved safely; failed saves and cancelled discard confirmations retain the draft; switching host pages retains the draft, restarting or unloading does not; deletion confirms the impact on profiles sharing the directory. The client artifact needs a rebuild and install; an existing process needs a restart to load the new client entry; preset CRUD itself needs no restart.
- **External tasks tab**: each row shows a status badge (by text, not color alone), creation time and elapsed time, and a metric grid (tokens, tool-call count, model, tier; running rows show `—`); finished rows (completed / failed / cancelled) expand in place to show the settlement body (failed and cancelled rows label the button "View details"), with no second request. Panel data comes from the result header inside settlement messages plus an in-controller memory cache — the plugin persists nothing and keeps no run table of its own; after a page refresh the cache resets and out-of-window rows show "unknown".

## The in-conversation subagent dock

A compact dock pinned above the composer (the same dock area as the todo panel, right below it): only the current session's direct children, one line each — name, roster label, the model and tier it actually ran on, and on the right the status, elapsed time (ticking every second while running) and the run's turn/step counts; an `external` (agy) row keeps its settlement summary inline. Each field truncates on its own, so the roster label gives way first and the status and figures stay readable in a narrow window.

- Data comes from the child's own non-activating projection read (`session.projections`, without opening its conversation): a running row refreshes on a 4-second cadence, and one final read after the stop freezes the totals.
- Three states only: **running / ended / unknown**. Without settlement evidence (`running=false` and `lastTurnCompleted` do not count), the card says "unknown" rather than claiming "ended".
- Running cards persist; ended and unknown cards disappear five seconds after their last evidence, and the dock renders nothing once no card remains. At most three cards (`widgetMaxRows`, 1–10), running first, then newest evidence, with a `+N` overflow line. An agy row has one extra rule: when the host confirms this session has no agy run in flight (`agyActiveRuns` count 0) but the settlement notice sits outside the read window, the row retires as "unknown".
- Clicking a local child opens its transcript; an `external` card jumps to the External tasks tab; a host without session navigation or a hidden tab disables the card with the reason in its tooltip. Hiding both tabs also unregisters the dock.

## The /registry-config command

Type `/registry-config` in the session to open the management wizard (two multi-select questions through ask_user_question, plus one "turn agy on / off" single-select when the external-tasks wiring is present):

1. **The disable toggle**: check the agents to disable (the checked set becomes the new `disabledAgents`; leaving it blank = unchanged, it cannot clear the list; currently disabled names must stay checked to remain disabled — option descriptions mark the current state). The scope covers every roster agent, and **no md file is ever touched**.
2. **Opt-in installs**: check `ptc-subagent` / `minimal-subagent` to install (optional, off by default). Template copy; existing files never overwritten; unchecking never deletes. Selecting ptc links `ptcEnabled: true` and copies the md; checking another row but leaving ptc unchecked links the reverse (writes false and parks ptc-subagent in `disabledAgents`, the copied md is kept).

Note: **leaving a question blank is not an answer** — it neither clears the disable list nor turns codemode / agy off; clearing the list or disabling codemode requires a manual config edit.

Timing: `disabledAgents` is volatile — the command refreshes the roster at the end, so it applies immediately; a `ptcEnabled` change waits for the next plugin mount (dsh restart). On a headless deployment without an ask surface (the ask rejects with NO_PROVIDER) the command degrades to an error message with the manual recipe (`disabledAgents` / `ptcEnabled` keys plus copying `templates/opt-in-agents/<language>/<name>.md` by hand). Wizard edits rewrite the registry row's `config:` block — comments inside that block are lost; put hand-written comments above the `config:` line instead.

## The ptc capability (opt-in: the codemode tool)

> **Optional — disabled by default**: `ptcEnabled: false` (the default) registers no tool; `jevEnabled: false` makes zero jev calls.

Since 0.18.0 this package carries the entire former `@aiwayds/dsh-ptc-subagent`: the `codemode` tool is a plugin-owned PTC runner — async TypeScript program bodies over the public `ctx.ptcRuntime` seam, with a binding pair purpose-built for batch work:

- **`jev`** (the calibrated decision backend): `classify` answers a batched set of choice/score/noul questions in one round trip and resolves structured `{error}` results instead of rejecting; a 1:1 passthrough to `@aiwayds/dsh-jev-core`.
- **`store`** (session-scoped key/value memory): on the durable session log — survives resume, fork-separated; 256KB per value, 1MB per branch.

A failed run returns through the host's own `CODE_RUN_FAILED` contract (failure kind + captured logs); the result reports `{value, logs, jevCalls, storeWrites}`. Every jev call (failures included) appends one row to `<dsh home>/storages/ptc-subagent/usage.jsonl` (metadata and token counts only, never state text).

The bundle patch carries only the two guarded preset rows (`preset-native` / `preset-codemode`, disabled on profiles that select `@deepseek-ai/dsh-web-app`); the two service rows (`agent-preset-registry` / `subagent-model-selection-settings`) mount at runtime on the include tree, only where no same-id entry exists, so a profile that already mounts an agent-preset layer needs no manual de-duplication (issue #9, see [TROUBLESHOOTING-PRESET-ROWS.md](./TROUBLESHOOTING-PRESET-ROWS.md)). Upgrading from the standalone ptc repo: keys keep their names and meanings (the entry id becomes `dsh-subagent-registry`), the usage.jsonl path is unchanged, and existing records carry over.

## Optional: Gemini plan quota through `agy` (disabled by default)

> **Optional — disabled by default**: this section applies only when `agyEnabled: true`; with the default off, nothing changes for existing users.

**What it is.** `agy` is the Antigravity CLI. With the switch on, the registry uses its own bundled ACP client to talk directly to the local `agy acp` and runs on your **Google Gemini AI Pro plan quota** — no profile dependency, no DeepSeek quota, and agy usage does not enter dsh's usage accounting. `agy` appears in the `use_agent` roster, **not in `ask_agent`** (an external agy task cannot be followed up — its result arrives with the settlement notification). agy enters the host catalog as an external task: since 0.26.0 dispatch defaults to background, the call returns a task id right after the handshake, and when the task ends the parent session receives one settlement notification (with the output and the result header). If a local `~/.dsh/agents/agy.md` exists, the roster lists that ordinary dsh member file instead of the built-in agy.

**How to turn it on and off.** Recommended: `/registry-config` asks one extra agy switch question (enable writes `agyEnabled: true`, disable writes `false`, skipping leaves it unchanged). Since 0.26.0 `agyEnabled` is volatile: the flip applies immediately (no remount or dsh restart; note this write path affects the same config key for all profiles). It can also be changed in the host /settings page's plugin config form (volatile, applies on save), or by editing the `config:` of the registry row in the profile `cordis.patch.yml` by hand: add `agyEnabled: true`.

**Per-call model / tier selection.** `use_agent` accepts optional `agyModel` (since 0.25.0) and `agyThinking` (since 0.26.0) arguments. They apply only to the built-in agy member (passing them to another agent fails loudly) and override the config keys for that call:

```
use_agent({ agent: "agy", prompt: "review this diff", agyModel: "claude-sonnet-5-5" })
use_agent({ agent: "agy", prompt: "review this diff in depth", agyThinking: "high" })
```

`agyModel` takes a model family (e.g. `gemini-4-neon` / `claude-sonnet-5-5`), without a tier suffix; after `session/new` the registry validates the family against `configOptions.model.options` before sending ACP `session/set_config_option {configId:'model'}`. `agyThinking` takes `low`/`medium`/`high`/`xhigh`, sent via `{configId:'thought_level'}`. Validation semantics match: an unknown value missing from a non-empty option list, an RPC error, or a `currentValue` mismatch rejects the call and lists the available values — **no silent fallback**.

**Result header (six segments, external contract).** Every agy settlement — success, failure, timeout, abort — starts with a result header on the first line of the first text block of the output:

```
[agy · <family> · <elapsed>s · <tier|default> · <tokens> tokens · <toolCalls> tool calls]
```

The tier segment shows the value agy confirmed (or `default` when unset); missing tokens / tool-call segments show `—` (the tool-call count only counts `tool_call` events and is not capped by the 50-entry transcript limit). The old three-segment header of 0.25.x still parses; missing segments show `—`. A bare result header does not count as partial output. The header syntax is frozen once shipped — append-only, never changed.

**Background dispatch by default (0.26.0 breaking change).** When `use_agent` omits the `background` argument for agy, the call no longer waits for the result: right after the handshake (at most `agyHandshakeTimeoutMs`, default 20 s) it returns `{kind:'agent-start', subagentId, …}`. To keep the old behavior, pass `background:false` per call or set `agyBackground:false`. `resume` / `fresh` still fail with `ACP_FOREGROUND_ONLY` regardless.

**Result and stopping.** While a background task runs:

- **No follow-ups**: `ask_agent` / `send_message` do not apply to an external task id — hitting an external run fails with an explicit error telling you to wait for the settlement notification.
- **Stopping**: on the web, the stop button in the External tasks tab; other faces (ACP, SDK, headless, goal) have no panel and can only wait for settlement or timeout.
- **Esc / main-turn cancellation does not abort a background agy**: the cancel only stops the main agent's turn; agy keeps running and consuming quota. When the settlement arrives and the parent session is idle, it is woken into a new turn.
- **Same-directory concurrent edits**: while the main agent is working in a directory, do not dispatch agy to edit the same directory (two writers clobber each other, and with `agyPermission: allow` this is long unsupervised execution).
- **Concurrency slot**: a background agy holds one host concurrency slot from before the handshake until settlement (host default cap 8).

**Limitations (as they are, not TODOs or defects).**

- **No resume**: `resume` / `fresh` fail with `ACP_FOREGROUND_ONLY`; re-dispatch after a failure.
- **Concurrency 1**: only one agy run per dsh process; the second fails immediately with `ACP_BUSY` (no queue).
- **Foreground calls return only after the agy process exits**: task time plus exit grace, up to ~9 s; the first call takes ~20–30 s (cold start ~20 s). Background calls return the task id right after the handshake.
- **Non-web faces are held by in-flight tasks**: ACP / SDK / headless / goal drivers wait for every external run to finish before winding down, so one background task can block them for up to 60 minutes (`agyBackgroundTimeoutMs`; an outer timeout may fire first). Prefer an explicit `background:false` or a smaller `agyBackgroundTimeoutMs` on those faces.
- **Panel rows can be "status unknown"**: the parent session is closed (settlement cannot be delivered), or the settlement record slid out of the most recent 200 messages. Rows in this state have no stop button.
- **Requires a locally installed and logged-in `agy`**: absent or not logged in means no `agy` in the roster, or an `ACP_AUTH_REQUIRED` diagnostic.
- **Platform**: macOS / Linux; Windows is unverified.

**How it connects (official ACP, unmodified agy).** The spawn command is hardcoded to `agy acp` (`BUILTIN_AGY_COMMAND` in `src/builtin-agy.ts`; never read from config), after which the registry opens an ACP session over the child's stdio with its own NDJSON JSON-RPC client (`src/acp/ndjson.ts`); it does not wrap `agy -p` print output. OAuth credentials stay inside the local agy process — the registry neither reads nor forwards them. dsh sends one self-contained prompt and agy runs the agent loop to completion itself. Concurrency is capped by `agyMaxConcurrent` (default 1): a second call fails immediately with `ACP_BUSY`, and there is no multi-account pooling.

Where that sits against Section 6 of the Google Antigravity terms (revised 2026-12-01):

| Terms allow | What we do |
| --- | --- |
| An unmodified harness wrapped by a third-party interface over ACP | The process is the official `agy acp`; the registry only acts as an ACP client |
| Called as a tool or subagent from another harness | agy is one subagent in the dsh `use_agent` roster |
| CLI headless mode | Driven over the child's stdio, no interactive TUI |

| Terms forbid | What we do not do |
| --- | --- |
| Using OAuth tokens / credentials outside the official runtime | Credentials stay inside the local agy; the registry neither reads nor forwards them |
| Modifying or bypassing the runtime | No patching, no environment-variable tricks to skip login |
| Acting as a raw model proxy for an outside agent loop | The prompt is consumed by agy's own agent loop; agy is not used as a completion endpoint |
| Sharing, pooling, or reselling entitlements | Concurrency 1, on the operator's own account |

Terms: <https://antigravity.google/terms>; coverage of the revision: [InfoWorld](https://www.infoworld.com/article/4255695/google-limits-antigravity-bans-to-the-coding-tool-spells-out-banned-agent-setups.html), [9to5Google](https://9to5google.com/2026/11/30/google-antigravity-terms-account-bans/).

**Security.** agy's actual permissions are decided by the **local agy's own settings** (the machine may be `always-proceed`, in which case agy sends no permission request at all and everything proceeds). The registry only forwards ACP permission requests and answers them per `agyPermission`; it **does not restrict what agy can do** — dispatching it into a directory means it reads and writes files and runs commands there, and that directory's hooks run; treat review-only scenarios as high risk.

## Bundled skill

The plugin ships a bundled skill named `dsh-subagent-registry-config`. Whenever the conversation touches custom subagents, agent `.md` authoring, resume semantics, or this plugin's configuration, dsh loads it, so the model can write agent files for you (collecting choices via `ask_user_question`) and adjust the config. The skill is versioned and published with the package: `SKILL.md` (Chinese, the default), `SKILL.en.md`, `SKILL.ru.md`, `SKILL.es.md`, selected by the `language` key.

## Top-level delegation boundaries (0.3.0-rc.1 host line)

- **No nested delegation**: the child tool surface drops every spawn tool — `subagent` / `subagent_fork` / `use_agent` included; a child that tries to delegate again (including a caller whose identity cannot be verified) is refused with the stable code `DSH_REGISTRY_NESTED_DELEGATION_UNSUPPORTED`.
- **The plugin guard covers only this plugin's start/resume tools**: nesting through the host's native `subagent` / `subagent_fork` is outside this plugin's control, and no promise is made to block it.
- **Non-agent CLI/API callers are refused**: `use_agent` / `ask_agent` are for callers with a verifiable top-level agent identity; calls made by a top-level agent inside a CLI/TUI session are unaffected (the roster is still re-read per invocation).
- **No descendant join, aggregation or lineage cancel**: a foreground `use_agent` returns only that child's own result.
- **The main agent orchestrates multi-step work**: run steps sequentially or dispatch several top-level subagents in parallel; do not push the delegation chain down into a child.
- A selected call's failure is propagated without retrying through another dispatch API; foreground resume uses public `agents.resume`, outside manager capacity and `interrupt_agent` control; resumed children cannot use stock `send_message` to contact the parent; failure to inspect or resume a selected session is an error — use explicit `fresh: true` to restart.
