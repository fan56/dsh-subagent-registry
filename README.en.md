<div align="center">
  <img src="icon.svg" width="72" height="72" alt="dsh-subagent-registry icon">

  # dsh-subagent-registry

  **Register custom agents from `~/.dsh/agents/*.md` as callable dsh subagents — one markdown file per agent, with background dispatch, follow-ups and resume.**

  [![npm version](https://img.shields.io/npm/v/@aiwayds/dsh-subagent-registry.svg?label=npm)](https://www.npmjs.com/package/@aiwayds/dsh-subagent-registry)
  [![requires dsh](https://img.shields.io/badge/dsh-%3E%3D0.3.0--rc.1-2A7BFF.svg)](https://github.com/deepseek-ai/deepseek-harness)

  [English](README.en.md) | [简体中文](README.md)
</div>

<div align="center">
  <h3>Found it useful? <a href="https://github.com/fan56/dsh-subagent-registry/stargazers">Give it a Star on GitHub</a><br>Follow the author on <a href="https://xhslink.cn/o/Qf1iWPJZiM">Xiaohongshu</a></h3>
</div>

## Highlights

- **One markdown file is one agent** — frontmatter carries the model/thinking settings, the body is the system prompt, changes take effect immediately, and the plugin never rewrites your files.
- **Resumes interrupted runs** — after an error, cancellation, token limit or crash, the next call for the same agent continues from the saved partial work instead of starting over.
- **Background dispatch + two-way follow-ups** — `background: true` runs the agent as a durable background conversation while the parent keeps working; `ask_agent` sends a follow-up and waits for the reply.
- **Three personas out of the box** — `workhorse` (the executor), `oldfox` (the advisor who never implements) and `rubber-duck` (reads screenshots and draws figures) are seeded on first start; all three are ordinary markdown files.
- **Top-level delegation only, no nesting** — children are stripped of every spawn tool and only complete their own task; dispatch several top-level subagents in parallel instead.
- **Web manager panel** — the sidebar "Subagents" page: create/edit/delete agent files, inline switches (model / thinking / dispatch mode / resume / round cap — live values, no restart), an External tasks tab; plus a persistent per-session subagent dock above the composer.
- **/registry-config, one command for the roster** — wizard-based enable/disable for any agent (a pure roster filter that never touches md files), opt-in agent installs, and the optional-feature switches.
- **Built on the official subagent machinery** — every child starts through dsh's stock `spawn` provider, so each one is a real dsh subagent (full session, persistence, continuable); new host capabilities are inherited automatically and the main conversation keeps the native `subagent` tool.
- **Bundled skill** — ships a `dsh-subagent-registry-config` skill (English / Chinese / Russian / Spanish) that loads automatically when the conversation touches subagents or this plugin's config, so the model can write agent files for you.
- **Optional abilities ship off** — the codemode (PTC) toolchain and using Gemini plan quota through `agy` (Antigravity CLI / ACP) are optional opt-in features: `ptcEnabled` / `agyEnabled` default to `false` (both volatile and applied live without restart), nothing turns on without an explicit opt-in, and defaults change nothing for existing users.

## Demo

https://github.com/user-attachments/assets/e2c62ac6-4dac-4d7b-babd-e7e06c9a8166

*Walkthrough of the `agy` (Google Antigravity over ACP) subagent integration: external tasks panel, subagent presets & model selection, and delegation from the main session (Chinese narration with English subtitles).*

## Install

Requires **dsh >= 0.3.0-rc.1** (peer range `>=0.3.0-rc.1 <0.4.0`; CI and e2e verify against the published `0.3.0-rc.1` closure). **Restart dsh after installing.**

**Web**

```bash
dsh plugin --profile web add @aiwayds/dsh-subagent-registry
```

**Desktop**

```bash
dsh plugin --profile desktop add @aiwayds/dsh-subagent-registry
```

You can also mount a local checkout (`dsh plugin --profile tui add <path>`) or load it as an npm dependency under the stable id `dsh-subagent-registry` — see "Install / Update / Uninstall" in the [configuration reference](docs/configuration.en.md).

## Turn it on

| Where | What to do |
|---|---|
| First start | The three stock agents are seeded into `~/.dsh/agents/` automatically (only while the directory holds no parsable agent; your files are never overwritten) |
| Conversation | Just say "Use workhorse to turn the release checklist into a table" — the main model picks the agent by name; `background: true` runs it in the background, `ask_agent` follows up |
| Web manager | The sidebar "Subagents" page: manage agent files, flip inline switches (they apply live, no restart) |
| Wizard | Type `/registry-config` in the session: enable/disable roster agents, install opt-in agents, turn agy / codemode on or off |

## More details

- **Every config key, frontmatter key, inline-switch and round-cap boundary, /registry-config, ptc, agy, update/uninstall troubleshooting** — [English](docs/configuration.en.md) · [简体中文](docs/configuration.md)
- **Agent file format reference** — [docs/AGENT-FORMAT.md](docs/AGENT-FORMAT.md): every key's validation and failure modes, thinking semantics, resume mechanics, known limitations.
- Dropping one file into `~/.dsh/agents/` is all it takes to define an agent:

```markdown
---
name: my-agent
description: "One-line subtitle shown in the use_agent roster"
model: provider/model
thinking: high
---

You are my-agent. This markdown body is used verbatim as the system prompt.
```

<div align="center">
  <h3>Found it useful? <a href="https://github.com/fan56/dsh-subagent-registry/stargazers">Give it a Star on GitHub</a><br>Follow the author on <a href="https://xhslink.cn/o/Qf1iWPJZiM">Xiaohongshu</a></h3>
</div>

---

Licensed under the [Apache 2.0-NC License](./LICENSE) (identifier: LicenseRef-Apache-2.0-NC; NC = No Claude, not Non-Commercial). Source-available, not OSI-approved open source. The license text comes from [try-works/apachenc](https://github.com/try-works/apachenc) with its optional automated-agent notice removed. Copyright 2026 fan56.
