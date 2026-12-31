# OpenAccio

> 以 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（DSH）为基座的开源版“accio work”：面向电商卖家的 AI 业务团队。
> 非官方项目，与 Accio / 阿里巴巴无关联。

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

## 这是什么

OpenAccio 复刻了 accio work 的产品骨架——多 Agent 团队、技能、定时任务、记忆、选品/供应商/上架/报告工作流——但把运行基座换成 **DeepSeek Harness**：

- **不再需要 Electron 桌面壳**：用 DSH 的 headless CLI 与 Web GUI；Linux / macOS / Windows 均可跑。
- **不再依赖阿里云网关**：模型由 DSH 的 provider 配置决定（默认 DeepSeek API Key）。
- **数据本地化**：所有业务数据落在工作区 `.openaccio/`（JSON / Markdown），零外部数据库。
- **Agent 工具复用 DSH**：文件、shell、web、subagent、agent-team、skills、MCP、goal、compaction 等全部沿用 DSH。

功能逐项对照与差异见 [docs/feature-comparison.md](docs/feature-comparison.md)；对 accio work v0.44.2 的逆向分析见 [docs/REA-accio-work.md](docs/REA-accio-work.md)；下载与环境记录见 [docs/download-record.md](docs/download-record.md)。

## 复用什么 / 新增与替换什么

| 来源 | 内容 |
|---|---|
| **直接复用 DSH** | Agent 循环与会话（JSONL 持久化）、工具注册表、LLM provider 与模型配置、权限/沙箱/审批、文件与 shell 工具、web_search/web_fetch、`subagent` 与 `agent-team`、skills 系统、MCP client/resources、goal、compaction、headless / Web profile、bundle/plugin 加载器、config/credentials |
| **OpenAccio 新增** | `openaccio` DSH bundle（`cordis.patch.yml` + Host 插件）、20 个 `accio_*` 工具、业务提示词段、`openaccio` CLI（`init/status/tools/run/tick/demo/doctor`）、DSH profile 自动注册脚本、本地数据层（`.openaccio/`）、示例技能、离线/在线测试 |
| **替换掉 accio work 的实现** | Electron 桌面壳 → DSH headless/Web；阿里 Phoenix 网关 → DSH provider；阿里 OAuth → API Key；Hono 本地网关 → DSH 插件/工具 API；SQLite 多库 → DSH 会话 + JSON/Markdown；自研定时调度 → `openaccio tick`（可叠加 DSH schedule）；自研 Team → DSH subagent/agent-team + `accio_task_*` |

## 环境要求

- Node.js **≥ 20.11**（已在 v24.24.0 验证）
- DSH **0.4.0-rc.1**（`npm i -g @deepseek-ai/dsh`，或使用已有 DSH ≥ 0.4.x）
- 一个 DeepSeek API Key（用于 `openaccio run`；离线测试不需要）

## 快速开始（克隆后照做即可）

```bash
# 1) 获取代码（无需 npm install：本包零运行时依赖）
git clone https://github.com/superagent4dong/OpenAccio.git
cd OpenAccio

# 2) 离线自检：单测 + 工具测试 + 14 步业务演示（不调模型）
npm test

# 3) 初始化一个工作区（生成 .openaccio/，并注册 DSH profile openaccio）
node bin/openaccio.mjs init --dir ./demo-workspace

# 4) 配置密钥（三选一：环境变量 / 工作区 .env / $DSH_HOME/.env）
export DEEPSEEK_API_KEY=sk-...
# 或：echo "DEEPSEEK_API_KEY=sk-..." > ./demo-workspace/.env

# 5) 让 Agent 干活（真实 DSH headless）
node bin/openaccio.mjs run --dir ./demo-workspace \
  "先读取我的业务档案，登记一个 Shopify 店铺，并创建一条负责人为 ops 的任务"

# 6) 在线端到端验收（可选，需要 API Key）
npm run test:e2e
```

想用更短命令：`npm link` 后可直接 `openaccio <command>`。

## 命令

