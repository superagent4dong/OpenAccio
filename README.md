# OpenAccio

> 以 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（DSH）为基座的开源版“accio work”：面向电商卖家的 AI 业务团队。
> **目标平台：Windows 10/11 x64**（Electron 桌面版 + 可选 CLI）。Linux/macOS 仅作开发回归环境，不是发布目标。
> 非官方项目，与 Accio / 阿里巴巴无关联。

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

## 这是什么

OpenAccio 复刻了 accio work 的产品骨架——多 Agent 团队、技能、定时任务、记忆、选品/供应商/上架/报告工作流——但把运行基座换成 **DeepSeek Harness**：

- **只面向 Windows**：提供类似 accio work 的 Electron 桌面界面；底层用 DSH 的 headless JSON 流驱动，DSH 在 Windows 上自动使用 PowerShell 作为 shell 工具。
- **不再依赖阿里云网关**：模型由 DSH 的 provider 配置决定（默认 DeepSeek API Key）。
- **数据本地化**：所有业务数据落在工作区 `.openaccio/`（JSON / Markdown），零外部数据库。
- **Agent 工具复用 DSH**：文件、PowerShell、web、subagent、agent-team、skills、MCP、goal、compaction 等全部沿用 DSH。

功能逐项对照与差异见 [docs/feature-comparison.md](docs/feature-comparison.md)；对 accio work v0.44.2 的逆向分析见 [docs/REA-accio-work.md](docs/REA-accio-work.md)；下载与环境记录见 [docs/download-record.md](docs/download-record.md)。

## 文档

| 文档 | 内容 |
|---|---|
| [docs/alibaba-open-platform.md](docs/alibaba-open-platform.md) | 阿里国际站（ICBU）开放平台接入：应用创建、OAuth、数据读取、图片上传与商品发布 |
| [docs/REAL-ALIBABA-VALIDATION.md](docs/REAL-ALIBABA-VALIDATION.md) | 真实店铺验证：OAuth 修复、真实返回差异、草稿/订单证据（已脱敏） |
| [docs/ACCIO-WORK-AUTH.md](docs/ACCIO-WORK-AUTH.md) | Accio Work 登录（OAuth PKCE）、token 刷新、图片/视频接口、本地网关 seller tools 与限制 |
| [docs/alibaba-backend-reach.md](docs/alibaba-backend-reach.md) | 原版 accio work 接入阿里国际站后台的方式（事实 / 推测 / 证据） |
| [docs/UPSTREAM.md](docs/UPSTREAM.md) | 上游（DSH / accio work）版本发现、影响评估、验证与回滚 |
| [docs/ROADMAP.md](docs/ROADMAP.md) | 后续迭代路线图 |
| [docs/feature-comparison.md](docs/feature-comparison.md) | 与 accio work 的功能对照、当前差异与未实现项 |
| [docs/REA-accio-work.md](docs/REA-accio-work.md) | accio work v0.44.2 逆向分析 |
| [docs/download-record.md](docs/download-record.md) | 下载来源、版本、哈希与运行环境 |
| [docs/RELEASE-v0.8.0.md](docs/RELEASE-v0.8.0.md) | v0.8.0 发布说明（专家/专家团自定义升级） |
| [docs/RELEASE-v0.7.3.md](docs/RELEASE-v0.7.3.md) | v0.7.3 发布说明（参考图生图修复 / 素材按会话隔离 / 生成张数 1–4） |
| [docs/RELEASE-v0.7.2.md](docs/RELEASE-v0.7.2.md) | v0.7.2 发布说明（修复更新时黑窗/等待循环、状态文件、回滚校验） |
| [docs/RELEASE-v0.7.1.md](docs/RELEASE-v0.7.1.md) | v0.7.1 发布说明（更新横幅右上角 / 左下角 Accio 登录 / 上传参考图生成新图） |
| [docs/RELEASE-v0.7.0.md](docs/RELEASE-v0.7.0.md) | v0.7.0 发布说明（更新修复 / 会话删除记忆 / 远程市场 / MCP 绑定白名单 / Shopify / 消息渠道与团队派发） |
| [docs/RELEASE-v0.6.0.md](docs/RELEASE-v0.6.0.md) | v0.6.0 发布说明（Accio Work 登录 / 媒体生成 / 模板 / 上传闭环 / Windows CI） |
| [docs/RELEASE-v0.5.0.md](docs/RELEASE-v0.5.0.md) | v0.5.0 发布说明（真实店铺链路 / Schema 表单 / 团队 / 市场 / 安装器） |
| [docs/RELEASE-v0.4.0.md](docs/RELEASE-v0.4.0.md) | v0.4.0 发布说明（自动更新 / 资料库 / 运营闭环 / MCP UI 自动化） |
| [docs/SECURITY-AUDIT.md](docs/SECURITY-AUDIT.md) | v0.6.0 安全审计（Accio token / 网关密码 / 上传 / 更新 / 安装器） |
| [docs/COMPATIBILITY.md](docs/COMPATIBILITY.md) | Windows/运行时/功能兼容性矩阵 |
| [docs/WINDOWS-INSTALLER.md](docs/WINDOWS-INSTALLER.md) | NSIS 安装器、代码签名与自动更新说明 |
| [docs/RELEASE-v0.3.0.md](docs/RELEASE-v0.3.0.md) | v0.3.0 发布说明（多会话并发 / MCP / 阿里国际站连接器） |
| [docs/RELEASE-v0.2.0.md](docs/RELEASE-v0.2.0.md) | 桌面界面首个版本发布说明 |

