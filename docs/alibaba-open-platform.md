# 阿里国际站（ICBU）开放平台接入指南：授权、数据读取与商品发布

> 目标：让 OpenAccio 获得店铺授权，读取后台商品/订单数据，并按平台 Schema 上传图片、发布产品。
> 状态：**v0.5.0** 真实店铺链路已跑通：OAuth（去掉 `sp=icbu` 修复登录循环）、token 换取/刷新、商品/类目/Schema 读取、图片上传、草稿创建/回读、订单列表/详情。`schema.add` / `update` 正式发布仍需二次确认，**真实正式发布未验证**。差异与证据见 [REAL-ALIBABA-VALIDATION.md](REAL-ALIBABA-VALIDATION.md)。

## 0. 结论先行

- 国际站后台数据没有“个人直接授权”的入口，必须走**国际站开放平台（openapi.alibaba.com）的 OAuth**。
- 需要：**企业认证的卖家账号**、**主账号/管理员**、**自研（商家后台系统）应用审核通过**、**对应 API 权限包审核通过**。
- `AppKey`/`AppSecret` 只是应用身份，**不等于接口权限**；未获批的接口调用会返回无权限。
- 发布产品不是单个 JSON 接口：**图片银行上传 → 类目 `schema.get` 取 XML 规则 → 填 XML → `schema.add.draft` / `schema.add` → 查审核状态**。
- 授权令牌按“应用 + 店铺账号”发放；`code` 一次性、有有效期，`access_token` 过期要用 `refresh_token` 刷新。

## 1. 前置条件

1. 企业认证的 Alibaba.com 国际站卖家账号（有店铺）。
2. 店铺主账号或有管理权限的账号；授权时建议用主账号。
3. 在开放平台创建**商家后台系统 / 自研商家应用**（Merchant Backend System）。
4. 准备一个已在应用里登记的回调地址 `redirect_uri`（OAuth 授权后跳转）；桌面端可用本地 loopback 回调，但**以控制台是否接受为准**，不接受时用 HTTPS 中转页。
5. 申请 API 权限包：商品读写、类目、图片银行、订单等（按业务需要）。

## 2. 创建应用，拿到 AppKey / AppSecret

1. 主账号登录 <https://openapi.alibaba.com>（International Open Platform）。
2. 进入 **应用管理（App Management）→ 创建应用 / 应用凭证（App Certificate）**。
3. 应用类型选择 **商家后台系统 / 自研商家应用**（不同账号看到的名称可能略有不同，核心是“自用、绑定自己店铺”）。
4. 填写应用名称、用途（例如“自有店铺商品管理与发布”）、回调地址、企业资质与联系人。
5. 提交审核。通过后在应用详情获取：
   - `AppKey`（client_id）
   - `AppSecret`（只保存在服务端/本机，不放进前端、日志或提交记录）
6. 在应用里**申请 API 权限**并等待审批：
   - 商品：列表、详情、类目、商品发布（schema.get / schema.add / schema.update）
   - 图片：图片银行上传
   - 订单：订单列表、订单详情

## 3. OAuth 2.0 授权流程

> 网关与授权域名可能随平台版本变化，**以控制台/文档给出的地址为准**。常见两套：
>
> | 用途 | 新统一平台 | 旧/国际站网关示例 |
> |---|---|---|
> | 授权页 | `https://open-api.alibaba.com/oauth/authorize` | `https://openapi-auth.alibaba.com/oauth/authorize` |
> | REST 网关 | `https://open-api.alibaba.com/rest` | `https://openapi-api.alibaba.com/rest` |
> | 旧版 sync 网关 | `https://open-api.alibaba.com/sync` | `https://openapi-api.alibaba.com/sync` |

### 3.1 生成授权链接

```text
https://open-api.alibaba.com/oauth/authorize
  ?response_type=code
  &client_id=你的AppKey
  &redirect_uri=你在控制台登记的回调地址
  &state=随机防CSRF字符串
```

用户在浏览器里用店铺主账号登录并同意授权，回调 URL 会带上 `?code=...`。`code` 一次性有效（通常约 30 分钟）。

### 3.2 code 换 token

```text
POST/GET {REST_BASE}/auth/token/create
参数：app_key、timestamp(毫秒)、sign_method=sha256、code、sign
```

返回 `access_token`、`refresh_token`、`expires_in`、`refresh_expires_in`、`account`、`seller_id` 等。

### 3.3 刷新 token

```text
{REST_BASE}/auth/token/refresh    参数：refresh_token
```

### 3.4 请求签名（REST 网关）

1. 收集所有参数（除 `sign`），按 key ASCII 升序；
2. 拼成 `apiPath + key1value1 + key2value2...`（点号方法名 `alibaba.icbu.product.schema.get` 也作为一个参数参与排序）；
3. 用 `AppSecret` 做 HMAC-SHA256，结果转**大写十六进制**；
4. 系统参数：`app_key`、`timestamp`、`sign_method=sha256`，需要登录态的接口再加 `access_token`。

