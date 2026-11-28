# ADR 0002：web 轮次上限由本插件执行，按派发归属划分两个执行方

- 状态：Accepted（2026-11-28）
- 关联：线② 设计 v2 §3.3(a)/(b)、§5（取舍对比）、§6（风险 R1/R3）；仲裁 ARBITRATION-v2 A5（非插件路径唤醒不设上限，接受为已知限制）；线① docs/adr/0001（外部任务默认后台派发——agy 是外部 child，没有本地 dsh Session，不进本插件台账，也不受轮次上限约束）；docs/AGENT-FORMAT.md「Who enforces `maxRounds` (two executors)」
- 影响：web profile 下 per-agent `maxRounds`（agent 文件 frontmatter 与 `agentSwitches.maxRounds` 开关）的执行归属、`roundCapGrace` 收尾梯（默认 7，0 = 只提醒不强停）、被强停运行的续跑语义（语义变更，进 CHANGELOG）

## 背景

官方 subagent seam 没有轮数预算能力：per-agent `maxRounds` 此前只有宿主 TUI（tui-pi）的硬停梯一个执行方，而 TUI 只收养自己会话树下的 child。web profile 派出的 child 不归 TUI 管，agent 文件里写了 `maxRounds` 也无人执行。把执行搬到本插件侧之后出现归属问题：同一个 dsh 进程可能同时挂着 TUI 与 web 两个面，若不加门控，TUI 派出的 child 会被本插件重复执行（双重提醒、双重强停），而 web 派出的 child 依然漏执行。

## 决策

1. **web profile 的轮次上限由本插件执行**：内存台账（Round ledger）在派发前预登记每份预算（失败回滚），按 `session/event` 计数并对有条目的 child 低频轮询兜底、两路取大；到上限注入一次收尾提醒，`roundCapGrace` 轮宽限后用 `hook` cause 强停，部分输出带「到轮次上限被截断」标记交回调用方。预算按每次激活计：续跑与 `ask_agent` 跟进各自重新登记、拿新预算。
2. **归属三条件，同时成立才登记台账**（Enforcement owner）：child 是本插件派出、续跑或唤醒的；本实例挂了 web 面；调用方不是 TUI 作用域（`dshTuiSurface`）。设计依据是评审 R1 修正后的方向：门控防的是 **TUI 派出的 child 被本插件重复执行**——TUI 自己的硬停梯只管 TUI 会话树，本插件不去补它的缺口（v1「给 tui-pi 加归属检查」撤回）。
3. **R3 并入：被强停的运行排除出自动续跑**：`hook` cancel 落盘为持久化取消原因（用 `hook` 而非 TUI 的 `user`，正是为了把策略强停与用户中止区分开），轮次上限强停的运行不进自动续跑候选；显式 `resume: true` 仍可续跑，并按决策 1 拿新预算。这是语义变更。

## 被否备选

- **改 `readAgentMaxRounds` 导出，让 TUI 读到 web 开关值**：该导出的既有契约是只读 agent 文件，让 web 值流进去等于污染 TUI 侧的消费方，跨面耦合。
- **显式交接键（`roundCapEnforcer`）**：与归属检查等效，只多一个要理解的键；留作逃生口，不作主路径。
- **注入前扫描 child 日志去重**：有竞态，且只能去重提醒、不能去重强停——重复强停正是要防的伤害本身。

## 后果

- **台账只在内存**：插件重挂后，在途 child 不再受限；有意不在重挂/卸载时取消用户正在跑的 child（取消比失去上限伤害更大）。
- **长工具永不到期**：child 卡在单个长工具调用上时轮数不再增长，梯不会触发（与 TUI 相同；墙钟超时是另一个特性，本决策不加入）。
- **共享进程边界**：同进程同 profile 下，模型/档位/运行方式/续跑/轮次上限五项开关同样作用于 TUI 派发（行为变更，写进 README 与 CHANGELOG）；轮次上限因归属门控不会双执行。
- **`dshTuiSurface` 无版本约定**：归属检查依赖的 TUI 作用域标记是跨仓字符串键，宿主改动需同步跟进。
- **非插件路径唤醒不设上限**：经宿主 `send_message`、冷恢复等路径唤醒的 child 不进台账、无轮次上限（A5 接受为已知限制）。