## 复用什么 / 新增与替换什么

| 来源 | 内容 |
|---|---|
| **直接复用 DSH** | Agent 循环与会话（JSONL 持久化）、工具注册表、LLM provider 与模型配置、权限/沙箱/审批、文件与 shell（Windows 下为 PowerShell）工具、web_search/web_fetch、`subagent` 与 `agent-team`、skills 系统、MCP client/resources、goal、compaction、headless / Web profile、bundle/plugin 加载器、config/credentials |
| **OpenAccio 新增** | `openaccio` DSH bundle（`cordis.patch.yml` + Host 插件）、32 个工具（`accio_*` + `alibaba_*`）、业务提示词段、`openaccio` CLI（`init/status/tools/run/tick/demo/doctor`）、DSH profile 注册脚本（Windows junction）、本地数据层（`.openaccio/`）、示例技能、离线/在线测试 |
| **替换掉 accio work 的实现** | Electron 桌面壳 → DSH headless/Web（Windows）；阿里 Phoenix 网关 → DSH provider；阿里 OAuth → API Key；Hono 本地网关 → DSH 插件/工具 API；SQLite 多库 → DSH 会话 + JSON/Markdown；自研定时调度 → `openaccio tick`（Windows 任务计划触发）；自研 Team → DSH subagent/agent-team + `accio_task_*` |

## 下载桌面版（Windows，推荐）

1. 到 [Releases](../../releases) 下载 **`OpenAccio-0.8.0-windows-x64.zip`**（便携包）并解压；或下载 **`OpenAccio-Setup-0.8.0-x64.exe`** 安装器（未签名，SmartScreen 可能提示）。
2. 双击 **`OpenAccio.exe`**（安装器会自动创建快捷方式）。
3. 首次启动会出现设置页：填写 **DeepSeek API Key** → 确认工作目录 → 点击 **「一键安装运行时」**（需联网，下载 DSH 依赖约 800MB，通常 1-3 分钟）。
4. 安装完成后即可在界面里派活；所有数据保存在工作目录的 `.openaccio/`。

![OpenAccio 桌面版](docs/screenshot-home.png)

桌面版特性：

