# accio work REA 逆向分析（v0.44.2）

> 分析对象：Windows 版安装包 `Accio-0.44.2-20261228-1651-win-installer.exe`（2026-12-31 获取）。
> 方法：安装包解包 → `app.asar` 静态解析（3044 个文件）→ 关键 chunk 字符串/接口抽取 → 与官网功能文案交叉核对。**未在 Windows/macOS 上启动 GUI，也未做抓包**，故运行时行为类结论标注为「推测」。
> 证据索引见文末；原始抽取物在 [docs/evidence/](evidence/)。

## 1. 一句话结论

Accio Work 是一个 **Electron 桌面外壳 + 本地 Agent 网关（utilityProcess，Hono 风格 HTTP/WS，127.0.0.1）+ React 渲染层 + 本地 SQLite/文件状态 + 阿里 Phoenix 云网关** 的「电商 AI 团队」应用：Agent 以 `agent-core/SOUL.md · AGENTS.md · MEMORY.md · USER.md` 目录为身份/记忆载体，具备多 Agent 团队、技能、插件/MCP、连接器、IM 渠道、定时任务与浏览器自动化能力；模型调用与账号鉴权走云端 `phoenix-gw.alibaba.com`。

## 2. 功能模块（已确认）

| 模块 | 能力要点 | 证据 |
|---|---|---|
| Agent | 自定义角色/指令/能力集；按 Agent 切换模型（官网列出 Gemini、GPT-4o、Claude、Qwen）；按 Agent 安装技能/插件；个人与团队工作区 | 官网页（[evidence/accio-work-page.html](evidence/accio-work-page.html)）；`agent-store-*.js`、`gw-agent-store-*.js`；`/agent*`、`/agents*` 路由 |
| Agent Teams | 组队（`LEAD` + `MEMBER`，最多 10 人，恰好 1 个 LEAD）、组内聊天、Lead 派发、共享任务板；subagent 工具 `sessions_spawn` / `sessions_send` | `gw-model-*.js` 的校验逻辑；`gw-team-chat-*.js`；`gw-load-from-file-*.js` 中 `sessions_spawn` 提及 295 次 |
| 会话/任务 | 会话 CRUD、搜索、跨设备观察、消息同步、任务/产物（artifact） | `/conversation*`、`/search`、`/artifacts`、`/trace` 路由；`conversation-store-*.js` |
| 技能 Skills | 官方/本地/上传技能，技能目录、安装/更新/移除、README 预览、按 Agent 装配、可「自动提取 Skill」、技能历史与分享 | `/skills/*`、`/agent(s)/:id/skills*`；`agent-skill-manager-*.js`、`entries/skill-*`；`resources/wiki-skills` |
| 插件 Plugins | 插件市场（remote catalog/detail）、安装/升级/卸载、插件绑定 Agent、插件内 MCP 服务与 CLI 工具、分享/删除、调试配置 | `/plugins/*` 50 条路由；`/api/plugin/list`、`/api/plugin/check-upgrades` |
| MCP | 自定义 MCP server、OAuth（Google/GitHub/1688/飞书）、MCP apps 沙箱、MCP 代理 | `/mcp/*` 37+ 路由；`/mcp/google/callback`、`/mcp/github/callback` |
| 连接器 Connectors | Shopify / eBay / TikTok Shop / Alibaba/1688 等店铺授权与域建议；`connectors/events` 调试 | `/connectors*` 45+ 路由；`/connectors/ebay/stores/authorizations/:id`、`/connectors/tk-seller/...` |
| 定时任务 Automations | 创建/启停/立即运行/Webhook/运行历史、推荐与优化、商品采集/库存调度、询盘（inquiries）、cron 工具 | `/automations*` 35+ 路由；`automation.sqlite`；`AUTOMATION_OCCURRENCE_CRON_DENIED_MESSAGE` |
| IM 渠道 Channels | 微信/钉钉/飞书/Telegram/Discord 等渠道实例、扫码登录、绑定 Agent、个人接收人、未读重试 | `/channels*` 31 条路由；`open.feishu.cn`、`ilinkai.weixin.qq.com`、`api.telegram.org` |
| 浏览器自动化 | 自带/连接 Chrome，CDP/Relay 扩展、页面工具条、1688/Alibaba 采购工具条、自动化遮罩、profile 隔离、下载 | `resources/chrome-extension/accio-browser-relay`；`iab-guard-extension`；`playwright-core`、`patchright-core`；`browser-tool-host` |
| 工作区/文件 | 工作区文件、artifacts、本地数据表（local-data）、上传/OSS、预览 | `/workspace*`、`/workspace-file/upload-to-oss`、`/api/file/*`、`/asset-hub/*`；`local-data.sqlite` |
| 记忆 | `MEMORY.md`、`diary`、L1/L2/L3 记忆表（`l1_memories`/`l2_assets`/`l3_core`）、全局记忆 DSL（1688/淘宝/京东/抖店/拼多多） | `agent-store-*.js` 的 `agent-core` 结构；`memory.sqlite`、`recall.sqlite`；`resources/global-memory-workflow/dsl/*.json` |
| 电商运营工作台 | AI Product Growth、选品/竞品报告、商品采集、店铺采集、设计/图片/视频生成、建站、广告/SEO 用例 | 官网页；`renderer/assets/task-sourcing-*.png`、`task-design-*.png`；`/api/image/*`、`/api/video/*`、`/dashboard-reports` |
| 账户与配额 | 阿里账号多账号切换、激活码、配额、钻石/计费、邀请 | `/auth/*` 21 条路由、`/pairings*`、`/mobile-bind/*`、`/settings/account/*` |
| 设备/配对 | 设备配对、手机绑定验证码、团队候选成员解析、跨设备同步 | `/pairings/*`、`/mobile-bind/*`、`/desktop-cloud/*` |