| 命令 | 作用 |
|---|---|
| `openaccio init [--dir <工作区>]` | 创建 `.openaccio/` 数据目录、复制示例技能、注册 `$DSH_HOME/profiles/openaccio`（软链本仓库，不联网） |
| `openaccio status [--dir ...]` | 查看工作区概览（档案、店铺、任务、定时任务、技能） |
| `openaccio tools` | 列出全部 `accio_*` 工具 |
| `openaccio run [--dir ...] [dsh flags...] <任务>` | 通过 `dsh --profile openaccio` 运行任务；`--json` 等 DSH 参数会原样透传 |
| `openaccio tick [--execute]` | 触发到期定时任务；不带 `--execute` 只推进状态并打印指令 |
| `openaccio demo` | 离线跑通全链路（不调用模型） |
| `openaccio doctor` | 自检 Node / dsh / profile / 数据目录 / API Key |

定时执行示例（crontab，每 10 分钟检查一次）：

```cron
*/10 * * * * cd /path/to/workspace && openaccio tick --execute >> .openaccio/tick.log 2>&1
```

## 配置

| 环境变量 | 说明 |
|---|---|
| `DEEPSEEK_API_KEY` | 模型密钥；`openaccio run` 需要（环境变量、工作区 `.env` 或 `$DSH_HOME/.env` 任一处） |
| `OPENACCIO_DATA_DIR` | 覆盖数据目录（默认 `<工作区>/.openaccio`） |
| `OPENACCIO_WORKSPACE` | 覆盖默认工作区（等价于 `--dir`） |
| `DSH_HOME` | DSH 配置根（默认 `~/.dsh`）；profile 建在 `$DSH_HOME/profiles/openaccio` |

数据目录：

```text
.openaccio/
├── profile.json        # 商家档案（品牌/品类/市场/预算/语气）
├── stores.json         # 店铺注册表
├── tasks.json          # 团队任务板
├── automations.json    # 定时任务（interval / daily / cron）
├── memory/MEMORY.md    # 长期记忆（追加式，可检索）
├── skills/<id>/SKILL.md# 本地技能
└── artifacts/*.md      # Listing 草稿 / 报告等交付物
```

## accio_* 工具（20 个）

| 分组 | 工具 |
|---|---|
| 档案 | `accio_profile_get` / `accio_profile_update` |
| 店铺 | `accio_store_list` / `accio_store_add` |
| 选品与供应 | `accio_product_score` / `accio_supplier_compare` |
| 上架 | `accio_listing_draft` |
| 任务板 | `accio_task_create` / `accio_task_list` / `accio_task_update` |
| 定时任务 | `accio_automation_create` / `accio_automation_list` / `accio_automation_run` / `accio_automation_toggle` |
| 技能 | `accio_skill_list` / `accio_skill_read` |
| 记忆 | `accio_memory_save` / `accio_memory_search` |
| 交付 | `accio_report_save` / `accio_workspace_status` |

## 仓库结构

```text
OpenAccio/
├── bin/openaccio.mjs         # CLI
├── lib/{store,tools,index,demo}.js  # 数据层、工具定义、DSH 插件入口、离线 demo
├── scripts/setup-profile.mjs # 生成 DSH profile 并软链本包
├── cordis.patch.yml          # DSH bundle patch
├── examples/skills/          # 示例技能
├── test/{unit,tools,demo,e2e}.mjs
└── docs/                     # REA 分析、下载记录、功能对照、证据
```

## 验证记录

- 环境：Linux x86_64 · Node v24.24.0 · DSH 0.4.0-rc.1 · 2026-12-31。
- **离线**：`npm test` 通过（unit / tools / 14 步 demo）。
- **在线**：`DEEPSEEK_API_KEY=... npm run test:e2e` 通过——真实 DSH headless 在 12 秒内调用 `accio_profile_update` 与 `accio_task_create` 并落盘（`profile.brandName=E2E Brand`，任务已创建）。
- **profile 加载**：`dsh --profile openaccio --dump-config` 可见 `- id: openaccio` 行。

## 已知限制（当前版本）

- 连接器只做本地注册表，不调用 Shopify/Amazon 等平台 API；无 IM 渠道、无图片/视频生成、无浏览器 CDP 接管、无云同步与配额。
- 选品/供应商评分是确定性算法（输入驱动），不接实时市场数据。
- 无桌面托盘与设备配对；自动化依赖本机 `openaccio tick`（可配 cron）。
- 详细清单见 [docs/feature-comparison.md](docs/feature-comparison.md)。

## License

MIT © 2026 OpenAccio contributors