- 左侧导航：新任务 / 专家 / 插件 / 连接器 / 自动任务 / 运营 / 团队 / 设计 / 手机遥控电脑 / 采购 / 资料库 / 消息渠道 / 更多
- **多会话并发**：每个会话独立 DSH 进程，可同时运行；侧栏显示运行中标记
- **连接器页**：阿里国际站（OAuth 授权 / 加密 token / 自动刷新 / 只读数据 / 图片上传 / 草稿发布）、Accio Work 账号（OAuth 登录 / token 刷新 / 本地网关 seller tools）与 MCP 配置（stdio / streamable-http）
- **Accio Work 登录**：点击“登录”后在浏览器完成 Accio 登录，回调保存加密 token；可用 Accio 的图片/视频模型（真实登录被滑块验证码阻断，未取得 token —— 详见 ACCIO-WORK-AUTH）
- **设计 / 媒体生成**：图片（gemini-3-pro-image / gemini-3.1-flash-image / gpt-image-2，SSE 接口）、视频（Veo 3.1 Fast / HappyHorse / gemini-omni-flash-preview，异步提交+查询）、模板库与事实变量、素材库；生成 → 选择 → 上传阿里图片银行 → 回填 Schema 主图（scImages）→ 运营页创建草稿
- 专家与专家团切换；历史会话；推荐标签与卡片；工具调用状态卡片
- 自动任务列表（读取工作区 `automations.json`，可开关）
- **资料库双向读写**：编辑交付物 / 技能，保存、冲突检测（revision）、覆盖保存与重载
- **发布与运营**：类目 Schema 获取、字段表单（属性、价格阶梯、详情模块、可增删重复组）、草稿箱、草稿差异对比、人工确认后发布/更新、批量队列、失败聚合与重试、审核状态同步、店铺看板与日报
- **真实店铺链路**：已用真实测试店铺验证 OAuth、token 刷新、商品/类目/Schema 读取、图片上传、草稿创建与回读、订单列表/详情（详见真实验证文档）
- **团队**：多 Agent 名册、群聊、共享任务板（与 `accio_task_*` 共用任务文件）、长期记忆检索
- **插件与市场**：技能安装/卸载、MCP 预设、平台连接器目录（Shopify 仅配置+测试；Amazon/eBay/TikTok/1688 仅配置占位）
- **Windows 安装器**：NSIS 安装器（未签名）+ 便携 ZIP；自动更新带旧版备份与失败回滚
- **会话删除 + 记忆归档**：侧栏删除会话（×）前自动整理标题、用户关注点与助手结论，写入 `.openaccio/memory/MEMORY.md`；运行中会话先取消
- **远程插件/技能市场**：插件页配置索引 URL，拉取并安装/更新/卸载技能与插件包（sha256、路径校验、版本跟踪）
- **MCP 按 Agent 绑定与工具白名单**：每个 Agent 独立 DSH profile 只挂允许的 MCP；stdio 服务经白名单代理过滤 `tools/list` 与 `tools/call`
- **Shopify / WooCommerce 正式 API**：加密保存 token/keys，读取商品/订单、创建草稿商品、测试连接（Amazon/eBay/TikTok/1688 仍为配置占位）
- **消息渠道**：Telegram / Discord / 飞书 / 钉钉 / 企业微信配置、测试与团队派发通知；Telegram 支持入站自动派发
- **团队自动派发**：目标 → 关键词拆解子任务 → 每位专家独立 DSH 会话顺序执行 → 汇总到群聊/任务板/渠道
- **自动更新修复**：批处理纯 ASCII + 环境变量传路径，安装时重新计算当前程序目录并校验 exe，替换失败回滚
- **桌面 UI 自动化 MCP**：连接器页一键安装 sbroenne Windows MCP，或添加 CursorTouch（需 uv），带连接测试与工具数显示
- **自动更新**：启动/每 6 小时检查 GitHub Releases，提示下载（SHA-256 校验）与重启安装
- **上游跟进**：每周自动检查 DSH npm 与 accio work 版本，生成 issue
- 设置：API Key、工作目录、权限模式、AI 运行时状态、当前版本与更新检查；安装日志内嵌在设置页
- 写操作二次确认与审计：`alibaba_publish_product` 默认草稿，正式发布需 `confirm=true` + `confirmation_text=PUBLISH`，写操作记录到 `.openaccio/audit.jsonl`
- 对话由 DSH headless 流式驱动（`--json`），支持会话续聊；角色提示词按专家注入

环境要求：**Windows 10（1909+）/ Windows 11 x64**、联网（仅首次安装运行时）、一个 DeepSeek API Key。**不需要预装 Node.js、不需要 PowerShell、不需要管理员权限**。

> 桌面版内置 Node 22.23.2 运行时与 `resources/openaccio-bundle`；首次安装的 DSH 位于 `%APPDATA%\OpenAccio\runtime\`。

## 命令行版快速开始（可选）

命令行版需要 Node.js ≥ 20.11、DSH 0.4.0-rc.1 与 `git`（v0.1.0 Release 提供 `install.ps1` 安装方式）。

### 命令行版从源码运行

```powershell
# 1) 获取代码（无需 npm install：本包零运行时依赖）
git clone https://github.com/superagent4dong/OpenAccio.git
cd OpenAccio

