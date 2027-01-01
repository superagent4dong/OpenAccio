# 功能对照表：accio work v0.44.2 vs OpenAccio 0.7.0

状态：✅ 已实现（可跑通） · 🟡 部分实现（有替代/简化） · ⬜ 未实现。

> 平台口径：OpenAccio 只针对 **Windows 10/11 x64** 开发；Linux/macOS 不列入支持范围。

| # | 模块 / 能力 | accio work（v0.44.2） | OpenAccio | 状态 | 差异说明 |
|---|---|---|---|---|---|
| 0 | 桌面 UI | Electron 桌面界面（侧栏/会话/派活/任务/渠道/资料库） | Electron 桌面界面（左侧导航、派活输入卡、专家切换、推荐卡片、会话与自动任务页） | ✅ | 视觉结构仿照 accio work；部分页面为占位 |
| 1 | 运行时/桌面 | Electron（Win x64 / macOS arm64+x64） | Electron 桌面端（**仅 Windows 10/11 x64**）+ 内置 Node 22 + DSH；另有 CLI/Web | ✅ | 与 accio work 同为 Electron；桌面端仅 Windows |
| 2 | 账号/登录 | 阿里 OAuth、多账号切换、配额/计费 | `DEEPSEEK_API_KEY`（DSH provider）+ Accio Work OAuth PKCE 登录/token 刷新 + 阿里 OAuth | 🟡 | Accio 登录已实现但真实登录未完成（滑块）；无多账号切换/配额/计费 |
| 3 | 模型切换 | 每 Agent 可选 Gemini/GPT-4o/Claude/Qwen 等（云端目录） | DSH 已配置的模型路由（DeepSeek / 兼容 provider） | 🟡 | 无云端模型目录与每 Agent 模型 UI |
| 4 | 对话/会话 | 桌面聊天、搜索、跨设备观察、消息云同步 | DSH 会话（JSONL）+ headless/Web；**多会话并发** | 🟡 | 无跨设备/云同步；不同会话可同时运行 |
| 5 | Agent 定制 | 角色/指令/能力集/头像/技能/插件绑定 | 专家页可视化增删改（名称/徽标/简介/技能/系统提示词）+ 专家团（成员/负责人/顺序或并行/团队指令）+ MCP 按 Agent 绑定 | 🟡 | 专家只影响提示词与 MCP 绑定，未接 DSH Agent preset/模型/工具权限 |
| 6 | Agent 文件 | `agent-core/{SOUL,AGENTS,IDENTITY,MEMORY,USER,HEARTBEAT}.md` | DSH 指令/技能 + `MEMORY.md`（插件数据目录） | 🟡 | 未生成完整 agent-core 目录 |
| 7 | Agent 团队 | Team Lead + 成员（≤10）、组聊、派发、共享任务板 | 团队页（名册/群聊/共享任务板/记忆）+ DSH `subagent`/`agent-team` + 自动派发（关键词拆解、顺序执行、汇总通知） | 🟡 | 自动派发已实现（规则拆解、顺序、需 API Key）；非模型规划/并发；真实执行未验证 |
| 8 | 技能 Skills | 官方/本地/上传、市场目录、自动提取、更新/分享 | DSH skills + `.openaccio/skills` + 本地技能市场（安装/卸载示例技能） | 🟡 | 无远程市场、自动提取、分享与版本更新 |
| 9 | 插件 Plugins | 插件市场、安装/升级/卸载、插件内 MCP/CLI 工具 | DSH bundle/plugin + 插件页市场区（技能/MCP 预设/连接器目录） | 🟡 | 可安装技能与 MCP 预设；未做第三方插件安装/升级仓库 |
| 10 | MCP | 自定义 server、OAuth（Google/GitHub/飞书/1688）、MCP apps | 连接器页配置 stdio / streamable-http；按 Agent 绑定（独立 profile）+ stdio 工具白名单代理；健康检查（测试连接） | ✅ | 已实测工具调用与代理过滤；streamable-http 无工具级白名单；无 OAuth 向导 |
| 11 | 连接器 | Shopify/eBay/TikTok Shop/1688 等 OAuth 店铺授权 | 阿里国际站真实链路已验证；Shopify Admin API（商品/订单/草稿）与 WooCommerce REST 客户端 + 加密密钥；Amazon/eBay/TikTok/1688 配置占位 | 🟡 | 阿里真实店铺已验证；Shopify/Woo 客户端已用 mock 测试、真实店铺未验证；其余平台未实现 API |
| 12 | 定时任务 | cron/webhook/运行历史/推荐/采集与库存调度 | `accio_automation_create/list/run/toggle` + `openaccio tick [--execute]`（interval/daily/cron） | ✅ | 无 webhook/UI/历史报告；需本机定时器触发 |
| 13 | IM 渠道 | 微信/钉钉/飞书/Telegram/Discord 等 | Telegram / Discord / 飞书 / 钉钉 / 企业微信 webhook 通知与测试；Telegram 入站轮询触发团队派发 | 🟡 | 个人微信无官方接口（用企业微信机器人）；其他渠道仅出站；真实 webhook 未验证 |
| 14 | 浏览器自动化 | CDP + Chrome 扩展 + Patchright + 采购工具条 | DSH `web_search` / `web_fetch` | 🟡 | 无 CDP 接管、登录态浏览器、扩展 |
| 15 | 文件/工作区/产物 | 工作区、artifact、OSS、本地数据表 | DSH 文件工具 + `.openaccio/artifacts/*.md` | ✅ | 无 OSS/本地数据表 |
| 16 | 记忆 | MEMORY.md、L1/L2/L3 表、全局记忆 DSL | `accio_memory_save/search` + 团队页长期记忆保存/检索（MEMORY.md） | 🟡 | 无 L1-L3/云记忆/复杂召回排序 |
| 17 | 选品/商品分析 | AI Product Growth、竞品/看板报告 | `accio_product_score`（确定性评分模型） | 🟡 | 评分基于输入指标；无实时市场数据源 |
| 18 | 供应商对比/谈判 | 供应商搜索、比较、AI 谈判 | `accio_supplier_compare`（到岸价/交期/评分/MOQ 加权） | 🟡 | 无真实供应商搜索与谈判流程 |
| 19 | 上架 Listing | 商品采集、Listing 生成、上架 | `accio_listing_draft`（标题/五点/详情/关键词） | 🟡 | 无图片/平台发布 API |
| 20 | 图片/视频/设计 | 图像生成/编辑、视频生成、海报、建站 | Accio Work 登录后调用图片 SSE（gemini-3-pro-image / gemini-3.1-flash-image / gpt-image-2）与视频异步接口（Veo 3.1 Fast / HappyHorse / gemini-omni-flash-preview）；模板库、素材库、生成→上传图片银行→Schema 主图 | 🟡 | 真实生成未验证（无 token）；无海报/建站/批量生成；详情图回填未实现；视频上传阿里未接入 |
| 21 | 报告/交付 | 看板、竞品报告、站内 artifact | `accio_report_save` + `.openaccio/artifacts` | ✅ | 无看板 UI |
| 22 | 设备配对/手机 | pairings、mobile-bind、desktop-cloud | — | ⬜ | 未实现 |
| 23 | 同步 | 会话/消息云同步、云端配置 | 本地文件；git 可同步 | 🟡 | 无云端同步 |
| 24 | 自动更新 | electron-updater | GitHub Releases 检查 + SHA-256 校验 + 重启替换 + 旧版备份/失败回滚；NSIS 安装器 | 🟡 | Windows 真机待验；安装器未签名 |
| 25 | 观察/诊断 | `/debug/*` 85 条、日志上传、运行时诊断 | `openaccio doctor`、`openaccio status` | 🟡 | 无远程诊断/遥测 |
| 26 | 测试 | 未知（未见公开测试） | `npm test`（unit/tools/mcp/alibaba/schema/team+market/library/updates/ops/demo/accio/sessions/connectors/market-remote/mcp-policy/channels） + `npm run test:e2e`（真实模型） + 真实阿里 API | ✅ | 离线、渲染层 CDP、真实网关均已验证；Accio 媒体为 mock；Windows 真机未验证 |
| 27 | 资料库 | 工作区/资料 | 双向编辑、保存、删除、revision 冲突检测与重试 | ✅ | 已实现 |
| 28 | 发布运营闭环 | 工作台/看板/日报 | Schema 字段表单/XML 双向、草稿差异、草稿箱、确认发布/更新、批量队列、失败聚合与重试、审核同步、看板与日报 | ✅ | 字段表单/差异/重试已实现；正式发布/更新未真实执行 |
| 29 | 桌面 UI 自动化 | 内置浏览器 + 页面操作 | sbroenne / CursorTouch MCP 预设、连接测试与工具数显示 | ✅ | 需安装对应 MCP；sbroenne 可一键下载，CursorTouch 需 uv |
| 30 | 上游跟进 | 未知 | `upstream-check.mjs` + 每周 GitHub Action + `docs/UPSTREAM.md` | ✅ | 已实现 |
| 31 | 真实店铺验证 | 未公开 | OAuth（无 sp）、token 刷新、137 商品、类目/Schema、图片上传、草稿 1602075661489、订单 1021 笔 | ✅ | 只有草稿；正式发布/更新未验证；测试草稿需清理 |
| 32 | Schema 字段表单 | 后台表单 | 属性/价格阶梯/详情模块/重复组、XML 双向、草稿差异 | ✅ | 图片字段需 `URL|fileId`；平台校验仍以接口为准 |
| 33 | 队列重试/失败聚合 | 未知 | auth/permission/validation/network/rate_limit/unknown 分类、退避重试、用户可见错误、手动重试 | ✅ | 自动重试需重新执行队列；Windows 任务计划未接 |
| 34 | 团队协作 | Team Lead + 成员、组聊、共享任务板 | 团队页（名册/群聊/任务板/记忆）+ DSH agent-team | 🟡 | 本地协作层已实现；自动多 Agent 派发未实现 |
| 35 | 插件/技能市场与连接器 | 官方市场 + 多平台 OAuth | 本地技能市场（4 个示例技能）、MCP 预设、连接器目录（Shopify 配置+测试；其余占位） | 🟡 | 非阿里连接器未实现实时 API；无远程市场 |
| 36 | 安装器/签名 | 官方安装器/签名 | NSIS 安装器已构建（未签名）、签名脚本、GitHub Actions windows.yml、自动更新备份回滚；v0.7.0 修复更新路径（ASCII/环境变量/运行期目录） | 🟡 | 缺代码签名证书；CI 未实际运行；更新修复与安装器 Windows 真机未验证 |

