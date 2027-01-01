# Accio Work 登录、媒体接口与本地网关

> 版本：OpenAccio v0.6.0（2026-12-31）
> 依据：Accio Work 0.44.2 `app.asar` 静态分析、`phoenix-gw.alibaba.com` 无凭据探测、本地 mock 单测，以及社区参考实现 [Moonlit-Pages/alibaba-seller-cli-and-mcp](https://github.com/Moonlit-Pages/alibaba-seller-cli-and-mcp)。
> 本文不包含任何真实账号、密码、Cookie 或 token。

## 1. 登录（OAuth 2.0 + PKCE）

OpenAccio 的“Accio Work 账号”登录是自行实现的 OAuth PKCE 客户端，不复用浏览器里已有的 Accio 会话。

### 1.1 生成登录 URL

`lib/accio-work.cjs` → `buildLogin({ port, language, utdid })`：

- `code_verifier`：48 字节随机数，base64url；
- `code_challenge`：`base64url(sha256(code_verifier))`，`code_challenge_method=S256`；
- `state`：32 字节随机数，hex；
- `ttid`：`ttid_` + 32 位 hex；`startup_trace_id`：`startup_` + 32 位 hex；`launcher_timestamp`：毫秒时间戳；
- `utdid`：首次生成 `utd-<毫秒>-<16位hex>` 并写入 `accio-work.json` 复用；
- 回调：`http://127.0.0.1:<port>/auth/callback?login_trace_id=…&startup_trace_id=…&launcher_timestamp=…`。

最终登录地址：

```text
https://www.accio.com/login?return_url=<编码后的回调地址>&state=<state>&code_challenge=<challenge>&code_challenge_method=S256&client_id=accio-work&utdid=<utdid>&ttid=<ttid>&language=zh
```

### 1.2 本地回调服务器

- 主进程启动 `127.0.0.1` 的 HTTP 服务器，默认端口 `4097`，被占用时依次尝试 `4098–4125`；
- 只接受 `/auth/callback`；校验 `state` 必须与本次登录一致；
- 10 分钟未回调视为超时；
- 成功后写 token 并给页面返回一个提示页，同时通过 `accio-auth` 事件通知渲染层刷新状态。

**未验证**：Accio 登录页是否接受非 4097 端口的 `return_url`。由于本机 Accio Work 自身会占用 4097 作为本地网关端口，OpenAccio 通常会自动改用 4098+；这一点要在真实 Windows 环境确认。

### 1.3 换取 token

```http
POST https://phoenix-gw.alibaba.com/api/oauth/token
Content-Type: application/json

{"code":"<授权码>","codeVerifier":"<code_verifier>","clientId":"accio-work","redirectUri":"<回调 URL>"}
```

响应（成功）：`{ "success": true, "data": { "accessToken", "refreshToken", "expiresAt", "sgcookie" } }`。`expiresAt` 为秒（也兼容毫秒，按是否大于 1e12 判断）。

无效 code 的真实探测结果（2026-12-31，未使用任何真实凭据）：

```json
{"success":false,"code":"90001","message":"invalid_code","data":null}
```

HTTP 状态为 200，说明请求格式与参数名被网关识别。

### 1.4 刷新与用户信息

- 刷新：`POST /api/auth/refresh_token`，body `{ accessToken, refreshToken }`；
- 用户信息：`POST /api/auth/userinfo`，body `{ accessToken }`；无效 token 实测返回 `{"success":false,"code":"401","message":"NOT_LOGIN"}`；
- 请求头：`x-app-version: 0.44.2`、`x-platform: pc-win`、`x-os: win32`、`x-utdid: <utdid>`；
- OpenAccio 在 token 距过期 2 分钟内或在用户点“刷新”时自动刷新。

### 1.5 本地存储

- 文件：`%APPDATA%\OpenAccio\accio-work.json`（Electron `app.getPath('userData')/accio-work.json`）；
- `token` 字段用 Electron `safeStorage` 加密为 base64（不可用时回退明文，与阿里 token 同一策略）；
- `utdid` 与 `user` 明文保存；
- 登出会清除 token 与 user，并关闭本地回调服务器。

## 2. 媒体接口

### 2.1 图片生成（SSE）

```http
POST https://phoenix-gw.alibaba.com/api/media/image/generate/stream
Accept: text/event-stream
Content-Type: application/json
```

body（基于原版 `ht/gt` 还原）：

```json
{
  "accessToken": "<token>",
  "operation": "IMAGE_GENERATION",
  "modelCode": "gemini-3-pro-image",
  "prompt": "...",
  "messageId": "<uuid>",
  "requestId": "<uuid>",
  "clientVersion": "0.44.2",
  "aspectRatio": "1:1",
  "resolution": "2K",
  "size": "1024x1024"
}
```

- 编辑图：`POST /api/media/image/edit/stream`，`operation: IMAGE_EDIT`，并带 `referenceImages`（`[{ url }]` 或等价结构，最多 14 张）；
- 模型：`gemini-3-pro-image`（默认）、`gemini-3.1-flash-image`、`gpt-image-2`；
- 解析：等待 `event: result` 的 `data:` JSON；结果取 `data.url` 或 `data.base64`；没有 `result` 时回退到最后一个 `data`；
- 生成的图片由 OpenAccio 下载/解码到 `<工作区>/.openaccio/media/`。

**未验证**：没有取得真实 Accio token，图片接口只通过本地 mock 测试，未真实验证返回结构。

### 2.2 视频生成（异步）

| 接口 | 用途 | body 关键字段 |
|---|---|---|
| `POST /api/video/generate` | 提交任务 | `accessToken`、`model_code`、`mode`（t2v/i2v/r2v/video-edit）、`prompt`、`image_url`、`image_urls`、`references`、`reference_images`、`duration`、`resolution`、`ratio`、`output_name`、`seed`、`watermark` |
| `POST /api/video/query` | 查询任务 | `accessToken`、`taskId` |
| `POST /api/video/models` | 模型目录 | `accessToken` |

已知模型（来自原版模型目录）：

| provider | 模型 | 说明 |
|---|---|---|
| `google-veo` | `veo-3.1-fast-generate-001` | 默认 Veo 3.1 Fast |
| `happyhorse` | `happyhorse-1.0-t2v` / `i2v` / `r2v` / `video-edit` | 支持 5–10 秒、720P/1080P、16:9/9:16/4:3/3:4/1:1 |
| `omni` | `gemini-omni-flash-preview` | 多模态视频 |

无 token 探测：`/api/video/models` 与 `/api/video/query` 返回 `{"success":false,"code":"401","message":"NOT_LOGIN"}`；`/api/video/generate` 无 token 时返回 HTTP 200 但内容是阿里 anti-bot 页面（不可作为正常响应）。

**未验证**：真实视频提交、查询、模型目录均未在取得 Accio token 后测试。

### 2.3 其他云端接口

原版还有 `/api/media/catalog`、`/api/video/estimate`、`/api/video/model/route`、`/api/video/upload`、`/api/image/cdn/upload`、`/api/image/asset/query` 等；OpenAccio v0.6.0 未全部接入，其中 `/api/media/catalog` 有客户端函数但界面未使用。

## 3. 用 Accio 账号操作阿里国际站后台

### 3.1 已确认的事实

- 直接探测云端 `GET /connectors`、`GET /api/connectors`、`GET /api/auth/status` 均返回 404（2026-12-31 无凭据探测）；
- `GET /connectors` 等连接器路由存在于 **Accio Work 桌面应用的本地网关**（默认 `http://127.0.0.1:4097`），不是可直接用 Accio token 调用的云端 API；
- Accio Work 桌面端启动本地网关，把 URL、用户名、密码写入：

```text
~/.accio/accounts/<account>/.accio/runtime/gateway-cli.json
```

（Windows 为 `%USERPROFILE%\.accio\accounts\<account>\.accio\runtime\gateway-cli.json`）。

### 3.2 OpenAccio 的调用方式（`gui/lib/accio-gateway.js`）

- `findGateway()` 扫描上述路径，取 `createdAt` 最新的账号；可用 `ACCIO_GATEWAY_URL` 覆盖 URL；
- HTTP Basic Auth：`username:password`（`gateway-cli.json` 中给出的凭据）；
- 列出工具：`GET /mcp/proxy/tools`；
- 调用工具：`POST /mcp/proxy`，body `{ name, arguments, server? }`；
- 连接器账号列表：读取同目录 `connected-accounts.json` 的 `alibaba.accounts`（非必需）；
- 界面：连接器页 → “Accio Work 账号”卡片下半部分 → “加载 seller tools” → 选工具 → 填参数 JSON → 调用 → 显示结果。

### 3.3 限制

- **必须**本机安装并正在运行 Accio Work，且已登录/已连接阿里国际站；OpenAccio 自己的 Accio OAuth 登录不会启动这个本地网关；
- OpenAccio 读取的是 Accio Work 写入的本地网关密码，属于本机可信应用间的配合；如 Accio Work 更改目录/协议，需适配；
- seller tools 的完整工具名与参数以实际网关返回为准；v0.6.0 不硬编码 285 个工具，只做通用列出/调用；
- **未验证**：本机没有运行 Accio Work，未在真实 Windows 上验证网关连接与 seller tools 调用。

### 3.4 因此当前的能力边界

| 能力 | 依赖 | 状态 |
|---|---|---|
| Accio 账号 OAuth 登录 | 浏览器 + 本地回调 | 已实现；真实登录被滑块验证码阻断，未取得 token |
| 图片/视频生成 | Accio access token | 已实现；接口无真实 token 验证 |
| 用 Accio 身份操作阿里后台 | 本机 Accio Work 已运行并登录 | 已实现候选调用；未真实验证 |

## 4. 安全说明

- 不保存用户密码；登录只通过浏览器 + PKCE 完成；
- 不在日志、审计、渲染层暴露 access token / refresh token / 网关密码；
- 网关密码只用于本机 127.0.0.1 的 Basic Auth；`gateway-cli.json` 不被复制进仓库；
- 上传阿里图片银行仍走既有的阿里 OpenAPI 授权与 `photobank.upload`，需要用户已授权阿里国际站；
- 文中探测均为无凭据/无效 code 请求，未接触真实店铺数据。

## 5. 复现验证

```sh
npm test                 # 含 test/accio.mjs：登录 URL/PKCE、token 交换、刷新、userinfo、图片 SSE、视频、网关、模板/素材
node test/accio.mjs      # 单独运行 Accio 测试
```

界面验证（预览模式）：`gui/renderer/index.html` 用无头 Chrome 打开，连接器页登录、设计页生成/选择/上传/回填均可用 mock 跑通；mock 数据不代表真实接口结果。
