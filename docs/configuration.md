# 配置与参考（dsh-subagent-registry）

本插件的技术参考：entry config 全键、agent 文件 frontmatter 全键、行内开关与轮次上限的执行边界、/registry-config 命令、ptc 与 agy 两个可选能力、Web 面板与状态条行为、安装/更新/卸载。事实与远端 `main` 分支源码核对（2026-12-22）。

> 本文档是 README 的技术细节拆分。agent 文件格式的逐字段参考另见 [AGENT-FORMAT.md](./AGENT-FORMAT.md)（英文）。English version: [configuration.en.md](./configuration.en.md)。

## 版本与宿主要求

- peer 范围 `>=0.3.0-rc.1 <0.4.0`（`package.json`）；CI 与 e2e 以 `0.3.0-rc.1` 发布闭包实测（`.github/workflows/ci.yml`、`e2e-install.yml` 的 `SUPPORTED` 常量）。
- Node engines：`^24.22.3 || >=26.13.1`。
- `@deepseek-ai/*` 一律 optional peer：不自动安装、不生成第二份拷贝遮蔽宿主闭包；不要改成硬依赖（已知社区事故模式：钉死旧 rc 的硬依赖会让宿主无法 boot）。

## 安装 / 更新 / 卸载

安装（任选其一）：

```sh
# npm 包（web / desktop / tui 任选 profile）
dsh plugin --profile web add @aiwayds/dsh-subagent-registry

# 或挂本地 checkout
dsh plugin --profile tui add <本地路径>

# 或按 npm 依赖安装后，在 profile 配置里以稳定 id dsh-subagent-registry 加载，
# 或通过 bundle patch 挂载（挂法见本仓 cordis.patch.yml）
npm i @aiwayds/dsh-subagent-registry
```

装完重启 dsh。exact pin 下裸 `update` 不越范围，是 no-op；升级到指定版本：

```sh
dsh plugin --profile <name> add @aiwayds/dsh-subagent-registry@<version>
```

卸载：

```sh
dsh plugin --profile <name> remove @aiwayds/dsh-subagent-registry
```

重启 dsh 后 `use_agent` / `ask_agent` 工具消失。**`~/.dsh/agents/` 里的 agent 文件保留**——归你所有，不会被重新植入或覆盖；没有本插件时 dsh-tui-pi 优雅降级（只失去自定义 agent 派发能力）。

**Desktop 更新卡在「停止并移除 <旧版本>」，报 `ERR_PNPM_RESOLUTION_POLICY_VIOLATIONS_UNHANDLED`？** 这是 pnpm 11 的 `minimumReleaseAge` 供应链策略在更新流程的移除/重新解析步骤产生违规，DSH Desktop 的这条调用路径尚未处理它。profile 不会坏——安装回滚，仍停在旧版本。自救（任选其一）：

1. 重启 DSH 后在 GUI 里重新点更新（实测有效）：重试时 pnpm 自动把该版本追加到 profile `pnpm-workspace.yaml` 的 `minimumReleaseAgeExclude` 并完成安装。
2. 终端跑上面那条 `add` 命令，效果相同。

在 `pnpm-workspace.yaml` 里设 `minimumReleaseAgeStrict: true` 可让 pnpm 改为逐次询问。

## Entry config 全键表

配置挂在加载本插件的 patch 挂载块上（cordis.patch.yml 的 `config:` 段），与 `src/index.ts` 的 `Config` schema 逐键一致。标 **volatile** 的键写热生效、免重启。