## 当前差异（重点）

1. **云能力换成本地**：accio work 的模型、目录、同步、账号、配额都在阿里云网关；OpenAccio 用 DSH 的模型路由 + 本地文件 + API Key，没有云端账户/配额/同步。
2. **桌面实现不同**：OpenAccio 是自研 Electron 桌面端 + DSH headless 驱动，使用自己的 IPC/数据文件；不兼容 accio work 的云端网关与内部网关协议。
3. **电商数据源部分补齐**：阿里国际站真实店铺已跑通；选品/供应商评分仍是输入驱动的确定性算法；图片/视频生成已接入 Accio 云端与本地网关接口，但真实生成与网关调用未验证；没有 1688/Alibaba 搜索、竞品抓取。
4. **自动化触发**：OpenAccio 用 `openaccio tick` 本地触发（可 cron 调度）；accio work 在桌面常驻时调度并支持 webhook/IM。
5. **团队形态**：OpenAccio 有本地团队页（名册、群聊、共享任务板、记忆），但实际多 Agent 执行仍靠 DSH `subagent`/`agent-team`，没有自动派发编排；Agent 文件目录未完整复刻。
6. **协议兼容**：accio work 的本地网关 API（1076 条）未在 OpenAccio 复刻，OpenAccio 走 DSH 自己的插件/工具 API。
7. **发布与签名**：NSIS 安装器已构建但未签名；Windows 真机、自动更新、安装/卸载未验收；正式商品发布/更新未真实执行。

