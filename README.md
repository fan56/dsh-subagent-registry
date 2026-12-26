<div align="center">
  <img src="icon.svg" width="72" height="72" alt="dsh-subagent-registry icon">

  # dsh-subagent-registry

  **把 `~/.dsh/agents/*.md` 里自定义的 agent 注册成 dsh 可按名调用的子代理：一个 markdown 文件就是一个 agent，支持后台派发、追问与断点续跑。**

  [![npm version](https://img.shields.io/npm/v/@aiwayds/dsh-subagent-registry.svg?label=npm)](https://www.npmjs.com/package/@aiwayds/dsh-subagent-registry)
  [![requires dsh](https://img.shields.io/badge/dsh-%3E%3D0.3.0--rc.1-2A7BFF.svg)](https://github.com/deepseek-ai/deepseek-harness)

  [简体中文](README.md) | [English](README.en.md)
</div>

<div align="center">
  <h3>觉得有用？<a href="https://github.com/fan56/dsh-subagent-registry/stargazers">去 GitHub 给个 Star</a><br>在<a href="https://xhslink.cn/o/Qf1iWPJZiM">小红书</a>关注作者</h3>
</div>

## 亮点

- **一个 markdown 文件就是一个 agent** — frontmatter 写模型/思考强度，正文就是 system prompt，改完即生效，文件永不插件改写。
- **断点续跑** — 长任务中断（报错/取消/限额/崩溃）后再次调用，自动从已保存的中间进度继续，不从头重来。
- **后台派发 + 双向追问** — `background: true` 把代理放到后台跑，主对话继续干活；`ask_agent` 对后台代理发追问并等回复。
- **开箱即用三个人物** — 首次启动自动植入 `workhorse`（干活主力）/ `oldfox`（顾问把关）/ `rubber-duck`（看图画图），都是普通 markdown，随便改。
- **顶层委派，无嵌套** — 子代理被剥掉一切启动工具，只能完成自己的任务；想并行就派多个顶层子代理。
- **Web 管理面板** — 侧栏「子智能体」页：新增/编辑/删除 agent 文件、行内开关（模型/思考档位/运行方式/续跑/轮次上限，写完即生效）、外部任务 tab；对话输入框上方还有一条常驻子代理状态条。
- **/registry-config 一条命令管名册** — 向导式停用/启用任意 agent（只过滤名册，永不碰 md 文件）、安装 opt-in agent、开/关可选能力。
- **站在官方 subagent 机制之上** — 走 dsh 官方 `spawn` provider，子代理就是货真价实的 dsh subagent（完整会话、持久化、可续跑）；官方栈的新能力自动继承，主对话仍可用原生 `subagent` 工具。
- **内置技能** — 随包注册 `dsh-subagent-registry-config` 技能（中/英/俄/西四语言），对话涉及子代理或本插件配置时自动加载，主模型可直接代写 agent 文件、调整配置。
- **可选能力默认全关** — codemode（PTC）工具链与经 agy（Antigravity CLI / ACP）使用 Gemini 套餐额度都是按需开启的可选能力：`ptcEnabled` / `agyEnabled` 默认 `false`（均为 volatile，改完即生效，无需重启），不勾选不开通，默认行为零变化。

## 演示

https://github.com/user-attachments/assets/e2c62ac6-4dac-4d7b-babd-e7e06c9a8166

*演示经 `agy`（Google Antigravity / ACP）接入 subagent：外部任务面板、子智能体预设与模型切换、以及主会话委派流程（中文旁白 + 英文字幕）。*

## 安装

需要 **dsh >= 0.3.0-rc.1**（peer 范围 `>=0.3.0-rc.1 <0.4.0`；CI 与 e2e 按 `0.3.0-rc.1` 发布闭包实测）。装完**重启 dsh**。

**Web**

```bash
dsh plugin --profile web add @aiwayds/dsh-subagent-registry
```

**Desktop**

```bash
dsh plugin --profile desktop add @aiwayds/dsh-subagent-registry
```

也可以挂本地 checkout（`dsh plugin --profile tui add <路径>`）或按 npm 依赖以稳定 id `dsh-subagent-registry` 加载——详见[配置文档](docs/configuration.md)的「安装 / 更新 / 卸载」。

## 开启

| 场景 | 做什么 |
|---|---|
| 首次启动 | 自动把三个预置 agent 植入 `~/.dsh/agents/`（仅当目录里还没有可解析的 agent；你的文件永不被覆盖） |
| 对话派发 | 直接说「用 workhorse 把发布清单整理成表格」——主模型按名字挑 agent；后台跑加 `background: true`，追问用 `ask_agent` |
| Web 管理 | 左侧栏「子智能体」页：管理 agent 文件、拨行内开关（改完即生效，不用重启） |
| 管理向导 | 会话里输入 `/registry-config`：停用/启用名册 agent、安装 opt-in agent、开/关 agy 与 codemode |

## 更多细节

- **配置全键、frontmatter 全键、行内开关与轮次边界、/registry-config、ptc、agy、更新/卸载排障** — [中文](docs/configuration.md) · [English](docs/configuration.en.md)
- **Agent 文件格式参考（英文）** — [docs/AGENT-FORMAT.md](docs/AGENT-FORMAT.md)：每个字段的校验与失败行为、thinking 语义、续跑机制、已知边界。
- 往 `~/.dsh/agents/` 丢一个文件就是新 agent：

```markdown
---
name: my-agent
description: "一行简介，显示在 use_agent 名册里"
model: provider/model
thinking: high
---

You are my-agent. 这段 markdown 正文会原样作为 system prompt。
```

<div align="center">
  <h3>觉得有用？<a href="https://github.com/fan56/dsh-subagent-registry/stargazers">去 GitHub 给个 Star</a><br>在<a href="https://xhslink.cn/o/Qf1iWPJZiM">小红书</a>关注作者</h3>
</div>

---

本项目基于 [Apache 2.0-NC 许可证](./LICENSE) 发布（标识：LicenseRef-Apache-2.0-NC；NC 指 No Claude，不是 Non-Commercial）。该许可证为 source-available 许可，不是 OSI 认可的开源许可证。许可证文本取自 [try-works/apachenc](https://github.com/try-works/apachenc)，仅删去了其中可选的自动化代理提示段。Copyright 2026 fan56。
