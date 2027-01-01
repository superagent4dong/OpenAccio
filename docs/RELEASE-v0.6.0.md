# OpenAccio v0.6.0 发布说明

> 发布日期：2026-12-31
> 目标平台：Windows 10/11 x64（Electron 桌面端）
> 本版本新增 Accio Work 账号登录、图片/视频生成、模板库与素材、生成→上传图片银行→Schema 主图闭环，以及 Windows CI 与签名准备。

## 1. Accio Work 登录

- 连接器页新增“Accio Work 账号”卡片：登录 / 退出 / 刷新 token / 显示当前用户与到期时间。
- 登录使用 OAuth 2.0 + PKCE（`client_id=accio-work`）：浏览器打开 `https://www.accio.com/login?…`，本地 `127.0.0.1` 回调接收 `code` 并校验 `state`。
- token 交换（`/api/oauth/token`）、刷新（`/api/auth/refresh_token`）、用户信息（`/api/auth/userinfo`）已实现；token 用 Electron `safeStorage` 加密保存在 `accio-work.json`，不写日志/审计。
- 回调端口默认 4097，占用时自动回退 4098–4125（Accio Work 自身常用 4097）。
- 接入 Accio Work 本地网关：读取 `~/.accio/accounts/*/.accio/runtime/gateway-cli.json` 的 URL/用户名/密码，Basic Auth 调用 `/mcp/proxy/tools` 与 `/mcp/proxy`，可列出与调用 seller tools。界面提供工具选择、参数 JSON 与结果展示。
- 机制、接口字段与限制见 [ACCIO-WORK-AUTH.md](ACCIO-WORK-AUTH.md)。

## 2. 图片 / 视频生成与 Listing 素材

- 设计页改为媒体工作台：图片 / 视频切换、模型选择、比例/分辨率/时长、模板库、事实变量（产品/场景/卖点）、Prompt。
- 图片：`POST https://phoenix-gw.alibaba.com/api/media/image/generate/stream`（SSE），模型 `gemini-3-pro-image`、`gemini-3.1-flash-image`、`gpt-image-2`。
- 视频：`POST /api/video/generate` + `POST /api/video/query`（异步），模型 `veo-3.1-fast-generate-001`、`happyhorse-1.0-t2v/i2v`、`gemini-omni-flash-preview`。
- 素材保存到 `<工作区>/.openaccio/media/`；模板保存到 `.openaccio/media-templates.json`，支持自定义模板。
- 生成结果自动进入素材库，可选择、上传阿里图片银行、回填 Schema 主图（`scImages`）并生成 XML；随后在运营页创建平台草稿。
- 详情图（`detailImage`）自动回填未实现：真实类目结构未确认，避免生成无效 XML。

## 3. 上传与发布闭环

- 新增 IPC `alibaba:upload-image`：把素材库中的本地图片通过既有的 `alibaba.icbu.photobank.upload` 上传，返回 `file_id` 与 CDN URL（`//` 开头自动补 `https:`）。
- 回填主图：按选中顺序写入 `scImages.scImages_0…5`，带 `fileId` 属性；`syncSchemaXml` 生成 XML；自动切到运营页。
- 真实上传需要阿里国际站已授权（v0.5.0 的 token 已清理；重新授权即可）。

## 4. Windows CI 与签名准备

- 新增 `.github/workflows/windows.yml`：`windows-latest` 上 `npm test`、构建便携 ZIP、校验 ZIP 关键文件、安装 NSIS 构建安装器、可选签名（`WINDOWS_CERT_PFX_BASE64` + `WINDOWS_CERT_PASSWORD`）、静默安装/卸载检查，并上传产物。
- 签名仍使用 `scripts/sign-windows.mjs`；本版本安装器**未签名**。
- 本机没有 Windows 真机与代码签名证书；Windows 真机验收（安装 → 授权 → 草稿 → 更新 → 卸载）尚未完成。最小补充：Windows 10/11 x64 测试机/RDP、代码签名证书、已登录的 Accio Work。

## 5. 验证

- `npm test` 全通过：unit / tools / mcp / alibaba / schema / team+market / library / updates / ops / demo / **accio**。
- `test/accio.mjs`：登录 URL 与 PKCE challenge、code 交换、refresh、userinfo、图片 SSE、视频提交/查询/模型、本地网关 Basic Auth 与工具调用、模板/素材。
- 渲染层（mock 模式，无头 Chrome/CDP）：连接器页 Accio 登录 → 设计页生成图片 → 选择 → 上传（mock）→ 回填 Schema（`scImages`）全链路通过。
- 真实探测（无凭据）：`/api/oauth/token` 无效 code 返回 `invalid_code`；`/api/video/models`、`/api/video/query` 无 token 返回 401 `NOT_LOGIN`；云端 `/connectors` 404。
- **未验证**：真实 Accio 登录（被滑块验证码阻断，未取得 token）、真实图片/视频生成、真实本地网关 seller tools、真实阿里图片上传（token 已清理）、Windows 真机/CI 实跑/代码签名。

## 6. 已知限制

- Accio 登录真实流程未完成；媒体功能目前只有 mock 验证。
- 本地网关 seller tools 需要本机 Accio Work 正在运行并已登录；不能只凭 Accio token 操作阿里后台。
- 视频只做到提交/查询/下载到素材库；没有上传到阿里后台。
- 详情图自动回填、批量生成、图片编辑 UI 未实现（`editImage` 客户端函数已有，界面未接）。
- 安装器未签名，SmartScreen 可能提示；Windows 真机与自动更新未验证。
- 真实阿里图片上传需重新授权；测试草稿 `product_id=1602075661489` 仍需人工清理。

## 7. 升级注意

- 版本号 `package.json` / `gui/package.json` 升到 0.6.0；构建脚本现在会把 `lib/accio-work.cjs` 复制进应用并生成 wrapper。
- 旧版本（v0.5.0）的阿里配置与 token 继续可用；Accio Work 登录为新增、独立文件 `accio-work.json`。
- `npm test` 新增 `node test/accio.mjs`。

## 资产

- `OpenAccio-0.6.0-windows-x64.zip`（便携包）
  - 大小：193,293,762 字节（184.3 MB）
  - SHA-256：`123cdb52c95f883f69eeadfdb23cc3cc17ae97e319c1f21c4001a913538ab6f9`
- `OpenAccio-Setup-0.6.0-x64.exe`（NSIS 安装器，**未签名**）
  - 大小：192,942,600 字节（184.0 MB）
  - SHA-256：`7f6b3cce8bda77651660c79b0ce85466280ea145d5301d1377622298429b003f`
- 对应 `.sha256` 文件随 Release 一并上传。