| 键 | 默认 | volatile | 说明 |
| --- | --- | --- | --- |
| `agentsDir` | `~/.dsh/agents` | 否 | agent 文件目录；默认字面量按 `$DSH_HOME` 解析，自定义值展开 `~` 后原样使用 |
| `provider` | `spawn` | 否 | 子代理 provider（复用 dsh-base 的 spawn） |
| `toolName` | `use_agent` | 否 | 派发工具名 |
| `askToolName` | `ask_agent` | 否 | 追问工具名 |
| `leafDenyTools` | `[]` | 否 | 子代理禁用工具表（所有子代理都是叶子）；空 = 静态默认再与宿主已注册工具取交集 |
| `resume` | `auto` | 否 | 续跑档位：`auto` / `opt-in` / `off` |
| `language` | `zh` | 否 | 界面语言：`zh` / `en` / `ru` / `es`。作用于 web 管理面板文案、内置技能正文与模型路由描述、首次播种的预置 agent 模板；改后重启 dsh 生效，已存在的 agent 文件不会被改写 |
| `disabledAgents` | `[]` | 是 | 名册开关：名单里的 agent 从 `use_agent`/`ask_agent` 名册隐藏、按名调用被拒；只过滤名册，永不改 agent 文件。/registry-config 可代写 |
| `agentSwitches` | `{}` | 是 | 行内开关存储：按 agent 名保存 `model`/`thinking`/`dispatch`/`resume`/`maxRounds` 五项；缺省字段 = 跟随 |
| `roundCapGrace` | `7` | 是 | 轮次上限的收尾宽限轮数：到上限先提醒一次，再宽限这么多轮，之后强停并交回带标记的部分输出；`0` = 只提醒、永不强停 |
| `hidePresetsEntry` | `false` | 是 | 隐藏侧栏「子智能体」tab（宿主自带入口不受影响）；与 `hideAgyEntry` 都为 true 时侧栏入口不注册。实时生效 |
| `widgetMaxRows` | `3` | 是 | 对话内状态条最多显示几个子代理（1–10），超出折叠成 `+N` |
| `ptcEnabled` | `false` | 否 | codemode（PTC）工具注册门控：true 要等插件下次挂载（重启 dsh）生效。Experimental，默认关闭 |
| `jevEnabled` | `false` | 是 | jev 判定后端开关；false = 零 jev 调用 |
| `jevBackend` | `zen` | 是 | jev 后端：`zen` / `native` / `openrouter` |
| `jevModel` | `''` | 是 | jev 模型；空 = 后端默认 |
| `jevTimeoutMs` | `3000` | 是 | jev 调用时限（毫秒，>=1） |
| `jevSecretFile` | `''` | 是 | jev 凭证文件路径 |
| `storageDir` | `''` | 是 | ptc 存储目录；空 = `<dsh home>/storages/ptc-subagent` |
| `agyEnabled` | `false` | 是 | 实验性 agy 成员总开关：true 注册 ACP provider，「agy」进入 `use_agent` 名册。0.26.0 起翻转即改即生效（该写入口影响全体 profile 的同一键） |
| `agyBackground` | `true` | 是 | `use_agent` 调 agy 省略 `background` 参数时的默认派发方式：true = 后台（握手后立即返回任务 id）；false = 前台（0.25.x 旧行为） |
| `agyThinking` | `''` | 是 | agy 默认思考档位：空 = 不设置（agy 自己的档位）；可选 `low`/`medium`/`high`/`xhigh`。可被按次 `agyThinking` 覆盖；校验失败必报错，不静默回落 |
| `agyBackgroundTimeoutMs` | `3600000` | 是 | 后台任务总时限（毫秒，60 分钟），超时按失败结算并返回部分输出。只管后台；前台用 `agyTimeoutMs` |
| `agyModel` | `''` | 是 | agy 默认模型族（如 `claude-sonnet-5-5`）；空 = agy 当前默认。只接受 ACP `configOptions.model.options` 里的族名（不带 `-high`/`-low` 后缀）。可被按次 `agyModel` 覆盖 |
| `agyPermission` | `reject` | 是 | agy 发 ACP 权限请求时如何应答：`reject` = 不代替用户回答（实际权限由本机 agy 自身设置决定）；`allow` = 代为放行 |
| `agyTimeoutMs` | `600000` | 是 | 前台任务总时限（毫秒，10 分钟），握手之后计时 |
| `agyHandshakeTimeoutMs` | `20000` | 是 | `initialize` + `session/new` 握手时限（毫秒） |
| `agyMaxConcurrent` | `1` | 是 | 单个 dsh 进程内并发 agy 运行上限；第二条立即 `ACP_BUSY`、不排队 |
| `hideAgyEntry` | `false` | 是 | `true` = web「子智能体」页隐藏「外部任务」tab（即时生效、免刷新） |

共 29 键；除 `agentsDir`/`provider`/`toolName`/`askToolName`/`leafDenyTools`/`resume`/`language`/`ptcEnabled` 八键外全部 volatile。

**宿主并发键**：并发数由官方 dsh-subagent 托管（官方 ActivationManager 统一调度），本插件不自管并发计数与排队。`maxActiveSubagents`（同时活跃子代理上限，默认 `8`）是宿主 volatile 字段——在 profile patch 里写 `subagent: { maxActiveSubagents: N }`，或运行时 `settings.update('subagent', …)`。`maxDepth`（宿主键）与 `deep`（frontmatter）均已弃用、运行时忽略；不支持嵌套委派。

