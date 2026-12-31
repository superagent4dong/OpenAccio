# 原版 accio work 如何接入阿里国际站后台（事实 / 推测）

> 分析对象：accio work v0.44.2（Windows 安装包）静态解包结果。
> 证据来自 [docs/evidence/](evidence/) 与 [REA-accio-work.md](REA-accio-work.md)；**未做运行时抓包、未登录真实店铺**，因此运行时细节标注为推测。
> 本文不包含任何账号、密码、AppSecret 或 token；附件中的测试凭证仅在本机使用，未入库。

## 1. 一句话结论

已确认：accio work 具备**连接器（connectors）+ 店铺登录态管理（store-auth / password-vault）+ 浏览器自动化（browser-tool + Chrome Relay 扩展）**三条链路；国际站相关入口包括 `/connectors/alibaba/cli-accounts`、`alibaba.com` 域下的 `aw-auto-login` 路径，以及与 `gateway.1688.com`、`aipro.alibaba.com` 的云端交互。

**推测**：它并非只走一条官方 OpenAPI，而是“**OAuth/连接器管理授权 + 云端网关代理 + 已登录浏览器自动化（RPA）**”的混合方式；读操作优先走连接器/云 API，写操作（发品、改价等）很可能通过带登录态的浏览器页面完成。由于缺少抓包与真实操作录屏，无法断言每条读写具体走哪个接口。

## 2. 已确认事实（带证据）