官网功能速览（原文要点）：自定义 Agent、定时任务、网页浏览、Gmail/Google Drive/Slack/Notion 等连接、技能库、IM 渠道、设备互联、Agent Group（Team Lead + 成员）、个人/团队工作区。

## 3. 用户主流程（综合推断）

> 说明：下述为「官网文案 + 路由/文件结构」拼出的主流程；除静态证据外未在真机点过 UI，属**合理推断**。

1. **安装与登录**：安装 Electron 应用 → `/auth/login` → 浏览器完成阿里域 OAuth/扫码回调 `/auth/callback` → 本地缓存账号与能力令牌（`desktop-credential-cipher`、`/auth/accounts` 多账号切换）。
2. **Onboarding**：`/api/onboarding/profile/form` 收集业务档案 → 选场景/Agent 模板（`/agent/templates`、`/automations/recommendations`）→ 选模型（云端 `/api/llm/config/v2` 下发目录）。
3. **与 Agent 对话**：`POST /conversation` 建会话 → WebSocket/SSE 事件流（`/event`、`/websocket/client`）→ 本地 Agent 循环 → 调用工具（shell/文件/浏览器/技能/MCP/web）→ 逐 token 回传，会话落盘并同步云端。
4. **组队**：创建 `LEAD + MEMBER` 团队（`/agent-team`），在群聊中由 Lead 用 `sessions_spawn` / `sessions_send` 派发子任务；共享任务板 `task_update`。
5. **连接业务**：`/connectors` 授权店铺；`/channels` 绑定 IM；`/mcp-servers` 与 `/plugins` 扩展工具；`/skills/*` 装配技能。
6. **自动化**：`/automations` 配 cron/日报/采集/库存/询盘任务；桌面常驻时由本地调度触发，或通过 webhook/IM 通知（桌面关闭时是否会云端补跑：**未确认**）。
7. **交付与治理**：artifacts 保存到工作区；`/settings/account/*` 管预算与权限；`/auth/quota` 看配额；启动器/更新走 `work-download.accio-ai.com`。

## 4. 整体架构与技术栈

