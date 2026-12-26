# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed
- Switch license from Apache-2.0 to Apache 2.0-NC (source-available, No Claude exclusion; see LICENSE).

## [0.29.0] - 2026-12-26

### Changed
- **Graduate `ptc` (`ptc-subagent` + `codemode`), `minimal-subagent`, and
  built-in `agy` from Experimental to official opt-in features.** `ptcEnabled`
  and `agyEnabled` remain `false` by default and the default three-agent seed
  (`workhorse`, `oldfox`, `rubber-duck`) is unchanged.
- **Make `ptcEnabled` a volatile hot-toggleable switch.** Flipping `ptcEnabled`
  via `loader/volatile-update` or `/registry-config` now registers and
  unregisters `codemode` immediately without restarting `dsh`, lazily arming
  the `dsh-subagent-registry:codemode` effect on first enable.
- **Complete `es` / `ru` translations for `agy` and remove `Experimental`
  labels.** Translated the remaining English `agy` wizard/status strings in
  `locale/es.json` and `locale/ru.json`, dropped the `Experimental` / `实验性`
  suffix from `builtin-agy` display names (`Gemini 套餐` / `Gemini plan`), and
  aligned all templates, skills, docs, and `cordis.patch.yml` comments.

## [0.28.5] - 2026-12-26

### Changed
- **Consolidate shared runtime and client primitives and reduce bundle size.**
  Added zero-dependency `src/shared.ts` and `src/client/helpers.ts`,
  deduplicated strings, CSS rules, and switch/config helpers, and streamlined
  `src/` (-369 lines net) and `lib/client.js` (261,181 B → 228,219 B, -12.6%).
- **Eliminate redundant full-directory scans.** Roster/agy shadowing checks
  (`src/tool-run-agent.ts`) now use O(1) `statSync` and single-pass
  `buildRoster`, and `presets-rpc` `list`/`switch-set` reuse `store.list()`
  results or read a single agent file while preserving path-traversal and UTF-8
  validation.
- **Eliminate O(N²) I/O and replay paths.** `ptc/usage.ts` checks `stat().size`
  before reading `usage.jsonl` on append, `ptc/bindings/store.ts` replays
  session events incrementally with a `seq` fast-path, and `interactive.ts`
  (`waitForChildReply`) polls via an incremental cursor.
- **Skip redundant idle client publishes.** `SubagentWidgetController` skips
  unchanged idle `load(false)` publishes, and `AgyPanelController` skips
  redundant page-skipped idle publishes.

### Fixed
- **Forward already-aborted `exec.signal` immediately in `ptc/runner.ts`** so
  pre-aborted callers are not missed by the abort listener.
- **Stabilize `SubagentPage`'s fallback `useSyncExternalStore` snapshot** when
  `tabRequest` is omitted.
- **Prevent transient catalog fetch errors from permanently poisoning
  `modelLabelReader`'s cache** so subsequent reads recover once the catalog
  becomes available.

## [0.28.4] - 2026-12-26

