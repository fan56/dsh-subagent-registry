### Found it useful? [Give it a Star on GitHub](https://github.com/fan56/dsh-subagent-registry/stargazers) · Follow the author on [Xiaohongshu](https://xhslink.cn/o/Qf1iWPJZiM)

![Example feature preview](preview.svg)

Register custom agents from `~/.dsh/agents/*.md` as callable dsh subagents — one markdown file per agent, with background dispatch, follow-ups and resume.

## Highlights

- **One markdown file is one agent** — frontmatter carries the model/thinking settings, the body is the system prompt, changes take effect immediately, and the plugin never rewrites your files.
- **Resumes interrupted runs** — after an error, cancellation, token limit or crash, the next call continues from the saved partial work instead of starting over.
- **Background dispatch + two-way follow-ups** — `background: true` runs the agent in the background while the parent keeps working; `ask_agent` sends a follow-up and waits for the reply.
- **Three personas out of the box** — `workhorse` (the executor), `oldfox` (the advisor who never implements) and `rubber-duck` (reads screenshots and draws figures) are seeded on first start.
- **Top-level delegation only, no nesting** — children are stripped of every spawn tool and only complete their own task.
- **Web manager panel** — the sidebar "Subagents" page: manage agent files, flip inline switches (model / thinking / dispatch / resume / round cap, live values), an External tasks tab; plus a per-session subagent dock above the composer.
- **Built on the official subagent machinery** — every child starts through dsh's stock `spawn` provider: a real dsh subagent with a full session, persistence and resume.
- **Optional abilities ship off** — the codemode (PTC) toolchain and using Gemini plan quota through `agy` are off by default (both volatile, applied live); nothing turns on without an explicit opt-in.

## Demo

- [Walkthrough video on GitHub (agy external tasks, presets and delegation)](https://github.com/user-attachments/assets/e2c62ac6-4dac-4d7b-babd-e7e06c9a8166)

## Install

Requires dsh >= 0.3.0-rc.1. Restart dsh after installing.

Web:

```bash
dsh plugin --profile web add @aiwayds/dsh-subagent-registry
```

Desktop:

```bash
dsh plugin --profile desktop add @aiwayds/dsh-subagent-registry
```

## Turn it on

| Where | What to do |
| --- | --- |
| First start | The three stock agents are seeded into `~/.dsh/agents/` automatically (your files are never overwritten) |
| Conversation | Say "Use workhorse to turn the release checklist into a table" — the main model picks the agent by name |
| Web manager | The sidebar "Subagents" page: manage files and inline switches, no restart needed |
| Wizard | Type `/registry-config`: enable/disable agents, install opt-in agents, turn agy / codemode on or off |

## Full documentation

- [Configuration reference (English)](https://github.com/fan56/dsh-subagent-registry/blob/main/docs/configuration.en.md) — every config key, frontmatter key, switch boundary, troubleshooting.
- [Configuration reference (Chinese)](https://github.com/fan56/dsh-subagent-registry/blob/main/docs/configuration.md)
- [Agent file format](https://github.com/fan56/dsh-subagent-registry/blob/main/docs/AGENT-FORMAT.md) — validation, thinking semantics, resume mechanics, known limitations.