```
┌──────────────────────── Electron 应用（Win/macOS，bun 构建） ────────────────────────┐
│ main (out/main/index.js)                                                              │
│   ├─ BrowserWindow / profile browser / IAB 扩展 / 自动更新 / 崩溃上报                  │
│   ├─ utilityProcess: gateway-worker.js  (PHOENIX_GATEWAY_WORKER=1)                    │
│   │     ├─ Hono 风格 HTTP + WebSocket on 127.0.0.1                                    │
│   │     ├─ Agent runtime / 会话 / 工具 / 技能 / 插件 / 自动化 / MCP / 渠道             │
│   │     └─ SQLite(JSON/JSONL) 本地状态                                                │
│   ├─ workflow-worker.js（工作流/定时）  office-worker.cjs（Office 解析）               │
│   └─ preload (out/preload) ←→ renderer (React, out/renderer)                          │
└───────────────────────────────────────────────────────────────────────────────────────┘
                    │ HTTPS（鉴权 token / 能力 token）
                    ▼
       阿里 Phoenix 云网关 phoenix-gw.alibaba.com
       /api/adk/llm · /api/llm/config/v2 · /api/heartbeat/ping · /api/meta/sync/*
       /api/common-custom-config/query · /api/plugin/* · /api/image/* · /api/video/* …
```

**已确认的技术栈证据：**

- **桌面壳**：Electron `utilityProcess.fork(..., { env: { PHOENIX_GATEWAY_WORKER: "1" } })`，`productName: "AccioWork"`，`out/{main,preload,renderer}` 三段构建（`out/main/index.js`、`package.json`）。
- **包管理与构建**：`packageManager: "bun@1.3.14"`；`out/main/chunks` 1089 个代码拆分文件（esbuild/electron-vite 产物）。
- **渲染层**：React/ReactDOM（`package.json` 依赖）、`renderer/assets` 1325 个 JS chunk（页面/组件/状态 store）。
- **本地网关**：`gateway-worker.js` 运行在 utilityProcess（`process.parentPort`）；HTTP 路由使用 `e.get / e.post / e.route / e.req.json() / e.json()`（Hono 签名）；`compile-service` chunk 直接导出 `Hono`；监听 `127.0.0.1` 随机端口（`listen(0, "127.0.0.1")`、`host: "127.0.0.1"`）。
- **存储**：`better-sqlite3`、`sqlite-vec`；DB 名含 `automation.sqlite`、`memory.sqlite`、`recall.sqlite`、`hub.sqlite`、`local-data.sqlite`、`session-sync.db`、`message-sync.db`、`conv-index.db`、`automation.sqlite` 等；另有 Agent 文件目录与 JSONC 状态。
- **浏览器/终端/文档**：`playwright-core`、`patchright-core`、`node-pty`、`pdfjs-dist`、`officeparser`、`sharp`、`@napi-rs/canvas`、`koffi`。
- **网络**：`undici`、`ws`、`protobufjs`、`https-proxy-agent`、`socks-proxy-agent`；gRPC（`@grpc/*` 在 `gw-lib` 中）。
- **安全/运维**：`@phoenix-common/security-guard`（阿里安全 SDK）、crashpad、`electron-updater`、`desktop-credential-cipher`。
- **随包运行时**：Node 22.23.2、Python 3.12.2、PortableGit 2.44.0、lark-cli 1.0.0；远程按需 PowerShell 7.6.6。

**推测（未运行时验证）：** Electron 版本号、React 具体版本、Hono 具体版本、Linux 可运行性（官方无 Linux 包）。

## 5. 关键数据流与状态管理