# 2) 离线自检：单测 + 工具测试 + 14 步业务演示（不调模型）
npm test

# 3) 初始化工作区（生成 .openaccio\，并注册 %USERPROFILE%\.dsh\profiles\openaccio）
node .\bin\openaccio.mjs init --dir .\demo-workspace

# 4) 配置密钥（三选一：环境变量 / 工作区 .env / %USERPROFILE%\.dsh\.env）
$env:DEEPSEEK_API_KEY = "sk-..."
# 或写入工作区： "DEEPSEEK_API_KEY=sk-..." | Set-Content .\demo-workspace\.env

# 5) 让 Agent 干活（真实 DSH headless）
node .\bin\openaccio.mjs run --dir .\demo-workspace "先读取我的业务档案，登记一个 Shopify 店铺，并创建一条负责人为 ops 的任务"

# 6) 在线端到端验收（可选，需要 API Key）
npm run test:e2e
```

想用更短命令：`npm link` 后可直接 `openaccio <command>`（npm 会生成 `openaccio.cmd`）。

> 若 PowerShell 拦截 `npm.ps1`（执行策略限制），用 `npm.cmd test`。

## 命令

| 命令 | 作用 |
|---|---|
| `openaccio init [--dir <工作区>]` | 创建 `.openaccio/` 数据目录、复制示例技能、注册 `%USERPROFILE%\.dsh\profiles\openaccio`（Windows 用 junction 链接本仓库，无需管理员权限） |
| `openaccio status [--dir ...]` | 查看工作区概览（档案、店铺、任务、定时任务、技能） |
| `openaccio tools` | 列出全部 `accio_*` 工具 |
| `openaccio run [--dir ...] [dsh flags...] <任务>` | 通过 `dsh --profile openaccio` 运行任务；任务文本走 stdin 传入（避开 cmd 引号问题），`--json` 等 DSH 参数原样透传 |
| `openaccio tick [--execute]` | 触发到期定时任务；不带 `--execute` 只推进状态并打印指令 |
| `openaccio demo` | 离线跑通全链路（不调用模型） |
| `openaccio doctor` | 自检 Node / dsh / profile / 数据目录 / API Key |

### Windows 定时执行（任务计划程序）

```bat
schtasks /Create /SC MINUTE /MO 10 /TN "OpenAccio Tick" ^
  /TR "cmd /c cd /d C:\OpenAccio\demo-workspace && openaccio tick --execute >> .openaccio\tick.log 2>&1"
```

也可直接用 PowerShell 注册（`Register-ScheduledTask`）或手动每隔 10 分钟运行 `openaccio tick --execute`。

## 配置

| 环境变量 | 说明 |
|---|---|
| `DEEPSEEK_API_KEY` | 模型密钥；`openaccio run` 需要（环境变量、工作区 `.env` 或 `%USERPROFILE%\.dsh\.env` 任一处） |
| `OPENACCIO_DATA_DIR` | 覆盖数据目录（默认 `<工作区>\.openaccio`） |
| `OPENACCIO_WORKSPACE` | 覆盖默认工作区（等价于 `--dir`） |
| `DSH_HOME` | DSH 配置根（默认 `%USERPROFILE%\.dsh`）；profile 建在 `%DSH_HOME%\profiles\openaccio` |

数据目录：

```text
.openaccio\
├── profile.json        # 商家档案（品牌/品类/市场/预算/语气）
├── stores.json         # 店铺注册表
├── tasks.json          # 团队任务板
├── automations.json    # 定时任务（interval / daily / cron）
├── memory\MEMORY.md    # 长期记忆（追加式，可检索）
├── skills\<id>\SKILL.md# 本地技能
└── artifacts\*.md      # Listing 草稿 / 报告等交付物
```

## Windows 专属适配

- **profile 注册**：`scripts/setup-profile.mjs` 在 Windows 上用 `junction`（目录联接）而不是符号链接，免管理员 / 开发者模式；并在 `package.json` 写入 `file:///` 形式的本地依赖。
- **调用 dsh**：CLI 在 Windows 上通过 `shell: true` 解析 `dsh.cmd`；任务文本统一走 stdin，避免 PowerShell / cmd 的引号与转义问题。
- **shell 工具**：DSH base 在 `win32` 下自动切换到 PowerShell 工具（`@deepseek-ai/dsh-tool-pwsh`），OpenAccio 不再额外提供 bash 假设。
- **路径**：全部使用 `node:path`；`.env` 读取兼容 CRLF；计划任务用 `schtasks` 示例。
- **已验证/未验证**：代码在 Linux 开发机上做回归（DSH 平台无关），Windows 专属分支（junction、`dsh.cmd`、PowerShell 提示）已实现但**尚未在 Windows 真机跑过**——首次在 Windows 上请先跑 `npm test` 与 `openaccio doctor`，有问题提 issue。