## Agent 文件 frontmatter 全键

文件放 `<agentsDir>/<name>.md`；`name` 必填且必须与文件名（去 `.md`）一致，否则文件记为损坏并保留诊断。未知字段静默忽略。

| 键 | 说明 |
| --- | --- |
| `name` | 必填。必须与文件名一致 |
| `description` | 一行简介，显示在 `use_agent` 名册里 |
| `display_name` | 可选显示名，显示在 `name` 之前；改名前确认历史按名续跑/追问的影响 |
| `model` | `provider/model` 完整路由；缺省继承。只给 provider 名视为「跟随」 |
| `thinking` | 思考档位白名单：`off` / `low` / `medium` / `high` / `xhigh` / `max`；缺省继承。合成出的档位不被生效模型支持时自动去掉并前置说明 |
| `background` | 严格 `true`/`false`；`true` = 默认后台派发 |
| `maxRounds` | 正整数，per-agent 轮数上限；web profile 由本插件轮次梯执行，TUI 走宿主硬停梯 |
| `deep` | **已弃用，仅为兼容保留、运行时忽略**。所有子代理都是叶子，不能再开子代理；不要配置它做嵌套编排 |

定义示例见 README「更多细节」。逐字段校验与失败行为、thinking 语义、续跑机制、后台派发、已知边界的完整参考见 [AGENT-FORMAT.md](./AGENT-FORMAT.md)（英文）。

### 三个预置 agent（三件套种子）+ 两个 opt-in

首次启动时植入 `~/.dsh/agents/`（仅当目录里还没有可解析的 agent；已有文件永不覆盖，删除的默认项不再复活）。模板按 `language` 键选语言（`templates/agents/<语言>/`），语言只在首次播种时固定。实测模板 frontmatter（zh 与 en 模板一致）：

| Agent | 模板 `model` | 模板 `thinking` | 一句话 |
| ----- | --- | --- | ------ |
| **workhorse**（牛马狗） | `volc-ark-plan/deepseek-v4-flash` | `high` | 干活的主力：写代码、调查、测试、部署；受 gate 保护禁止危险操作与 $HOME 外写入 |
| **oldfox**（老法师） | `volc-ark-plan/glm-5.3` | `high` | 顾问不干活：分析、trouble shooting、review 挑刺，只把关不动手 |
| **rubber-duck**（小黄鸭） | `digitalvolvo/kimi-k2.7-code` | `max` | 多模态视觉 agent：看截图/图表/手写字，画 plotext/mermaid/matplotlib 图 |

两个 **opt-in agent**（默认不装，Experimental）：`ptc-subagent`（批量判定专员，联动 codemode 工具链）与 `minimal-subagent`（极简终端执行器，叶子）。仅经 `/registry-config` 显式勾选（或手工拷贝包内 `templates/opt-in-agents/<语言>/<名字>.md` 并写配置键）后启用；已有文件不覆盖，取消勾选不删除。种子只撒三件套，opt-in 永不自动安装。

## 行内开关（Agent switches）

「子智能体」页每张 agent 卡片一行行内开关，写入即改即生效（后续派发读活值，不需要重启）：启用、模型、思考档位、运行方式、断点续跑、轮次上限六项。值存在本 profile 的 `agentSwitches` 键（volatile），**永不改写 agent 文件**；未指定的开关显示「跟随 · <当前生效值>」。经本页删除 agent 时会剪除它的开关条目，同名重建不恢复旧值。

- **启用**：名册开关（写 `disabledAgents`）——关掉的 agent 从名册隐藏、按名调用被拒。二值开关，没有「跟随」。
- **模型**：完整 `provider/model`；只给 provider 名按「跟随」处理。
- **思考档位**：与 frontmatter 同一白名单（`off`–`max`，含 `xhigh`）；合成档位不被模型支持时自动去掉并前置说明。
- **运行方式**：`foreground` / `background`；调用参数 `background` 仍然优先。
- **断点续跑**：开 = `auto`、关 = `off`；显式 `resume: true` 仍可续跑被轮次强停的任务。后台派发本来就干净启动，该开关不参与。
- **轮次上限**：正整数，替代文件里的 `maxRounds`；「跟随」= 不限（或文件的 `maxRounds`）。