| 关注点 | 机制 | 证据 |
|---|---|---|
| 权威状态 | 本地网关进程持有：会话/消息、Agent、定时任务、技能/插件、连接器、渠道；渲染层只做 projection/store | `gw-server-CK6tAlsV.js` 的 `conversation.*` 方法、`gw-team-chat-*.js` 的 OpenAPI 式工具/路由定义（1076 条唯一 method+path） |
| 事件推送 | `/event`、`/websocket/client`、`/connect-websocket/client`；会话事件 `conversation.created` 等 | 路由清单 [evidence/gateway-api-list.txt](evidence/gateway-api-list.txt) |
| 会话持久化 | 会话文件 + SQLite 索引（`conv-index.db`、`conversation-search-service`），消息文件基线/云页表（`message_baseline_file`、`message_cloud_page`） | `agent-store-*.js`、`message-*` 建表语句、`gw-sync-service` |
| 云同步 | `/api/meta/sync/probe`、`/api/meta/sync/sync`、`session-sync.db`、`message-sync.db`、`cloud_display_*` 表 | 路由清单 + SQLite 建表语句 |
| Agent 身份/记忆 | 每个 Agent：`agent.json`、`agent-core/{AGENTS.md,SOUL.md,IDENTITY.md,MEMORY.md,USER.md,HEARTBEAT.md}`，以及 `skills/`、`tools/`、`permissions/`、`runtime/` | `agent-store-Dnp0mK76.js` 的路径拼接与写入逻辑 |
| 长期记忆 | `memory.sqlite`、`recall.sqlite`、`l1_memories`/`l2_assets`/`l3_core` 表；全局记忆 DSL 按平台（1688/淘宝/京东/抖店/拼多多） | 建表语句；`resources/global-memory-workflow/dsl/*.json` |
| 定时任务 | `automation.sqlite`、`/automations/:id/runs`；任务运行限定（仅允许 `cron action=list`） | `automation-occurrence-restriction-*.js` |
| 模型 | 云端目录 `POST /api/llm/config/v2`（带 token）→ 模型列表；LLM 请求 `https://phoenix-gw.alibaba.com/api/adk/llm`；图像模型 `gemini-3-pro-image`/`gemini-3.1-flash-image`/`gpt-image-2`、视频 `gemini-omni-flash-preview` | `gw-lib-yiQa1OYm.js`、`gw-adk-gateway-client-*.js` |
| 凭据 | 本地 `desktop-credential-cipher` 加密；能力 token / 账号 token 分离；`/password-vault/*` | chunk 名与路由 |
| 渲染层状态 | React stores（如 `composer-store`、`activity-store`、`auto-pipeline-store`、`canvas-store`）从本地网关拉取/订阅 | `renderer/assets/*` 文件名 |

**Agent 运行提示词**（静态抽取）：包含 `<capability_routing>`、`<delegation_strategy>`、`<task_management>`、`<tool_usage>`、`<result_presentation>`、`<verification_packet>`、`<team_input_contract>` 等段；内置工具名可见：`sessions_spawn`、`sessions_send`、`browser_script`、`task_update`、`memory_search`、`web_search`、`shell`、`read_file`、`write_file`、`cron`、`ask_user`、`tool_search`、`skill`（`gw-load-from-file-*.js`、`gw-agent-policies-*.js`）。

## 6. 对外接口

### 6.1 本地网关（渲染层与 Agent 共用）

- 形式：`http://127.0.0.1:<port>`（随机端口）+ WebSocket；路由清单共 **1076 条唯一 method+path**（去重后静态提取，见 [evidence/gateway-api-list.txt](evidence/gateway-api-list.txt)）。
- 主要分组（按路径首段计数）：`api` 217、`debug` 85、`git` 55、`plugins` 50、`agent` 45、`connectors` 45、`agents` 44、`mcp` 37、`automations` 35、`channels` 31、`workspace` 30、`asset-hub` 26、`conversation` 22、`auth` 21、`skills` 21、`agent-hub` 17、`settings` 16、`workflows` 14。
- 代表接口：`/auth/login|status|accounts`、`/conversation`、`/agents`、`/agent-team`、`/automations`、`/skills/catalog`、`/plugins/installed`、`/mcp-servers`、`/connectors`、`/channels`、`/workspace`、`/workspace-file/upload-to-oss`、`/browser-tool`、`/models`、`/settings`、`/event`。
- 内部工具/路由以 OpenAPI 风格定义（`method, path, description, request Schema`），例如 `GET /conversation`、`POST /conversation`；Agent 工具和 UI 共享同一组 API。

### 6.2 云端（`phoenix-gw.alibaba.com` 等）

