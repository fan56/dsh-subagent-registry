# dsh-subagent-registry

[English](./README.en.md)

把 `~/.dsh/agents/*.md` 定义的自定义 agent（frontmatter 元数据 + markdown
正文作为 persona/system prompt）注册成 [dsh](https://github.com/deepseek-ai/deepseek-harness)
可按名调用的 subagent：主对话通过 `use_agent` 点名调用，`ask_agent` 对后台
代理追问并等回复。跑在 dsh 自带的 `spawn` provider 上，纯插件、不改 dsh 本体。

## Demo

https://github.com/user-attachments/assets/e2c62ac6-4dac-4d7b-babd-e7e06c9a8166

*演示经 `agy`（Google Antigravity / ACP）接入 subagent：外部任务面板、子智能体预设与模型切换、以及主会话委派流程（中文旁白 + 英文字幕）。*

## 特点

- **一个 markdown 文件就是一个 agent** — frontmatter 写模型/思考强度，正文就是
  system prompt，改完即生效。
- **断点续跑** — 长任务中断（报错/取消/限额/崩溃）后再次调用，自动从已保存的
  中间进度继续，不从头重来。
- **按角色优先委派** — 使用精简英文委派指导，要求选择名册中匹配的自定义角色并提供完整任务上下文；独立任务作为多个顶层 subagent 后台并行派发。指导只在当前作用域可见本插件工具时生效，卸载后恢复官方指导。**不支持嵌套委派**：子代理不再获得任何启动工具，只能完成自身任务。
- **后台派发 + 双向追问** — `background: true` 把代理放到后台跑，主对话继续干活；
  `ask_agent` 发追问并等它的回复。
- **开箱即用三个人物** — 装好即自动植入 `workhorse` / `oldfox` / `rubber-duck`
  三个预置 agent（见下）。
- **/registry-config 管理命令** — 向导式停用/启用任意名册 agent（`disabledAgents`
  配置键过滤，永不碰 md 文件）、安装两个 opt-in agent、联动 codemode 工具链
  开关（见下）。
- **opt-in PTC 能力** — 0.18.0 并入 `@aiwayds/dsh-ptc-subagent` 全部代码：
  `codemode` 工具（jev 判定 + 会话级 store）按 `ptcEnabled` 门控注册，默认
  完全关闭（见下）。
- **⚠️ Experimental（试验性功能，默认关闭）** — `ptc-subagent` /
  `minimal-subagent` 两个 opt-in agent 与整条 codemode（PTC）工具链都属试验性
  产品面：能力已迁移合并，但默认一律关闭，仅经 `/registry-config` 显式勾选或
  `ptcEnabled` 等配置键显式开启后才生效（见下）。
- **⚠️ Experimental（实验性功能，默认关闭）— 经 agy 使用 Gemini 套餐** —
  `agyEnabled` 默认 `false`；打开后「agy」出现在 `use_agent` 名册（不在
  `ask_agent` 名册里）。0.26.0 起默认后台派发：调用立即返回任务 id，结果以结算
  通知回父会话（升级说明见下节）。走 Google Gemini AI Pro 套餐额度，registry
  自带 ACP 客户端直连 `agy acp`，不依赖 profile、不占 DeepSeek 额度，用量不进
  dsh 用量统计（见下节）。
- **站在官方 subagent 机制之上** — 不自建执行器：每个自定义 agent 都通过 dsh
  官方的 `spawn` provider 启动，子代理就是货真价实的 dsh subagent（完整会话、
  持久化、continuable）。官方 subagent 栈的新能力（如与父级的双向通信）本插件
  自动继承；主对话仍可用官方原生 `subagent` 工具。子代理工具面已移除
  `subagent` / `subagent_fork` / `use_agent` 等所有启动工具，不能嵌套委派，
  尝试再派发会被拒绝。
- **纯插件** — 只支持 DSH `0.2.2-rc.5`（schemastery `3.19.x`，peer 范围 `>=0.2.2-rc.5 <0.2.3-0`）；更早的 RC 与 alpha 线不支持，可随时干净卸载。

派发走 `0.2.2-rc.5` 宿主公开的 `startActivation`，前台以 `caller` 投递；persona 与 leaf 工具限制在 `subagent/start` 边缘安装到子代理自身作用域（宿主自身合成同一窗口的同一 section/restrict），不随请求字段发送。已选接口失败后直接报错，不尝试另一接口重复派发。前台续跑使用公开 `agents.resume`，支持当前 persona/model/工具配置及调用取消，但不占用 manager 并发槽，也不能由 `interrupt_agent` 打断；续跑子代理不能使用 stock `send_message` 联系父级。后台追问继续由 manager 管理。已选中的旧会话若读取或恢复失败，会报错；显式 `fresh: true` 才重新派发。

### 顶层委派，无嵌套（`0.2.2-rc.5`，破坏性变更）

- **不支持嵌套委派** — 子代理的工具面移除了 `subagent` / `subagent_fork` / `use_agent` 等所有能启动代理的工具；子代理尝试再委派（包括调用者身份无法验证时）会被拒绝，统一携带稳定错误码 `DSH_REGISTRY_NESTED_DELEGATION_UNSUPPORTED`。child 只完成自己的任务，不派生后代。
- **插件守卫只覆盖本插件的启动/恢复工具** — `use_agent` / `ask_agent` 以及各派发、续跑入口在调用宿主之前复核顶层调用者身份。宿主原生的 `subagent` / `subagent_fork` 等工具由宿主管理，其嵌套不在本插件控制范围内，不承诺阻止。
- **非 agent 的 CLI/API 不直接调用本插件的委派工具** — `use_agent` / `ask_agent` 面向具备顶层 agent 身份的模型调用者；没有可验证 agent/session 的 CLI/API 直调会被上述守卫以同一错误码拒绝，请由主对话或宿主原生机制发起。CLI/TUI 会话中由顶层 agent 发起的调用不受影响（名册仍按次读取文件，见「子智能体预设管理」）。
- **无后代等待 / 汇总 / lineage 取消** — registry 不再等待或汇总 descendants，也没有按 lineage 传播的取消；前台 `use_agent` 只返回该子代理自身的结果。
- **多步任务由主代理编排** — 需要多步时，由主代理顺序执行，或并行派发多个顶层 subagent；不要把委派链下放给子代理。
- **`deep` / `maxDepth` 已弃用且运行时忽略** — `deep` frontmatter 与宿主 `maxDepth` 编排键仅为兼容保留，不再收紧深度或开启嵌套编排；不要再配置它们做嵌套编排。

## 三个预置 agent（三件套种子）+ 两个 opt-in

首次启动时植入 `~/.dsh/agents/`（仅当目录里还没有可解析的 agent 时；你的修改
永远不会被覆盖）。它们就是普通的 markdown 文件，随便改。

| Agent | 一句话 | 典型用法 |
| ----- | ------ | -------- |
| **workhorse**（牛马狗） | 干活的主力：写代码、调查、测试、部署，脏活累活全包；默认 `deepseek-flash`，受保护禁止危险操作 | 「用 workhorse 把发布清单整理成表格」 |
| **oldfox**（老法师） | 顾问不干活：分析、trouble shooting、review 挑刺，只把关不动手；`glm-5.3` | 「让 oldfox 审一下这个方案」 |
| **rubber-duck**（小黄鸭） | 多模态视觉 agent：看截图/图表/手写字，画 plotext/mermaid/matplotlib 图；跑在支持图像的模型上 | 「用 rubber-duck 看这个截图，提取页面文字」 |

另有**两个 opt-in agent**（默认不装）：
⚠️ **Experimental — disabled by default（试验性功能，默认关闭）**。
`ptc-subagent`（批量判定专员，联动 codemode 工具链）与 `minimal-subagent`
（极简终端执行器，叶子）——能力已迁移合并，但产品面仍属试验阶段，默认关闭，
仅经 `/registry-config` 命令显式勾选（或手工拷贝包内
`templates/opt-in-agents/<语言>/<名字>.md` 并写配置键）后启用；已有文件不
覆盖，取消勾选不删除。种子只撒三件套——opt-in 永不自动安装。

## 用法

装好、重启 dsh，然后在对话里直接说——主模型会按名字挑 agent：

> 用 workhorse 把今天的发布清单整理成表格

底层就是 `use_agent(agent: "workhorse", prompt: "…")`。后台代理用
`ask_agent(agent: "worker", message: "…")` 追问，会等它的回复。

## 子智能体预设管理

在 Web 左侧主导航栏选择 **子智能体**，进入主工作区的完整管理页。页面自动读取实际 `agentsDir`，支持新增、复制、编辑、原文修复和删除；错误文件保留诊断，不会因刷新空目录而补文件。内部名称创建后固定；显示名变更前确认历史按名续跑或追问的影响。

管理页成功保存、删除、打开或刷新后，后续模型请求的工具名册即时更新，正在运行的调用保持原有 persona。手工改文件后打开管理页或刷新即可同步名册；纯 CLI/TUI 仍按次读取角色，静态名册在下次挂载时更新。

保存检测外部修改并保留未知字段、注释及未编辑正文；不能安全局部更新的文件转原文编辑。取消自身放弃/刷新确认或保存失败时保留草稿。切到宿主其他页再回来仍可继续本客户端草稿，重启或卸载不保证恢复。目录可能被多个 profile 共享，删除需确认此影响。

本次客户端包需要重新构建和安装；已有进程若未重载插件需重启以加载新的客户端入口。加载入口后，预设 CRUD 本身不需要重启。

## 行内开关（Agent switches）

「子智能体」页的每张 agent 卡片带一行**行内开关**，写入即改即生效（后续派发读活值，
不需要重启）：启用、模型、思考档位、运行方式、断点续跑、轮次上限六项。开关值保存在
本 profile 的插件配置键 `agentSwitches` 里（volatile），**永不改写 agent 文件**；
未指定的开关显示「跟随 · <当前生效值>」，按 agent 文件、模型 profile 与部署默认取值。
写入走 presets 的 `switch-set` 端点；经本页删除 agent 时会一并剪除它遗留的开关条目，
同名重建不会恢复旧值。

- **启用**：就是名册开关（写 `disabledAgents`）——关掉的 agent 从
  `use_agent`/`ask_agent` 名册隐藏、按名调用被拒。二值开关，没有「跟随」。
- **模型**：完整的 `provider/model`；只给 provider 名的值按「跟随」处理。
- **思考档位**：与 agent 文件同一白名单（`off/low/medium/high/xhigh/max`）；合成出的
  档位不被生效模型支持时自动去掉档位，并在该次派发结果前置一条说明。
- **运行方式**：`foreground` / `background`；调用参数 `background` 仍然优先。
- **断点续跑**：开 = `auto`（对该 agent 显式放开自动续跑）、关 = `off`；优先级为
  调用参数 > 行内开关 > 插件全局 `resume` 档位（见下段优先级表）。显式
  `resume: true` 仍可续跑被轮次强停的任务。后台派发本来就干净启动，该开关不参与。
- **轮次上限**：正整数，替代 agent 文件的 `maxRounds`；「跟随」= 不限（或文件里的
  `maxRounds`）。

**优先级**（高到低）：调用参数 > 行内开关 > 模型 profile > agent 文件 > 部署默认。

**收尾梯与执行边界**：见下节「开关与轮次上限的执行边界」
（提醒 → 宽限 → 强停；TUI、agy 与宿主唤醒路径的例外）。

## 开关与轮次上限的执行边界

本节说明行内开关与 `maxRounds` 在哪条执行链上生效、哪些场景不生效（归属设计见
`docs/adr/0002-round-cap-enforcement-ownership.md`）。

- **轮次梯只在本插件的 web profile 执行。** 只有本插件从 web profile 派出、且调用方
  不是 TUI 会话的 child 才登记到轮次台账：跑到上限时注入一次收尾提醒，再给
  `roundCapGrace`（默认 `7`；`0` = 只提醒、永不强停）轮宽限，宽限用完仍未结束则
  强停，并把带「到轮次上限被截断」标记的部分输出交回调用方（后台运行经宿主结算
  通知投回父会话）。预算按每次激活计：续跑与 `ask_agent` 跟进各自重新登记、拿新预算。
- **TUI 不受本插件轮次梯影响。** TUI 派出的 child 仍走宿主 tui-pi 的硬停梯；归属
  门控确保两套梯不重复执行。同一进程、同一 profile 下，模型/档位/运行方式/续跑/
  轮次上限五项开关值本身仍作用于本插件的派发，轮次梯的执行另按归属判断。
- **agy（外部任务）不适用轮次上限。** agy 行的运行方式与轮次上限是固定项，
  `maxRounds` / 行内轮次开关对它不适用；后台任务只受 `agyBackgroundTimeoutMs`
  （默认 60 分钟）约束，前台任务受 `agyTimeoutMs` 约束（见「实验性：经 agy 使用
  Gemini 套餐（默认关闭）」一节）。
- **已知限制：非插件路径唤醒的 child 不设上限。** 经宿主 `send_message`、冷恢复等
  非插件路径唤醒的 child 不经过本插件的登记点，因此不设轮次上限；台账只在内存，
  插件重挂后在途 child 也不再受限（有意不取消用户正在跑的 child）。
- 其余边界：child 卡在单个长工具调用上时轮数不再增长、**永不到期**（墙钟超时是
  另一个特性）；被轮次上限强停的运行不再自动续跑，显式 `resume: true` 仍可续跑并
  拿新预算；开关只能替代生效值、不能清除 agent 文件里的配置；「启用」是二值开关；
  界面显示的「生效值」是按服务进程工作目录计算的列表时刻快照。

## Web 面板：子智能体与外部任务（单入口双 tab）

web 管理面板合并为**单入口双 tab**：侧栏单一入口「子智能体」，页内 tab1
「子智能体」= 预置 agent 列表（行内开关，见上文
「行内开关（Agent switches）」一节），tab2「外部任务」= agy 外部任务面板；原独立的 agy 侧栏入口移除（pin 过它的会丢 pin）。开关实时
生效：`hideAgyEntry` / `hidePresetsEntry` 改配置即时增减对应 tab、免刷新；两个
都藏时侧栏入口不注册（决策见 `docs/adr/0001-external-tasks-default-background.md`）。

「设置 → 插件 → 子智能体面板」tab 提供两个开关，分别控制这两个 tab 的显示。开关与
配置键严格同源双向映射：手改 `hidePresetsEntry` / `hideAgyEntry` 后开关跟随，拨动开关
则写回同一个键；无需本地缓存，即时生效。

「外部任务」tab 每行显示状态徽标（靠文字不只靠颜色）、创建时间与耗时、指标格
（tokens、工具调用数、模型、档位；运行中显示「—」）；已结束的行（已完成/失败/
已取消）可原地展开查看结算正文（失败与已取消行的按钮文案是「查看详情」），不发
二次请求。行状态「未知」的两种情形（父会话已关闭 / 结算滑出 200 条窗口）见
「实验性：经 agy 使用 Gemini 套餐（默认关闭）」一节。面板数据来自结算消息里的
结果头与控制器内存缓存，插件不落盘、不建自己的运行表；刷新页面后缓存重置，窗口外的行显示「未知」。

## 对话内的子代理状态条

管理页之外还有一个常驻在**输入框上方**的紧凑状态条（与 Todo 面板同区，位于其下方）：
只列**当前会话的直接子代理**，每个子代理**一行**——名称、角色标签、实际使用的
模型与思考档位（`Hy4 flash Free · High`），右侧是状态、耗时（运行中每秒走）和整段运行
的轮/步数（`3 轮 24 步`，与输入框底部的口径一致）；`external`（agy）任务的行内保留它的
结算摘要。一行的字段各自独立截断，所以窄窗口下先让角色标签让位，状态与数字始终可读。

模型、档位与轮/步数来自子会话自己的非激活投影读取（`session.projections`，不打开它的
对话）：运行中按 4 秒节流刷新，停止后再补读一次，把最终数字冻结在「已结束」的行上。

- 状态只有三种：**运行中 / 已结束 / 未知**。`running=false` 和
  `subagentTiming.lastTurnCompleted` 都不算结算（continuable 子代理在 turn 之间本来就
  会 idle），所以证据不足时显示「未知」，不谎报「已结束」。
- 行首是状态符：运行中是一个持续转动的圆环（`StateDot` 的 ongoing 动效，跟随系统
  `prefers-reduced-motion`），已结束换成一个对勾，「未知」是中性圆点。
- 运行中的卡常驻；已结束与「未知」在最后一次证据后 **5 秒**消失，全部消失后整个状态条
  不占空间。「未知」只在有真实证据时出现（子会话自己的 `updatedAt`，或状态条亲眼看到它从
  运行中停下的那一刻）——很久以前就停掉、列表里 `updatedAt` 报 `0` 的子代理不会在每次打开
  会话时被重新伪装成「未知」行。最多显示 **3 张**卡（`widgetMaxRows` 可配 1–10），运行中优先，
  其余按新鲜度，溢出显示 `+N`。`external`（agy）行还有一个额外判据：宿主确认**当前
  会话**已无在跑的 agy 任务（`list` 回复的 `agyActiveRuns` 字典里本会话的计数为 0）
  但结算通知不在读取窗口内时，该行以「未知」收场并在 5 秒后消失，不再干等到超时
  上限；别的会话在跑的任务不影响本会话的行，宿主未上报本会话（字典里没有 key）时
  仍走原来的超时逻辑。
- 点本地子代理卡打开它的子会话 transcript；`external`（agy）卡跳到「外部任务」tab；
  宿主缺少会话导航或该 tab 被隐藏时卡片禁用，并用 tooltip 说明原因。
- 跟随面板显隐：把「子智能体」的两个 tab 都隐藏时，状态条也不再注册。

## 定义自己的 agent

往 `~/.dsh/agents/` 丢一个文件：

```markdown
---
name: my-agent
description: "一行简介，显示在 use_agent 名册里"
model: opencode-go/deepseek-flash
thinking: high
---

You are my-agent. 这段 markdown 正文会原样作为 system prompt。
```

Frontmatter 字段：`name`（必填）、`description`、`display_name`、`model`
（`provider/model`，缺省继承）、`thinking`（`off/low/medium/high/max`，缺省继承）、
`deep`（已弃用，仅为兼容保留、运行时忽略；所有子代理都是叶子，不能再开子代理）、`background`（`true` = 默认后台跑）、`maxRounds`（正整数，per-agent 轮数上限，覆盖 `dsh-tui.maxRounds` 全局值；web profile 由本插件的轮次梯执行，TUI 仍走宿主硬停梯，见「开关与轮次上限的执行边界」）。
未知字段静默忽略。

### 并发与轮数上限（0.1.7 起）

**并发数由官方 dsh-subagent 托管**，本插件不自管并发计数与排队
（官方 ActivationManager 统一调度）：`maxActiveSubagents`（同时活跃子代理上限，
默认 `8`）是 volatile 字段，免重启热调——在 profile patch 里写
`subagent: { maxActiveSubagents: N }`，或运行时 `settings.update('subagent', …)`。

**不要再配置 `maxDepth` / `deep` 做嵌套编排（两者已弃用）**：`maxDepth`（委托嵌套深度上限）与
`deep` frontmatter 仅为兼容保留，运行时忽略；不支持嵌套委派，子代理不能派生后代。

`maxRounds`（per-agent 轮数上限）**本插件继续保留**：官方 subagent seam 没有轮数
预算能力；web profile 由本插件的轮次梯执行（提醒 → 宽限 → 强停），TUI 仍由宿主
硬停梯消费，见「开关与轮次上限的执行边界」。

→ **完整参考**：[docs/AGENT-FORMAT.md](./docs/AGENT-FORMAT.md)（英文）——每个字段
的校验与失败行为、`thinking` 语义、续跑机制、后台派发、配置项、已知边界。

## 插件配置（entry config）

配置挂在加载本插件的 patch 挂载块上（cordis.patch.yml 的 `config:` 段）：

| 键              | 默认            | 说明                                                                                             |
| --------------- | --------------- | ------------------------------------------------------------------------------------------------ |
| `agentsDir`     | `~/.dsh/agents` | agent 文件目录；默认字面量按 `$DSH_HOME` 解析，自定义值展开 `~` 后原样使用。                       |
| `provider`      | `spawn`         | 子代理 provider（复用 dsh-base 的 spawn）。                                                       |
| `toolName`      | `use_agent`     | 派发工具名。                                                                                      |
| `askToolName`   | `ask_agent`     | 追问工具名。                                                                                      |
| `leafDenyTools` | `[]`            | 子代理的禁用工具表（所有子代理都是叶子，无嵌套）；空 = 静态默认再与宿主已注册工具取交集。             |
| `resume`        | `auto`          | 续跑档位：`auto` / `opt-in` / `off`。                                                             |
| `language`      | `zh`            | 界面语言：`zh`（中文，默认）/ `en`（English）/ `ru`（Русский）/ `es`（Español）。作用于 web 管理面板文案、内置技能正文与模型路由描述、首次播种的预置 agent 模板（`templates/agents/<language>/`）；改后重启 dsh 生效，已存在的 agent 文件不会被改写。 |
| `disabledAgents` | `[]`（volatile） | **名册开关**：名单里的 agent 从 `use_agent`/`ask_agent` 名册隐藏、按名调用被拒；**只过滤名册，永不改动 agent 文件**。volatile 写热生效；`/registry-config` 命令可代写，执行期还会按活值再查（模型硬调停用名会被拒绝）。 |
| `agentSwitches` | `{}`（volatile） | **行内开关存储**：按 agent 名保存已指定的开关值，五项——`model`（完整 `provider/model`）/`thinking`（档位）/`dispatch`（`foreground`/`background`）/`resume`（`on`/`off`）/`maxRounds`（正整数）；缺省字段 = 跟随 agent 文件与默认。详见「行内开关」一节。 |
| `roundCapGrace` | `7`（volatile） | 轮次上限的收尾宽限轮数：到上限先提醒一次，再宽限这么多轮，之后强停并交回带标记的部分输出；`0` = 只提醒、永不强停。 |
| `hidePresetsEntry` | `false`（volatile） | 隐藏侧栏「子智能体」tab（宿主自带入口不受影响）；与 `hideAgyEntry` 都为 true 时侧栏入口不注册。实时生效、免刷新。 |
| `widgetMaxRows` | `3`（volatile） | 对话内状态条最多显示几个子代理（1–10），超出折叠成「+N」。设置页「子智能体面板」里的下拉可直接改，手改配置也即时生效。 |
| `ptcEnabled`    | `false`         | **opt-in 门控**：false（默认）不注册任何额外工具；true 在插件下次挂载（重启 dsh）时按 standing scope 注册 `codemode` 工具（主代理与派发子代理都可见）。Experimental（试验性功能，默认关闭）。 |
| `jevEnabled` 等 六键 | 见 ptc 章节 | jev 能力的 volatile 配置：`jevEnabled`（默认 false = 零 jev 调用）/`jevBackend`（zen）/`jevModel`（'' = 后端默认）/`jevTimeoutMs`（3000）/`jevSecretFile`（''）/`storageDir`（'' = `<dsh home>/storages/ptc-subagent`）。 |
| `agyEnabled` 等十键 | 见下节 | 实验性 agy 成员的配置（默认关闭）：`agyEnabled`（默认 false）/`agyModel`（'' = agy 默认）/`agyThinking`（'' = agy 默认）/`agyBackground`（true）/`agyBackgroundTimeoutMs`（3600000）/`agyPermission`（reject）/`agyTimeoutMs`（600000）/`agyHandshakeTimeoutMs`（20000）/`agyMaxConcurrent`（1）/`hideAgyEntry`（false）；十键全部 volatile、即改即生效。 |

## /registry-config 命令

会话里输入 `/registry-config` 打开管理向导（ask_user_question 两道多选题；agy 有
接线时另加一道「开启 agy / 关闭 agy」单选）：

1. **停用开关**：勾选要停用的 agent（勾选集合 = 新的 `disabledAgents`；留空 =
   不改动，不能用来清空名单；已停用的名字要**保持勾选**才继续停用，选项描述标注当前状态）。
   开关作用域覆盖名册全部 agent（含你自己定义的），**永不碰任何 md 文件**。
2. **opt-in 安装**：勾选 `ptc-subagent` / `minimal-subagent` 安装可选 agent
   （⚠️ Experimental 试验性功能，默认关闭）。拷模板、已有不覆盖、取消勾选不
   删除；选 ptc 联动 `ptcEnabled: true` +
   拷 md；本题另有勾选但未勾 ptc 时联动反向（写 false + 把 ptc-subagent 停用进
   `disabledAgents`，已拷 md 保留不删）。

注意：**一题不选（空选择）不算回答**——不清空停用名单、不关闭 codemode / agy；
要清空名单或关掉 codemode 只能手改配置键。

生效时机：`disabledAgents` 是 volatile 键，命令收尾自动刷新名册、立即生效；
`ptcEnabled` 变更要等插件下次挂载（重启 dsh）。无头部署没有 ask 面板（ask 报
NO_PROVIDER）时，命令降级为错误文案，指引用手改配置键（`disabledAgents` /
`ptcEnabled` + 手工拷 `templates/opt-in-agents/<语言>/<名字>.md`）。

## ptc 能力（opt-in：codemode 工具）

> ⚠️ **Experimental — disabled by default（试验性功能，默认关闭）**：能力已
> 迁移合并，产品面仍属试验阶段；`ptcEnabled: false`（默认）不注册任何工具。

0.18.0 起本插件并入了原 `@aiwayds/dsh-ptc-subagent` 的全部代码：`codemode`
工具是一台插件自有的 PTC runner——异步 TypeScript 程序体跑在公开
`ctx.ptcRuntime` seam 上，带一对为批量工作造的绑定：**`jev`**（校准判定后端，
`classify` 一次往返判成批 choice/score/noul 问题，失败返回结构化 `{error}`
而绝不 reject；1:1 直通 `@aiwayds/dsh-jev-core`）与 **`store`**（会话级键值
记忆，挂在会话持久日志上——resume 后仍在、按 fork 隔离，配额 256KB/值、
1MB/分支）。失败的 run 以宿主自身的 `CODE_RUN_FAILED` 合同返回（失败类别 +
捕获日志），结果报告 `{value, logs, jevCalls, storeWrites}`。

- **默认完全关闭**：`ptcEnabled: false` 不注册工具；`jevEnabled: false` 零
  jev 调用。每次 jev 调用（含失败）在
  `<dsh home>/storages/ptc-subagent/usage.jsonl` 落一行（只记元数据与 token
  数，永记状态文本）。
- **配套**：`ptc-subagent` opt-in 模板是专职派发角色；自 0.19.1 起 bundle patch
  只保留两条带守卫的 preset 行（`preset-native` / `preset-codemode`，在选择
  `@deepseek-ai/dsh-web-app` 的 profile 上自动禁用），两条服务行
  （`agent-preset-registry` / `subagent-model-selection-settings`）改为插件启动时
  在 include 树上运行时挂载、仅在树上没有同 id 条目时创建——已挂 agent-preset
  层的 profile 无需手动去重（issue #9，见 docs/TROUBLESHOOTING-PRESET-ROWS.md）。
- **升级自独立 ptc 仓**：用法与配置键同名同义（entry id 换成
  `dsh-subagent-registry`），usage.jsonl 落盘路径不变，历史记录直接延续。

## 实验性：经 agy 使用 Gemini 套餐（默认关闭）

> ⚠️ **Experimental — disabled by default（实验性功能，默认关闭）**：本节行为仅在
> `agyEnabled: true` 时生效；默认关闭时对现有用户零行为变化。

**它是什么。** `agy` = Antigravity CLI。开关打开后，registry 用自带的 ACP 客户端
直连本机 `agy acp`，走 **Google Gemini AI Pro 套餐额度**——不依赖任何 profile、
不占 DeepSeek 额度；agy 的用量**不进 dsh 用量统计**。「agy」出现在 `use_agent`
名册，**不在 `ask_agent` 名册里**（`ask_agent` 追问的是后台 dsh 子代理；外部
agy 任务不能追问，结果由结算通知送回，见下）。agy 以外部任务形式进入宿主目录：
0.26.0 起**默认后台派发**，调用在握手完成后立即返回任务 id，任务在后台跑，结束后
父会话收到一条结算通知（含输出与结果头）——这样 `list_agents`、web「外部任务」
面板、宿主中断工具能看到它。若本机 `~/.dsh/agents/agy.md` 存在，名册里列出的是
你这个普通的 dsh 成员文件，而不是内置 agy。

**怎么开关。** 推荐在会话里输入 `/registry-config`：向导会多问一条 **agy 开关**问题，
在里面选「开启 agy（实验性）」写入 `agyEnabled: true`，选「关闭 agy」写回 `false`，
跳过该题则不改动。0.26.0 起 `agyEnabled` 是 volatile 键：翻转**即改即生效**（无需
重挂或重启 dsh；注意这个写入口影响全体 profile 的同一配置键）。opt-in 安装问题里
没有 agy 行，回答它不会碰 agy 或 codemode。打开后可在同一条开关里再选「关闭 agy」
关掉；也可在「停用开关」里勾选 agy 只把它从名册隐藏（`disabledAgents`，热生效、
不动任何文件；该名单只能手改，空选择不会清空）。向导打不开（无 ask
面板）时，`agyEnabled` 也可以在宿主 /settings 页的插件配置表单里改（volatile 键，
保存即生效，无需重启），或手改 `~/.dsh/profiles/<profile>/cordis.patch.yml` 里
registry 行的 `config:`，加 `agyEnabled: true`。

注意：用向导改配置会重写 registry 行的 `config:` 块，块内注释会丢；手写注释请写在
`config:` 行上方。

配置键（都挂在 registry 行的 `config:` 段，默认 `cordis.patch.yml` 的注释块里）：

| 键 | 默认 | 说明 |
| --- | --- | --- |
| `agyEnabled` | `false` | 实验性总开关（volatile）：`true` = 注册 ACP provider 并让「agy」进入 `use_agent` 名册。0.26.0 起翻转即改即生效，无需重挂/重启。 |
| `agyBackground` | `true` | `use_agent` 调 agy 省略 `background` 参数时的默认派发方式：`true` = 后台（握手后立即返回任务 id，结果走结算通知）；`false` = 前台（等结果，0.25.x 旧行为）。volatile。 |
| `agyThinking` | `''` | 默认思考档位：空串 = 不设置（用 agy 自己的档位）；可选 `low` / `medium` / `high` / `xhigh`。可被 `use_agent` 的按次 `agyThinking` 参数覆盖；校验语义与 `agyModel` 相同——失败必报错，不静默回落。volatile。 |
| `agyBackgroundTimeoutMs` | `3600000` | 后台任务总时限（毫秒，60 分钟），超时按失败结算并返回部分输出。只管后台；前台用 `agyTimeoutMs`。volatile。 |
| `agyModel` | `''` | agy 默认模型族（volatile，逐次调用读取）：空 = 用 agy 当前默认模型；例如 `claude-sonnet-5-5`。只接受 ACP `configOptions.model.options` 里的族名（不带 `-high`/`-low` 后缀），档位由 `agyThinking` 决定。可被 `use_agent` 的按次 `agyModel` 参数覆盖。 |
| `agyPermission` | `reject` | agy 发 ACP 权限请求时 registry 如何应答：`reject` = 不代替用户回答（实际权限由本机 agy 自身设置决定）；`allow` = 代为放行。volatile，逐次调用读取。 |
| `agyTimeoutMs` | `600000` | 前台任务总时限（毫秒，10 分钟），握手之后计时，超时返回部分输出。volatile。 |
| `agyHandshakeTimeoutMs` | `20000` | `initialize` + `session/new` 握手时限（毫秒）。volatile。 |
| `agyMaxConcurrent` | `1` | 单个 dsh 进程内并发 agy 运行上限；第二条立即 `ACP_BUSY`、不排队。volatile。 |
| `hideAgyEntry` | `false` | 只管本插件自己的面板面：`true` = web「子智能体」页隐藏「外部任务」tab（改配置即时生效、免刷新；与 `hidePresetsEntry` 都为 `true` 时整个侧栏入口不注册）。volatile。 |

**按次选模型。** 0.25.0 起 `use_agent` 支持可选 `agyModel` 参数，只对内置 agy 成员生效，按次覆盖配置键：

```
use_agent({ agent: "agy", prompt: "审查这段 diff", agyModel: "claude-sonnet-5-5" })
```

不给这个参数就用配置键 `agyModel`（空则用 agy 默认）。取值是**模型族**（如
`gemini-4-neon` / `claude-sonnet-5-5` / `gemini-pro-orchestrator-neon`），不带
`-high`/`-low` 档位后缀；思考档位由 `agyThinking` 决定（见下）。registry 在
`session/new` 后先拿 `configOptions.model.options` 校验族名，再发 ACP
`session/set_config_option {configId:'model'}`；族名不在列表、RPC 报错或返回的
`currentValue` 不一致都会直接拒绝并列出可用族（不会静默回落到默认模型）。
给其它 agent 传 `agyModel` 会报 `agyModel only applies to the built-in agy
member`。配置键是 volatile 的，改配置无需重启；按次参数随每次调用读取。

**按次选档位。** 0.26.0 起 `use_agent` 同样支持可选 `agyThinking` 参数，只对内置
agy 成员生效（传给其它 agent 报 `agyThinking only applies to the built-in agy
member`），按次覆盖配置键：

```
use_agent({ agent: "agy", prompt: "深入审查这段 diff", agyThinking: "high" })
```

取值 `low` / `medium` / `high` / `xhigh`，经 ACP `session/set_config_option
{configId:'thought_level'}` 下发；校验语义与 `agyModel` 相同（列表不含该值时本地
拒绝；列表为空则照发 RPC 由远端裁决；RPC 失败或 `currentValue` 不一致都报错，
不静默回落）。不传就用配置键 `agyThinking`（空串则完全不设置，用 agy 默认）。

**结果头（六段，对外契约）。** 每次 agy 结算——成功、失败、超时、中止——输出
首个文本块的首行是结果头：

```
[agy · <模型族> · <耗时>s · <档位|default> · <tokens> tokens · <工具调用数> tool calls]
```

档位段写 agy 确认的生效值（未设置写 `default`）；tokens / 工具调用数取不到时该段
显示「—」（工具调用数只数 `tool_call` 事件，不受 50 条留痕上限影响）。0.25.x 的
旧三段头（`[agy · <模型族> · <秒数>s]`）仍可解析，缺省段显示「—」。纯结果头不算
部分输出。结果头语法发出即冻结，只追加不改动。

**默认后台派发（0.26.0 破坏性变更，升级必读）。** `use_agent` 调 agy 时省略
`background` 参数不再等待结果：握手完成后（至多 `agyHandshakeTimeoutMs`，默认
20 秒）立即返回 `{kind:'agent-start', subagentId, …}` 任务 id，任务在后台继续跑。
要保留旧行为（前台等结果），按次传 `background:false`，或配置
`agyBackground:false`。`resume` / `fresh` 不论取值仍报 `ACP_FOREGROUND_ONLY`。

**结果与停止。** 后台任务期间：

- **不能追问**：`ask_agent` / `send_message` 对外部任务 id 不适用——命中外部
  运行会明确报错并提示等结算通知。结果只由结算通知送回。
- **停止**：web 在「子智能体」页的「外部任务」tab 点停止按钮；其他 face（ACP、
  SDK、headless、goal）没有面板，只能等结算或超时。
- **Esc / 主回合取消不会中止后台 agy**：取消只作用于主 agent 的回合，agy 继续
  跑并消耗额度；结算到达时若父会话空闲，会被自动唤醒开新回合。
- **同目录并发编辑**：主 agent 正在该目录干活时，不要再派 agy 改同一目录
  （两个写入者互踩，且 `agyPermission: allow` 下是长时间无人监督执行）。
- **并发槽位**：后台 agy 从握手前就占一个宿主并发槽位，直到结算才释放
  （宿主默认上限 8）。

**限制（如实写，不是 TODO / 缺陷）。**

- **不支持续跑**：`resume` / `fresh` 报 `ACP_FOREGROUND_ONLY`；失败后重新派活，
  不续跑。
- **并发 1**：同一 dsh 进程里同时只跑一条 agy；第二条立刻 `ACP_BUSY`、不排队，
  请逐条派。
- **前台调用等 agy 进程退出才出结果**：任务耗时 + 退出宽限最多约 9 秒；首次调用
  约 20–30 秒（冷启动约 20 秒）。后台调用握手后立即返回 id。
- **非 web face 会被在途任务拖住**：ACP / SDK / headless / goal 驱动要等所有
  外部运行结束才收尾，最坏被一个后台任务阻塞 60 分钟
  （`agyBackgroundTimeoutMs`，外层超时可能先到）。这些 face 建议显式
  `background:false` 或调小 `agyBackgroundTimeoutMs`。
- **面板行有「状态未知」**：两种情形——父会话已关闭（结算无法送达），或结算
  记录滑出最近 200 条消息的窗口。这两种状态的行没有停止按钮。
- **依赖本机已安装并登录的 `agy`**：未装 / 未登录则名册不出现「agy」，或调用报
  `ACP_AUTH_REQUIRED` 诊断。
- **平台**：macOS / Linux；Windows 未验证。

**接入方式（官方 ACP，未修改的 agy）。** registry spawn 的命令写死为 `agy acp`
（`src/builtin-agy.ts` 的 `BUILTIN_AGY_COMMAND`，不从配置读取），随后用自带的
NDJSON JSON-RPC 客户端（`src/acp/ndjson.ts`）在子进程 stdio 上开 ACP 会话；不包装
`agy -p` 的 print 输出。OAuth 凭证始终留在本机 agy 进程里，registry 不读取、不转发；
dsh 只发一条自包含 prompt，agent loop 由 agy 自己跑完。并发上限 `agyMaxConcurrent`
默认 1，第二条直接 `ACP_BUSY`，不做多账号池化。

对照 Google Antigravity 条款第 6 条（2026-12-01 修订）的事实位置：

| 条款允许 | 我们的做法 |
| --- | --- |
| 未修改的 harness 经 ACP 被第三方界面包装 | 进程就是官方 `agy acp`，registry 只扮演 ACP 客户端 |
| 被别的 harness 当工具或子代理调用 | agy 是 dsh `use_agent` 名册里的一个子代理 |
| CLI headless 模式 | 经子进程 stdio 驱动，不启交互式 TUI |

| 条款禁止 | 我们不做 |
| --- | --- |
| 把 OAuth token / credentials 拿到官方运行时之外用 | 凭证只在本机 agy 内，registry 不读不转发 |
| 修改或绕过 runtime | 不打补丁、不注入环境变量绕过登录 |
| 当裸模型代理供外部 agent loop 使用 | prompt 由 agy 自己的 agent loop 消费，不把 agy 当 completion 端点 |
| 共享、池化或转售额度 | 并发 1，跑在操作者自己的账号上 |

条款原文 <https://antigravity.google/terms>；修订说明见
[InfoWorld](https://www.infoworld.com/article/4255695/google-limits-antigravity-bans-to-the-coding-tool-spells-out-banned-agent-setups.html)、
[9to5Google](https://9to5google.com/2026/11/30/google-antigravity-terms-account-bans/)。

**安全。** agy 的实际权限由**本机 agy 自身设置**决定（本机可能是 `always-proceed`，
此时 agy 根本不发权限请求，照样放行）。registry 只负责转发 ACP 权限请求并按
`agyPermission` 应答，**不限制 agy 能做什么**——派它进某个目录，就等于它在那个
目录读写文件、执行命令，该目录的 hooks 会运行；只做审查的场景也按高风险对待。

## 内置技能

插件随包注册一个名为 `dsh-subagent-registry-config` 的技能（bundled skill）。对话涉及自定义
子代理、agent `.md` 编写、子代理续跑或本插件配置时，dsh 会自动加载这份使用与配置指南，
主模型可以据此用 `ask_user_question` 代写 agent 文件、调整插件配置，无需翻 README。
技能与插件同版本发布，随 npm 包携带（`skills/dsh-subagent-registry-config/SKILL.md`，
另有英文版 `SKILL.en.md`、俄文版 `SKILL.ru.md` 与西班牙文版 `SKILL.es.md`，由 `language` 键选择，见上表）。

## 安装

**只支持 DSH `0.2.2-rc.5`**（schemastery `3.19.x`；peer 范围 `>=0.2.2-rc.5 <0.2.3-0`）。更早的 RC 与 alpha 线不支持，也不提供跨版本迁移。宿主须挂载会话持久化及 `sessionQuery` 服务。

方式 A — 把本地 checkout 挂进 dsh profile：

```sh
dsh plugin --profile tui add ~/github/dsh-subagent-registry
```

方式 B — npm 依赖：`npm i @aiwayds/dsh-subagent-registry`，然后在 profile
配置里以稳定 id `dsh-subagent-registry` 加载，或通过 bundle patch 挂载
（挂法见本仓 `cordis.patch.yml`）。

### 更新

exact pin 下裸 `update` 不越范围，是 no-op。升级到指定版本：

```sh
dsh plugin --profile <name> add @aiwayds/dsh-subagent-registry@<version>
```

**Desktop GUI 更新卡在「停止并移除 <旧版本>」，报
`ERR_PNPM_RESOLUTION_POLICY_VIOLATIONS_UNHANDLED`？**
这是 pnpm 11 的 `minimumReleaseAge` 供应链策略在更新流程的**移除 / 重新解析**
步骤产生了违规，而 DSH Desktop 的这条调用路径尚未处理它。**profile 不会被
弄坏**——安装回滚，仍停在旧版本。自救（任选其一）：

1. **重启 DSH，在 GUI 里重新点更新**（实测有效）：重试时 pnpm 会自动把该版本
   追加到 profile `pnpm-workspace.yaml` 的 `minimumReleaseAgeExclude` 并完成安装。
2. 终端跑上面那条 `add` 命令，效果相同（pnpm 自动写排除项）。

提示：在 `pnpm-workspace.yaml` 里设 `minimumReleaseAgeStrict: true` 可让 pnpm
改为逐次询问而不是自动放行。

## 卸载

```sh
dsh plugin --profile <name> remove @aiwayds/dsh-subagent-registry
```

宿主会把插件从 profile 里摘除；重启 dsh 后 `use_agent` / `ask_agent` 工具
消失。**`~/.dsh/agents/` 里的 agent 文件会保留**——它们归你所有，不会被
重新植入或覆盖。没有本插件时 dsh-tui-pi 会优雅降级（只是失去自定义 agent
派发能力）。

## 开发

```sh
npm run check    # tsc --noEmit
npm run build    # tsc -> lib/
npm test         # 单元回归及临时目录中的真实 npm 安装检查（无 LLM）
npm run test:host # 当前 SDK 的真实服务/持久化/manager/spawn；脚本化模型，无网络
npm run test:hosts # 同一编译插件加载 0.2.2-rc.5 发布闭包，并核实版本
npm run probe:npm # 真实 npm 消费者安装探针：默认 peer 解析，需联网（CI 的 npm-install-probe job 同款）
```

从插件目录初始化隔离 SDK（已有环境无需重复安装）：

```sh
npm install --prefix ../../.tmp/dsh-type-closure-022rc5 --ignore-scripts @deepseek-ai/dsh@0.2.2-rc.5 @deepseek-ai/dsh-session-query@0.2.2-rc.5
```

可用 `DSH_TEST_022RC5_CLOSURE_DIR` 指向其他隔离环境的 `node_modules`；测试只将模型脚本化，服务与持久化使用 `0.2.2-rc.5` 的真实实现。

### `@deepseek-ai/*` 依赖契约（为什么是 optional peer）

本仓对 `@deepseek-ai/*`（`cordis`、`dsh-subagent`、`dsh-llm`、`schemastery` 等）
在发布包中声明 **optional peerDependencies**（`>=0.2.2-rc.5 <0.2.3-0`；
`schemastery` 为 `~3.19.0`）。这是有意的两层分工：

- **发布语义（给消费者）**：声明表达「使用宿主自带的同名包，版本范围
  `>=0.2.2-rc.5 <0.2.3-0`」。optional peer 不会被 pnpm / npm 自动安装，因此不会在
  profile 的 `node_modules` 里生成第二份拷贝去遮蔽（shadow）宿主 bundled 的
  闭包。会出事的是硬 dependency 精确钉旧 rc 版——那会把受支持的 `0.2.2-rc.5` 宿主
  弄到无法 boot（已知社区事故模式）。
- **开发 typecheck（给本仓）**：devDependencies 钉住 `0.2.2-rc.5` 闭包，`scripts/link-dsh-closure.mjs`
  （根项目 `prepare` 安装钩子，也可手动 `npm run link-closure`）把 `node_modules/@deepseek-ai/*` 软链到 `DSH_CLOSURE_DIR` 指定或全局 dsh 安装的闭包，
  保证类型图里只有一份 `@deepseek-ai/cordis`——出现第二份会打断 cordis 的
  `declare module` 类型增强（`Property 'settings' does not exist on type
  'Context'`）。

维护守则：这些包永远保持 optional peer 形态——不要移回 dependencies /
devDependencies，也不要去掉 `optional: true`（非 optional peer 在
`auto-install-peers` 开启的 pnpm 下会被自动安装，第二副本问题即复发）；同样不要新增任何硬 dependencies——钉死的第二份拷贝会以同样方式遮蔽宿主闭包。

## Integration tests

`e2e/podman-install/` installs the **published** tarballs of this plugin, dsh-dcp, dsh-cron, dsh-llm-proxy, and dsh-profile-switch inside a container with a real dsh CLI, using a real npm client with dependency lifecycle scripts on — the exact intersection that let the packaged-`postinstall` breakage (#2) ship unnoticed. It asserts the install exits clean, the closure linker stands down in the consumer tree, the real host composes and boots each profile, and dcp's schema default + explicit-empty semantics survive the real config layer.

- Local (macOS, podman machine up): `e2e/podman-install/run.sh`
- The same assertions run bare on Linux (no podman needed) via the weekly scheduled `e2e install` workflow; `bash e2e/podman-install/entry.sh` works on any node 22+ machine with the global dsh CLI.

## License

Apache-2.0