**优先级**（高到低）：调用参数 > 行内开关 > 模型 profile > agent 文件 > 部署默认（`test/agent-switches.test.mjs` 逐层断言）。

## 轮次上限的执行边界

归属设计见 [ADR 0002](./adr/0002-round-cap-enforcement-ownership.md)。

- **轮次梯只在本插件的 web profile 执行。** 只有本插件从 web profile 派出、调用方不是 TUI 会话的 child 才登记到轮次台账：到上限注入一次收尾提醒，再给 `roundCapGrace`（默认 7；`0` = 只提醒、永不强停）轮宽限，宽限用完强停，交回带「到轮次上限被截断」标记的部分输出（后台运行经宿主结算通知投回父会话）。预算按每次激活计：续跑与 `ask_agent` 跟进各自重新登记、拿新预算。
- **TUI 不受本插件轮次梯影响**（走宿主 tui-pi 硬停梯）；归属门控保证两套梯不重复执行。同进程同 profile 下，模型/档位/运行方式/续跑/轮次上限五项开关值仍作用于本插件派发，轮次梯另按归属判断。
- **agy（外部任务）不适用轮次上限**：agy 行的运行方式与轮次上限是固定项；后台任务只受 `agyBackgroundTimeoutMs`（默认 60 分钟）约束，前台受 `agyTimeoutMs` 约束。
- **已知限制：非插件路径唤醒的 child 不设上限**（宿主 `send_message`、冷恢复等不经过本插件登记点）；台账只在内存，插件重挂后在途 child 也不再受限（有意不取消用户正在跑的 child）。
- 其余边界：child 卡在单个长工具调用上时轮数不再增长、永不到期（墙钟超时是另一特性）；被强停的运行不再自动续跑，显式 `resume: true` 仍可续跑并拿新预算；开关只能替代生效值、不能清除 agent 文件配置；「启用」是二值；界面显示的「生效值」是按服务进程工作目录计算的列表时刻快照。

## Web 面板：子智能体与外部任务（单入口双 tab）

- 侧栏单一入口「子智能体」：tab1 = 预置 agent 列表（行内开关），tab2 = agy 外部任务面板；原独立 agy 侧栏入口移除（pin 过它的会丢 pin）。`hideAgyEntry` / `hidePresetsEntry` 改配置即时增减对应 tab、免刷新；两个都藏时侧栏入口不注册（决策见 [ADR 0001](./adr/0001-external-tasks-default-background.md)）。
- 「设置 → 插件 → 子智能体面板」tab 两个开关与配置键严格同源双向映射：手改键则开关跟随，拨开关则写回同一个键；无本地缓存。
- **预设管理**：页面读取实际 `agentsDir`，支持新增、复制、编辑、原文修复、删除；错误文件保留诊断，不因刷新空目录而补文件；内部名称创建后固定；显示名变更前确认历史按名续跑/追问的影响。保存/删除/刷新后模型请求的名册即时更新，运行中的调用保持原 persona；手工改文件后重开页面或刷新同步。保存保留未知字段、注释与未编辑正文，不能安全局部更新时转原文编辑；取消确认或保存失败保留草稿；切走再回来草稿仍在，重启或卸载不保证恢复；目录可能被多 profile 共享，删除需确认影响。客户端包需重新构建安装，已有进程需重启加载新入口；加载后预设 CRUD 不需要重启。
- **外部任务 tab**：每行显示状态徽标（靠文字不只靠颜色）、创建时间与耗时、指标格（tokens、工具调用数、模型、档位；运行中显示「—」）；已结束的行（已完成/失败/已取消）原地展开看结算正文（失败与已取消行按钮文案「查看详情」），不发二次请求。数据来自结算消息里的结果头与控制器内存缓存，插件不落盘、不建自己的运行表；刷新页面缓存重置，窗口外的行显示「未知」。

## 对话内的子代理状态条

输入框上方的紧凑状态条（与 Todo 面板同区、其下方）：只列当前会话的直接子代理，一行一个——名称、角色标签、实际模型与档位、右侧状态与耗时（运行中每秒走）与整段运行的轮/步数；`external`（agy）行内保留结算摘要。各字段独立截断，窄窗口先让角色标签让位。

