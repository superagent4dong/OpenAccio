# 真实店铺链路验证记录（2026-12-31）

> 本文记录 OpenAccio 对真实阿里国际站测试店铺的只读/草稿验证。
> 所有账号、Cookie、授权 code、access_token、AppSecret 均已脱敏或未记录；
> 测试后已删除本机 Cookie/Token 临时文件。

## 1. 结论

真实链路已跑通：

1. OAuth 授权（修复 `sp=icbu` 导致登录循环）→ 换取 token → 刷新 token；
2. 读取商品列表、类目、类目属性、Schema；
3. 图片上传（photo bank）；
4. 按真实 Schema 创建商品草稿（未正式发布），并用 `schema.render.draft` 回读；
5. 读取订单列表与订单详情（`alibaba.seller.order.list/get` 已确认有权限）。

真实调用结果：

| 项目 | 结果 |
|---|---|
| 店铺账号 | `jacc***`（已脱敏），国家/地区 CN |
| 卖家后台 `index/isLogin` | `data: true` |
| OpenAPI 商品总数 | `total_item = 137` |
| 卖家后台商品总数 | `count = 367`（与 OpenAPI 口径不同，见 §4） |
| 类目根节点 | 返回 `category` 对象与 `child_ids` |
| Schema（类目 2123） | 49 个字段，6 个顶层必填 |
| 图片上传 | `file_id = 34985268257`，返回 CDN URL |
| 草稿创建 | `product_id = 1602075661489`，`biz_success = true` |
| 草稿回读 | `schema.render.draft` 返回 68,923 字符 XML |
| 订单列表 | `total_count = 1021` |
| 订单详情 | 顶层 `e_trade_id` 调用成功 |
| Token 刷新 | 成功，access/refresh token 均已更换 |

## 2. OAuth 修复与验证

### 2.1 根因

OpenAccio 生成的授权链接曾硬编码 `sp=icbu`。同一浏览器、同一 AppKey、同一登录态下的对照：

| 链接 | 页面表现 |
|---|---|
| 带 `sp=icbu` | 显示内嵌登录框和 `Sign in`，点击后跳登录页，回授权页仍显示 `Sign in` |
| 不带 `sp=icbu` | 显示“已检测到已登录，可立即授权”与 `Authorize` 按钮 |

结论：`sp=icbu` 让授权页走了另一套内嵌卖家登录组件，不识别已有登录态；`force_auth=true` 不是根因。

### 2.2 修复

- `lib/alibaba.cjs`：`buildAuthUrl` 默认 `sp = ""`，不再输出 `sp` 参数。
- `createToken`：换 token 时补上 `redirect_uri`、`simplify=true`、`language=en_US`。缺少 `redirect_uri` 时真实网关返回 `ServiceUnavailable`。
- `refreshToken`：同样补上 `simplify` 与 `language`。

### 2.3 真实验证

- 使用卖家后台登录态打开不带 `sp` 的授权页，出现 `Authorize`；点击后跳转 `https://www.alibaba.com/?code=...&state=...`。
- 用该 code 换取 token 成功：账号 `jacc***`，`country=CN`，access token 68 字符，refresh token 68 字符。
- 调用 refresh 成功：`changed=true`，access token 与 refresh token 均更新。

## 3. 真实接口差异与修正（逐项）

| # | 接口 | 实际返回/现象 | 修正 |
|---|---|---|---|
| 1 | OAuth authorize | 带 `sp=icbu` 登录循环 | 去掉 `sp` 参数 |
| 2 | `/auth/token/create` | 只传 code 返回 `ServiceUnavailable` | 同时传 `redirect_uri`、`simplify=true`、`language=en_US` |
| 3 | `/auth/token/refresh` | 真实刷新成功（补充参数后） | 传 `refresh_token`、`simplify`、`language` |
| 4 | `alibaba.icbu.product.list` | 缺少 `language` 返回 `MissingParameter` | 默认 `language=en_US` |
| 5 | `alibaba.icbu.product.get` | 传数字 `id` 返回 `InvalidParameter: null#product_id` | 传列表里的字符串 `product_id`（如 `Ck5u-...`） |
| 6 | `alibaba.icbu.category.get.new` | 返回 `{category:{category_id,child_ids,...}}`，不是数组 | 工具/UI 兼容 `category` 对象 |
| 7 | `alibaba.icbu.category.attribute.get` | 返回顶层 `attributes` | 兼容 `data.attributes` 与顶层 `attributes` |
| 8 | `alibaba.icbu.product.schema.get` | 非叶子类目返回 `API_SYSTEM_ERROR: The category is not a leaf category` | 使用叶子类目（本次 2123） |
| 9 | `alibaba.icbu.photobank.upload` | 缺少 `file_name` 返回 `MissingParameter` | 签名参数加 `file_name`/`extra_context`，multipart 文件字段为 `image_bytes` |
| 10 | `alibaba.icbu.product.schema.add.draft` | 成功返回顶层 `product_id` | 保存 `product_id` 并用 `schema.render.draft` 回读 |
| 11 | `alibaba.seller.order.list` | 顶层 `role` 不生效；要求 `param_trade_ecology_order_list_query` 内的 `role=seller` | 查询对象内放 `role:"seller"`，再传 `page_size/current_page` |
| 12 | `alibaba.seller.order.get` | 要求顶层 `e_trade_id` | 使用 `e_trade_id` 调用（`role` 不需要） |
| 13 | 卖家后台商品列表 | 返回 367 条 | 与 OpenAPI 的 137 条口径不同，分别记录 |

## 4. 卖家后台会话路线（备用）

参考仓库 `Moonlit-Pages/alibaba-seller-cli-and-mcp` 使用卖家后台 Cookie 直接调用 `us-productposting.alibaba.com` 等接口。本次用同一份 Cookie 验证：

- `https://business.alibaba.com/index/isLogin` 返回 `data: true`；
- `https://i.alibaba.com/` 可见 My Alibaba / 经营管理 / 订单；
- `asyQueryProductsList.do` 返回 `count: 367`；
- `asyQueryCategorysList.do` 返回类目。

限制：

- 该路线能读卖家后台数据，但**不能替代 OpenAPI OAuth**；参考仓库的 Schema 草稿发布仍走 OpenAPI。
- OpenAPI 商品列表 137 条与卖家后台 367 条不一致，说明两者可见范围/状态过滤不同；未做逐条对账。
- 当前不把卖家后台 Cookie 作为正式连接器，避免把浏览器登录态耦合进桌面应用；仅作为兼容/排障备用。

## 5. 未做/未验证

- 没有正式发布（`schema.add`），只创建草稿。
- 没有删除测试草稿；如需清理，请在卖家后台草稿箱手动删除 `product_id=1602075661489`。
- 没有在 Windows 真机执行 `npm test`、自动更新、NSIS 安装器与签名验证。
- 没有做订单全量翻页、退款、物流、发货等写操作。
- 没有把任何 Cookie、Token、AppSecret 写入仓库；测试后本机临时文件已删除。

## 6. 最小补充信息（如要继续扩展）

- 如需验证正式发布与审核：需要测试店铺允许发布测试商品，并提供一次人工确认。
- 如需代码签名：需要 Windows 代码签名证书（证书存储 SHA-1 或 PFX + 密码）。
- 如需 Windows 真机验收：需要一台 Windows 10/11 x64 测试机与测试账号。

