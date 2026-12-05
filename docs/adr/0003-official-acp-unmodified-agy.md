# ADR 0003：内置 agy 只经未修改的官方 `agy acp` 以 ACP 接入

- 状态：Accepted（2026-12-05）
- 关联：docs/adr/0001（agy 以外部 child 形式进入宿主目录，本 ADR 说明它怎么被接上）；`src/builtin-agy.ts`（`BUILTIN_AGY_COMMAND`）、`src/acp/run.ts`（默认 argv 与握手）、`src/acp/ndjson.ts`（NDJSON JSON-RPC 传输）；Google Antigravity 条款第 6 条（2026-12-01 修订）
- 影响：内置 agy 成员的进程启动方式与凭证边界；`agyMaxConcurrent` 的并发语义；README（zh/en）与打包技能（zh/en/ru/es）的「接入方式」表述

## 背景

`agy` 是 Google Antigravity CLI。它在别的 harness 里有多种接法可选，而这些选择在条款层面并不等价：Google 于 2026-12-01 修订 Antigravity 条款第 6 条，把「未修改的 harness 经 ACP 被第三方界面包装」「被别的 harness 当工具或子代理调用」「CLI headless 模式」列为允许项，同时明确禁止把 OAuth token / credentials 拿到官方运行时之外使用、修改或绕过 runtime、把 harness 当裸模型代理供外部 agent loop 消费，以及共享、池化或转售额度。违规的处置范围在该次修订中收窄为 Antigravity 自身（可申诉，不影响整个 Google 账号）。

因此「agy 怎么接」不是纯工程口味问题：它决定了我们落在条款的哪一侧，也决定了凭证必须待在哪里。插件已按此实现多年形态的反面——即最省事的接法（包 print 输出、复制 token 自建客户端）恰好都在禁止项里，需要用一份决策记录把这个边界钉住，避免后来者为了省事把实现改回去。

## 决策

1. **只 spawn 未修改的官方 `agy acp`**：命令写死为 `['agy', 'acp']`（`BUILTIN_AGY_COMMAND`），不从配置读取，不注入补丁、不设绕过登录的环境变量。用户若需要换 exe 或参数，改的是自己的 PATH，而不是插件拼装的命令行。
2. **走 ACP 协议，不包装 print 模式**：插件自带 NDJSON JSON-RPC 客户端（`src/acp/ndjson.ts`）在子进程 stdio 上跑 ACP 会话（`initialize` → `session/new` → `session/prompt`），因此扮演的是 ACP 客户端这一角色，而不是解析 `agy -p` 的文本输出。
3. **凭证不出本机 agy 进程**：插件不读取、不缓存、不转发 OAuth token 或任何 credentials；登录态完全由本机 agy 自己维护，未登录时插件只报 `ACP_AUTH_REQUIRED`。
4. **agent loop 归 agy**：dsh 只发一条自包含 prompt，agy 用它自己的 agent loop 跑完并返回结果；插件不把 agy 当作 completion 端点循环喂消息。
5. **不池化额度**：`agyMaxConcurrent` 默认 1，第二条立即 `ACP_BUSY`、不排队；不做多账号轮换、共享或转售。

## 被否备选

- **包装 `agy -p` print 模式**：解析文本输出即可接入，实现成本最低。否——把 agy 降级成一次性文本生成器，语义上更接近「当裸模型代理」，且丢掉 ACP 的结构化权限请求与会话生命周期；同时与条款把「未修改 harness 经 ACP 接入」单列为允许项的口径不符。
- **复制 OAuth token、自建客户端直连**：绕开 agy 进程直接调后端。否——这正是条款明文禁止的「把 OAuth token 拿到官方运行时之外使用」，且 token 一旦落进配置文件或 debug 日志就等同泄露；插件侧完全不碰凭证才能保证这条边界不被踩。
- **池化 / 多账号并发**：把 `agyMaxConcurrent` 提到 N，或多个账号轮换以提高吞吐。否——条款禁止共享、池化、转售额度；插件对此的立场是并发 1，超出即 `ACP_BUSY`，由调用方逐条派。
- **改 runtime 打补丁**（改 agy 二进制、monkey-patch 其行为）：否——条款禁止修改或绕过 runtime，且插件本来就没有改别人二进制的必要。

## 后果

- **能力边界由 agy 决定**：模型族、思考档位、权限模型全部跟随本机 agy；插件只做透传与校验（`agyModel` / `agyThinking` 走 ACP `session/set_config_option`），agy 升级带来的行为变化会直接反映到插件。
- **吞吐上限是 1**：单进程同时只跑一条 agy，第二条 `ACP_BUSY`。这是额度口径的直接代价，不打算通过并发数调优绕过。
- **失败面集中在握手**：未装 / 未登录 / 版本不兼容都表现为握手阶段的稳定错误码（`ACP_NOT_INSTALLED` / `ACP_AUTH_REQUIRED` / `ACP_PROTOCOL` 等），而不是运行中途的畸形输出。
- **文档需与条款同步**：条款若再修订，README（zh/en）与打包技能（zh/en/ru/es）的「接入方式」表述需一并更新；本 ADR 记录的是 2026-12-01 修订时的口径。
- **不影响现有配置面**：十个 `agy*` 配置键的语义不变；本决策约束的是进程启动方式与凭证边界，不是对外 API。