- 数据来自子会话的非激活投影读取（`session.projections`，不打开对话）：运行中按 4 秒节流刷新，停止后再补读一次冻结最终数字。
- 状态只有三种：**运行中 / 已结束 / 未知**。证据不足（`running=false` 或 `lastTurnCompleted` 都不算结算）显示「未知」，不谎报「已结束」。
- 运行中常驻；已结束与「未知」在最后一次证据后 **5 秒**消失，全部消失后状态条不占空间。最多 **3** 张卡（`widgetMaxRows` 可配 1–10），运行中优先、其余按新鲜度，溢出 `+N`。agy 行额外判据：宿主确认本会话无在跑 agy 任务（`agyActiveRuns` 计数为 0）但结算通知不在读取窗口时，以「未知」收场。
- 点本地子代理卡打开子会话 transcript；`external` 卡跳「外部任务」tab；宿主缺导航或 tab 被藏时卡片禁用并说明原因。两个 tab 都隐藏时状态条不再注册。

## /registry-config 命令

会话输入 `/registry-config` 打开管理向导（ask_user_question 两道多选题；agy 有接线时另加一道「开启 agy / 关闭 agy」单选）：

1. **停用开关**：勾选要停用的 agent（勾选集合 = 新的 `disabledAgents`；留空 = 不改动，不能用来清空名单；已停用的名字要保持勾选才继续停用，选项描述标注当前状态）。作用域覆盖名册全部 agent，**永不碰任何 md 文件**。
2. **opt-in 安装**：勾选 `ptc-subagent` / `minimal-subagent` 安装（Experimental）。拷模板、已有不覆盖、取消勾选不删除；选 ptc 联动 `ptcEnabled: true` + 拷 md；本题另有勾选但未勾 ptc 时联动反向（写 false + 把 ptc-subagent 停用进 `disabledAgents`，已拷 md 保留）。

注意：**一题不选（空选择）不算回答**——不清空停用名单、不关闭 codemode / agy；要清空名单或关掉 codemode 只能手改配置键。

生效时机：`disabledAgents` volatile，命令收尾自动刷新名册、立即生效；`ptcEnabled` 变更要等插件下次挂载（重启 dsh）。无头部署没有 ask 面板（ask 报 NO_PROVIDER）时，命令降级为错误文案，指引用手改配置键（`disabledAgents` / `ptcEnabled` + 手工拷 `templates/opt-in-agents/<语言>/<名字>.md`）。向导改配置会重写 registry 行的 `config:` 块，块内注释会丢；手写注释写在 `config:` 行上方。

## ptc 能力（opt-in：codemode 工具）

> ⚠️ **Experimental，默认关闭**：`ptcEnabled: false`（默认）不注册任何工具；`jevEnabled: false` 零 jev 调用。

0.18.0 起并入原 `@aiwayds/dsh-ptc-subagent` 全部代码：`codemode` 工具是插件自有的 PTC runner——异步 TypeScript 程序体跑在公开 `ctx.ptcRuntime` seam 上，带一对为批量工作造的绑定：

- **`jev`**（校准判定后端）：`classify` 一次往返判成批 choice/score/noul 问题，失败返回结构化 `{error}` 而绝不 reject；1:1 直通 `@aiwayds/dsh-jev-core`。
- **`store`**（会话级键值记忆）：挂在会话持久日志上——resume 后仍在、按 fork 隔离；配额 256KB/值、1MB/分支。

失败的 run 以宿主自身的 `CODE_RUN_FAILED` 合同返回（失败类别 + 捕获日志）；结果报告 `{value, logs, jevCalls, storeWrites}`。每次 jev 调用（含失败）在 `<dsh home>/storages/ptc-subagent/usage.jsonl` 落一行（只记元数据与 token 数，不记状态文本）。

bundle patch 只保留两条带守卫的 preset 行（`preset-native` / `preset-codemode`，在选择 `@deepseek-ai/dsh-web-app` 的 profile 上自动禁用）；两条服务行（`agent-preset-registry` / `subagent-model-selection-settings`）改为插件启动时在 include 树上运行时挂载、仅在没有同 id 条目时创建——已挂 agent-preset 层的 profile 无需手动去重（issue #9，见 [TROUBLESHOOTING-PRESET-ROWS.md](./TROUBLESHOOTING-PRESET-ROWS.md)）。从独立 ptc 仓升级：配置键同名同义（entry id 换成 `dsh-subagent-registry`），usage.jsonl 路径不变，历史记录直接延续。

## 实验性：经 agy 使用 Gemini 套餐（默认关闭）