- 模型：`POST /api/adk/llm`、`POST /api/llm/config/v2`（模型目录）、`POST /api/tool/featureFlag/evaluate`。
- 同步/配置：`/api/meta/sync/probe`、`/api/meta/sync/sync`、`/api/common-custom-config/query`、`/api/dynamic-config/query`、`/api/domain-config`。
- 内容/生成：`/api/kb/list`、`/api/resource/query`、`/api/file/upload-url`、`/api/image/generate|edit`、`/api/video/generate|tasks`、`/api/speech/transcribe`。
- 业务：`/chat/send-query`、`/web-call-agent/task`、`/api/activity/update`、`/api/plugin/list|check-upgrades|preinstall-list`、`/api/onboarding/profile/form`、`/api/site/upload/prepare|deploy/confirm`、`/api/heartbeat/ping`。
- 第三方：`open.feishu.cn`（飞书 OAuth/Drive）、`ilinkai.weixin.qq.com`、`api.telegram.org`、`gateway.1688.com`、`aipro.alibaba.com`、`iai.alibaba-inc.com/azure/embeddings`（embedding）。
- 更新：`work-download.accio-ai.com/package/`（`app-update.yml`，channel `beta-win`）；资源：`work-download.accio.com/downloads/...`（`remote-tools.json`）。

### 6.3 协议与扩展

- **MCP**：客户端 + OAuth + 自定义 server + MCP apps 沙箱；`/mcp/proxy/search`、`/mcp/proxy/tools`。
- **IM**：微信/钉钉/飞书扫码登录，渠道实例启动/停止/重试/邀请。
- **浏览器**：Chrome 扩展 `accio-browser-relay`（loopback 鉴权、CDP），`iab-guard-extension` 防护。
- **CLI 桥**：`resources/accio-mcp-cli`（`accio-mcp.mjs`、`api_document.py`、`local-openapi.py`、`prepare-openapi.py`）。
- **文件**：OSS 上传/下载 URL 签发。

## 7. 依赖与可替换点

| 层 | 现状 | 可否替换 | OpenAccio 的选择 |
|---|---|---|---|
| 桌面壳 | Electron + React | 可替换：DSH Web/headless 亦可 | 复用 DSH headless + Web（不做 Electron；OpenAccio 目标平台为 Windows） |
| 本地 IPC/网关 | Hono 风格 HTTP/WS + utilityProcess | 可替换 | 复用 DSH 的插件/工具注册表与 CLI；无自建 HTTP 网关（Web 模式用 DSH 自带） |
| LLM 接入 | 阿里 Phoenix ADK `/api/adk/llm`，云端模型目录 | 可替换 | 复用 DSH 的 DeepSeek/OpenAI 兼容 provider（API Key 配置） |
| 账号鉴权 | 阿里 OAuth/多账号/配额 | 可替换 | DSH/环境变量 API Key；无配额计费 |
| 状态存储 | better-sqlite3 + JSON/JSONL 多库 | 可替换 | DSH JSONL 会话 + 插件自有 JSON/Markdown（`.openaccio/`） |
| Agent 身份/记忆 | SOUL/AGENTS/MEMORY/USER + 文件目录 | 可复用格式 | 复用同款 Agent 文件理念 + `accio_memory_save/search` 写 `MEMORY.md` |
| 多 Agent 团队 | 自研 Team（LEAD/MEMBER、组聊） | 可替换 | 复用 DSH `subagent` + `agent-team` + 任务板工具 `accio_task_*` |
| 技能 | 市场/本地/自动提取 | 可复用 SKILL.md 规范 | 复用 DSH skills；`accio_skill_list/read` 读本地 `.openaccio/skills` |
| 插件 | 自研插件宿主（JS 插件 + MCP + CLI） | 可替换 | 复用 DSH bundle/plugin（本仓库本身即 DSH bundle） |
| MCP | 内建 MCP 客户端 | 可替换 | 复用 DSH mcp-client（配置 MCP server 即可） |
| 定时任务 | 自研 `automation.sqlite` + cron/webhook | 可替换 | 自实现 `accio_automation_*` + `openaccio tick --execute`；可叠加 DSH schedule |
| 连接器/渠道 | 30+ 路由、OAuth、IM 扫码 | 可替换但需适配 | 连接器仅本地注册表（`accio_store_*`）；IM 渠道未实现 |
| 浏览器自动化 | CDP + Chrome 扩展 + Patchright | 可替换 | 复用 DSH web_search/web_fetch；无 CDP/扩展 |
| 电商业务工具 | 选品/采集/竞价/设计/图片/视频/建站 | 可替换 | 实现评分/供应商对比/Listing 草稿/报告；图像视频未实现 |
| 更新 | electron-updater | 可替换 | git/npm 更新 |

