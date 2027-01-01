# OpenAccio v0.7.0 发布说明

> 发布日期：2027-01-01
> 目标平台：Windows 10/11 x64（Electron 桌面端）
> 本版本修复自动更新“找不到文件”，新增会话删除并归档到记忆、远程插件/技能市场、MCP 按 Agent 绑定与工具白名单、Shopify/WooCommerce 正式 API、消息渠道与团队多 Agent 自动派发。

## 1. 修复：软件更新找不到文件

问题：v0.6.0 点“重启更新”时，Windows 报错“找不到文件 …\OpenAccio-0.5.0\OpenAccio.exe”。原因与修复：

- 旧实现把路径直接写进 `apply-update.cmd` 并以 **ascii** 编码保存：包含中文的路径（如 `OneDrive\桌面\…`）会被写成 `?`；同时路径在生成时写死，用户移动程序目录（例如从 `OneDrive\Lb` 移到 `OneDrive\桌面`）后仍指向旧位置。
- 现在批处理文件保持纯 ASCII，安装目录/来源目录/备份目录/日志全部通过 **环境变量** 传入（Windows 环境变量是 UTF-16，中文/空格/括号路径安全）；安装目录在“执行安装时”从 `process.execPath` 重新计算并校验 `OpenAccio.exe` 存在。
- 更新脚本写入 `apply-update.log`，启动前校验目标 exe，替换失败自动从备份回滚，再通过 `start "" "%UPDATE_INSTALL_DIR%\%UPDATE_EXE%"` 启动。
- 旧版本已写入错误的 `apply-update.cmd` 不会被复用：每次点更新都会重新生成。
- 若程序目录仍被系统占用或权限不足，会回滚并保留日志。

## 2. 会话删除 + 重点归档到记忆

- 侧栏每个会话新增删除按钮（×），确认后删除；运行中的会话先取消再删除。
- 删除前自动整理会话：标题、时间、消息数、最近 8 条用户关注点、最近 6 条助手结论（跳过工具消息，自动去重），写入 `<工作区>/.openaccio/memory/MEMORY.md`（标签：会话归档、已删除会话）。
- 同步修复 `team.listMemory` 解析 tags 的既有 bug（此前总是把时间戳行当 tags 行，导致记忆 tags 丢失）。
- 修复 preload `chatCancel` 未转发参数、导致“取消”可能杀掉所有会话的问题。

## 3. 插件 / 技能远程市场

- 插件页新增“远程市场”：配置 index URL（默认 `https://raw.githubusercontent.com/superagent4dong/OpenAccio/main/examples/marketplace/index.json`），拉取索引后安装/重装/更新/卸载。
- 技能安装到 `<工作区>/.openaccio/skills/<id>/SKILL.md`；插件包（说明/模板/清单）安装到 `<工作区>/.openaccio/plugins/<id>/`。
- 支持条目内联 content 或 url 下载 + 可选 SHA-256 校验；插件包文件路径做穿越/绝对路径校验；安装版本记录在 `.openaccio/market-installed.json`。
- 说明：插件包由 OpenAccio 管理工作区文件，**不会自动注入 DSH 插件加载器**；DSH 插件仍需通过 DSH profile/插件管理安装。

## 4. MCP 按 Agent 绑定与工具白名单

- 连接器页新增“MCP 按 Agent 绑定与工具白名单”：每个 Agent 可限制可用 MCP（默认全部）；未限制的 Agent 保持原行为。
- 每个 Agent 使用独立 DSH profile（`openaccio-<agent>`），只挂载该 Agent 允许的 MCP。
- 工具白名单（JSON：`{"mcp-xxx":["toolA"]}`）：对有白名单的 stdio 服务，通过 `gui/lib/mcp-proxy.cjs` 代理启动，过滤 `tools/list` 并拒绝白名单外的 `tools/call`（返回 JSON-RPC 错误、不转发给真实服务）。
- 限制：streamable-http 的 MCP 仅支持按 Agent 绑定，不支持工具级白名单；白名单在代理层生效，不改变真实 MCP 进程本身的能力。