> ⚠️ **Experimental**：本节行为仅在 `agyEnabled: true` 时生效；默认关闭时对现有用户零行为变化。

**它是什么。** `agy` = Antigravity CLI。开关打开后，registry 用自带 ACP 客户端直连本机 `agy acp`，走 **Google Gemini AI Pro 套餐额度**——不依赖 profile、不占 DeepSeek 额度，用量不进 dsh 用量统计。「agy」出现在 `use_agent` 名册，**不在 `ask_agent` 名册**（外部 agy 任务不能追问，结果由结算通知送回）。agy 以外部任务形式进入宿主目录：0.26.0 起默认后台派发，握手完成后立即返回任务 id，任务结束后父会话收到结算通知（含输出与结果头）。若本机 `~/.dsh/agents/agy.md` 存在，名册列出的是你这个普通 dsh 成员文件，而不是内置 agy。

**怎么开关。** 推荐 `/registry-config`：向导多问一条 agy 开关题（开启写 `agyEnabled: true`、关闭写 `false`、跳过不改动）。0.26.0 起 `agyEnabled` volatile，翻转即改即生效（无需重挂或重启；注意该写入口影响全体 profile 的同一键）。也可在宿主 /settings 页的插件配置表单改（volatile，保存即生效），或手改 profile `cordis.patch.yml` 里 registry 行的 `config:` 加 `agyEnabled: true`。

**按次选模型 / 档位。** `use_agent` 支持可选 `agyModel`（0.25.0 起）与 `agyThinking`（0.26.0 起）参数，只对内置 agy 成员生效（传给其它 agent 报错），按次覆盖配置键：

```
use_agent({ agent: "agy", prompt: "审查这段 diff", agyModel: "claude-sonnet-5-5" })
use_agent({ agent: "agy", prompt: "深入审查这段 diff", agyThinking: "high" })
```

`agyModel` 取值是模型族（如 `gemini-4-neon` / `claude-sonnet-5-5`），不带档位后缀；registry 在 `session/new` 后先拿 `configOptions.model.options` 校验族名再下发 ACP `session/set_config_option {configId:'model'}`。`agyThinking` 取值 `low`/`medium`/`high`/`xhigh`，经 `{configId:'thought_level'}` 下发。两者校验语义相同：族名/档位不在列表（列表非空时）、RPC 报错或 `currentValue` 不一致都直接拒绝并列出可用值，**不静默回落**。

**结果头（六段，对外契约）。** 每次 agy 结算——成功、失败、超时、中止——输出首个文本块的首行是结果头：

```
[agy · <模型族> · <耗时>s · <档位|default> · <tokens> tokens · <工具调用数> tool calls]
```

档位段写 agy 确认的生效值（未设置写 `default`）；tokens / 工具调用数取不到显示「—」（工具调用数只数 `tool_call` 事件，不受 50 条留痕上限影响）。0.25.x 旧三段头仍可解析，缺省段显示「—」。纯结果头不算部分输出。结果头语法发出即冻结，只追加不改动。

**默认后台派发（0.26.0 破坏性变更）。** `use_agent` 调 agy 省略 `background` 参数不再等待结果：握手完成后（至多 `agyHandshakeTimeoutMs`，默认 20 秒）立即返回 `{kind:'agent-start', subagentId, …}` 任务 id。要保留旧行为（前台等结果），按次传 `background:false` 或配置 `agyBackground:false`。`resume` / `fresh` 不论取值仍报 `ACP_FOREGROUND_ONLY`。

**结果与停止。** 后台任务期间：

- **不能追问**：`ask_agent` / `send_message` 对外部任务 id 不适用——命中外部运行明确报错并提示等结算通知。
- **停止**：web「子智能体」页「外部任务」tab 点停止按钮；其他 face（ACP、SDK、headless、goal）没有面板，只能等结算或超时。
- **Esc / 主回合取消不会中止后台 agy**：取消只作用于主 agent 的回合，agy 继续跑并消耗额度；结算到达时若父会话空闲会被自动唤醒开新回合。
- **同目录并发编辑**：主 agent 正在该目录干活时，不要再派 agy 改同一目录（两个写入者互踩，`agyPermission: allow` 下是长时间无人监督执行）。
- **并发槽位**：后台 agy 从握手前就占一个宿主并发槽位，直到结算才释放（宿主默认上限 8）。

**限制（如实写，不是 TODO / 缺陷）。**

