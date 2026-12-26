### 觉得有用？[去 GitHub 给个 Star](https://github.com/fan56/dsh-subagent-registry/stargazers) · 在[小红书](https://xhslink.cn/o/Qf1iWPJZiM)关注作者

![功能预览](preview.zh.svg)

把 `~/.dsh/agents/*.md` 里自定义的 agent 注册成 dsh 可按名调用的子代理：一个 markdown 文件就是一个 agent，支持后台派发、追问与断点续跑。

## 亮点

- **一个 markdown 文件就是一个 agent** — frontmatter 写模型/思考强度，正文就是 system prompt，改完即生效，文件永不插件改写。
- **断点续跑** — 长任务中断（报错/取消/限额/崩溃）后再次调用，自动从已保存的中间进度继续，不从头重来。
- **后台派发 + 双向追问** — `background: true` 把代理放到后台跑，主对话继续干活；`ask_agent` 发追问并等回复。
- **开箱即用三个人物** — `workhorse`（干活主力）、`oldfox`（顾问把关）、`rubber-duck`（看图画图），首次启动自动植入。
- **顶层委派，无嵌套** — 子代理被剥掉一切启动工具，只能完成自己的任务。
- **Web 管理面板** — 侧栏「子智能体」页：管理 agent 文件、行内开关（模型/思考档位/运行方式/续跑/轮次上限，写完即生效）、外部任务 tab；对话输入框上方还有子代理状态条。
- **站在官方 subagent 机制之上** — 走 dsh 官方 `spawn` provider，子代理就是货真价实的 dsh subagent（完整会话、持久化、可续跑）。
- **可选能力默认全关** — codemode（PTC）工具链与经 agy 使用 Gemini 套餐额度默认关闭（均为 volatile，改完即生效），不勾选不开通。

## 演示

- [GitHub 上的演示视频（agy 外部任务、预设与委派流程）](https://github.com/user-attachments/assets/e2c62ac6-4dac-4d7b-babd-e7e06c9a8166)

## 安装

需要 dsh >= 0.3.0-rc.1。装完重启 dsh。

Web：

```bash
dsh plugin --profile web add @aiwayds/dsh-subagent-registry
```

Desktop：

```bash
dsh plugin --profile desktop add @aiwayds/dsh-subagent-registry
```

## 开启

| 场景 | 做什么 |
| --- | --- |
| 首次启动 | 三个预置 agent 自动植入 `~/.dsh/agents/`（你的文件永不被覆盖） |
| 对话派发 | 直接说「用 workhorse 把发布清单整理成表格」——主模型按名字挑 agent |
| Web 管理 | 左侧栏「子智能体」页：管理文件与行内开关，改完即生效、不用重启 |
| 管理向导 | 会话输入 `/registry-config`：停用/启用名册 agent、装 opt-in agent、开/关 agy 与 codemode |

## 完整文档

- [配置与参考（中文）](https://github.com/fan56/dsh-subagent-registry/blob/main/docs/configuration.md) — 配置全键、frontmatter 全键、开关与轮次边界、排障。
- [Configuration reference (English)](https://github.com/fan56/dsh-subagent-registry/blob/main/docs/configuration.en.md)
- [Agent 文件格式参考（英文）](https://github.com/fan56/dsh-subagent-registry/blob/main/docs/AGENT-FORMAT.md) — 字段校验、thinking 语义、续跑机制、已知边界。