Node.js 最小示例：

```js
import crypto from "node:crypto";

const BASE = "https://open-api.alibaba.com/rest"; // 以控制台文档为准
function sign(api, secret, params) {
  const base = api + Object.keys(params).sort().map((k) => k + params[k]).join("");
  return crypto.createHmac("sha256", secret).update(base).digest("hex").toUpperCase();
}

async function call(api, params, { appKey, appSecret, accessToken }) {
  const p = { app_key: appKey, timestamp: String(Date.now()), sign_method: "sha256", ...params };
  if (accessToken) p.access_token = accessToken;
  const pathStyle = api.startsWith("/");
  if (!pathStyle) p.method = api; // 点号方法名作为参数参与签名
  p.sign = sign(api, appSecret, p);

  const url = new URL(pathStyle ? BASE + api : BASE);
  for (const [k, v] of Object.entries(p)) url.searchParams.set(k, v);
  return (await fetch(url)).json();
}

// code 换 token
const tokens = await call("/auth/token/create", { code: "回调里的code" }, { appKey, appSecret });
```

> 图片银行上传走旧版 `/sync` 网关：签名不拼 `apiPath`，token 参数名是 `session`，返回可能是 `<method>_response` 包装；以控制台文档为准。

## 4. 读取后台数据

拿到 token 后，调用你应用已获批的接口（名称以权限清单为准）：

| 用途 | 常见接口 |
|---|---|
| 商品列表 | `alibaba.icbu.product.list` |
| 商品详情 | `alibaba.icbu.product.get` |
| 商品上架/审核状态 | `alibaba.icbu.product.status` 或详情字段 |
| 类目树 | `alibaba.icbu.category.get` |
| 类目属性 | `alibaba.icbu.category.attribute.get` / `alibaba.icbu.category.level.attr.get` |
| 订单列表 / 详情 | `alibaba.icbu.order.list` / `alibaba.icbu.order.get` |
| 商品分组 | `alibaba.icbu.product.group.get` |

也可以使用路径式接口，如 `/alibaba/icbu/product/get/v2`、`/alibaba/icbu/category/get/v2`。

## 5. 上传图片 + 发布产品

1. **上传图片**：`alibaba.icbu.photobank.upload`（旧 `/sync` 网关，multipart 文件）→ 得到图片 URL / 图片 ID。
2. **取类目发布规则**：`alibaba.icbu.product.schema.get`

   ```json
   {
     "publish_type": "default",
     "cat_id": "你的叶子类目ID",
     "language": "en_US",
     "version": "trade.1.1"
   }
   ```

   返回一个 `<itemSchema>` XML，包含必填字段、可选字段、属性选项、图片数量等规则。
3. **按规则填写 XML**：标题、关键词、主图/详情图、价格阶梯、MOQ、类目属性、详情模块、物流/包装等；缺必填项会发布失败。
4. **提交发布**：`alibaba.icbu.product.schema.add`（建议先 `alibaba.icbu.product.schema.add.draft` 存草稿）

   ```json
   {
     "param_product_top_publish_request": "{\"publish_type\":\"default\",\"cat_id\":\"123\",\"language\":\"en_US\",\"version\":\"trade.1.1\",\"xml\":\"<itemSchema>...</itemSchema>\"}"
   }
   ```

   返回 `product_id` 与 `biz_success`。
5. **查状态/审核**：发布后通常进入平台审核，不等于立即上线；用商品详情/状态接口查审核结果。
6. **修改**：`schema.render.draft` 读取草稿 → 修改 XML → `alibaba.icbu.product.schema.update`。

建议默认先存草稿（`add.draft`），人工确认后再 `add` / `update`，避免批量发布错误商品。

## 6. 接入 OpenAccio 的设计

### 方案 A：原生连接器（v0.3.0 已实现，v0.4.0 补齐运营闭环）

- 设置/连接器页新增“连接阿里国际站”：填写 AppKey / AppSecret，打开授权链接；
- 本地 `127.0.0.1` 回调接收 `code`（控制台不接受 http 回调时，改用 HTTPS 中转页）；
- token 用系统凭据加密存储（Electron `safeStorage`），自动刷新；
- 已实现 Agent 工具：
  - `alibaba_product_list` / `alibaba_product_get` / `alibaba_product_status`
  - `alibaba_order_list` / `alibaba_order_get`（需要订单权限；当前测试应用已验证有权限）
  - `alibaba_category_get` / `alibaba_category_attributes` / `alibaba_schema_get`
  - `alibaba_upload_image`
  - `alibaba_publish_product`（默认 `draft=true`；正式发布需 `confirm=true` 且 `confirmation_text=PUBLISH`）
  - `alibaba_audit_log`