## 8. 事实 vs 推测（置信度）

| 结论 | 置信度 | 依据 |
|---|---|---|
| v0.44.2、三平台安装包、哈希、随包运行时 | 高 | 页面 `__BIZ_DATA__`、安装包解包、`pre-install` 文件、SHA-256 |
| Electron + main/preload/renderer + utilityProcess 网关 | 高 | `package.json`、`out/` 结构、`utilityProcess.fork`、`process.parentPort` |
| 本地 HTTP/WS 网关在 127.0.0.1，Hono 风格，~1076 个 API 路径 | 中-高 | 路由 Schema 静态抽取 + Hono 导出；端口随机，实际路由注册可能含条件分支 |
| Agent 文件目录含 AGENTS/SOUL/IDENTITY/MEMORY/USER/HEARTBEAT | 高 | `agent-store-*.js` 写入逻辑 |
| 模型来自云端目录，含 DeepSeek/Gemini/GPT/Qwen 等 | 中-高 | `gw-lib` 的模型目录接口与字符串；官网文案；实际可用列表未验证 |
| Team = LEAD + 最多 10 人、恰好 1 个 LEAD | 高 | `gw-model-*.js` 校验逻辑 |
| 定时任务依赖桌面常驻（关桌面是否云端补跑） | 低 | 未找到云端调度证据；`schedule` 逻辑在本地 |
| 主流程/界面细节（onboarding、群聊体验） | 中 | 路由 + 官网 + 渲染层 chunk 名推断，未真机操作 |
| 支持 Linux 原生运行 | 低 | 官方只列 Win/macOS；无 Linux 构建产物 |

## 9. 局限与待验证

- 仅分析 v0.44.2（2026-12-28 构建）；更新后 chunk 名/路由可能变化。
- 静态抽取无法区分死代码与条件路由；1076 条为「常量中的 method+path」去重数，非实际运行时路由数。
- 未抓包：云端实际请求体/响应、SSE/WS 协议细节、模型真实清单待真机验证。
- 未运行 GUI：菜单/界面/交互细节来自 renderer chunk 名与官网文案，未逐一确认。

## 10. 证据索引

- [evidence/accio-app-package.json](evidence/accio-app-package.json)：应用 `package.json`（依赖/入口/版本/网关 worker hash）。
- [evidence/install-monitor-manifest.json](evidence/install-monitor-manifest.json)：安装清单（Accio.exe 与 app.asar 大小/哈希）。
- [evidence/app-update.yml](evidence/app-update.yml)：自动更新配置。
- [evidence/remote-tools.json](evidence/remote-tools.json)：按需下载的运行时（pre-install / PowerShell）。
- [evidence/preinstall-files.txt](evidence/preinstall-files.txt)：随包预装运行时文件名与版本。
- [evidence/gateway-api-list.txt](evidence/gateway-api-list.txt)：静态抽取的唯一 method+path（1076 条）。
- [evidence/asar-top-files.txt](evidence/asar-top-files.txt)：asar 最大文件（主进程/网关/渲染层/依赖）。
- [evidence/accio-work-page.html](evidence/accio-work-page.html)：官网 work 页（功能文案 + 下载配置）。
- [evidence/download-urls.txt](evidence/download-urls.txt)、[evidence/SHA256SUMS.txt](evidence/SHA256SUMS.txt)：下载与校验记录。
- 解包临时目录（本机）：`/tmp/accio-app/`（Electron 内容）、`/tmp/accio-asar/`（asar 抽取）、`/tmp/accio-asar-files.json`（3044 文件清单）。