| # | 事实 | 证据 |
|---|---|---|
| 1 | 本地网关存在连接器路由：列表、详情、回调、受管授权、远程店铺授权；包含阿里相关 `GET /connectors/alibaba/cli-accounts` | [gateway-api-list.txt L178-L188](evidence/gateway-api-list.txt#L178-L188) |
| 2 | 存在店铺登录态管理：`GET /store-auth/entries`、`GET /store-auth/mode`、`POST /store-auth/check`、`POST /store-auth/ensure-login` | [gateway-api-list.txt L340-L341](evidence/gateway-api-list.txt#L340-L341)、[L1004-L1005](evidence/gateway-api-list.txt#L1004-L1005) |
| 3 | 存在密码/凭据库：`GET /password-vault/accounts`、`POST /password-vault/credentials/get` | [gateway-api-list.txt L292](evidence/gateway-api-list.txt#L292)、[L924](evidence/gateway-api-list.txt#L924) |
| 4 | 存在浏览器自动化宿主：`/browser-tool/capabilities`、`/browser-tool/execute`、`/browser-tool/status/:runId` 等 | [gateway-api-list.txt L161-L162](evidence/gateway-api-list.txt#L161-L162)、[L657-L660](evidence/gateway-api-list.txt#L657-L660) |
| 5 | 安装包包含 Chrome 扩展 `chrome-extension/accio-browser-relay`、`iab-guard-extension`，以及 `playwright-core`、`patchright-core` | [REA-accio-work.md](REA-accio-work.md) 浏览器自动化行；`asar-top-files` |
| 6 | 应用内出现 `https://www.alibaba.com/product-detail/aw-auto-login`、`gateway.1688.com`、`aipro.alibaba.com`、`phoenix-gw.alibaba.com` 等域名 | [REA-accio-work.md 6.2 节](REA-accio-work.md)；源码字符串抽取 |
| 7 | 云网关承担模型、模型目录、配置、特性开关与同步：`phoenix-gw.alibaba.com`、`/api/adk/llm`、`/api/llm/config/v2` | [REA-accio-work.md 4/5 节](REA-accio-work.md) |
| 8 | 存在 `store-auth-*.js` 与 `gw-store-auth-*.js` 代码块（说明登录态管理是独立模块） | [asar-top-files.txt L78](evidence/asar-top-files.txt#L78)、[L120](evidence/asar-top-files.txt#L120) |

## 3. 推测的授权与请求链路

### 3.1 授权流程（推测）

1. 用户在“连接器/店铺”里点击连接 → 本地网关 `/connectors/:id/managed-auth/:operationId` 发起受管授权（或打开浏览器让用户登录）。
2. 若为官方 OAuth：浏览器完成登录/同意后回调 `/connectors/:id/callback`，连接器服务保存授权；表单中 `redirect_uri` 在应用侧固定。
3. 若为浏览器登录态：通过 `store-auth/mode` 选择模式，`store-auth/check` 检查登录，`store-auth/ensure-login` 在需要时拉起登录；凭据可来自 `password-vault`。
4. 登录态/令牌由本地网关持有；云端网关可代持部分 token（`/connectors/:id/remote-store-authorizations` 暗示“远程店铺授权”）。

### 3.2 请求链路（推测）

- **读**：`Agent 工具 → 本地网关 → 连接器/云端网关 → 阿里接口`；或 `browser-tool → Chrome Relay 扩展 → 已登录页面抓取`。
- **写**：更可能 `browser-tool → 系统 Chrome/内置 profile → 阿里卖家后台页面` 完成发品、改价、上下架（页面交互更贴近卖家后台且不受 API 权限限制）；也可能存在 API 写路径，但目前无法确认。
- **登录态保存**：`password-vault`（凭据库）+ `store-auth`（会话/登录检查）+ 浏览器 profile；本地加密由 `desktop-credential-cipher` 的机制承担（静态 chunk 证据，未验证具体算法）。
- **刷新**：官方 OAuth 通常有 refresh_token；浏览器会话则依赖 profile 与 `ensure-login` 在失效时重新登录。

### 3.3 读/写入口对照（推测）

| 操作 | 最可能入口 | 依据 |
|---|---|---|
| 商品/订单列表与详情 | 连接器 API（云端代理）或页面抓取 | `/connectors/*`、`remote-store-authorizations`、`browser-tool` |
| 图片上传 | 卖家后台页面或开放平台图片银行 | 存在 browser-tool 与连接器；未见固定方法名 |
| 发布/更新商品 | 已登录浏览器自动化（RPA）或开放平台 schema API | `aw-auto-login`、Chrome Relay、`browser-tool/execute` |
| 店铺授权/换号 | 连接器回调 + store-auth | `/connectors/:id/callback`、`/store-auth/*` |

## 4. 与 OpenAccio 的差异

- OpenAccio v0.4.0 走**官方 OpenAPI**：`open-api.alibaba.com` OAuth（`sp=icbu` + `force_auth=true`）+ 开放平台已审批 API；不依赖浏览器登录态、不做网页抓取。
- accio work 更像“云端连接器 + 浏览器 RPA”的混合：好处是覆盖未被 API 开放的后台操作，代价是依赖浏览器、易受页面改版影响、授权边界更难审计。
- OpenAccio 当前已实现：OAuth、加密 token、自动刷新、商品/订单/类目只读、图片上传、`schema.get`/`add.draft`/`schema.update`、写操作二次确认与审计。

## 5. 尚缺信息（最小补充清单）

若要**实证**上述推测，需要以下任意一项：

1. 一台 Windows 测试机 + accio work 测试账号（非生产主账号优先）；
2. 允许在测试机上抓包（Fiddler / mitmproxy）或导出 `%APPDATA%` 下 accio work 的连接器/登录状态文件（脱敏后）；
3. 录屏一次“连接阿里国际站 → 读商品 → 发布商品”的完整操作；
4. 如果是抓包，需要提供**请求 URL、方法、请求头（脱敏）、请求体字段名**，不需要提供明文 AppSecret/token。

> 附件已提供 AppKey/AppSecret；本机只用于真实网关探测，未写入仓库。当前探测结果：AppKey 可被网关识别（伪造 key 返回 InvalidAppKey，当前 key 返回 ServiceUnavailable/ISP），但 OAuth code 仍需你本人在浏览器用店铺主账号登录授权。