## 工具（32 个：accio_* + alibaba_*）

| 分组 | 工具 |
|---|---|
| 档案 | `accio_profile_get` / `accio_profile_update` |
| 阿里国际站 | `alibaba_status` / `alibaba_product_list` / `alibaba_product_get` / `alibaba_product_status` / `alibaba_order_list` / `alibaba_order_get` / `alibaba_category_get` / `alibaba_category_attributes` / `alibaba_schema_get` / `alibaba_upload_image` / `alibaba_publish_product` / `alibaba_audit_log` |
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
├── bin/openaccio.mjs         # CLI（Windows PowerShell / cmd 可用）
├── lib/{store,tools,index,demo,alibaba.cjs,schema.cjs}  # 数据层、工具、DSH 插件、阿里 OpenAPI 客户端、Schema 工具
├── installer/OpenAccio.nsi   # Windows NSIS 安装器
├── gui/                      # Electron 桌面端（main/preload/renderer/lib）
├── scripts/                  # profile、Windows 打包、上游检查
├── cordis.patch.yml          # DSH bundle patch
├── examples/skills/          # 示例技能
├── test/                     # unit/tools/mcp/alibaba/library/updates/ops/demo/e2e
└── docs/                     # 接入指南、REA、路线图、证据
```

## 验证记录

- **v0.8.0 新增**：专家页重做：自定义专家（名称/简介/技能/系统提示词）新增/编辑/删除、内置可编辑；专家团（名称/简介/负责人/成员/顺序或并行/团队指令）新建/编辑/删除/选用并持久化（experts.json/teams.json）；专家团模式把团队名册与协作方式注入对话提示词；团队自动派发使用所选专家团成员；MCP 绑定列出新增专家；新增 test/experts.mjs 与预览 CDP 冒烟。**真实模型效果与 Windows 真机未验证。**
- **v0.7.3 新增**：修复参考图生图 `TypeError: terminated`（参考图上传/本地编辑是 Accio Work 本地网关接口，改为本地网关上传 CDN → 云端编辑 → 本地网关回退，分步报错与重试）；素材库按当前会话过滤（media-index.json）；生成张数 1–4 张；新增 media-scope 测试与本地网关图片接口测试。**真实 Accio 图片编辑未验证。**
- **v0.7.2 新增**：修复更新时弹出黑色终端窗口（`detached`+`windowsHide` 失效）→ 改用 `wscript` 隐藏启动器；等待循环改用 `ping`；xcopy 失败回滚并记录原因；增加 `update-status.txt` 与下次启动显示上次更新结果/日志；主进程改用 `app.exit(0)`。**Windows 真机更新仍未验证。**
- **v0.7.1 新增**：更新横幅移到右上角悬浮卡片；左下角显示 Accio Work 登录状态（未登录点击直接登录，已登录点击进连接器页），消息/设置图标可用；设计页支持上传参考图（PNG/JPEG/WebP ≤18MB）+ 提示词生成新图（Accio CDN 上传 + 图片编辑 SSE）；`test/accio.mjs` 增加上传/编辑请求断言；预览 CDP 验证通过。**真实 Accio 图片编辑未验证；Windows 真机待验。**
- **v0.7.0 新增**：修复更新找不到旧路径（ASCII/环境变量/运行期路径 + 回滚）；会话删除并提取重点写 MEMORY.md（修 tags 解析与 chatCancel 参数转发）；远程技能/插件市场；MCP 按 Agent profile 绑定 + stdio 白名单代理；Shopify/WooCommerce 客户端与密钥加密；Telegram/Discord/飞书/钉钉/企微渠道与团队自动派发；`npm test` 新增 sessions/connectors/market-remote/mcp-policy/channels；预览 CDP 验证上述 UI；**Windows 真机更新安装、真实店铺/渠道/模型派发未验证**。
- **v0.6.0 新增**：Accio Work OAuth PKCE 登录 + token 加密存储/刷新 + userinfo；Accio 本地网关 seller tools 列出/调用；图片 SSE 生成与视频异步提交/查询、模板库与素材库；生成→选择→上传图片银行→scImages→Schema XML→草稿链路；`npm test` 新增 `test/accio.mjs`；预览模式 CDP 全链路通过。**真实 Accio token 未取得，媒体生成未真实验证；本地网关未在 Accio Work 运行时验证。**
- **v0.5.0 新增**：真实店铺链路全通（OAuth 修复、token 刷新、137 商品、Schema 49 字段、图片上传、草稿 `product_id=1602075661489`、订单 1021 笔）；`npm test` 新增 `test/schema.mjs` 与 `test/team.mjs`；渲染层 CDP 验证团队任务、技能安装、Schema 字段表单与价格阶梯；NSIS 安装器构建；真实返回差异与安全审计/兼容性矩阵见 docs。

- **v0.4.0 新增**：`npm test` 新增 `test/library.mjs`（读写/冲突/重试）、`test/updates.mjs`（版本比较/下载/SHA-256）、`test/ops.mjs`（草稿/队列/看板/日报）；无头 Chrome/CDP 验证运营页 Schema→草稿→发布确认、资料库编辑保存、MCP 测试与设置版本；真实网关探测：附件 AppKey 可被 `open-api.alibaba.com` 识别（伪造 key → InvalidAppKey），OAuth 仍需店铺主账号授权。

- **v0.3.0 新增**：`npm test` 覆盖 `test/mcp.mjs` 与 `test/alibaba.mjs`（本地 mock 网关验证 OAuth/签名/商品/订单/类目/schema/上传/草稿发布/确认/审计）；MCP 端到端实测调用 `mcp__demo__ping` 成功；两个 DSH 会话并发 14 秒完成；无头 Chrome/CDP 验证连接器页、MCP 弹窗与多会话并发表情。

- **桌面版**：界面用无头 Chrome 渲染 + CDP 驱动验证（导航 10 项、专家卡 5 个、发送消息、工具卡片、会话保存）；Windows 便携包用 7z 完整性校验，主进程语法检查通过。**Windows 真机待验**。
- **桌面版打包**：Electron 45.8.3 + Node 22.23.2 + OpenAccio bundle，产物约 184MB。

- 开发回归环境：Linux x86_64 · Node v24.24.0 · DSH 0.4.0-rc.1 · 2026-12-31（目标平台 Windows；Windows 真机待验）。
- **离线**：`npm test` 通过（unit / tools / 14 步 demo）。
- **在线**：`DEEPSEEK_API_KEY=... npm run test:e2e` 通过——真实 DSH headless 在 12–13 秒内调用 `accio_profile_update` 与 `accio_task_create` 并落盘（`profile.brandName=E2E Brand`，任务已创建）。
- **profile 加载**：`dsh --profile openaccio --dump-config` 可见 `- id: openaccio` 行。
- **全新 clone**：按 README 跑通 init / doctor / run（Shopify 店铺 + ops 任务落盘）与 `npm run test:e2e`。

## 已知限制（当前版本）

- 阿里国际站：真实店铺已跑通 OAuth → 商品/类目/Schema → 图片上传 → 草稿创建 → 回读；订单列表/详情已真实验证。**未做正式发布/更新**；测试草稿 `product_id=1602075661489` 仍在店铺草稿箱，需人工删除。
- OpenAPI 商品总数 137 与卖家后台 367 不一致（口径/状态过滤不同，未逐条对账）；卖家后台 Cookie 备用路线未集成进正式连接器。
- 团队页目前是本地的多 Agent 名册、群聊、共享任务板与记忆；实际多 Agent 执行仍由 DSH `subagent`/`agent-team` 在对话中完成。
- 平台连接器：Shopify 仅实现配置与店铺信息测试（凭据来自环境变量）；Amazon/eBay/TikTok/1688 目前仅保存非敏感配置，未实现实时 API。
- 自动更新在 Windows 上通过批处理替换文件并重启，已加旧版备份/失败回滚，**尚未在 Windows 真机验证**；安装器未签名，SmartScreen 可能提示。
- Schema 字段表单覆盖通用输入/下拉/多选/复杂分组/重复组；图片字段需要填写 `URL|fileId`（来自上传接口）；平台级校验仍以接口返回为准。
- 图片/视频走 Accio Work 媒体接口：需要 Accio 登录 token（真实登录被滑块验证码阻断，尚未取得）；本地网关 seller tools 需要本机 Accio Work 运行且已登录，否则无法用 Accio 身份操作阿里后台。
- 详情图（detailImage）自动回填未实现：只自动回填主图 scImages，详情图需在 Schema 表单手动补充（未确认真实类目 detailImage 结构）。
- 消息渠道：Telegram/Discord/飞书/钉钉/企业微信支持出站通知；仅 Telegram 支持入站轮询自动派发；个人微信无官方个人号接口（使用企业微信机器人）；无云同步与配额。
- 团队自动派发为关键词规则拆解、顺序执行、同一时间一个团队任务；不是模型自主规划，也不并发执行。
- 远程市场默认索引依赖 GitHub raw；插件包是工作区文件/提示词包，不会自动注入 DSH 插件加载器。
- MCP 工具白名单仅对 stdio 服务生效（代理过滤 tools/list 与 tools/call）；streamable-http 仅支持按 Agent 绑定。
- 自动更新路径修复已通过单测与静态检查，但尚未在 Windows 真机实跑更新/回滚；安装器仍未签名。
- 桌面 UI 自动化 MCP：sbroenne 可一键下载安装；CursorTouch 需要本机先安装 `uv`（`uvx windows-mcp serve`），否则测试会提示找不到命令。
- 自动更新在 Windows 上通过批处理替换文件并重启，**尚未在 Windows 真机验证**；失败时可手动下载 Release ZIP 覆盖安装。
- 选品/供应商评分是确定性算法（输入驱动），不接实时市场数据。
- 无桌面托盘与设备配对；自动化依赖本机 `openaccio tick`（Windows 任务计划程序触发）。
- 目标平台仅 Windows 10/11 x64；桌面版与 CLI 的 Windows 真机验收尚未完成。
- 桌面版首次安装 DSH 依赖需要网络；若 npm 安装失败，设置页会显示日志。
- 桌面版部分页面为占位（手机遥控电脑）。
- 详细清单见 [docs/feature-comparison.md](docs/feature-comparison.md)。

## 路线图

完整迭代计划见 [docs/ROADMAP.md](docs/ROADMAP.md)：

- **v0.3.0** 阿里国际站连接器（OAuth、商品/订单只读、图片上传、商品草稿发布）
- **v0.4.0** 发布与运营闭环、资料库双向读写、自动更新、桌面 UI 自动化 MCP、上游跟进
- **v0.5.0** 真实店铺链路、Schema 字段表单、团队/市场、NSIS 安装器（已发布）
- **v0.6.0** Accio Work 登录、图片/视频生成、模板库、上传与 Schema 闭环、Windows CI（已发布；真实媒体/网关与 Windows 真机待验）
- **v0.7.0** 更新修复、会话删除记忆、远程市场、MCP 绑定白名单、Shopify/WooCommerce、消息渠道、团队自动派发（已发布；真实平台/渠道/派发与 Windows 真机待验）
- **v0.7.1** 更新横幅右上角、左下角 Accio 登录、参考图生成新图（已发布）
- **v0.7.2** 修复更新黑窗/等待循环、状态文件与回滚校验（已发布）
- **v0.7.3** 参考图生图修复、素材库按会话隔离、生成张数 1–4（已发布）
- **v0.8.0** 专家与专家团自定义升级（已发布）
- **v0.7.4** Windows 真机验收（安装 → 授权 → 草稿 → 更新 → 卸载）+ 代码签名（缺证书/真机）
- **v0.8.0** 数据同步与自动化（商品/订单定时同步、离线查询、多店铺、日报）
- **v0.9.0** 插件/技能生态、更多平台连接器
- **v1.0.0** 稳定版（代码签名、安装器真机验收、安全审计）

## License

MIT © 2026 OpenAccio contributors
