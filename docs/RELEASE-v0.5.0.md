# OpenAccio v0.5.0 发布说明

> 发布日期：2026-12-31
> 目标平台：Windows 10/11 x64（Electron 桌面端）
> 本版本完成真实店铺链路验证，并新增 Schema 字段表单、队列重试、团队协作、技能/连接器市场、NSIS 安装器与安全文档。

## 1. 真实店铺链路验证

- 修复 OAuth 登录循环：授权链接不再带 `sp=icbu`。
- 修复 token 换取：`/auth/token/create` 同时传 `redirect_uri`、`simplify=true`、`language=en_US`。
- 真实 token 刷新成功。
- 真实读取：商品 137 条、类目、类目属性、Schema（类目 2123，49 字段）；图片上传成功；按真实 Schema 创建草稿 `product_id=1602075661489` 并回读；订单列表 1021 笔、订单详情成功。
- 真实返回差异与证据见 [REAL-ALIBABA-VALIDATION.md](REAL-ALIBABA-VALIDATION.md)。

## 2. Schema 与草稿能力

- Schema 字段表单：输入、下拉、多选、复杂分组、重复组（增/删）；覆盖类目属性、价格阶梯、交期、主图、详情模块。
- XML ↔ 表单双向：从 XML 载入表单；表单修改自动生成 XML。
- 草稿预览与差异对比：与基准草稿做文本差异，标出新增/删除。
- 队列重试与失败聚合：按 auth/permission/validation/network/rate_limit/unknown 归类；用户可见错误；指数退避；单条或批量重试。

## 3. 团队协作与记忆

- 新增团队页：成员名册、群聊（@ 提及）、共享任务板、长期记忆。
- 共享任务板与 `accio_task_*` 共用 `.openaccio/tasks.json`。
- 长期记忆写入/检索 `.openaccio/memory/MEMORY.md`。
- 实际多 Agent 执行仍由 DSH `subagent`/`agent-team` 在对话中完成。

## 4. 扩展能力

- 插件页新增技能市场（示例技能安装/卸载）、MCP 预设（sbroenne/CursorTouch）、平台连接器目录。
- Shopify：保存非敏感配置，使用 `OPENACCIO_SHOPIFY_ACCESS_TOKEN` 测试店铺信息（未真实验证）。
- Amazon/eBay/TikTok Shop/1688：仅保存配置占位，未实现实时 API。

## 5. 发布与安全

- 新增 NSIS 安装器构建脚本与 `installer/OpenAccio.nsi`（per-user 安装，未签名）。
- 新增 `scripts/sign-windows.mjs`（证书存储 SHA-1 或 PFX + 密码）。
- 自动更新：安装前备份旧版本，替换失败自动回滚。
- 安全审计与兼容性矩阵：[SECURITY-AUDIT.md](SECURITY-AUDIT.md)、[COMPATIBILITY.md](COMPATIBILITY.md)。
- 安装器/签名说明：[WINDOWS-INSTALLER.md](WINDOWS-INSTALLER.md)。

## 6. 验证

- `npm test`：unit / tools / mcp / alibaba / schema / team+market / library / updates / ops / demo 全通过。
- 渲染层 UI（mock 模式，无头 Chrome/CDP）：团队页、任务创建、技能安装、Schema 字段表单、价格阶梯添加均通过。
- 真实阿里 API：见真实验证文档。
- **未验证**：Windows 真机启动/安装/卸载、自动更新、安装器签名、正式发布/更新、Shopify 真实凭据、sbroenne/CursorTouch 真机。

## 7. 已知限制

- 测试草稿 `product_id=1602075661489` 仍在店铺草稿箱，需人工删除。
- 安装器未签名，SmartScreen 可能提示未知发布者；最小补充信息是代码签名证书。
- OpenAPI 商品 137 与卖家后台 367 口径不同，未对账。
- Schema 字段表单图片字段需 `URL|fileId`；平台级校验仍以接口返回为准。
- 非阿里连接器未实现实时 API；团队页不等于自动多 Agent 调度。
- 自动更新/安装器需 Windows 真机验收。

## 8. 升级注意

- 授权链接去掉 `sp=icbu`；旧 token 仍可使用，必要时重新授权。
- 订单方法改为 `alibaba.seller.order.list/get`；旧的自定义脚本如使用 `/alibaba/order/*` 需同步修改。
- 打包/安装脚本需要 NSIS 3.x；未安装时仍可使用便携 ZIP。

## 资产

- `OpenAccio-0.5.0-windows-x64.zip`（便携包，185MB）  
  SHA-256：`51d55b6fb6455a0cd78ac46b731b9f5d2c18b582996c063c8ae8e441135ee51d`
- `OpenAccio-Setup-0.5.0-x64.exe`（NSIS 安装器，184MB，**未签名**）  
  SHA-256：`6a663a1db922cd977d92c6e784c4b72bf8228f50ef6cfd06261835fc8d1c7c3c`
- 对应 `.sha256` 文件随 Release 一并上传。