### Fixed
- **Omit `agyModel` and `agyThinking` from `use_agent` tool parameters when
  the built-in `agy` member is not visible or enabled** (issue#54). Models that
  tend to populate optional enum parameters were filling `agyThinking` when
  calling ordinary custom subagents, triggering
  `Error: agyThinking only applies to the built-in agy member` and repeated
  retries. Both parameters (and the `agyBackground` clause in `background`'s
  description) are now exposed only when built-in `agy` is active in the
  roster, `refreshRoster` also replaces the registered tool when its parameter
  schema changes (hot enable/disable), and execution-layer validation remains in
  place for direct or raced callers.

## [0.28.0] - 2026-12-13

### Changed
- **Four P2 follow-ups from the issue#41 final review are closed out**
  (issue#42), none of which blocked v0.27.6:
  - **Copy mode now uses copy-context wording for the model-profile note.**
    The note describes the source agent's `.dsh-profile` pin; the copy gets a
    new name and never inherits that pin, so reusing the edit-mode wording read
    as a false claim about the copy. Two new string keys give it copy-specific
    copy in all four locales (Russian translated, not an English placeholder),
    and `client-presets` now covers the copy branch alongside the edit branch.
  - **The `list` handler calls `composeProfile` once per entry instead of twice**
    (equivalent refactor): the already-computed profile is passed into
    `fileEffective` rather than recomputed inside it. The seam is idempotent and
    never-throws, so behavior is byte-identical; a count assertion pins it.
  - **The agy.md list/switch-set TOCTOU is documented in code.** A file created
    or deleted between the panel read and the write can route a bare `agy`
    write to the other identity, visible on the next `list`; this is inherent to
    name-based roster routing and gets a comment, not a code fix.
  - **The thinking-whitelist split is pinned by a differential test.** The
    built-in route accepts `default` and rejects `off`/`max`; the file route
    (including a user `agy.md`) accepts `off`/`max` and rejects `default`.

### Fixed
- **Three Russian panel strings are translated instead of falling back to English**
  (issue#43). `switchEffectiveHint`, `switchOverrideTitle` and `switchOverrideHint`
  in the ru `Strings` table were left as English copies when they were added on
  the issue#39/#41 fix line; `strings-parity` only checked key sets, so it never
  caught the language. The `switchOverrideHint` interpolation is preserved. The
  earlier switch-key placeholders (kept in English by prior decision) and the
  intentionally English `thinkingChipLabel` are untouched. `strings-parity` now
  pins these three keys to Cyrillic values so the regression cannot return.

## [0.28.3] - 2026-12-24

### Changed
- **Align the dev-time dependency pins and npm-install probe with the
  0.3.0-rc.4 host closure.** dsh 0.3.0-rc.4 declares `@deepseek-ai/cordis
  ~4.2.1` and `@deepseek-ai/schemastery ~3.20.1`; devDependencies pin
  `@deepseek-ai/cordis` 4.2.1 and `@deepseek-ai/schemastery` 3.20.1, and the
  published-tarball probe targets that closure. The schemastery peer stays
  `^3.20.0`, which the rc.1 through rc.4 host closures all satisfy.

### Fixed
- **Explicit `Config` schema type annotation** so declaration emit no longer
  references cosmokit through a nested dependency path (TS2742 under the
  isolated host closure).

## [0.27.6] - 2026-12-11

### Changed
- **Behavior change: the built-in `agy` card and a user-created `agy.md` card
  now keep independent switch states and no longer overwrite each other**
  (issue#41). Both identities traveled under the one wire name `agy` and merged
  into a single switch record: the built-in row (reconciled last) clobbered the
  file card's confirmed and effective state, both cards read and wrote that
  same record, and every `agy` switch-set landed on the built-in writer, so
  `agentSwitches['agy']` on a user `agy.md` was unreachable from the panel. The
  panel now keys built-in members as `builtin:<id>` and routes writes by card
  identity: when `agy.md` is on the roster, writes through its card go to the
  file agent — with the roster refresh any file-agent write gets — and the
  built-in card writes only the built-in. A bare `agy` write without a kind
  resolves through the roster: hit → the file agent, miss → the built-in.
  No data migration: a hand-edited `agentSwitches['agy']` still reads as
  file-agent data, and `disabledAgents` remains a shared name-level gate.

### Fixed
- **The sub-agents edit form now says when card inline switches are overriding
  it** (issue#39). The card chips already showed the effective runtime values
  (inline switch overrides win over the `.md` frontmatter), but the edit form
  silently showed only the frontmatter fallback — with an override active the
  two surfaces disagreed with no explanation. The structured edit form now
  renders a note listing the overriding switches (model / thinking / dispatch /
  round cap) and how to hand control back to the form. The note applies to
  every file agent, including a user-created `agy.md`, whose card switches no
  longer blend into the built-in `agy` row's (see Changed above).
- **The thinking chip's `data-level` now reads the effective thinking**
  (issue#41). With `thinking: off` in the `.md` frontmatter and a card switch
  forcing `high`, the chip displayed `high` with `data-active="true"` while
  `data-level="off"` kept the grey rule — chip text and `data-level`
  contradicted each other and the chip greyed out a running override. Both
  attributes now derive from the same effective value, so `data-active="true"`
  and `data-level="off"` are mutually exclusive by construction.
- **Copy mode now flags the source agent's inline switches** (issue#41).
  Copying a sub-agent prefilled the form from the source's frontmatter only,
  while the source's runtime behavior also included its card switches — the
  copy silently behaved differently from the original with no hint anywhere. A
  note next to the copied-from hint now lists the source's overriding switches
  and says the copy's `.md` carries only the fallback values in this form, so
  the same overrides can be set on the copy's card after saving.

### Added
- **The panel now surfaces the workspace `.dsh-profile` model layer for file
  agents** (issue#41). The runtime resolves agent switches through a workspace
  `.dsh-profile` pin that never reached the panel, so chips, the edit form and
  the `.md` could all agree on a model/thinking value the runtime overrides at
  launch. List rows now carry the pinned profile, and the edit/copy forms
  render a second note with raw `model X · thinking Y` fields when the pin
  differs from the frontmatter; equal profiles stay silent.

## [0.27.5] - 2026-12-05

### Fixed
- **`lib/index.d.ts` is back in sync with `src/index.ts`.** The committed type
  declarations had been missing the `widgetMaxRows` option that `src/index.ts`
  has declared since `8cba701`; the file is now regenerated from the current
  source by `pnpm build`. Only the declarations lagged — `lib/index.js` already
  shipped the option, and the change is type-only, so no runtime behavior differs.
- **`build` and `check` now pass `--preserveSymlinks` to `tsc`, so a Homebrew-installed
  global dsh no longer breaks the local build with `TS2742`.** Current npm global
  installs nest the `@deepseek-ai/*` closure at
  `dsh/node_modules/@deepseek-ai`, and `link-dsh-closure.mjs` mirrors that nested
  layout into the repo's `node_modules`. `tsc` then realpaths the symlinks, sees
  cosmokit's real file inside the `dsh` package, and cannot name the import path
  behind `Config`'s inferred type (`src/index.ts:261`) — an error CI never hit
  because its closure is flat. With the flag, module resolution keeps the linked
  path and the type is named through the repo's own `@deepseek-ai` links. `tsconfig.json`
  is unchanged, so editor and other `tsc` consumers of the project are unaffected;
  on a flat CI closure the flag is a no-op.

### Docs
- **README (zh/en), the bundled skill (zh/en/ru/es) and a new ADR (0003) state how
  the built-in agy member connects**, and where that sits against Section 6 of the
  Google Antigravity terms (revised 2026-12-01). The registry spawns the unmodified
  official `agy acp` (hardcoded `BUILTIN_AGY_COMMAND`, never read from config) and
  speaks ACP over the child's stdio with its own NDJSON JSON-RPC client rather than
  wrapping `agy -p` print output; OAuth credentials stay inside the local agy process
  and are neither read nor forwarded; dsh sends one self-contained prompt and agy
  runs the agent loop itself; concurrency is capped by `agyMaxConcurrent` (default 1)
  with no entitlement pooling. That matches the terms' allowed items (an unmodified
  harness wrapped over ACP, called as a subagent from another harness, headless) and
  does none of the banned ones (no OAuth token outside the official runtime, no
  modified or bypassed runtime, no raw model proxy, no shared or pooled entitlements).
  No code changes.

## [0.27.4] - 2026-12-03

### Changed
- **README (zh/en): new「更新 / Updating」section.** Documents the supported
  upgrade command (`dsh plugin --profile <name> add
  @aiwayds/dsh-subagent-registry@<version>` — exact pins make a bare `update`
  a no-op) and what to do when a Desktop GUI update stalls at "stop and remove
  <old version>" with `ERR_PNPM_RESOLUTION_POLICY_VIOLATIONS_UNHANDLED`: the
  update flow's removal step hits a pnpm 11 `minimumReleaseAge` violation the
  Desktop call path does not handle. The install rolls back, so the profile
  stays on the old version. Recovery: restart DSH and retry in the GUI (pnpm
  then appends the version to `minimumReleaseAgeExclude` itself), or run the
  `add` command in a terminal. No code changes.

## [0.27.3] - 2026-12-03

### Fixed
- **A finished external (agy) row no longer sits at "running" until its deadline.**
  The dock's only "ended" evidence for an external row is the durable
  `subagent-settled` notice in the parent history; when the notice slid outside
  the 200-message page window the row stayed "running" for the whole background
  deadline (up to an hour) even though the run had already settled — observed on
  a real agy run whose dock card showed 运行中 46m26s while the External tasks
  panel already showed 已完成. The `list` reply now carries `agyActiveRuns`, the
  in-flight agy run count per parent Session (keyed by the dispatching Session's
  id). When the row's own Session reports zero in-flight runs and no notice is
  provable, the dock retires the row as "unknown" anchored to the first idle
  observation — it disappears five seconds later, and the dock stops spending
  fallback page reads on it. Only the current Session's count retires a row;
  runs in other Sessions do not affect it. A Session absent from the host's
  dictionary keeps the previous deadline behaviour, as do hosts without the
  new field.

## [0.27.1] - 2026-11-30

### Fixed
- **Subagents page cards now reflect the effective runtime configuration.** The per-agent chips (模型 / 思考强度 / 后台 / 轮次上限) previously read only the `.md` frontmatter, so an inline switch override (e.g. a model picked in the strip below the card) dispatched live but the chip kept showing the stale file value. Chips now prefer the switch view's server-computed `effective` snapshot and fall back to the frontmatter only when no override snapshot exists. The 叶子 chip stays frontmatter-only (`deep` has no runtime switch).

## [0.27.0] - 2026-11-29

### Added
- **Compact subagent status dock above the composer.** A third surface beside the Subagents page: the current Session's direct children as single-line rows in the `conversation.input.dock` slot (order `6`, i.e. right below the todo panel and above the goal bar). It reads the parent Session's `subagentCatalog` projection plus the Session Controller's live status — no log polling on the render path — and folds durable `subagent-settled` notices read through one bounded history page. Rows are `running` / `ended` / `unknown` only: `running=false` and `subagentTiming.lastTurnCompleted` are deliberately NOT treated as settlement (a continuable child is idle between turns), so an unproven state renders as `unknown` instead of a false `ended`. Running rows persist; ended and unknown rows disappear five seconds after their last evidence, and the whole widget renders nothing when no row remains. The glyph column carries the state: a running row spins the host `StateDot` ongoing ring, a settled row replaces it with a check mark, and an unproven row keeps the neutral dot. At most five cards, running first, then newest evidence, with a `+N` overflow line. A local child opens its transcript through the Workspace navigation service; an `external` (agy) row opens the External tasks panel; when that service or the panel tab is unavailable the card is disabled and names the reason. The dock follows the existing panel visibility switches: hiding both「子智能体」tabs also unregisters the widget. Each row also carries what the child actually ran on and how far it got: the model and thinking level resolved from the Host model catalog (`Hy4 flash Free · High`) and the run's closed turns/steps (`3 轮 24 步`). Those come from the child's own non-activating `session.projections` read — a running row re-reads every 4 s, and one final read after its stop freezes the totals — so the running time ticks every second while a settled dock stops re-rendering.
- Tests: `test/client-subagent-widget.test.mjs` (reduction, expiry, external deadline, cap, controller reads, and the two live-run regressions below) and `test/client-subagent-widget-ui.test.mjs` (rendered empty state, statuses, routing, disabled details, overflow).

- **`widgetMaxRows` caps the dock at three rows (1–10, configurable).** The settings tab「子智能体面板」gets a matching select beside the two visibility switches, writing the same volatile config key; a hand-edited `cordis.patch.yml` value and a switch flip converge on the live controller, so an open dock re-renders without a reload.
- Tests: the row cap (default, override, clamping, live change) and the settings select (snapshot-derived value, one key per write) are covered by `test/client-subagent-widget.test.mjs` and `test/client-panel-visibility.test.mjs`.

### Fixed
- **Stale children came back as "unknown" rows on every open.** The controller treated the first sight of an already-idle child as a stop observation, stamping the current time on a child that ended hours ago; `reduce` then used that timestamp as fresh evidence, so a reopened Session showed a wall of "未知" rows that never expired. A stop edge is only admissible when this dock watched the child run, and the `unknown` branch now reads evidence only (`updatedAt`, or the observed stop) instead of falling back to `createdAt` — a projected `updatedAt: 0` therefore drops out instead of persisting forever.
- **The dock's `ended` state was unreachable against a live Host.** The settlement page read was only re-attempted when the parent Session's `updatedAt` moved, but the Host does not advance that field when a `subagent-settled` notice lands, so a child that stopped running rendered as `unknown` and expired instead of showing `已结束`. The controller now records each child's own `running: true → false` edge and retries the throttled page read inside one retention window from that observation — never from the Host's `updatedAt`, which tracks prompt activity and can read `0` for a projected child. A failed read spends the same throttle window, and an unprovable row stops asking once the window closes. The stop observation also becomes the `unknown` row's evidence, so a child whose `updatedAt` is `0` still gets a visible minute instead of expiring at creation.
- **A local child's ended card showed the Host's English boilerplate.** The settlement summary for a local child is a fixed "… finished and will do no further work unless you send it more." sentence, so a Chinese UI rendered a foreign-language line in place of the card detail. Only an `external` (agy) task keeps its notice summary as the second line now; a local card keeps its roster label.

## [0.26.0] - 2026-11-29

### Added
- **A "Subagent panel" tab under Settings → Plugins** with one switch per panel tab (hide "Subagents" / hide "External tasks"). Both switches are a strict same-source projection of the `dsh-subagent-registry` config keys `hidePresetsEntry` and `hideAgyEntry` through the Host `configForms` service: `checked` is derived from the form snapshot on every render (explicit user layer, then resolved value, then `false`), a flip writes the same key, and a snapshot refresh follows manual config edits. No local value cache or shadow state; writes are disabled with a hint while the form is not ready or not writable. The tab stays registered even when both panel tabs are hidden, so the switches remain reachable. README (zh/en) documents the surface.
- **Inline agent switches on the web Subagents page** (the switches-line batch). Every agent card carries a switch strip — enable / model / thinking / dispatch mode / resume / round cap — and each dispatch reads the live values, so writes apply without a restart. Values live in the new volatile `agentSwitches` key (a per-name dict; omitted fields follow the agent file / model profile / deployment defaults; priority: call arguments > switch > model profile > agent file > defaults), are per profile, and never touch agent files; deleting an agent from the page prunes its orphan switch entries (the `agentSwitches` dict key, and the `disabledAgents` membership for file agents — the builtin `agy` id is exempt since that entry belongs to the built-in member's toggle), so a same-name rebuild does not resurrect the old switches. The enable switch IS the roster toggle (writes `disabledAgents`). The built-in `agy` member gets its own row through the same surface: enable / model / thinking write `agyEnabled` / `agyModel` / `agyThinking`; agy is an external task, so dispatch mode and round cap are fixed entries there. README (zh/en) documents the semantics, the round-cap wrap-up ladder and the boundaries.
- **The `switch-set` endpoint** (`POST /api/subagent-presets/switch-set`, one shared surface for file agents and the agy row): field-level validation with structured error codes (`unknown_agent` / `invalid_input` / `fixed_switch` / `agy_busy` / `write_failed` / `conflict`, plus `roster_refresh_failed` when the post-write roster refresh fails), a server-side serial queue per agent, conflict retries that re-read the latest values and merge instead of replaying static ops, and an authoritative post-write snapshot (`applied` / `effective` / `serverRevision` / `updatedElsewhere`) the client aligns its controls to. The client updates optimistically and rolls back on failure; per-agent edits serialize, and a `load()` during a write never clobbers in-flight optimistic values.
- **`roundCapGrace` (volatile, default `7`)** — the wrap-up grace rounds after the round cap: at the cap a wrap-up reminder is injected once, the child gets `roundCapGrace` more rounds, then it is force-stopped via a hook cause and its partial output is returned with an explicit capped marker (background runs report the marker through the host's settlement notice); `0` = remind only, never force-stop. The budget is per activation: resume and `ask_agent` follow-ups register afresh. Round-cap enforcement is ownership-gated: children dispatched by this plugin from a web-mounted profile with a non-TUI caller — TUI-owned children stay with the host's hard-stop ladder, and children woken through non-plugin host paths run uncapped (ledger is in memory only; remount leaves in-flight children uncapped).
- **agy async dispatch: four new config keys plus a per-call thinking argument.** `agyBackground` (default `true`) sets the dispatch mode used when `use_agent` omits `background` for agy; `agyThinking` (default `''` = agy decides) holds the default thinking tier, one of `low` / `medium` / `high` / `xhigh`, sent as ACP `session/set_config_option {configId:'thought_level'}` after the model is set, with `use_agent` accepting an optional per-call `agyThinking` argument (agy-only, same validation semantics as `agyModel`: local reject when a non-empty option list lacks the value, RPC adjudication on an empty list, loud failure on RPC error or `currentValue` mismatch — no silent fallback); `agyBackgroundTimeoutMs` (default `3600000`, 60 min) bounds a background task, while `agyTimeoutMs` now governs foreground tasks only; `hideAgyEntry` (default `false`) hides the "External tasks" tab on the web "Subagents" page. All four are volatile and apply immediately.
- **Six-segment result header as an external contract.** Every agy settlement (success, failure, timeout, abort) starts its output with `[agy · <model> · <elapsed>s · <tier|default> · <tokens> tokens · <toolCalls> tool calls]` on the first line of the first text block; missing segments show `—`, the tool-call count uses a dedicated counter (not capped by the 50-entry transcript limit), and a bare header does not count as partial output. The 0.25.x three-segment header still parses; the syntax is append-only from here on.
- **External task panel metrics and detail expansion.** Rows on the "External tasks" tab show a status badge (text-backed), creation time, elapsed time and a metric grid (tokens, tool calls, model, tier; running rows show `—`); completed rows expand in place to "View result", failed and cancelled rows to "View details", rendering the settlement body already loaded by the 3 s poll — no second request. Rows whose settlement has slid out of the loaded history or whose parent session is gone turn to an explicit "status unknown" state with no stop button.
- **agy row data layer.** `list` responses carry `builtinMembers` (enabled state, current model/tier/dispatch switches, availability, suggested model families and the static thinking tiers) plus `agyBackgroundTimeoutMs` for timeout inference; writes go through the `switch-set` agy branch onto the existing `agyModel` / `agyThinking` / `agyEnabled` keys (no `agy.get`/`agy.set` pair, no separate switch namespace).
- **`hidePresetsEntry` (volatile, default `false`) and live sidebar switches.** `hidePresetsEntry` hides the「子智能体」Subagents tab (host-owned entries are unaffected); with `hideAgyEntry` also true the sidebar entry is not registered at all. The web client registers the sidebar entry from the `list` response's `sidebar: {presets, agy}` and re-syncs on config change, so toggling either key updates the tabs immediately without a refresh (decision record: `docs/adr/0001-external-tasks-default-background.md`).

### Changed
- **BREAKING: agy dispatch defaults to background — omitting `background` now returns a task id instead of waiting.** `use_agent({agent:"agy", prompt})` completes after the handshake (bounded by `agyHandshakeTimeoutMs`) with `{kind:'agent-start', subagentId, …}` and the task keeps running; the result arrives only through the host settlement notification (which wakes an idle parent session), `ask_agent` / `send_message` on the external id fail with an explicit error, Esc / main-turn cancellation does not abort the running task, and the task holds one host concurrency slot until settlement. To keep the 0.25.x foreground behavior pass `background:false` per call or set `agyBackground:false`.
- **BREAKING: `ACP_FOREGROUND_ONLY` narrowed to `resume` / `fresh`.** With background dispatch in place, `background: true` no longer fails for agy; only follow-up (`ask_agent`), `resume` and `fresh` remain unsupported and error with the (reworded) `ACP_FOREGROUND_ONLY`.
- **BREAKING: the two web panels merge into one sidebar entry with two tabs.** The standalone agy sidebar entry is removed (existing pins to it are lost); the "Subagents" entry hosts tab 1 "Subagents" (preset list) and tab 2 "External tasks" (agy panel).
- **BREAKING: `agyEnabled` is now volatile and applies immediately.** Flipping the switch no longer waits for the next plugin mount / dsh restart; the provider registers or unregisters through a volatile-update sync that covers the wizard, the web page and the host settings page. Note this write path affects the same config key for all profiles. Closing agy while a task is still running is refused with `agy_busy` from the plugin's own surfaces (stop the task first); from the host settings page the roster hides immediately and unregistration is deferred until the provider goes idle.
- **BREAKING (semantics): a run force-stopped by the round cap is no longer an automatic resume candidate.** Such runs are excluded from auto-resume (the hook cancel cause is recognized and filtered); an explicit `resume: true` still resumes them, with a fresh round budget.
- **BREAKING (contract): the foreground fresh-path result is no longer guaranteed verbatim.** When a switch degrades the composition (e.g. a configured thinking tier is not supported by the effective model), a leading explanation block is prepended to the output; without a degradation the output is unchanged.

### Fixed
- **Timeout chain made explicit.** Every ACP request now carries its own deadline: handshake requests get `agyHandshakeTimeoutMs` + 5 s so the handshake timer fires first and reports `ACP_HANDSHAKE_TIMEOUT` (previously a task timeout smaller than the handshake budget could misfire as the wrong error), `session/prompt` gets the task timeout + 1 s so the task timer fires first and reports `ACP_TIMEOUT` with diagnostics and partial output, and connection-level defaults only backstop.
- **Tier error classification corrected.** `agyThinking` failures surface as their own configuration errors (keeping the JSON-RPC code and the `agy models` hint) instead of being lumped into generic dispatch failures.

### Docs
- README (zh/en) documents the inline switch surface, the round-cap ladder and its execution boundaries, the agy background dispatch model, the result header and the live sidebar switches; the bundled skill (zh/en/ru/es) carries the matching factual corrections.

## [0.25.1] - 2026-11-28

### Fixed
- **`agyModel` no longer rejected by an empty model list on real `agy acp`.** Some agy builds return `configOptions.model.options: []` from `session/new` (T39), which made 0.25.0's local whitelist reject every family with an empty `available:` list. The whitelist is now applied only when the list is non-empty; with an empty/missing list the registry still sends `session/set_config_option` and trusts the RPC outcome. An RPC error fails loud with the jsonrpc code retained and the remote message kept log-only; a returned `currentValue` that disagrees with the request still fails loud. The rejection now points to `agy models` for checking family names instead of showing an empty `available:` list. The option reader also accepts real agy's `{value,name}` entries (previously only bare strings, which silently filtered the 11 families down to an empty list). `test/acp-run.test.mjs` covers the empty-list paths, the object-shape path and the 11-family fixture scenarios.

## [0.25.0] - 2026-11-28

### Added
- **Per-call / configured model selection for the built-in `agy` member.** The new volatile `agyModel` config key (default `''` = agy's own default) sets the default ACP model family; `use_agent` gains an optional `agyModel` argument that overrides it for one call and is refused for any other agent (`agyModel only applies to the built-in agy member`). After `session/new` the registry reads `configOptions.model.options`, rejects a family that is not in the list (showing the available families, bounded), then sends the client→server ACP request `session/set_config_option {sessionId, configId:'model', value}`. An RPC error keeps only its JSON-RPC code in the rejection (the remote message stays log-only), and a returned `currentValue` that disagrees with the request also rejects: no silent fallback to the default model. The settlement header shows the effective value agy reports. Only the model family is selected — thinking tiers (`thought_level`) are deliberately out of scope for this release. README (zh/en) and `test/acp-routing.test.mjs` / `test/acp-run.test.mjs` cover the config key, the override, and all failure shapes.

## [0.24.2] - 2026-11-28

### Changed
- **Prompt-level guardrail: a stopped `agy` run is no longer re-dispatched by the model on its own.** The `use_agent` description now states that a cancellation — the user pressed stop, or a result carrying `ACP_ABORTED` / `subagent run was cancelled` — is NOT a transient error; the model must report it and wait for the user's instruction instead of retrying the same task. This only suppresses model behavior: it does not prevent the user from explicitly asking to re-dispatch. Observed on 0.24.1: after the web panel's stop, the parent model re-dispatched the same `agy` task three times, wasting plan quota. `test/acp-routing.test.mjs` pins the rule in the description.

## [0.24.0] - 2026-11-28

### Changed
- **The built-in `agy` member now dispatches its foreground one-shot runs with `delivery: 'parent'` instead of `'caller'`.** It therefore enters the host's `subagent/catalog` with its display name as the label (no fixed `name`, so the host assigns `agent-N`), which makes `list_agents`, the web subagent panel and the host's interrupt tools able to see it. Accepted cost: on every agy call the host packages the complete output into one settlement user message posted back into the parent session (`manager.ts:1125-1141`), so the parent model may take one extra turn and the output is duplicated in context; pressing Esc may also start an extra round. Foreground one-shot semantics (no background / follow-up / resume, `ACP_BUSY` concurrency cap) are unchanged. README (zh/en) carries the user-facing note.

## [0.23.0] - 2026-11-28

### Known limitation
- **Wizard edits rewrite the registry row's whole `config:` block; comments inside that block are lost** (verified on a real TUI profile: two hand-written comment lines above `jevTimeoutMs` disappeared after a wizard write). Put hand-written comments above the `config:` line instead. The `/registry-config` wizard now asks a separate single-select agy switch ("enable agy" / "disable agy"); skipping the question, or an answer with a blank selection, changes nothing — a blank selection never clears the roster toggle, never disables codemode and never flips the agy switch. The opt-in install question keeps its original two rows and never touches agy.

### Added
- **Experimental, disabled by default — dispatch the built-in `agy` member through an in-plugin ACP client on the Google Gemini AI Pro plan quota.** `agyEnabled` defaults to `false`; with it on, `agy` appears in the `use_agent` roster (not in `ask_agent`). agy = Antigravity CLI, driven by the registry's bundled ACP client straight to `agy acp`: no profile dependency, no DeepSeek quota, and agy usage does not enter dsh's usage accounting. Foreground one-shot dispatch only (`background` / `resume` / `fresh` → `ACP_FOREGROUND_ONLY`); concurrency is 1 per dsh process (the second call fails immediately with `ACP_BUSY`, no queue); each call waits for the agy process to exit (task plus exit grace, up to ~9 s); the first call takes ~20–30 s (cold start ~20 s). agy has no local dsh Session, so it does not appear in the subagent panel and cannot be interrupted from it (press Esc to cancel the current tool call). Requires a locally installed and logged-in `agy` (absent / not logged in → no roster entry or `ACP_AUTH_REQUIRED`). Platform: macOS / Linux (Windows unverified). Five config keys (`agyEnabled` / `agyPermission` / `agyTimeoutMs` / `agyHandshakeTimeoutMs` / `agyMaxConcurrent`) plus the opt-in toggle are documented in README (zh/en) and the bundled skill; `agyPermission` defaults to `reject` (the registry does not answer permission requests on the user's behalf and does not restrict what agy may do — that is decided by the local agy's own settings).

## [0.22.0] - 2026-11-26

### Breaking
- **Support matrix narrowed to the latest DSH RC only: `0.2.2-rc.5` with schemastery `3.19.x`.** Every `@deepseek-ai/dsh-*` peer is now `>=0.2.2-rc.5 <0.2.3-0`; older RC lines (0.2.0 / 0.2.1) and the alpha line are neither supported nor tested, and no cross-version session migration is promised. README (zh/en), the dev peer contract and the host matrix now state the same single-RC matrix.
- **Upgrade migration is required.** Move the dsh host to `0.2.2-rc.5` before installing this release (finish or discard in-flight runs first — sessions from older RC lines are not migrated), drop every nested-dispatch configuration (`deep` / `maxDepth`, descendant joins, lineage cancel) and stop branching on the removed cold-resume descendant error code below. Multi-step work moves to the main agent as parallel top-level dispatch or sequential calls.
- **Nested delegation is removed.** The child tool surface drops every spawn tool (`subagent` / `subagent_fork` / `use_agent` and the like), so a child can only complete its own task and any nested dispatch attempt is refused — including an unverifiable caller — with the stable code `DSH_REGISTRY_NESTED_DELEGATION_UNSUPPORTED`. Multi-step work is orchestrated by the main agent — sequentially or by dispatching several top-level subagents in parallel. The guard covers only this plugin's own start/resume tools; nesting through the host's native `subagent` / `subagent_fork` tools is host-managed and outside the plugin's control (no promise to block it). Non-agent CLI/API callers do not call the registry dispatch tools directly: without a verifiable top-level agent identity they are refused by the same guard; use the main conversation or host-native mechanisms instead.
- **No descendant join, aggregation or lineage cancel.** The registry no longer waits for or summarizes descendants, and cancellation no longer propagates along a run lineage; a foreground `use_agent` returns only that child's own result.
- **The cold-resume descendant error code is removed.** `DSH_REGISTRY_COLD_RESUME_DESCENDANT_UNSUPPORTED` is no longer emitted: code that branched on it must be updated (there is no descendant settlement path left to guard).
- **`deep` and `maxDepth` are deprecated and inert.** The `deep` frontmatter and the host `maxDepth` orchestration key are retained for compatibility and ignored at runtime; do not configure `maxDepth` / `deep` for nested orchestration.

### Added
- **caller-guard** — `src/caller-guard.ts` re-checks the caller at every registry entry point that can start or resume an agent (`use_agent.execute`, `activateWithReservedComposition`, `startLegacyForeground`, `driveResumedRun`, `driveLegacyResume`) as its first statement, before any host call, file read or record write. A registry child, a host-forked child or an unverifiable identity fails closed with one stable code, `DSH_REGISTRY_NESTED_DELEGATION_UNSUPPORTED` (`NestedDelegationError`, carried as `error.code` with an actionable next-step hint). `test/caller-guard.test.mjs` pins the guarded entry-point manifest, the single stable code and the no-side-effects refusal; `test/host-activation.test.mjs` covers the unknown-caller refusal.
- **probe:npm / `npm-install-probe` CI job** — `scripts/probe-npm-install.mjs` (the `probe:npm` script) packs this repo and installs the tarball together with the real `dsh@0.2.2-rc.5` host in a scratch consumer under npm's DEFAULT peer resolution — no `--legacy-peer-deps`, no `--force`, no overrides, no repo `.npmrc`. It asserts no ERESOLVE / unmet / invalid-peer warning, every DSH peer at rc.5, exactly one `schemastery@3.19.0`, and no nested `@deepseek-ai` copy; compat failure (exit 1) and registry/network failure (exit 2) print distinct banners. The new `npm-install-probe` CI job runs the probe on every push/PR.
- **devDep** — `@deepseek-ai/dsh-error@0.2.2-rc.5` joins the dev-only rc.5 pin set (devDependencies only; no new peer or runtime dependency), keeping the dev graph aligned with the published rc.5 closure.

### Deprecated
- **`deep` / `maxDepth`** — still accepted so existing configs keep parsing, but inert: they no longer tighten depth or enable nested orchestration (every child is a leaf). Remove them from new configs and orchestrate in the main agent (see Breaking).

### Removed
- **The 0.2.2+ foreground descendant settlement and cancellation path** — `createRunDescendantJoin`, the descendant snapshots aggregated into a foreground result, the run-rooted lineage cancel and the `DSH_REGISTRY_COLD_RESUME_DESCENDANT_UNSUPPORTED` guard for cold-resumed workers deriving descendants are removed along with their code.

### Fixed
- **peer** — all `@deepseek-ai/dsh-*` peers move from `>=0.2.0-rc.2 || >=0.2.1-rc.1` to `>=0.2.2-rc.5 <0.2.3-0`, and `@deepseek-ai/schemastery` from `~3.18.4` to `~3.19.0`; `test/package-compat.test.mjs` pins both default and `includePrerelease` semantics to admit rc.5 and reject rc.4 / alpha / 0.3.0. Entries stay optional peers (`optional: true`) so a consumer never materializes a second copy shadowing the host's bundled closure.
- **devDep** — all 32 `@deepseek-ai/dsh-*` dev pins and `pnpm-lock.yaml` move from the 0.2.2-rc.2 wave to `0.2.2-rc.5` (`cordis@4.1.0` / `schemastery@3.19.0` unchanged); `semver@7.8.5` is added for the offline peer-contract test. `test/package-compat.test.mjs` and `test/delegation-guidance.test.mjs` join the `npm test` chain.
- **CI** — `ci.yml` drops the rolling newest-of(`latest`,`next`) resolution and the two legacy host legs; a new `support-matrix-drift` job fails loudly when `@deepseek-ai/dsh dist-tags.latest` drifts off `0.2.2-rc.5`, and the host job installs only that published closure (`DSH_TEST_022RC5_CLOSURE_DIR`).
- **guidance** — `src/delegation-guidance.ts` drops the trailing `$` anchor in the host-delegation matcher, so the roster guidance still replaces the generated paragraph when the rc.5 host appends an extra tail; `test/delegation-guidance.test.mjs` covers the appended-tail replacement, the untouched non-section persona and the hidden `subagent_fork` case.

## [0.21.0] - 2026-11-19

### Added
- **Spanish (`es`) is a fourth bundled language on every surface — panel strings, the bundled skill, and the shipped agent templates (#11, by Pedro Flores / @PedroFlores199; acknowledged in NOTICE).** `language: es` in the plugin config seeds `templates/agents/es/` (workhorse/oldfox/rubber-duck, display names localized — Currante, Zorro Viejo, Patito de Goma) and the opt-in `templates/opt-in-agents/es/` (minimal-subagent/ptc-subagent), serves `SKILL.es.md` with its own routing description (487 chars, inside the 500 budget), and switches the panel string table — mirroring the ru rollout (0.15.0–0.17.0) surface for surface. The es locale keeps full key parity with `en` (33/33 locale keys with all placeholders intact, 104 top-level string keys), pinned by the language loops in `test/skill.test.mjs`, `test/seed-defaults.test.mjs` and `test/opt-in-agents.test.mjs`. The seed language remains fixed at first seeding time and the default remains `zh`; existing installs are untouched.

## [0.20.1] - 2026-11-13

### Fixed
- **The published package no longer carries an install lifecycle hook — `postinstall` became `prepare` — so pnpm 11 updates stop failing with `ERR_PNPM_IGNORED_BUILDS` (fixes #10).** pnpm 11 defaults to `strictDepBuilds`: an install of a dependency declaring an unapproved `preinstall`/`install`/`postinstall` exits non-zero, and the dsh host plugin manager rolls the update back — with 0.20.0's `postinstall` every 0.19.1 → 0.20.0 update failed. npm and pnpm never run `prepare` for registry dependencies, and pnpm's gate set is exactly those three install hooks, so the published manifest is now hook-free while the dev closure linking keeps running from the root `prepare` hook (a root install runs it; `npm run link-closure` stays the manual entry; CI's explicit `node scripts/link-dsh-closure.mjs` step is unaffected).
- **The closure linker's stand-down guard also exits when `INIT_CWD` is set and is not the repo root** — npm runs `prepare` inside a throwaway clone when installing a git dependency, and a root install invoked from a subdirectory resolves here with an `INIT_CWD` elsewhere. `INIT_CWD` equal to the repo root (a normal root install) and an unset `INIT_CWD` (a direct `node scripts/link-dsh-closure.mjs` call) still link; a `realpathSync` failure exits 0.

### Added
- **`test/packaged-upgrade.test.mjs`** — the packaged-upgrade regression: install the published 0.20.0 baseline from the official registry and pin that it does carry the old `postinstall`, then upgrade to the locally packed 0.20.1 and assert exit 0, no `preinstall`/`install`/`postinstall` key, no pnpm-11 unapproved-build report, the bundle patch and `lib/index.js` still shipping, and no `@deepseek-ai` copy in the consumer tree. `test/packaged-install.test.mjs` also asserts the tarball manifest is hook-free now, and `e2e/podman-install/entry.sh` checks the published `scripts` object for install hooks before its install probe.

## [0.20.0] - 2026-11-12

### Fixed
- **The rc.2 resume drive no longer calls `waitForTreeWork` with the resumed child — it joins on the tree root `rootOf` resolves, and rides the legacy event join when no root is resolvable.** The real rc.2 manager guards `waitForTreeWork` with `if (this.rootOf(root) !== root) return false` and its `rootOf` throws `UNAUTHORIZED` ("agent has no active runtime owner") for a subagent-origin session outside manager residency — which is exactly what the cold-resume drive child is (it materializes through the agents service, bypassing the manager; every in-process child session carries `origin: 'subagent'`). Calling `waitForTreeWork(child)` therefore threw on a real rc.2 host (cold resume broken outright) and silently resolved `false` for a resident member (hot resume dropped the descendant join), while the host-level `hasNativeChildWorkJoin` probe had also disabled the `createLegacyDescendantJoin` fallback that folds descendant `subagent/end` events into `snapshotEvents(boundary)`. `src/host-compat.ts` now exposes `nativeChildWorkJoinRoot` (pre-rc.2: the parent itself — `waitForChildren` filters by lineage with no root guard; rc.2: the exact live tree root through the runtime's own `rootOf`, `undefined` when that throws) and `waitForChildWork` joins `waitForTreeWork(root)` on the resolved root; `drainRunDescendants` skips the rc.2 manager drain when the agent is not its own tree root (a member owns no tree; the manager's `rootOf` throws for a non-resident agent). The audit's prescribed fix ("prefer `waitForTreeWork(root)` (rc.2)") is now implemented in that exact form. The rc.2-surface test doubles are reshaped after the real runtime (`rootOf` throw / member / self-root instead of a `return false` stub) and pin all three shapes.

### Changed
- **Adapted to the dsh 0.2.2-rc.2 host wave; the four rc.2 child-surface reshapes are adapted behind generation probes, no source behavior changes.** Typecheck against the rc.2 closure surfaced exactly five breaks in three files; each reshape keeps a cross-generation reading in `src/host-compat.ts`, so the same compiled plugin still runs on the peer-floored towers (0.2.0-rc.2 / 0.2.1-rc.2, re-proven on the published closures via `npm run test:hosts`) and on rc.2 (typecheck + full unit suite + real-host boot smoke green):
  - `SubagentRuntime.listChildren` is gone (rc.2 kept only `listDescendants` on the runtime). The reads in `src/resume.ts` (`findResumableRun`) and `src/interactive.ts` (the `ask_agent` follow-up picker) now go through the new `listDirectChildren`, which keeps `listChildren` on pre-rc.2 hosts and cuts `listDescendants(parentId)` to its `depth === 1` rows on rc.2 — the stable pre-order preserves the parent catalog's event order, so both pickers' last-match-wins semantics are unchanged.
  - `SubagentRuntime.waitForChildren` became `waitForTreeWork` (same join contract under tree-rooted naming; the rc.2 headless driver runs the identical idle/seq loop against it). The resume drive's join rides the new `waitForChildWork`/`nativeChildWorkJoinRoot` pair (`waitForTreeWork(root)` on the `rootOf`-resolved tree root > `waitForChildren` > the 0.2.0-line legacy event join; see Fixed).
  - `ResumeAgentOptions.parentAgent` was removed — rc.2 agent ownership follows the calling context (the rc.2 resume path reads only `resumeSessionId`/`agentOptions`/`signal`/`setup`). The cold-resume call now goes through the parent's own context and keeps carrying the explicit `parentAgent` key: required on the pre-rc.2 lines, inert (ignored) on rc.2 — one call form covers every generation.
  - `SubagentActivationSpec` flattened its nested `request` onto the spec itself (the spec now extends `Omit<SubagentStartRequest, 'label' | 'signal'>`). `activateWithReservedComposition` dispatches the nested shape to pre-rc.2 runtimes and the flat shape to rc.2, selected by the `waitForTreeWork` probe (all four reshapes shipped together in rc.2); the reserved `childId` and this plugin's out-of-band `ChildComposition` extras ride both shapes.
- **devDependencies re-pointed to the 0.2.2-rc.2 wave** — all 32 `@deepseek-ai/dsh-*` exact-pins `0.2.2-rc.1` → `0.2.2-rc.2` (`pnpm-lock.yaml` regenerated in the same change, official-registry install); `cordis@4.1.0` and `schemastery@3.19.0` already match the rc.2 closure and stay. peerDependencies are untouched: every floor (`>=0.2.0-rc.2 || >=0.2.1-rc.1`, `schemastery ~3.18.4`) still matches the rc.2 runtime under the host's includePrerelease compatibility check, and the adaptations above are probes + shape selection, not new-host-only APIs — no floor earns a raise.
- **CI** — ci.yml (both jobs) and e2e-install.yml already resolve the host closure newest-of(`latest`,`next`) at run time with the prerelease-aware node compare; no functional change (the rolling resolution rides the wave again now that rc.2 is adapted). release.yml has no dsh closure install step and needs no change.

### Added
- **rc.2-surface unit coverage** — `test/host-compat.test.mjs` pins the generation probe and both adapters (pre-rc.2 `listChildren` passthrough, rc.2 `listDescendants` depth-1 cut with order kept, the loud no-read failure, the rooted `waitForTreeWork` > `waitForChildren` join pick, the rc.2 drain root guard); `test/resume.test.mjs` drives `findResumableRun` and the resume loop against an rc.2-shaped runtime double modeling the real manager's `rootOf` semantics (cold child throws / resident member / self root) and pins the unified resume form.

## [0.19.1] - 2026-11-06

### Fixed
- **Web and desktop profiles no longer deadlock on `bundle-in-use`, and the web-app's default preset stays `standard` (fixes #9).** The bundle patch declared two agent-preset service rows statically (`agent-preset-registry` with `default: native`, `subagent-model-selection-settings`) whose ids and names are identical to rows `@deepseek-ai/dsh-web-app` inserts. A same-id insert from a later patch layer does not crash the loader — it silently replaces the earlier row wholesale (last writer wins), so on any profile selecting the web-app the merged registry row carried this bundle's `default: native` (flipping the web session default preset to a tool-less `native` row) and `dsh plugin remove` matched the web-app's live rows against this patch file's declared rows forever (`bundle-in-use`). The two service rows are gone from the static patch; the plugin now mounts them at runtime on the include tree (`src/preset-mount.ts`), only where no same-id entry exists — race-free because the loader assigns every composed entry its store slot before any plugin `apply` runs — and tears down exactly the rows it still owns when the plugin fiber disposes (ownership by options identity, so a row a later layer replaced is left to that layer). The teardown also wins the race against the include's own stop(), which runs concurrently with plugin teardown (cordis `Promise.all`s a fiber's disposables) and both flushes the journal and unlinks every remaining entry: a row the host already unlinked is still cancelled in the journal (a remove record through `tree.commit`), and the teardown awaits the journal flush so the removals survive the process-shutdown force exit — a clean stop leaves no runtime rows behind in the profile root config. tui/headless profiles compose exactly the layer they always had; web/desktop profiles keep the web-app's rows untouched.
- **The `preset-native` / `preset-codemode` rows carry a `disabled` guard** keyed on `profileContext.startedBundles` containing `@deepseek-ai/dsh-web-app` (the same `!!js` seam the web-app's own desktop-only rows use): the static rows would otherwise add `Native` / `Codemode` entries to the web preset picker. On every other profile the expression evaluates false and the rows mount as before.
- **The tool-subagent delegation row uses the schema-valid `modelSelection: true` key** — the stray `modelSelectionSettings: true` was not a key of the config schema and sat inert.
- **The patch header no longer claims the loader rejects duplicated ids** — it silently lets the later layer win, which is precisely how the #9 collision stayed invisible. README (zh/en), the bundled skill (zh/en/ru) and `test/patch-ids.test.mjs` now describe the same behavior.

### Added
- **Runtime-mount regression coverage** — `test/preset-mount.test.mjs` exercises mount, dispose, idempotence, skip-when-the-web-app-rows-already-own-the-ids, partial fills, claimed-row teardown, the bare-context no-op, create-failure containment and the host-already-unlinked shutdown race (journal cancellation plus the awaited flush) against a structural include-tree double; `test/patch-ids.test.mjs` now asserts the retired service rows never return as static rows, evaluates the preset-row guard in both worlds (web disables, tui/headless enables), and pins the runtime rows' verbatim config.
- **`docs/TROUBLESHOOTING-PRESET-ROWS.md`** — why `--dump-config` and the plugin manager no longer show the two service rows (normal since 0.19.1), how to confirm the runtime mount (settings namespaces, root-config journal probe, web runtime HTTP API), and the manual bundles-config recovery steps for profiles wedged by 0.19.0 and older.

## [0.19.0] - 2026-11-05

### Changed
- **Adapted to the dsh 0.2.2-rc.1 host wave; the 2026-11-04 incident pin is lifted.** Two breaking changes bit this source, both fixed against the new closure (typecheck + full unit suite + real-host boot smoke green):
  - `system-prompt/assemble` now carries the `PromptPresentation` only (sections/contexts/variables) — tool declarations are provider-owned and merged into the post-waterfall `PromptAssembly`. `src/delegation-guidance.ts` no longer reads `assembly.tools`; it resolves the tool universe from `ctx.tools.schemas(context.scope)` instead. Semantics preserved: in PTC mode that scoped view is exactly what the old code used (the wire exposes only the reserved transport while scoped schemas retain SDK tools); outside PTC it differs from the old assembled set only by conditional registrations not admitted this step, which the section-presence gating already absorbs (a native delegation section only exists when its tool was actually presented).
  - `CodeRunFailedError` moved out of `@deepseek-ai/dsh-tools` (it now ships in the new `@deepseek-ai/dsh-tool-executor-ptc`, a package absent from pre-0.2.2 hosts). `src/ptc/runner.ts` exports a canonical-shape local subclass of `HarnessError` (`@deepseek-ai/dsh-llm`, present on every host generation the peer floors promise): same `code: 'CODE_RUN_FAILED'`, same `name`, same `(message)` constructor. The execution pipeline recognizes thrown `HarnessError` instances by base class (`dsh-tools` pipeline `errorInfo`), so the structured isError contract is unchanged — and importing the moved class statically would have killed plugin load on the very hosts the floors cover.
- **devDependencies re-pointed to the 0.2.2-rc.1 wave** — all 31 `@deepseek-ai/dsh-*` exact-pinned to `0.2.2-rc.1`, `cordis` to `4.1.0`, `schemastery` to `3.19.0` (the versions the 0.2.2-rc.1 host closure ships; `pnpm-lock.yaml` regenerated in the same change). peerDependencies are untouched: every floor (`>=0.2.0-rc.2 || >=0.2.1-rc.1`, `schemastery ~3.18.4`) still matches the 0.2.2-rc.1 runtime under the host's includePrerelease compatibility check, and the two fixes above intentionally avoid new-host-only APIs, so no floor earns a raise.
- **CI rides the wave again** — ci.yml (both jobs) and e2e-install.yml restore the rolling newest-of(`latest`,`next`) dsh resolution with the prerelease-aware node compare (not `sort -V`, which ranks an rc above the same-version stable), resolving the newest complete wave at run time with the other dist-tag as install fallback. The 0.2.2-rc.1 wave is complete on the registry (`dsh-plan-mode@0.2.2-rc.1` included), so the daily/weekly schedules are the rolling early-warning again. release.yml has no dsh closure install step and needs no change.

### Fixed
- **The Codemode preset instantiates again on the dsh 0.2.2-rc.1 host wave; codemode sessions survive their first prompt turn (fixes #8).** Two host-compat breaks sat in the preset's own patch rows:
  - The delegation group's `tool-subagent-list-agents` row mounted `@deepseek-ai/dsh-tool-subagent-control/list-agents`, a subpath the 0.2.2 control package removed from its `exports` map — importing it throws `ERR_PACKAGE_PATH_NOT_EXPORTED`, and the loader reports the whole preset `never started` (session creation refused). The row now mounts this package's own bridge subpath (`@aiwayds/dsh-subagent-registry/legacy-subagent-list-agents`): the bridge reads the installed control package's manifest through its `./package.json` export (defined on every supported generation) and imports the legacy sub-entry only where the exports map still defines it — pre-0.2.2 towers (0.2.0-rc.2 / 0.2.1-rc.x, whose main entry registers no discovery) keep the legacy mount, 0.2.2+ hosts mount nothing because the main entry's `apply(ctx)` now calls `registerListAgents` itself. The decision is synchronous manifest inspection: no removed subpath is ever imported on 0.2.2+, no module exception is caught, and a genuinely missing control package fails loud. Verified against published closures: 0.2.0-rc.2 and 0.2.1-rc.2 land exactly one `list_agents` registration through the real sub-entry; on 0.2.2-rc.1 the main entry owns the one registration and the bridge adds nothing.
  - The codemode persona suffix `Your working directory is {{cwd}}.` killed the first turn of every codemode session on every supported host generation: no generation registers a `cwd` prompt variable (the agent loop registers only `provider`/`model`, on 0.2.1-rc.x and 0.2.2+ alike) and strict prompt interpolation throws `unknown prompt variable` at assembly. The suffix is gone; the working directory still reaches the model through the `working-directory:current` runtime context (`dsh-working-directory`, `interpolate: false`) that the persona includes by default (`includeRuntimeContext: true`). No `{{cwd}}` reference remains in any patch value (guarded in `test/patch-ids.test.mjs`).
  - New guards: `test/patch-ids.test.mjs` rejects the removed upstream subpath mount and any `{{cwd}}` reference in patch values; `test/legacy-list-agents.test.mjs` pins the bridge contract (loader entry shape, probe outcomes against both published generations, the 0.2.2+ no-op path); `test/host-legacy-list-agents.test.mjs` rides the published-closure matrix (`npm run test:hosts -- host-legacy-list-agents`) proving the exactly-one `list_agents` registration on both pre-0.2.2 towers.


## [0.18.0] - 2026-11-04

### Added
- **`@aiwayds/dsh-ptc-subagent` and `@aiwayds/dsh-mini-subagent` merge into this registry** — the standalone ptc repo's entire source moves in under `src/ptc/` (the `codemode` runner tool, the jev decision binding, the session-scoped store binding, and the usage.jsonl accounting), and the mini repo ships as the `minimal-subagent` template. The retired packages keep their on-disk semantics: the usage sink stays `<dsh home>/storages/ptc-subagent`, the store event type stays `ptc-subagent/store-write`, and the four ptc test suites (jev-binding / runner / store-binding / usage-log, 34 tests) migrate verbatim with re-pointed imports.
- **The opt-in PTC capability behind `ptcEnabled`** (experimental, default off) — false registers nothing; true registers the `codemode` tool at standing scope (visible to the main agent and every dispatched subagent, as in the standalone plugin) on the next plugin mount. The key is deliberately non-volatile: flipping it remounts the plugin, which is exactly the register/unregister act. The six migrated jev keys (`jevEnabled` / `jevBackend` / `jevModel` / `jevTimeoutMs` / `jevSecretFile` / `storageDir`) are volatile and hot-reload per call, defaults unchanged from the ptc repo (jev OFF, zen backend, 3000 ms). The runner's missing-runtime guard stays at call time (no static `ptcRuntime` inject — a host without the PTC runtime line keeps mounting fine with the gate off). `@aiwayds/dsh-jev-core` ^0.1.5 rides `dependencies` (a plain npm library, not a host peer); `@deepseek-ai/dsh-ptc-runtime` joins the optional peer list with the same dual-rc range.
- **The `/registry-config` slash command** (the registry's first) — a management wizard over `ctx.commands.register` whose handler asks two multi-select questions through `ctx.userQuestions.ask` (scoped to the invocation's live agent, signal passed through): ① check the agents to disable (the checked set becomes the new `disabledAgents`; currently disabled names must stay checked), ② check the opt-in agents to install (both experimental, default off — marked as such in the wizard texts). Persisting goes through `settings.mutate` on the plugin's own entry config (`dsh-subagent-registry` namespace) using the dsh-tui describe → mutate(revision) → one-conflict-retry spell. On a headless deployment the ask rejects with NO_PROVIDER and the command degrades to a CommandResult error carrying the manual configuration recipe (the `disabledAgents` / `ptcEnabled` keys plus the template copy path). Command and wizard texts follow the configured `language` via the packaged `locale/{zh,en,ru}.json`.
- **The `disabledAgents` roster toggle** (volatile, default `[]`) — agent names excluded from the `use_agent` AND `ask_agent` rosters, covering the whole roster including user-defined agents. A pure configuration filter: **no agent file is ever touched**. Three filter points: the roster built into both tool descriptions, an execute-time re-check against the live value (a model hard-naming a disabled agent is refused with a pointer to `/registry-config`), and the follow-up tool's name list + execute guard. A volatile write hot-swaps, and the roster refresh (shared seam with the web panel) applies it to subsequent model requests immediately.
- **Opt-in agent templates** (both agents experimental, default off, marked in their `description`) — `templates/opt-in-agents/{en,zh,ru}/{ptc-subagent,minimal-subagent}.md`, kept separate from `templates/agents/` so the first-install seeding still plants only the trio (workhorse / oldfox / rubber-duck). Installing copies the template verbatim under its frontmatter name; an existing file is never overwritten and there is no delete path. Selecting `ptc-subagent` in the wizard links `ptcEnabled: true`; unselecting links the reverse (false + parked in `disabledAgents`, file kept).
- **Agent-preset guard rows migrate into this package's cordis.patch.yml** (`agent-preset-registry` with `default: native` / `subagent-model-selection-settings` / `preset-native` / `preset-codemode`, including the specialist persona and the inert `mode: ptc` presentation row) — with a duplicate-id audit confirming the merged file's top-level insert ids stay unique (`dsh-ptc-subagent` / `dsh-mini-subagent` mount rows do NOT come back; their payloads live inside this plugin now).
- **CONTEXT.md** — the merged repo's vocabulary: subagent, roster, opt-in agent, disabledAgents, ptcEnabled, the codemode runner/preset disambiguation, bindings, structured failure, usage sink, standing scope (adapted from the ptc repo's glossary).
- **README/README.en sections** for the /registry-config command, the opt-in agents, the ptc capability and the toggle semantics; the shipped-agents section now documents the "seed trio + two opt-ins" split; docs/AGENT-FORMAT.md gains the `disabledAgents` / `ptcEnabled` rows with the "disable semantics live in the config key, not the frontmatter" note; the bundled skill (SKILL.md / SKILL.en.md / SKILL.ru.md) gains the command, toggle and ptc sections with the routing descriptions moved byte-identically on both sides of the anti-drift contract.

### Changed
- Switch license from MIT to Apache-2.0

## [0.17.0] - 2026-11-01

### Added
- **`language` config key (`zh` / `en` / `ru`, default `zh`)** — switches the plugin's user-facing language across four surfaces at once: the web preset-management panel texts (delivered to the client in the `list` reply), the model-facing skill routing description, the bundled skill body (`SKILL.md` / `SKILL.en.md` / `SKILL.ru.md`), and the agent templates seeded on first install (`templates/agents/<language>/`). Existing agent files are never rewritten; the sidebar panel label stays on the compiled default.
- **English and Russian editions of the bundled skill and shipped agents** (Russian wording contributed by @pahuss1984, PR #7) — skill bodies and the three default agent templates (workhorse / oldfox / rubber-duck) now exist in all three languages, and the bundled skill gains a "switch the plugin language" section (in each language) documenting the key, its effect scope and how to migrate existing agent files.
- **Per-language drift tests** — each routing description must equal the frontmatter of its matching SKILL file byte-for-byte and stay within the 500-char budget; client tests cover language delivery through the `list` reply and Russian panel rendering.

## [0.16.0] - 2026-11-01

### Reverted
- **PR #7's wholesale default-language switch to Russian** — merging the translation changed the default web panel text, the bundled skill (including the model-facing routing description) and the shipped agent personas from Chinese to Russian for every user, which is not the intended product direction. The complete translation, including the maintainer review fix-ups (routing-description budget trim, chip-label test alignment, regenerated `lib/` artifacts), is preserved on the `i18n/ru` branch and may land behind an opt-in locale mechanism instead of a default swap.

## [0.14.1] - 2026-10-19

### Changed
- **Foreground namespace label shortened to `[fg] `** — the managed-foreground prefix written into the child's durable label drops from `[use_agent foreground] ` to `[fg] `, so the running-agent line on every surface (tui-pi, web) stops spending 18 columns on an internal marker. Resume matching (`pickLatestLabeledChild`) and the `maxRounds` label resolution still recognize the v0.14.0 long form, so pre-upgrade interrupted children remain resumable with their per-agent caps.

## [0.14.0] - 2026-10-18

### Added
- **Dual-host dispatch across the two supported RC lines** (contributed by @caiqy, PR #6) — one compiled package dispatches through public APIs on both DSH `0.2.0-rc.2` (`start` / `startContinuable`) and the `0.2.1` line (`startActivation` with `caller` / `parent` delivery), selected by feature detection with no version-number branches; a failed accepted call never retries through the other API. On the 0.2.1 line the start request no longer carries `persona`/`toolFilter` (upstream moved child composition to presets), so the plugin reserves the child's durable id, parks the composition, and installs it on the child's own agent scope at the `subagent/start` edge — the same window, persona section name and leaf restriction the host's own composition uses — matching the 0.2.0-line request-field semantics (maintainer review-fixup: the original contribution targeted `0.2.1-alpha.2` request shapes; re-based onto `0.2.1-rc.2`, the ecosystem wave line). Foreground resume stays fail-loud: a selected session that fails to inspect or resume errors out, and only an explicit `fresh: true` restarts.
- **Role-aware delegation guidance** (contributed by @caiqy, PR #6) — when this plugin's dispatch tool is visible in the assembling scope, a concise English guidance block replaces the host's generated delegation paragraph: pick a matching roster role with a self-contained prompt, batch independent calls, keep foreground waits for dependent steps, and use `subagent_fork` only when inheriting the conversation is necessary. Unloading (or hiding/shadowing the tool) restores the host's stock text; scoped-tool and shadowed-definition edges are covered by tests.
- **Web subagent preset management panel** (contributed by @caiqy, PR #6) — a left-sidebar workspace page over the configured `agentsDir`: create, copy, edit, complete-source repair and delete agent presets with atomic file operations (synced temp file + exclusive replacement), external-revision rejection, draft retention across failed saves and discard confirmations, and live roster refresh that never disturbs running children. The bundled client entry (`dsh.client` manifest, esbuild-built factory) mounts through the host ModuleLoader with the host's UI singletons kept as `require()` edges.
- **Real-host regression matrix** (contributed by @caiqy, PR #6; closure legs re-targeted to the RC line by the maintainer) — `pnpm test:hosts` loads the same compiled plugin into two published SDK closures (`0.2.0-rc.2` and `0.2.1-rc.2`, per-package versions asserted) and exercises activation dispatch, lifecycle joins and descendant drains, guidance replacement, presets over a real web server and connection, and fail-loud resume end-to-end with only the model scripted.

### Changed
- **Optional peer ranges re-expressed on the RC line** — every `@deepseek-ai/dsh-*` peer is now `>=0.2.0-rc.2 || >=0.2.1-rc.1` (the original PR's `>=0.2.1-alpha.2` OR-clause did not constitute a support promise; alpha is not a supported line); `@deepseek-ai/schemastery` stays `~3.18.4`. devDependencies pin the `0.2.1-rc.2` closure (`cordis` `~4.0.5`), and build/check run against it (maintainer review-fixup).
- **`pnpm-lock.yaml` regenerated in sync with `package.json`** — the original PR shipped a stale lockfile and could not pass `pnpm install --frozen-lockfile` (maintainer review-fixup).
- **`package.json` version field reverted to the pre-PR value** — releases stamp the version at publish time (the changelog leads); the field had been bumped to an already-published number (maintainer review-fixup).
- **CI restores the rolling newest-of(latest,next) closure selection** — the 2026-10-17 pin to `latest` (set when the 0.2.1-rc.1 wave dropped `start`/`startContinuable` from the runtime types) is reverted as part of this migration; both jobs resolve the rolling RC/stable line at runtime again, comparing dist-tags with a prerelease-aware node comparison (never `sort -V`, which ranks `0.2.1-rc.2` above `0.2.1`).
- **Support policy wording returns to the repo's original stance** across READMEs, AGENT-FORMAT and the bundled skill: the RC/stable line is supported and the alpha line is not, with compatibility validated through `0.2.0-rc.2` and `0.2.1-rc.2` (maintainer review-fixup).

## [0.13.2] - 2026-10-14

### Added
- **Podman install-integration e2e suite** (`e2e/podman-install/`, plus the weekly `e2e-install.yml` cron) — inside a container (Ubuntu 24.04 + Node 22 + a real dsh CLI), installs the **published** tarballs of this plugin, dsh-dcp, dsh-cron, dsh-llm-proxy, and dsh-profile-switch through a real npm client with dependency lifecycle scripts on — the exact intersection that let the packaged-`postinstall` breakage (#2) ship unnoticed — then asserts the closure linker stands down in the consumer tree, the real host composes and boots each profile, and dcp's schema-default + explicit-empty semantics survive the real config layer. Versions resolve from the official registry at run time (never hardcoded), with prerelease-aware host-version comparison. Test infrastructure only; no product changes.

### Docs
- **SKILL gains an integration & usage debug section** — a three-step health check grounded in real seams: installed (`dsh plugin --profile <name> list`, the CLI forwards verbatim to pnpm in the profile directory), mounted (`dsh dump-config --profile <name>` or grepping the profile's `cordis.patch.yml` for the insert block), wired (preset agents seeded into `~/.dsh/agents/`, `use_agent`/`ask_agent` in the model's tool list with the roster, the bundled skill routable), plus usage evidence (`/history` round cards, or counting `use_agent` in a session's `session.v3.jsonl.zstd` via `zstdcat`) and a symptom→breakpoint table that includes the alpha-line `ctx.subagents.start is not a function` failure (host floor stays RC/stable ≥0.2.0-rc.2; alpha unsupported). The `leafDenyTools` rows now describe the shipped semantics — the empty default is the static enumeration intersected with the host's registered tools, an explicit list passes through verbatim (the wording had lagged 534e74e). Routing description extended with the debug triggers; the SKILL.md frontmatter and the hardcoded `SKILL_DESCRIPTION` moved byte-identically, still within the 500-char budget.

## [0.13.1] - 2026-10-12

### Fixed
- **The published tarball is npm-installable again** — `postinstall` runs `node scripts/link-dsh-closure.mjs`, but the `files` allow-list never shipped `scripts/`, so every non-link install of 0.12.0+ (plugin manager, plain `npm install`) died in the lifecycle step with `MODULE_NOT_FOUND` (fan56/dsh-subagent-registry#2). `scripts/` now ships. The linker's stand-down guard was also swapped from "no `src/`" — a marker the tarball actually *does* ship, so the old check would have let the linker run in a consumer tree — to two markers the `files` list never carries (`tsconfig.json`, `.git`). New `test/packaged-install.test.mjs` runs the reported failing step end-to-end: pack, inspect the tarball, `npm install` the tarball with lifecycle scripts on, and assert the linker stood down in the consumer tree. The boot smoke's scratch-profile install also moved from pnpm to npm — pnpm ≥10's default dependency-lifecycle block is exactly how this breakage stayed invisible to the previous gate, so the real-host gate now exercises the same consumer path (with a new assertion that the linker stood down there too).

### Docs
- **The `@deepseek-ai/*` optional-peer contract is now written down** — the `link-dsh-closure.mjs` header said the closure packages "must stay *undeclared*", which contradicts the optional peerDependencies actually present in `package.json` and confused a consumer (fan56/dsh-subagent-registry#1). Replaced with the actual two-layer contract: optional peers = release semantics for consumers (never auto-installed, so they cannot shadow the host's bundled closure — the hard-dependency hard-pin is the failure mode that does); the closure symlink = dev typecheck (one `@deepseek-ai/cordis` in the type graph, keeping the cordis `declare module` augmentation intact). Also fixed a `dsh-tui-pi` copy-over in the same header and a stale "not resolvable from npm" claim. README/README.en gained a dev-section note with the maintenance rule: keep the entries optional peers, never move them to dependencies/devDependencies, never drop `optional: true` (a non-optional peer auto-installs under pnpm's `auto-install-peers` and the second-copy breakage returns).

## [0.13.0] - 2026-09-29

### Fixed
- **Leaf deny list is now intersected with the host's registered global tools** — the stock default names are a static enumeration over a distribution that moves: dsh 0.1.7-rc.1 stopped registering `dsh-tool-ralph` while `tools.restrict()` became fail-fast on unknown names, so every leaf (`deep: 0`) dispatch aborted before the child even started (`Error: tools.restrict() names unknown global tool "ralph"`). The default list is now filtered through `ctx.tools.view().restrictableNames` at tool-registration time (read defensively; an unavailable view degrades to the pre-0.1.7 verbatim pass). An explicit `leafDenyTools` override is NOT intersected — the caller owns that list and the host's strict validation is the right feedback. Surfaced by the dsh-tui-pi podman e2e hard-stop ladder (zero `hs-loop` mock phases).

### Changed
- **raise dsh host floor to 0.2.0-rc.2** — dev pins exact `0.2.0-rc.2`, peer floors `>=0.2.0-rc.2` (READMEs follow). No code changes: the `dsh-subagent` type surface is unchanged in 0.2.0 (test chain 11/11 files green — 113 assertion PASS + 4 node:test, fail 0; `tsc --noEmit` and a fresh `tsc -p` build show zero drift against the 0.2.0-rc.2 closure).

## [0.12.0] - 2026-09-24

### Changed
- **dsh support floor raised to 0.1.7-rc.1** (peer floors `>=0.1.7-rc.1`, dev pins exact `0.1.7-rc.1`; `@deepseek-ai/cordis` → `~4.0.4`, `@deepseek-ai/schemastery` → `~3.18.4`; READMEs updated). The closure rides the 0.1.7 shapes.
- **Child discovery follows the 0.1.7 durable catalog** — `ctx.subagents.listChildren()` now returns `SubagentCatalogEntry[]` (`{ id, createdAt, mode, label? }`): the old `SubagentListEntry` fields are gone (every row is a child — no `kind` discriminator; `mode` gains `'unknown'`; liveness is no longer carried). The one-shot resume picker's `activity: 'inactive'` prefilter is replaced by a live agent registry check (`ctx.agents.get`) inside `findResumableRun`; the continuable picker is unchanged in behavior (resident and cold continuable children both stay addressable; `unknown`-mode rows qualify as neither).
- **The continuation notice declares its own message-source kind** — 0.1.7 removed the shared catch-all `plugin` source kind; the resume follow-up now carries `kind: 'dsh-subagent-registry'` (with the official `form: 'notice'` context shape) declared through the merge-extensible `MessageSourceMap` (`declare module '@deepseek-ai/dsh-llm'`), the same move the official `agent-message`/`subagent-settled` sources make.
- **Concurrency and depth limits are official-owned (R0 decision)** — this plugin keeps no concurrency counter or queue of its own; the official dsh-subagent volatile config (`maxActiveSubagents`, default 8; `maxDepth`, default 1; ActivationManager-enforced) is the single authority. Tune via a profile patch `subagent: { maxActiveSubagents: N, maxDepth: M }` or `settings.update('subagent', …)`. The per-agent `maxRounds` frontmatter key is retained (the official seam has no round budget; the host TUI hard-stop ladder still consumes it). README/README.en/AGENT-FORMAT/SKILL document the semantics and the patch recipe.
- `finalAssistantOutput`/`SubagentResult.output` became `readonly ContentBlock[]` in 0.1.7; the tool result contracts follow (`ChildReply`/`ResumedRunResult`/`settleForegroundRun`).
- `resolveChildDepth(parent, maxDepth?)` is signature-identical in 0.1.7 — the three call sites (`buildStartRequest`, the resume drive, `resolveChildAgentOptions` stamping) are verified unchanged.
- **Plugin Manager metadata.** Added `icon.svg` and `locale/{en,zh}.json` (`meta.title`/`meta.description` per the official `readPluginMeta` contract); `package.json` now declares the `icon` and ships both in the tarball.

### Unchanged by decision
- `session.snapshotEvents()` stays in use at the four read sites (wait-loop poll, reply window, resumed-turn result read, child error diagnostics): the 0.1.7 deprecation is soft (`@deprecated`, functional), the persistence-handle/projection replacements would add async failure modes to hot or sync-only paths. Marked with notes; revisit if the deprecation hardens.

## [0.11.0] - 2026-09-11

### Fixed
- **Stored-log reads go through `open('read')` handles** — dsh 0.1.5 removed the whole-log `inspect()` accessor the persistence seam still declared. The structural seam compiled and unit-tested fine (fakes implement the declared shape) but failed at runtime, silently degrading resume lookup, the child event boundary, and cold-child reply observation to their fail-open paths. `readStoredEvents()` now opens a read handle (never takes write ownership, works while another process drives the child), reads the requested suffix, and always closes the handle.

### Changed
- **dsh support floor raised to 0.1.5-rc.2** (peer floors, dev pins, locks; READMEs updated). The closure rides the 0.1.5-rc.2 shapes.
- Test fixtures follow the 0.1.5 shapes: `assistant/message` carries `stream: []`, the persona section is `deployment:persona-prefix`, and the publication-window regression splices through the durable `agent/inbox/spliced` append (the `Inbox` runtime class is gone).

## [0.10.0] - 2026-09-09

### Added
- **Per-agent round cap** — agent `.md` frontmatter gains a `maxRounds` key (positive integer; anything else marks the file broken, same fail-loud policy as `thinking`/`background`), the per-agent tier of the host TUI's subagent round policy: children dispatched under an agent whose file declares `maxRounds` are capped at that value instead of the deployment's global `dsh-tui.maxRounds`. Absent = the global cap applies.
- **`readAgentMaxRounds(label, dir)` export** — the label→cap lookup host UIs consume: an exact agent-name hit wins, then a unique `display_name` hit; an ambiguous display name, an unknown label, or an unreadable dir all resolve to `undefined` (fail-closed — a lookup failure can only narrow the resolution to the global cap, never widen it). Re-reads the dir per call: the roster is user-owned and editable at runtime. Consumed through dsh-tui-pi's dynamic probe as an optional contract member, so registries older than this release degrade cleanly to the global cap.
- The bundled skill's frontmatter key table, routing description, and README enumerate the new key.

## [0.9.1] - 2026-09-09

### Changed
- The bundled skill is renamed `dsh-subagent-registry` → `dsh-subagent-registry-config` (ecosystem-wide convention: config/usage-guide skills end with `-config`). Bundled skills are registered in-process with zero on-disk footprint, so the upgrade migrates itself: update the package and restart dsh — the new name takes effect and the old `/dsh-subagent-registry` slash invocation stops resolving. README skill paths updated.

## [0.9.0] - 2026-09-08

### Added

- **Bundled usage & configuration skill** — the package now ships `skills/dsh-subagent-registry/SKILL.md`, registered through `ctx.skills.registerProvider` (the dsh-llm-proxy / dsh-vault mechanism): a Chinese guide covering the agent-file frontmatter (all seven keys and their exact drop-file failure modes), the six entry-config keys, resume / `ask_agent` semantics, and an interactive `ask_user_question` wizard that writes agent files on the user's behalf — including the verified effectiveness timing (a new agent is dispatchable by name immediately; the `use_agent` roster picks it up after a restart). `inject` gains the `skills` seam, `@deepseek-ai/dsh-skill` joins the peer/dev closure, and an anti-drift test (`test/skill.test.mjs`) keeps the hardcoded routing description byte-identical to the packaged frontmatter.

## [0.8.5] - 2026-09-07

### Documentation

- The Why section of both READMEs now states the relationship to the official subagent machinery explicitly: custom agents start through dsh's stock `spawn` provider (a child **is** a real dsh subagent — session, persistence, continuable), host-side subagent capabilities are inherited automatically, and the native `subagent` tool keeps working alongside.

## [0.8.4] - 2026-09-07

### Changed

- **README is now Chinese-first with a separate English edition** — the quick-start README was a Chinese/English mix; `README.md` is now fully Chinese with a `[English](./README.en.md)` link at the top, and the English edition lives in `README.en.md` (linking back). Both carry identical content; the full reference stays in `docs/AGENT-FORMAT.md`.

## [0.8.3] - 2026-09-07

### Changed

- **README rewritten for clarity** — 460 lines shrink to a quick start: the why, the three shipped agents (workhorse / oldfox / rubber-duck), a minimal agent example, install/uninstall. Every deep detail — the frontmatter key reference, `deep` / `thinking` semantics, resume mechanics, background dispatch and `ask_agent`, the configuration surface, known limitations, the maintainer publishing note — moves to the new `docs/AGENT-FORMAT.md` (also shipped in the npm tarball so the README link resolves there too).

### Removed

- **the dead `color` frontmatter key** — the parser read it into `AgentMeta` but nothing ever consumed it (no UI, no tool surface, no passthrough); the key now falls into the existing "unknown keys are silently ignored" bucket, which is observationally identical. The `oldfox` template drops its `color: red` line.

## [0.8.2] - 2026-09-07

### Fixed

- `agent_id` tool description now matches the XOR validation ("mutually exclusive", no more "takes precedence" contradiction)

### Documentation

- README aligned with current source — full frontmatter reference (8 supported keys), corrected seeding semantics, ask_agent XOR/timeout notes, descriptor-version gating wording; removed unsupported `extensions` key from examples and bundled templates

## [0.8.1] - 2026-09-05

### Changed

- Clean-uninstall story, documented and tested: the README gains an Uninstall section (the removal command, what stays on disk — the seeded `~/.dsh/agents/*.md` personas and any user-written agents — the dsh-tui-pi graceful-degradation note, and how continuable children behave after removal), and the boot smoke gains an uninstall leg: after the boot proof it runs `dsh plugin --profile smoke remove @aiwayds/dsh-subagent-registry` against the scratch profile and asserts the second `--dump-config` no longer contains the plugin entry — removal must reconcile the composed tree back to stock.