- **不支持续跑**：`resume` / `fresh` 报 `ACP_FOREGROUND_ONLY`；失败后重新派活。
- **并发 1**：同时只跑一条 agy；第二条立刻 `ACP_BUSY`、不排队。
- **前台调用等 agy 进程退出才出结果**：任务耗时 + 退出宽限最多约 9 秒；首次调用约 20–30 秒（冷启动约 20 秒）。后台调用握手后立即返回 id。
- **非 web face 会被在途任务拖住**：ACP / SDK / headless / goal 驱动要等所有外部运行结束才收尾，最坏被一个后台任务阻塞 60 分钟（`agyBackgroundTimeoutMs`，外层超时可能先到）。这些 face 建议显式 `background:false` 或调小 `agyBackgroundTimeoutMs`。
- **面板行有「状态未知」**：父会话已关闭（结算无法送达），或结算记录滑出最近 200 条消息窗口。这两种状态的行没有停止按钮。
- **依赖本机已安装并登录的 `agy`**：未装 / 未登录则名册不出现「agy」，或调用报 `ACP_AUTH_REQUIRED` 诊断。
- **平台**：macOS / Linux；Windows 未验证。

**接入方式（官方 ACP，未修改的 agy）。** spawn 命令写死为 `agy acp`（`src/builtin-agy.ts` 的 `BUILTIN_AGY_COMMAND`，不从配置读取），随后用自带 NDJSON JSON-RPC 客户端（`src/acp/ndjson.ts`）在子进程 stdio 上开 ACP 会话；不包装 `agy -p` 的 print 输出。OAuth 凭证始终留在本机 agy 进程里，registry 不读取、不转发；dsh 只发一条自包含 prompt，agent loop 由 agy 自己跑完。并发上限默认 1，第二条直接 `ACP_BUSY`，不做多账号池化。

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

条款原文：<https://antigravity.google/terms>；修订报道：[InfoWorld](https://www.infoworld.com/article/4255695/google-limits-antigravity-bans-to-the-coding-tool-spells-out-banned-agent-setups.html)、[9to5Google](https://9to5google.com/2026/11/30/google-antigravity-terms-account-bans/)。

**安全。** agy 的实际权限由**本机 agy 自身设置**决定（本机可能是 `always-proceed`，此时 agy 根本不发权限请求，照样放行）。registry 只负责转发 ACP 权限请求并按 `agyPermission` 应答，**不限制 agy 能做什么**——派它进某个目录，就等于它在那个目录读写文件、执行命令，该目录的 hooks 会运行；只做审查的场景也按高风险对待。

## 内置技能

插件随包注册名为 `dsh-subagent-registry-config` 的技能（bundled skill）。对话涉及自定义子代理、agent `.md` 编写、续跑或本插件配置时自动加载，主模型可据此用 `ask_user_question` 代写 agent 文件、调整配置。技能与插件同版本发布，随 npm 包携带：`SKILL.md`（中文默认）、`SKILL.en.md`、`SKILL.ru.md`、`SKILL.es.md`，由 `language` 键选择。

## 顶层委派边界（0.3.0-rc.1 宿主线）

- **不支持嵌套委派**：子代理工具面移除 `subagent` / `subagent_fork` / `use_agent` 等一切启动工具；尝试再委派（含调用者身份无法验证时）被拒，稳定错误码 `DSH_REGISTRY_NESTED_DELEGATION_UNSUPPORTED`。
- **插件守卫只覆盖本插件的启动/恢复工具**：宿主原生 `subagent` / `subagent_fork` 的嵌套不在本插件控制范围，不承诺阻止。
- **非 agent 的 CLI/API 直调被拒**：`use_agent` / `ask_agent` 面向具备可验证顶层 agent 身份的调用者；CLI/TUI 会话中由顶层 agent 发起的调用不受影响（名册仍按次读取文件）。
- **无后代等待 / 汇总 / lineage 取消**：前台 `use_agent` 只返回该子代理自身的结果。
- **多步任务由主代理编排**：顺序执行或并行派多个顶层 subagent，不要把委派链下放给子代理。
- 已选接口失败后直接报错，不尝试另一接口重复派发；前台续跑用公开 `agents.resume`，不占 manager 并发槽、不能被 `interrupt_agent` 打断；续跑子代理不能用 stock `send_message` 联系父级；选中旧会话读取/恢复失败会报错，显式 `fresh: true` 才重新派发。