## 未实现项（清单）

- 全渠道入站（当前仅 Telegram 轮询；飞书/钉钉/企微需公网回调、Discord 需网关）、微信个人号（无官方接口）。
- 非阿里平台 OAuth 与实时 API（Shopify 仅配置+测试；Amazon/eBay/TikTok Shop/1688 仅配置占位）。
- 正式商品发布/更新（当前只创建草稿）。
- 1688/Alibaba 商品与供应商搜索、AI 谈判、采购工具条。
- 海报、建站、Office 预览等富媒体能力（图片/视频生成已接入 Accio 接口，真实调用未验证；模板库/素材库已实现）。
- 远程插件/技能市场、自动技能提取、版本更新与分享。
- 设备配对、手机绑定、跨设备同步。
- 配额/计费/激活码/钻石体系。
- 浏览器 CDP 接管与登录态 Profile、Chrome 扩展。
- 完整 Agent 文件体系（SOUL/IDENTITY/USER/HEARTBEAT）与 L1-L3 记忆。
- Webhook/IM 触发的定时任务、运行历史看板、推荐优化。
- 云端模型目录与每 Agent 模型切换 UI。
- 代码签名、Windows 真机安装/更新验收、崩溃上报/遥测。

> 对照依据：官网功能文案 + 静态逆向（见 [REA-accio-work.md](REA-accio-work.md)）。「未实现」指 OpenAccio 当前版本没有对应能力，不代表永久不计划。