## 5. 平台连接器：Shopify 正式 API + WooCommerce

- Shopify Admin REST API：店铺信息、最近商品/订单读取、创建草稿商品（draft）；token 在连接器页加密保存（safeStorage），或使用 `OPENACCIO_SHOPIFY_ACCESS_TOKEN`。
- WooCommerce REST API v3：商品/订单读取、创建草稿商品；consumer key/secret 加密保存（或 `OPENACCIO_WOOCOMMERCE_KEY/SECRET`）。
- 连接器页/插件页提供“保存密钥（加密）”“读取商品”“读取订单”“创建草稿”“测试连接”。
- Amazon / eBay / TikTok Shop / 1688 仍为配置占位（OAuth 与正式 API 未接入，未虚标）。

## 6. 消息渠道与团队多 Agent 自动派发

- 消息渠道页支持配置 Telegram / Discord / 飞书 / 钉钉 / 企业微信：保存（密钥加密）、启用/停用、发送测试；团队派发完成后自动通知已启用渠道（事件 `team.dispatch`）。
- Telegram 额外支持入站轮询（`getUpdates`）：白名单 `allowedChatIds` 内的消息会触发团队自动派发，并把各专家结果与汇总发回；执行中重复消息会提示稍后。
- 个人微信无官方个人号接口，使用企业微信机器人 webhook；Discord/飞书/钉钉/企微目前只做出站通知（入站需公网回调）。
- 团队页新增“自动派发执行”：输入目标 → 确定性拆解（按关键词匹配 content/design/sourcing/service/ops 专家 + lead 汇总）→ 每个专家独立 DSH 会话顺序执行 → 结果写回任务板与团队群聊 → 汇总通知渠道。
- 团队派发需要已配置 DeepSeek API Key 与运行时；当前为顺序执行，同一时间只允许一个团队任务。

## 7. 验证

- `npm test` 全通过：原有 11 个测试 + 新增 `sessions`、`connectors`、`market-remote`、`mcp-policy`、`channels`。
- `test/mcp-policy.mjs` 真实启动代理进程验证 `tools/list` 过滤与 `tools/call` 拒绝（且未转发给真实服务）。
- 预览模式无头 Chrome/CDP：会话删除提示、远程市场刷新/安装、MCP 绑定保存、团队派发事件、渠道添加/测试全部通过，无 JS 异常。
- **未验证**：Windows 真机上的更新安装/回滚（缺 Windows 机器）、真实 Shopify/WooCommerce 店铺（需凭据/店铺）、真实渠道 token/webhook、真实团队派发（需 DeepSeek API Key 与运行时）、真实远程市场 URL（需推送后访问）。

## 8. 已知限制

- 远程市场默认 URL 依赖 GitHub raw，国内网络可能需自定义镜像 URL。
- 团队派发为顺序执行、最多 3 个专家任务 + lead 汇总；拆解基于关键词规则，不是模型规划。
- 渠道入站目前仅 Telegram；其余为出站。
- 插件包仅是工作区文件/提示词包，不等同于 DSH 插件运行。
- 更新器修复已通过单测与静态检查，但尚未在 Windows 真机实跑更新流程。

## 资产

- `OpenAccio-0.7.0-windows-x64.zip`（便携包）
  - 大小：193,324,273 字节（184.4 MB）
  - SHA-256：`d207c0b5e380060fe6f062ae182b16ae70bd64b7768889451b9afc0eeb6d66c4`
- `OpenAccio-Setup-0.7.0-x64.exe`（NSIS 安装器，**未签名**）
  - 大小：192,968,116 字节（184.0 MB）
  - SHA-256：`078c4ea418990d09c446fe91197caec19d4ddf065efc112f8f02bc1629f677d9`
- 对应 `.sha256` 文件随 Release 一并上传。