- 桌面端「运营」页：Schema 表单、草稿箱、确认发布/更新、批量队列、审核同步、店铺看板、日报。
- 写操作记录到工作区 `.openaccio/audit.jsonl`；AppSecret 与 token 用 Electron `safeStorage` 加密。

### 方案 B：先接开源 MCP 过渡

`alibaba-seller-mcp` 已实现 OAuth、商品、订单、图片上传与 schema 发布，可作为 DSH 的 MCP server：

```yaml
- id: mcp-alibaba
  name: '@deepseek-ai/dsh-mcp-client'
  config:
    serverName: alibaba
    transport: stdio
    command: python
    args: ['-m', 'alibaba_seller_mcp']
    env:
      ALIBABA_APP_KEY: !!js process.env.ALIBABA_APP_KEY
      ALIBABA_APP_SECRET: !!js process.env.ALIBABA_APP_SECRET
      ALIBABA_REDIRECT_URI: !!js process.env.ALIBABA_REDIRECT_URI
```

（第三方项目，OpenAccio 尚未在本机集成测试；需先安装并完成它自己的 OAuth 授权。）

### 需要你提供的最小信息

1. `AppKey`、`AppSecret`（不要发在公开 issue 里）；
2. 已审批的 API 清单；
3. 已登记的回调地址（或允许本地 loopback 回调）；
4. 要授权的店铺主账号（授权动作由你本人在浏览器完成）。


## 6.1 附件应用权限与真实网关探测（2026-12-31）

> 附件中的 AppKey/AppSecret 仅在本机使用，未写入仓库、未上传 GitHub。

应用权限清单（来自附件 API 列表）覆盖：

- 商品：`alibaba.icbu.product.list`、`product.get`、`product.update`、`schema.get`、`schema.add`、`schema.add.draft`、`schema.update`、`product.schema.render`、`product.schema.render.draft` 等；
- 类目：`alibaba.icbu.category.get.new`、`category.attribute.get`、`category.attr.get`、`category.level.attr.get`、`category.schema.level.get`；
- 图片：`alibaba.icbu.photobank.upload`、`photobank.list`、`photobank.group.operate`；
- 其他：商品分组、橱窗、视频、库存、商品质量分等。
- **不含订单接口**（`alibaba.icbu.order.*` 未出现在清单中）。

本机探测结果：

- 授权地址：`https://open-api.alibaba.com/oauth/authorize`；**不要带 `sp=icbu`**（会导致登录循环）；`force_auth=true` 可选；
- 回调地址：`https://www.alibaba.com`（非本地 loopback，因此需手动粘贴 `code`，或在控制台改为可接收的 HTTPS 回调）；
- AppKey 可被 `open-api.alibaba.com/rest` 识别：伪造 key 返回 `InvalidAppKey`，附件 key 返回 `ServiceUnavailable`（ISP）；
- 用无效 code 调 `/auth/token/create` 仍返回 `ServiceUnavailable`，因此**必须使用真实授权 code** 才能获取 token；
- 真实 token 获取与商品/订单读取已完成（本机验证记录，不含凭据）。

## 6.2 需要你提供的最小信息

1. 用店铺**主账号**打开连接器生成的授权链接并同意授权；
2. 授权后把跳转 URL 中的 `code` 粘贴回连接器（或提供可接收回调的 HTTPS 地址）；
3. 如要读订单：在开放平台为应用申请订单 API 权限；
4. 不需要把 AppSecret/密码发在聊天或 issue 里（已通过附件提供，仓库不保存）。

## 7. 常见坑

- `redirect_uri` 与 OAuth 请求不一致 → 授权被拒；
- `code` 只能用一次，约 30 分钟过期；
- 未申请对应 API 权限 → 无权限 / ISV 错误；
- token 过期不刷新 → 401 / 授权失效；
- 类目选错、必填属性缺失、图片不合规 → 发布失败或审核驳回；
- 商品发布、改价、库存属于真实业务写入，需要人工确认与审计；
- 不要用浏览器 RPA 抓后台替代官方 API，稳定性差且有风控风险。

## 8. 参考

- [Alibaba.com Open Platform 文档](https://openapi.alibaba.com/doc/api.htm)
- [商品发布接入文档（schema.get → schema.add）](https://api.alidayu.com/docs/doc.htm?treeId=456&articleId=119213&docType=1)
- [alibaba-seller-mcp（OAuth + 发布实现）](https://github.com/YoTro/alibaba-seller-mcp)
- [opencli-plugin-alibaba-api（OAuth 端点与商品/订单示例）](https://github.com/lcturing0/opencli-plugin-alibaba-api)
- [Alibaba.com seller connector 配置说明](https://github.com/Orkas-AI/Orkas/blob/main/resources/connectors/setup/alibaba-com-seller.md)
