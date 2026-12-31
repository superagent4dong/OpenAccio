# OpenAccio v0.3.0 — 多会话并发 + MCP + 阿里国际站连接器

v0.3.0 聚焦三件事：会话并发、MCP 可用、阿里国际站（ICBU）连接器落地。

## 下载

- **OpenAccio-0.3.0-windows-x64.zip**（Windows 10/11 x64，解压后双击 `OpenAccio.exe`）
- OpenAccio-0.3.0-windows-x64.zip.sha256

## 新增

### 1. 多会话并发

- 每个会话使用独立的 DSH 进程；不同会话可以同时运行，不再等上一个结束。
- 侧栏显示“运行中”标记；当前会话可单独停止；切换会话不影响后台任务。
- 同一会话内仍限制同时运行一个任务，避免上下文交叉。

### 2. MCP 连接器

- 「连接器」页支持添加/编辑/删除/启停 MCP server：`stdio`（本地命令）与 `streamable-http`（远端 URL）。
- 保存后自动写入 `%APPDATA%\OpenAccio\dsh-home\profiles\openaccio\cordis.patch.yml`，下一轮对话生效。
- 支持参数、环境变量、Headers 配置；MCP 工具以 `mcp__<serverName>__<tool>` 出现。
- 实测：本地 demo MCP server 注册 `ping`，agent 成功调用并拿到 `pong from mcp`。

### 3. 阿里国际站（ICBU）连接器

- OAuth 2.0 授权页 + 本地 `127.0.0.1` 回调监听（不需要手动复制 code；非本地回调时可手动粘贴 code）。
- AppSecret 与 token 使用 Electron `safeStorage` 加密保存；token 过期前自动刷新。
- Agent 工具（只读 + 图片 + 草稿发布）：
  - `alibaba_product_list` / `alibaba_product_get` / `alibaba_product_status`
  - `alibaba_order_list` / `alibaba_order_get`
  - `alibaba_category_get` / `alibaba_schema_get`
  - `alibaba_upload_image`
  - `alibaba_publish_product`（默认 `draft=true`；正式发布需 `draft=false` + `confirm=true` + `confirmation_text=PUBLISH`）
  - `alibaba_audit_log`（查看写操作审计）
- 写操作（图片上传 / 草稿 / 发布）记入工作区 `.openaccio/audit.jsonl`。

## 使用方式

1. 解压并运行 `OpenAccio.exe`。
2. 左侧「连接器」→「阿里国际站」→ 填写 AppKey/AppSecret/回调地址 →「保存配置」→「打开授权页」。
3. 用店铺主账号登录并同意授权；本地回调会自动完成，或把跳转 URL 的 `code` 粘贴回弹窗。
4. 在对话框里让 Agent 读取商品/订单，或“按这个类目生成商品草稿”。
5. 正式发布前必须明确确认（工具参数二次确认 + 审计）。

## 已验证 / 未验证

- 已验证：阿里连接器全链路使用本地 mock 网关（签名、OAuth code 换 token、刷新、商品/订单/类目、schema、上传、草稿、正式发布确认、审计）；MCP 端到端；两个 DSH 会话并发；界面 CDP 交互。
- **未验证**：真实阿里国际站 AppKey 与店铺（需要你的应用审核与 API 权限）；Windows 真机（本机为 Linux 开发环境）。
- MCP 服务器按新增 profile patch 生效；如使用远端 HTTP，需要保证网络可达。

## 已知限制

- 阿里接口名称/网关以你应用控制台为准，若权限包不同需在连接器里调整网关或用控制台文档核对。
- 商品发布需要完整填写平台 `<itemSchema>` XML；当前提供 `alibaba_schema_get` 与 `alibaba_publish_product`，还没有可视化表单。
- 写操作二次确认为工具级参数确认 + 审计日志，尚未接入桌面弹窗式授权审批。
- 其他能力（图片/视频生成、IM 渠道、多店铺等）见 `docs/ROADMAP.md`。
