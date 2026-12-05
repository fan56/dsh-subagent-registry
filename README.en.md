# dsh-subagent-registry

[中文](./README.md)

Register locally-defined custom agents (`~/.dsh/agents/*.md`) as callable
subagents in [dsh](https://github.com/deepseek-ai/deepseek-harness) — the main
conversation invokes them by name through `use_agent`, background runs take
follow-ups via `ask_agent`, and interrupted runs resume from their saved
partial work. No host patching, no code — a markdown file per agent.

## Demo

https://github.com/user-attachments/assets/e2c62ac6-4dac-4d7b-babd-e7e06c9a8166

*Walkthrough of the experimental `agy` (Google Antigravity over ACP) subagent integration: external tasks panel, subagent presets & model selection, and delegation from the main session (Chinese narration with English subtitles).*

## Why

- **One markdown file is one agent** — frontmatter carries the model/thinking
  settings, the body is the system prompt, changes take effect immediately.
- **Resumes interrupted runs** — after an error, cancellation, token limit or
  crash, the next call for the same agent continues from the saved partial
  work instead of starting over.
- **Role-aware delegation guidance** — Concise English guidance directs delegation to a matching custom role with a self-contained prompt and dispatches independent tasks as parallel top-level subagents in the background. It applies only where this plugin's dispatch tool is visible; unloading restores the host guidance. **No nested delegation**: children are stripped of every spawn tool and only complete their own task.
- **Background dispatch + two-way follow-ups** — `background: true` runs the
  agent as a durable background conversation while the parent keeps working;
  `ask_agent` sends a follow-up and waits for the reply.
- **Three personas out of the box** — `workhorse` / `oldfox` / `rubber-duck`
  are seeded on first start (see below).
- **The /registry-config management command** — wizard-based enable/disable for any
  roster agent (a `disabledAgents` config-key filter that never touches md
  files), opt-in agent installs, and the codemode toolchain switch (below).
- **Opt-in PTC capability** — 0.18.0 merges the entire `@aiwayds/dsh-ptc-subagent`:
  the `codemode` tool (jev decisions + session-scoped store) registers behind
  the `ptcEnabled` gate, fully off by default (below).
- **⚠️ Experimental — disabled by default** — the two opt-in agents
  (`ptc-subagent` / `minimal-subagent`) and the whole codemode (PTC) toolchain
  are an experimental product surface: the capability has migrated and merged,
  but everything ships off and only an explicit `/registry-config` check or the
  `ptcEnabled` config keys turn it on (below).
- **⚠️ Experimental — disabled by default: use Gemini plan quota through `agy`** —
  `agyEnabled` defaults to `false`; with it on, `agy` appears in the `use_agent`
  roster (not in `ask_agent`). Since 0.26.0 dispatch defaults to background: the
  call returns a task id at once and the result comes back as a settlement
  notification (upgrade notes below). It runs on the Google Gemini AI Pro plan
  quota: the registry ships its own ACP client that talks directly to `agy acp`,
  with no profile dependency and no DeepSeek quota, and agy usage does not enter
  dsh's usage accounting (see below).
- **Built on the official subagent machinery** — no reimplementation: every
  custom agent starts through dsh's stock `spawn` provider, so each child is a
  real dsh subagent (full session, persistence, continuable). New capabilities
  in the official subagent stack (bidirectional messaging with the parent, say)
  are inherited automatically, and the main conversation keeps the native
  `subagent` tool. The child tool surface drops every spawn tool — `subagent` /
  `subagent_fork` / `use_agent` included — so a child cannot spawn subagents;
  any nested dispatch attempt is refused.
- **Pure plugin** — supports only DSH `0.2.2-rc.5` (schemastery `3.19.x`, peer range `>=0.2.2-rc.5 <0.2.3-0`); older RCs and the alpha line are unsupported; uninstalls cleanly at any time.

Dispatch goes through the `0.2.2-rc.5` host's public `startActivation`, with `caller` delivery for foreground work; the persona and leaf tool filter are installed on the child's own agent scope at the `subagent/start` edge (the same section and window the host's own composition uses) instead of riding the request. A selected call's failure is propagated without retrying through another dispatch API. Foreground resume uses public `agents.resume` with current composition and caller cancellation, but is outside manager capacity and `interrupt_agent` control; resumed children cannot use stock `send_message` to contact the parent. Background follow-ups remain managed. Failure to inspect or resume a selected session is an error; use explicit `fresh: true` to restart.

### Top-level delegation only, no nesting (`0.2.2-rc.5`, breaking)

- **No nested delegation** — the child tool surface drops every tool that can spawn an agent — `subagent` / `subagent_fork` / `use_agent` included; a child that tries to delegate again (including a caller whose identity cannot be verified) is refused with the stable code `DSH_REGISTRY_NESTED_DELEGATION_UNSUPPORTED`. The child only completes its own task and derives no descendants.
- **The plugin guard covers only this plugin's start/resume tools** — `use_agent` / `ask_agent` and every dispatch or resume entry point re-check top-level caller identity before any host call. The host's native `subagent` / `subagent_fork` tools are host-managed: nesting through them is outside this plugin's control, and no promise is made to block it.
- **Non-agent CLI/API callers do not call the registry dispatch tools directly** — `use_agent` / `ask_agent` are for model callers with a verifiable top-level agent identity; a direct CLI/API call without one is refused by the same guard with the same error code. Start from the main conversation or use host-native mechanisms instead. Calls made by a top-level agent inside a CLI/TUI session are unaffected (the roster is still re-read per invocation; see "Subagent preset manager").
- **No descendant join, aggregation or lineage cancel** — the registry no longer waits for or summarizes descendants, and there is no lineage-wide cancellation; a foreground `use_agent` returns only that child's own result.
- **The main agent orchestrates multi-step work** — when several steps are needed, run them sequentially in the main agent or dispatch several top-level subagents in parallel; do not push the delegation chain down into a child.
- **`deep` and `maxDepth` are deprecated and ignored at runtime** — the `deep` frontmatter and the host `maxDepth` config are retained for compatibility only; they no longer tighten depth or enable nested orchestration. Do not configure them for nested orchestration.

## The three shipped agents (the seed trio) + two opt-ins

Seeded into `~/.dsh/agents/` on first start (only when the directory holds no
parsable agent — your edits are never overwritten). All three are ordinary
markdown files: edit them freely.

| Agent | Role | Example |
| ----- | ---- | ------- |
| **workhorse** (牛马狗) | The workhorse: writes code, investigates, tests, deploys — all the grunt work; default `deepseek-flash`, guarded against dangerous operations | "Use workhorse to turn the release checklist into a table" |
| **oldfox** (老法师) | The advisor who doesn't build: analysis, trouble shooting, review, audits — checks, never implements; `glm-5.3` | "Have oldfox review this design" |
| **rubber-duck** (小黄鸭) | Multimodal visual agent: reads screenshots / charts / handwriting, draws plotext / mermaid / matplotlib figures; runs on an image-capable model | "Use rubber-duck on this screenshot, extract the page text" |

Two **opt-in agents** ship alongside (not installed by default):
⚠️ **Experimental — disabled by default**. `ptc-subagent` (the batch
decision-work specialist; linked to the codemode toolchain) and
`minimal-subagent` (the terminal-only executor, a leaf) — the capability has
migrated and merged, but the product surface stays experimental until it
graduates: nothing is installed or enabled until you explicitly check them in
the `/registry-config` command (or copy
`templates/opt-in-agents/<language>/<name>.md` from the package by hand and
write the config keys); existing files are never overwritten, unchecking never
deletes. The seed is the trio only — opt-ins are never installed automatically.

## Usage

Install, restart dsh, then just ask in the conversation — the main model picks
the agent by name:

> Use workhorse to turn today's release checklist into a table

Under the hood that is `use_agent(agent: "workhorse", prompt: "…")`. For
background runs, follow up with `ask_agent(agent: "worker", message: "…")` —
it waits for the reply.

## Subagent preset manager

Select **子智能体** in the left sidebar navigation to open a full workspace page. It reads the configured `agentsDir` and supports creating, copying, editing, repairing complete source, and deleting presets. Broken files keep their diagnostics; reading or refreshing an empty directory does not seed files. Existing internal names are fixed. Display-name changes require confirmation because older runs may no longer be found by name.

Opening, refreshing, saving, or deleting refreshes the roster for subsequent model requests without stopping running calls or changing their personas. After manual file edits, reopen or refresh the page. CLI/TUI dispatch still reads each role at invocation; without the Web manager its static roster updates on remount.

Updates preserve unknown fields, comments and untouched body text, reject external revisions, and use full source editing when local changes cannot be preserved safely. Failed saves and cancelled discard confirmations retain the draft. Switching host pages retains the current client's draft; restarting or unloading the plugin does not. Deletion confirms the impact on profiles sharing the directory.

Build and install the client artifact; an existing process may need a restart to load this new plugin entry. Once loaded, preset CRUD needs no restart.

## Inline agent switches

Every agent card on the Subagents page carries a row of **inline switches** that
apply as soon as they are written (each dispatch reads the live values; no
restart): enable, model, thinking, dispatch mode, resume, round cap — six in
total. Switch values live in the profile's own `agentSwitches` config key
(volatile) and **never rewrite agent files**; an unset switch shows
"Follow · <current effective value>" and takes its value from the agent file,
the model profile and the deployment defaults. Writes go through the presets
`switch-set` endpoint; deleting an agent from the page prunes its leftover
entries, and re-creating the same name does not restore the old values.

- **Enable**: the roster toggle (writes `disabledAgents`) — a disabled agent
  vanishes from the `use_agent`/`ask_agent` rosters and hard-named calls are
  refused. A binary switch; there is no "Follow".
- **Model**: a full `provider/model`; a provider-only value counts as "Follow".
- **Thinking**: the same whitelist as the agent file
  (`off/low/medium/high/xhigh/max`); if the composed tier is not supported by
  the effective model it is dropped automatically and the dispatch result
  carries a leading explanation.
- **Dispatch mode**: `foreground` / `background`; the call's explicit
  `background` still wins.
- **Resume**: on = `auto` (explicitly opens auto-resume for this agent),
  off = `off`. Priority is call arguments > inline switch > the plugin-wide
  `resume` mode (see the priority line below); an explicit `resume: true` still
  continues a run force-stopped by the round cap. Background dispatches always
  start clean, so the switch has no say there.
- **Round cap**: a positive integer standing in for the agent file's
  `maxRounds`; "Follow" = uncapped (or the file's `maxRounds`).

**Priority** (highest to lowest): call arguments > inline switches > model
profile > agent file > deployment defaults.

**Wrap-up ladder and execution boundaries**: see the next section,
"Switch and round-cap execution boundaries" (reminder → grace → force-stop;
TUI, agy and host-wake exceptions).

## Switch and round-cap execution boundaries

This section states which execution chain consumes inline switches and `maxRounds`,
and where it does not apply (ownership design:
`docs/adr/0002-round-cap-enforcement-ownership.md`).

- **The round-cap ladder runs only on this plugin's web profile.** A child is armed
  only when this plugin dispatches it from a web-mounted profile with a non-TUI
  caller: at the cap a wrap-up reminder is injected once, the child gets
  `roundCapGrace` more rounds (default `7`; `0` = remind only, never force-stop), and
  if it is still running it is force-stopped with the partial output handed back
  under an explicit "stopped at the round cap" marker (background runs report it
  through the host's settlement notice). The budget is per activation: resume and
  `ask_agent` follow-ups each register afresh with a new budget.
- **TUI is unaffected by this plugin's ladder.** TUI-dispatched children stay with
  the host tui-pi hard-stop ladder, and ownership gating keeps the two ladders from
  double-running. Within the same process and profile, the five value switches
  (model / thinking / dispatch / resume / round cap) still apply to this plugin's
  dispatches; ladder enforcement is decided separately by ownership.
- **agy (external tasks) is outside the round cap.** Dispatch mode and round cap are
  fixed entries on the agy row, so `maxRounds` / the inline round-cap switch do not
  apply to it. Background tasks are bounded only by `agyBackgroundTimeoutMs`
  (default 60 min), foreground tasks by `agyTimeoutMs` (see the
  "Experimental: Gemini plan quota through agy" section below).
- **Known limitation: children woken through non-plugin host paths are uncapped.**
  Children woken by host `send_message` or cold resume bypass this plugin's
  registration point, so no cap is armed; the ledger is memory-only, so in-flight
  children are also uncapped after a remount (remount deliberately does not cancel
  runs the user is working with).
- Other boundaries: a child stuck in a single long tool call stops accumulating
  rounds and **never expires** (a wall-clock timeout is a different feature); a run
  force-stopped by the cap is no longer auto-resumed, though an explicit
  `resume: true` still resumes it with a fresh budget; a switch only substitutes the
  effective value and cannot clear the agent file's configuration; "Enable" is
  binary; the "effective value" shown in the UI is a snapshot computed against the
  service process's working directory.

## Web panel: Subagents and External tasks (one entry, two tabs)

The web management panel merges into a **single entry with two tabs**: one sidebar
entry "Subagents" with tab 1 "Subagents" = the preset agent list (inline
switches, see the "Inline agent switches" section above) and tab 2 "External
tasks" = the agy external task panel;
the standalone agy sidebar entry is removed (pins pointing at it are lost). Switches
apply live: changing `hideAgyEntry` / `hidePresetsEntry` adds or removes the
corresponding tab immediately, no refresh; with both `true` the sidebar entry is not
registered at all (decision record:
`docs/adr/0001-external-tasks-default-background.md`).

"Settings → Plugins → Subagent panel" adds a tab with one switch per key. The switches
and the config keys are strictly the same source, mapped both ways: a manual edit of
`hidePresetsEntry` / `hideAgyEntry` moves the switch, and flipping a switch writes that
same key. There is no local cache or shadow state, and changes apply immediately.

Each "External tasks" row shows a status badge (by text, not color alone), creation
time and elapsed time, and a metric grid (tokens, tool-call count, model, tier;
running rows show `—`); finished rows (completed / failed / cancelled) expand in
place to show the settlement body (failed and cancelled rows label the button
"View details"), with no second request. The two "unknown" row states (parent
session closed / settlement outside the 200-message window) are described in
the "Experimental: Gemini plan quota through agy" section below. Panel data
comes from the result header inside settlement messages plus an in-controller memory cache — the plugin persists nothing and keeps
no run table of its own; after a page refresh the cache resets and out-of-window
rows show "unknown".

## The in-conversation subagent status dock

Beside the manager page there is a compact dock pinned **above the composer**
(the same dock area as the todo panel, right below it). It lists only the current
Session's **direct children**, one **single-line row each**: name, roster label,
the model and thinking level it actually ran on (`Hy4 flash Free · High`), with
status, elapsed time (ticking every second while it runs) and the run's
turn/step counts (`3 turns · 24 steps`, the same figures as the composer footer)
on the right; an `external` (agy) task keeps its settlement summary inline. Each
field truncates on its own, so the roster label gives way first and the status
and figures stay readable in a narrow window.

Model, effort and counts come from the child's own non-activating projection
read (`session.projections`, without opening its conversation): a running row
refreshes on a 4-second cadence, and one final read after the stop freezes the
totals on the ended row.

- Three states only: **running / ended / unknown**. Neither `running=false` nor
  `subagentTiming.lastTurnCompleted` counts as a settlement (a continuable child
  is idle between turns), so without evidence the card says "unknown" rather
  than claiming "ended".
- The glyph leads each row: a running child spins a ring (the host
  `StateDot` ongoing motion, honouring `prefers-reduced-motion`), a settled child
  shows a check mark, and "unknown" keeps the neutral dot.
- Running cards persist; ended and unknown cards disappear **five seconds** after
  their last evidence, and the dock renders nothing once no card remains. An
  "unknown" row needs real evidence — the child's own `updatedAt`, or the moment
  this dock watched it stop running — so a child that stopped hours ago with a
  projected `updatedAt` of `0` is not resurrected as a fresh row on every mount.
  At most **three** cards (`widgetMaxRows`, 1–10, default 3), running first, then
  newest evidence, with a `+N` overflow line. An `external` (agy) row has one
  extra rule: when the host confirms **this Session** has no agy run in flight
  (this Session's count in the `list` reply's `agyActiveRuns` dictionary is `0`)
  but the settlement notice sits outside the read window, the row retires as
  "unknown" and disappears after five seconds instead of waiting out the
  deadline. Runs dispatched by other Sessions never affect this row, and a
  Session the host dictionary does not report keeps the previous deadline
  behaviour.
- Clicking a local child opens its transcript; an `external` (agy) card jumps to
  the External tasks tab. A host without the Session navigation service, or a
  hidden tab, disables the card and names the reason in its tooltip.
- It follows the panel visibility switches: hiding both "Subagents" tabs also
  unregisters the dock.

## Define your own

Drop a file into `~/.dsh/agents/`:

```markdown
---
name: my-agent
description: "One-line subtitle shown in the use_agent roster"
model: opencode-go/deepseek-flash
thinking: high
---

You are my-agent. This markdown body is used verbatim as the system prompt.
```

Frontmatter keys: `name` (required), `description`, `display_name`, `model`
(`provider/model`; absent = inherit), `thinking`
(`off/low/medium/high/max`; absent = inherit), `deep` (deprecated, retained
for compatibility but ignored at runtime — every child is a leaf and may not
spawn subagents), `background` (`true` = dispatch in the background by default),
`maxRounds` (positive integer, per-agent turn cap overriding the global
`dsh-tui.maxRounds`; run by this plugin's ladder on web profiles and by the host
tui-pi hard-stop ladder on TUI — see "Switch and round-cap execution boundaries").
Unknown keys are silently ignored.

### Concurrency and round limits (since 0.1.7)

**Concurrency is owned by the official dsh-subagent service** — this plugin
keeps no concurrency counter or queue of its own (the official
ActivationManager schedules): `maxActiveSubagents` (live-children cap,
default `8`) is a volatile field, tunable without a restart — via a profile
patch `subagent: { maxActiveSubagents: N }` or at runtime with
`settings.update('subagent', …)`.

**Do not configure `maxDepth` / `deep` for nested orchestration (both are
deprecated)**: the `maxDepth` (delegation-depth cap) host key and the `deep`
frontmatter are retained for compatibility and ignored at runtime; nested
delegation is not supported and a child cannot derive descendants.

`maxRounds` (a per-agent turn budget) **stays**: the official subagent seam
has no round-budget capability; web profiles run it through this plugin's ladder
(reminder → grace → force-stop) while TUI keeps using the host hard-stop ladder —
see "Switch and round-cap execution boundaries".

→ **Full reference**: [docs/AGENT-FORMAT.md](docs/AGENT-FORMAT.md) — every key's
validation and failure modes, `thinking` semantics, resume mechanics,
background dispatch, configuration fields, known limitations.

## Plugin config (entry config)

The config hangs on the patch mount block that loads the plugin (the `config:`
section of the cordis.patch.yml `insert` entry):

| Key             | Default         | Description                                                                                       |
| --------------- | --------------- | ------------------------------------------------------------------------------------------------- |
| `agentsDir`     | `~/.dsh/agents` | Agent file directory; the default literal is resolved against `$DSH_HOME`, custom values are used verbatim after `~` expansion. |
| `provider`      | `spawn`         | Subagent provider (reuses dsh-base's `spawn`).                                                    |
| `toolName`      | `use_agent`     | Dispatch tool name.                                                                               |
| `askToolName`   | `ask_agent`     | Follow-up tool name.                                                                              |
| `leafDenyTools` | `[]`            | Tool deny list for children (every child is a leaf; no nesting); empty = static default intersected with the host's registered tools. |
| `resume`        | `auto`          | Resume mode: `auto` / `opt-in` / `off`.                                                           |
| `language`      | `zh`            | UI language: `zh` (Chinese, the default) / `en` (English) / `ru` (Русский) / `es` (Español). Affects the web management panel texts, the bundled skill body and its model-facing routing description, and the agent templates seeded on first install (`templates/agents/<language>/`); restart dsh after changing. Existing agent files are never rewritten. |
| `disabledAgents` | `[]` (volatile) | **The roster toggle**: listed agent names vanish from the `use_agent`/`ask_agent` rosters and calls by name are refused; **a pure roster filter that never touches agent files**. Volatile writes hot-apply; the `/registry-config` command writes it for you, and the execute path re-checks the live value (a model hard-naming a disabled agent is refused). |
| `agentSwitches` | `{}` (volatile) | **The inline-switch store**: per agent name, the set values of the five switches — `model` (full `provider/model`) / `thinking` (reasoning tier) / `dispatch` (`foreground`/`background`) / `resume` (`on`/`off`) / `maxRounds` (positive integer); omitted fields follow the agent file and defaults. See "Inline agent switches". |
| `roundCapGrace` | `7` (volatile) | Wrap-up grace rounds after the round cap: one reminder fires at the cap, the child gets this many more rounds, then it is force-stopped and its marked partial output is returned; `0` = remind only, never force-stop. |
| `hidePresetsEntry` | `false` (volatile) | Hides the Subagents tab in the sidebar (host-owned entries are unaffected); when both this and `hideAgyEntry` are true the sidebar entry is not registered. Applies live, no reload. |
| `widgetMaxRows` | `3` (volatile) | Maximum subagent rows the in-conversation dock shows (1–10); the rest collapse into `+N`. The "Subagent panel" settings tab carries the same control; a hand-edited config applies live too. |
| `ptcEnabled`    | `false`         | **The opt-in gate**: false (default) registers nothing extra; true registers the `codemode` tool at standing scope (visible to the main agent and every dispatched subagent) on the next plugin mount (dsh restart). Experimental — disabled by default. |
| six jev keys    | see the ptc section | The volatile jev configuration: `jevEnabled` (default false = zero jev calls) / `jevBackend` (zen) / `jevModel` ('' = backend default) / `jevTimeoutMs` (3000) / `jevSecretFile` ('') / `storageDir` ('' = `<dsh home>/storages/ptc-subagent`). |
| ten `agy*` keys | see the next section | Experimental agy member config (disabled by default): `agyEnabled` (default false) / `agyModel` ('' = agy default) / `agyThinking` ('' = agy default) / `agyBackground` (true) / `agyBackgroundTimeoutMs` (3600000) / `agyPermission` (reject) / `agyTimeoutMs` (600000) / `agyHandshakeTimeoutMs` (20000) / `agyMaxConcurrent` (1) / `hideAgyEntry` (false); all ten are volatile and apply immediately. |

## The /registry-config command

Type `/registry-config` in the session to open the management wizard (two
multi-select questions through ask_user_question, plus one more "turn agy on /
off" question when the external-tasks wiring is present — Q3):

1. **The disable toggle**: check the agents to disable (the checked set
   becomes the new `disabledAgents`; leaving it blank = unchanged, it cannot
   clear the list; currently disabled names must STAY checked to remain
   disabled — option descriptions mark the current state). The scope covers
   every roster agent (including your own), and **no md file is ever touched**.
2. **Opt-in installs**: check `ptc-subagent` / `minimal-subagent` to install
   (⚠️ Experimental — disabled by default). Template copy; existing files
   never overwritten; unchecking never deletes. Selecting ptc links
   `ptcEnabled: true` and copies the md;
   checking another row but leaving ptc unchecked links the reverse (writes
   false and parks ptc-subagent in `disabledAgents`, the copied md is kept).

Note: **leaving a question blank is not an answer** — it neither clears the
disable list nor turns codemode / agy off; clearing the list or disabling
codemode requires a manual config edit.

Timing: `disabledAgents` is volatile — the command refreshes the roster at the
end, so it applies immediately; a `ptcEnabled` change waits for the next plugin
mount (dsh restart). On a headless deployment without an ask surface (the ask
rejects with NO_PROVIDER) the command degrades to an error message with the
manual recipe (the `disabledAgents` / `ptcEnabled` keys plus copying
`templates/opt-in-agents/<language>/<name>.md` by hand).

## The ptc capability (opt-in: the codemode tool)

> ⚠️ **Experimental — disabled by default**: the capability has migrated and
> merged, the product surface stays experimental; `ptcEnabled: false` (the
> default) registers no tool.

Since 0.18.0 this package carries the entire former `@aiwayds/dsh-ptc-subagent`:
the `codemode` tool is a plugin-owned PTC runner — async TypeScript program
bodies over the public `ctx.ptcRuntime` seam, with a binding pair purpose-built
for batch work: **`jev`** (one calibrated decision backend; `classify` answers
a batched set of choice/score/noul questions in one round trip and resolves
structured `{error}` results instead of rejecting; a 1:1 passthrough to
`@aiwayds/dsh-jev-core`) and **`store`** (session-scoped key/value memory on
the durable session log — survives resume, fork-separated; 256KB per value,
1MB per branch). A failed run returns through the host's own `CODE_RUN_FAILED`
contract (failure kind + captured logs); the result reports
`{value, logs, jevCalls, storeWrites}`.

- **Everything ships off**: `ptcEnabled: false` registers no tool;
  `jevEnabled: false` makes zero jev calls. Every jev call (failures included)
  appends one row to `<dsh home>/storages/ptc-subagent/usage.jsonl` (metadata
  and token counts only, never state text).
- **What comes with it**: the `ptc-subagent` opt-in template is the dedicated
  dispatch role; since 0.19.1 the bundle patch carries only the two guarded
  preset rows (`preset-native` / `preset-codemode`, disabled on profiles that
  select `@deepseek-ai/dsh-web-app`) — the two service rows
  (`agent-preset-registry` / `subagent-model-selection-settings`) mount at
  runtime on the include tree instead, only where no same-id entry exists, so
  a profile that already mounts an agent-preset layer needs no manual
  de-duplication (issue #9, see docs/TROUBLESHOOTING-PRESET-ROWS.md).
- **Upgrading from the standalone ptc repo**: usage and config keys keep their
  names and meanings (the entry id becomes `dsh-subagent-registry`), the
  usage.jsonl path is unchanged, and existing records carry over.

## Experimental: Gemini plan quota through `agy` (disabled by default)

> ⚠️ **Experimental — disabled by default**: this section applies only when
> `agyEnabled: true`; with the default off, nothing changes for existing users.

**What it is.** `agy` is the Antigravity CLI. With the switch on, the registry
uses its own bundled ACP client to talk directly to the local `agy acp` and runs
on your **Google Gemini AI Pro plan quota** — no profile dependency, no DeepSeek
quota, and agy usage does **not** enter dsh's usage accounting. `agy` appears in
the `use_agent` roster, **not in `ask_agent`** (follow-ups there address
background dsh subagents; an external agy task cannot be followed up — its result
arrives with the settlement notification, see below). agy enters the host catalog
as an external task: since 0.26.0 dispatch **defaults to background**, the call
returns a task id right after the handshake, and when the task ends the parent
session receives one settlement notification (with the output and the result
header) — this is what makes `list_agents`, the web "External tasks" panel and
the host interrupt tools see it. If a local
`~/.dsh/agents/agy.md` exists, the roster lists that ordinary dsh member file
instead of the built-in agy.

**How to turn it on and off.** In the session, type `/registry-config`: the wizard asks
one extra **agy switch** question — choose "Enable agy (Experimental)" to write
`agyEnabled: true`, or "Disable agy" to write `false`; skipping leaves it unchanged.
Since 0.26.0 `agyEnabled` is a volatile key: the flip **applies immediately** (no
remount or dsh restart needed; note this write path affects the same config key
for all profiles). The opt-in
install question has no agy row; answering it never touches agy or codemode.
Once on, choose "Disable agy" in the same switch to turn it off; you can also
check `agy` in the disable question to only hide it from the roster
(`disabledAgents`, hot-applies, touches no files — that list is hand-edited only,
and a blank selection never clears it). When the wizard cannot
open (no ask surface), `agyEnabled` can also be changed in the host /settings
page's plugin config form (a volatile key, applies on save — no restart), or by
editing the `config:` of the registry row in
`~/.dsh/profiles/<profile>/cordis.patch.yml` by hand: add `agyEnabled: true`.

Note: wizard edits rewrite the registry row's `config:` block — comments inside
that block are lost; put hand-written comments above the `config:` line instead.

Config keys (all on the registry row's `config:` section, also shown as comments
in the default `cordis.patch.yml`):

| Key | Default | Description |
| --- | --- | --- |
| `agyEnabled` | `false` | Experimental master switch (volatile): `true` registers the ACP provider and puts `agy` in the `use_agent` roster. Since 0.26.0 the flip applies immediately, no remount/restart needed. |
| `agyBackground` | `true` | Default dispatch mode when `use_agent` omits the `background` argument for agy: `true` = background (returns a task id right after the handshake; the result arrives with the settlement notification); `false` = foreground (waits for the result, the 0.25.x behavior). Volatile. |
| `agyThinking` | `''` | Default thinking tier: empty = not set (agy decides); one of `low` / `medium` / `high` / `xhigh`. Overridden by a per-call `agyThinking` argument; validation semantics match `agyModel` — failures error out, no silent fallback. Volatile. |
| `agyBackgroundTimeoutMs` | `3600000` | Background task deadline (ms, 60 min); a timeout settles as a failure with partial output. Background only; foreground uses `agyTimeoutMs`. Volatile. |
| `agyModel` | `''` | Default ACP model family for agy (volatile, read per call): empty = agy's current default, e.g. `claude-sonnet-5-5`. Only families listed in ACP `configOptions.model.options` are accepted (no `-high`/`-low` tier suffix); the tier is decided by `agyThinking`. Overridden by a per-call `agyModel` argument on `use_agent`. |
| `agyPermission` | `reject` | How the registry answers agy's ACP permission requests: `reject` = do not answer on the user's behalf (actual permissions are decided by the local agy's own settings); `allow` = answer with allow. Volatile, read per call. |
| `agyTimeoutMs` | `600000` | Foreground task deadline after handshake (ms, 10 min); a timeout returns partial output. Volatile. |
| `agyHandshakeTimeoutMs` | `20000` | `initialize` + `session/new` handshake deadline (ms). Volatile. |
| `agyMaxConcurrent` | `1` | Concurrent agy runs per dsh process; the second call fails immediately with `ACP_BUSY` (no queue). Volatile. |
| `hideAgyEntry` | `false` | Only governs this plugin's own panel surface: `true` hides the "External tasks" tab on the web "Subagents" page (applies live, no refresh; when both this and `hidePresetsEntry` are `true` the sidebar entry is not registered at all). Volatile. |

**Per-call model selection.** Since 0.25.0 `use_agent` accepts an optional `agyModel` argument. It applies only to the built-in agy member and overrides the config key for that call:

```
use_agent({ agent: "agy", prompt: "review this diff", agyModel: "claude-sonnet-5-5" })
```

Without the argument the config key `agyModel` applies (empty = agy's own default). The value is a **model family** (e.g. `gemini-4-neon`, `claude-sonnet-5-5`, `gemini-pro-orchestrator-neon`), without a `-high`/`-low` tier suffix; the thinking tier is decided by `agyThinking` (see below). After `session/new` the registry validates the family against `configOptions.model.options` before sending ACP `session/set_config_option {configId:'model'}`. An unknown family, an RPC error, or a returned `currentValue` mismatch rejects the call and lists the available families — there is no silent fallback to the default model. Passing `agyModel` to any other agent fails loudly with `agyModel only applies to the built-in agy member`. The config key is volatile (no restart needed); the per-call argument is read on every dispatch.

**Per-call tier selection.** Since 0.26.0 `use_agent` also accepts an optional `agyThinking` argument. It applies only to the built-in agy member (passing it to another agent fails with `agyThinking only applies to the built-in agy member`) and overrides the config key for that call:

```
use_agent({ agent: "agy", prompt: "review this diff in depth", agyThinking: "high" })
```

The value is one of `low` / `medium` / `high` / `xhigh`, sent as ACP `session/set_config_option {configId:'thought_level'}`; the validation semantics match `agyModel` (a value missing from a non-empty option list is rejected locally; an empty or missing list goes through to the RPC; an RPC failure or a `currentValue` mismatch errors out — no silent fallback). Without the argument the config key `agyThinking` applies (empty = not set at all, agy decides).

**Result header (six segments, external contract).** Every agy settlement — success, failure, timeout, abort — starts with a result header on the first line of the first text block of the output:

```
[agy · <family> · <elapsed>s · <tier|default> · <tokens> tokens · <toolCalls> tool calls]
```

The tier segment shows the value agy confirmed (or `default` when unset); missing tokens / tool-call segments show `—` (the tool-call count only counts `tool_call` events and is not capped by the 50-entry transcript limit). The old three-segment header of 0.25.x (`[agy · <family> · <seconds>s]`) still parses; missing segments show `—`. A bare result header does not count as partial output. The header syntax is frozen once shipped — append-only, never changed.

**Background dispatch by default (0.26.0 breaking change, upgrade notes).** When `use_agent` omits the `background` argument for agy, the call no longer waits for the result: right after the handshake (at most `agyHandshakeTimeoutMs`, default 20 s) it returns `{kind:'agent-start', subagentId, …}` — a task id — and the task keeps running in the background. To keep the old behavior (foreground, wait for the result), pass `background:false` per call or set `agyBackground:false` in the config. `resume` / `fresh` still fail with `ACP_FOREGROUND_ONLY` regardless.

**Result and stopping.** While a background task runs:

- **No follow-ups**: `ask_agent` / `send_message` do not apply to an external task id — hitting an external run fails with an explicit error telling you to wait for the settlement notification. The result arrives only through that notification.
- **Stopping**: on the web, use the stop button in the "External tasks" tab of the "Subagents" page; other faces (ACP, SDK, headless, goal) have no panel and can only wait for settlement or timeout.
- **Esc / main-turn cancellation does not abort a background agy**: the cancel only stops the main agent's turn; agy keeps running and consuming quota. When the settlement arrives and the parent session is idle, it is woken up into a new turn.
- **Same-directory concurrent edits**: while the main agent is working in a directory, do not dispatch agy to edit the same directory (two writers clobber each other, and with `agyPermission: allow` this is long unsupervised execution).
- **Concurrency slot**: a background agy holds one host concurrency slot from before the handshake until settlement (host default cap 8).

**Limitations (as they are, not TODOs or defects).**

- **No resume**: `resume` / `fresh` fail with `ACP_FOREGROUND_ONLY`; re-dispatch
  after a failure rather than resuming.
- **Concurrency 1**: only one agy run per dsh process at a time; the second call
  fails immediately with `ACP_BUSY` (no queue) — dispatch one at a time.
- **Foreground calls return only after the agy process exits**: task time plus exit
  grace, up to ~9 s; the first call takes ~20–30 s (cold start ~20 s). Background
  calls return the task id right after the handshake.
- **Non-web faces are held by in-flight tasks**: ACP / SDK / headless / goal drivers
  wait for every external run to finish before winding down, so one background task
  can block them for up to 60 minutes (`agyBackgroundTimeoutMs`; an outer timeout
  may fire first). For these faces prefer an explicit `background:false` or a
  smaller `agyBackgroundTimeoutMs`.
- **Panel rows can be "status unknown"**: two cases — the parent session is closed
  (the settlement cannot be delivered), or the settlement record has slid out of the
  most recent 200 messages. Rows in this state have no stop button.
- **Requires a locally installed and logged-in `agy`**: absent or not logged in
  means no `agy` in the roster, or an `ACP_AUTH_REQUIRED` diagnostic.
- **Platform**: macOS / Linux; Windows is unverified.

**How it connects (official ACP, unmodified agy).** The spawn command is
hardcoded to `agy acp` (`BUILTIN_AGY_COMMAND` in `src/builtin-agy.ts`; never read
from config), after which the registry opens an ACP session over the child's
stdio with its own NDJSON JSON-RPC client (`src/acp/ndjson.ts`); it does not wrap
`agy -p` print output. OAuth credentials stay inside the local agy process — the
registry neither reads nor forwards them. dsh sends one self-contained prompt and
agy runs the agent loop to completion itself. Concurrency is capped by
`agyMaxConcurrent` (default 1): a second call fails immediately with `ACP_BUSY`,
and there is no multi-account pooling.

Where that sits against Section 6 of the Google Antigravity terms (revised
2026-12-01):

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

Terms: <https://antigravity.google/terms>; coverage of the revision:
[InfoWorld](https://www.infoworld.com/article/4255695/google-limits-antigravity-bans-to-the-coding-tool-spells-out-banned-agent-setups.html),
[9to5Google](https://9to5google.com/2026/11/30/google-antigravity-terms-account-bans/).

**Security.** agy's actual permissions are decided by the **local agy's own
settings** (the machine may be `always-proceed`, in which case agy sends no
permission request at all and everything proceeds). The registry only forwards
ACP permission requests and answers them per `agyPermission`; it **does not
restrict what agy can do** — dispatching it into a directory means it reads and
writes files and runs commands there, and that directory's hooks run; treat
review-only scenarios as high risk.

## Bundled skill

The plugin ships a bundled skill named `dsh-subagent-registry-config`. Whenever the
conversation touches custom subagents, agent `.md` authoring, resume semantics,
or this plugin's configuration, dsh loads the bundled usage & configuration
guide, so the model can write agent files for you (collecting choices via
`ask_user_question`) and adjust the plugin config without digging through the
README. The skill is versioned and published with the package
(`skills/dsh-subagent-registry-config/SKILL.md`, plus an English `SKILL.en.md`,
a Russian `SKILL.ru.md` and a Spanish `SKILL.es.md` selected by the `language`
key — see the table above).

## Installation

**Requires DSH `0.2.2-rc.5` only** (schemastery `3.19.x`; peer range `>=0.2.2-rc.5 <0.2.3-0`). Older RCs and the alpha line are unsupported, and cross-version migration is not provided. The host must mount session persistence and `sessionQuery`.

Option A — mount a checkout into a dsh profile:

```sh
dsh plugin --profile tui add ~/github/dsh-subagent-registry
```

Option B — npm dependency: `npm i @aiwayds/dsh-subagent-registry`, then load
the plugin under the stable id `dsh-subagent-registry` in your profile's
config, or mount it through a bundle patch (see `cordis.patch.yml` in this
repo for the pattern).

### Updating

Under exact pins a bare `update` never leaves its range and is a no-op. To move
to a specific version:

```sh
dsh plugin --profile <name> add @aiwayds/dsh-subagent-registry@<version>
```

**Desktop GUI update stalls at "stop and remove <old version>" with
`ERR_PNPM_RESOLUTION_POLICY_VIOLATIONS_UNHANDLED`?**
That is pnpm 11's `minimumReleaseAge` supply-chain policy producing a violation
in the update flow's **removal / re-resolution** step, which the DSH Desktop
call path does not yet handle. **Your profile is not corrupted** — the install
rolls back and you stay on the old version. Recovery (either works):

1. **Restart DSH and click update in the GUI again** (verified to work): on the
   retry pnpm appends the version to the profile `pnpm-workspace.yaml`'s
   `minimumReleaseAgeExclude` and completes the install.
2. Run the `add` command above in a terminal — same effect (pnpm writes the
   exclusion itself).

Tip: set `minimumReleaseAgeStrict: true` in `pnpm-workspace.yaml` to make pnpm
prompt per version instead of allowing automatically.

## Uninstall

```sh
dsh plugin --profile <name> remove @aiwayds/dsh-subagent-registry
```

The host splices the plugin out of the profile; restart dsh and the
`use_agent` / `ask_agent` tools are gone. **Your agent files in
`~/.dsh/agents/` stay** — they are user-owned and never re-seeded or
overwritten. dsh-tui-pi degrades gracefully without this plugin (you just
lose custom-agent dispatch).

## Development

```sh
npm run check    # tsc --noEmit
npm run build    # tsc -> lib/
npm test         # unit regressions and real npm install in a temporary directory (no LLM)
npm run test:host # current SDK's real services/persistence/manager/spawn; scripted model, no network
npm run test:hosts # same compiled plugin against the published 0.2.2-rc.5 closure, with version checks
npm run probe:npm # real npm consumer install probe under default peer resolution; needs network (same as CI's npm-install-probe job)
```

Prepare isolated SDKs from the plugin directory (reuse existing closures when available):

```sh
npm install --prefix ../../.tmp/dsh-type-closure-022rc5 --ignore-scripts @deepseek-ai/dsh@0.2.2-rc.5 @deepseek-ai/dsh-session-query@0.2.2-rc.5
```

Override `DSH_TEST_022RC5_CLOSURE_DIR` with another isolated `node_modules` directory. Only model responses are scripted; host services and persistence use the actual `0.2.2-rc.5` implementations.

### The `@deepseek-ai/*` dependency contract (why optional peers)

This repo declares the `@deepseek-ai/*` packages (`cordis`, `dsh-subagent`,
`dsh-llm`, `schemastery`, …) as **optional peerDependencies** in releases
(`>=0.2.2-rc.5 <0.2.3-0`; `schemastery` at `~3.19.0`). That is a deliberate two-layer split:

- **Release semantics (for consumers)**: the declaration says "use the host's
  own copies, range `>=0.2.2-rc.5 <0.2.3-0`". Optional peers are never auto-installed
  by pnpm or npm, so they cannot materialize a second copy in the profile's
  `node_modules` that shadows the host's bundled closure. What does break
  hosts is a hard dependency pinned to an old rc — that can render the
  supported `0.2.2-rc.5` host unbootable (a known community failure mode).
- **Dev typecheck (for this repo)**: devDependencies pin the `0.2.2-rc.5` closure;
  `scripts/link-dsh-closure.mjs` (the root `prepare` install hook; also
  runnable as `npm run link-closure`) symlinks
  `node_modules/@deepseek-ai/*` to `DSH_CLOSURE_DIR` or the global dsh install's closure, keeping
  exactly one `@deepseek-ai/cordis` in the type graph — a second copy breaks
  the cordis `declare module` augmentation (`Property 'settings' does not
  exist on type 'Context'`).

Maintenance rule: keep these entries as optional peers — never move them back
to dependencies/devDependencies, and never drop `optional: true` (a
non-optional peer is auto-installed under pnpm's `auto-install-peers` and the
second-copy breakage returns). Likewise never add a hard dependency on any of
them: a pinned second copy shadows the host's bundled closure just the same.

## Integration tests

`e2e/podman-install/` installs the **published** tarballs of this plugin, dsh-dcp, dsh-cron, dsh-llm-proxy, and dsh-profile-switch inside a container with a real dsh CLI, using a real npm client with dependency lifecycle scripts on — the exact intersection that let the packaged-`postinstall` breakage (#2) ship unnoticed. It asserts the install exits clean, the closure linker stands down in the consumer tree, the real host composes and boots each profile, and dcp's schema default + explicit-empty semantics survive the real config layer.

- Local (macOS, podman machine up): `e2e/podman-install/run.sh`
- The same assertions run bare on Linux (no podman needed) via the weekly scheduled `e2e install` workflow; `bash e2e/podman-install/entry.sh` works on any node 22+ machine with the global dsh CLI.

## License

Apache-2.0
