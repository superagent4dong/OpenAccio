# OpenAccio v0.4.0 — 自动更新 / 资料库 / 运营闭环 / MCP UI 自动化

本版围绕桌面端“可用、可更新、可运营”补齐闭环。

## 下载

- **OpenAccio-0.4.0-windows-x64.zip**（Windows 10/11 x64，解压后双击 `OpenAccio.exe`）
- OpenAccio-0.4.0-windows-x64.zip.sha256

## 新增

### 1. 自动升级更新

- 启动时、每 6 小时、以及设置页手动点击时检查 GitHub Releases 最新版本。
- 语义化版本比较；发现新版本在顶部显示横幅。
- 下载 `*-windows-x64.zip` 与 `.sha256`，校验通过后才允许安装。
- 安装：解压到用户目录 → 应用退出后由批处理替换文件并重启。失败时保留当前版本并提示手动下载路径。
- 当前版本由 `gui/package.json` 提供（`app.getVersion()`）；本版为 `0.4.0`。

### 2. 资料库双向读写

- 交付物与本地技能可打开、编辑、保存、删除。
- 写入采用临时文件 + 原子重命名，遇到 `EBUSY/EPERM/EACCES` 自动重试（最多 4 次）。
- 使用内容 SHA-256 作为 revision 做乐观并发控制；冲突时提示“覆盖保存 / 重新加载”。
- 读写失败返回明确错误并保留编辑内容。

### 3. 发布与运营闭环

- 类目 Schema 获取（`alibaba.icbu.product.schema.get`）与 XML 编辑；
- 草稿箱：保存本地草稿、载入、删除、加入队列；
- 人工确认后创建平台草稿（`schema.add.draft`）、正式发布（`schema.add`，确认词 `PUBLISH`）、更新（`schema.update`，确认词 `UPDATE`）；
- 批量队列：按序执行，失败记录原因；
- 审核状态同步：对有 `product_id` 的草稿调用商品详情更新状态；
- 店铺看板：商品/订单/草稿/队列/审计统计；一键生成日报 Markdown 到 `artifacts/`。

### 4. 桌面 UI 自动化 MCP

- 连接器页新增 MCP「测试」：实际握手并列出工具；状态显示“已连接 · N 个工具 / 连接失败”。
- 一键安装 **sbroenne Windows MCP**（下载 release ZIP 到 `%APPDATA%\OpenAccio\tools\sbroenne` 并写入配置）。
- 添加 **CursorTouch Windows-MCP** 预设（`uvx windows-mcp serve`，需要本机已安装 `uv`）。
- 实测：MCP 握手、`tools/list`、DSH 调用 `mcp__demo__ping` 成功。

### 5. 上游跟进

- `scripts/upstream-check.mjs`：检查 `@deepseek-ai/dsh` npm 版本与 accio work 官网下载版本；
- `.github/workflows/upstream-check.yml`：每周自动检查并在发现更新时创建 issue；
- `docs/UPSTREAM.md`：发现、影响评估、跟进边界、验证与回滚流程。

### 6. 阿里国际站 API 适配（按附件授权清单）

- 商品/类目改为附件清单中的方法名：`alibaba.icbu.product.list`、`alibaba.icbu.product.get`、`alibaba.icbu.category.get.new`；
- 新增 `alibaba.icbu.category.attribute.get`（`alibaba_category_attributes` 工具）；
- 保留 `schema.get / add / add.draft / update` 流程；
- 附件应用权限**不含订单接口**，订单工具需另行申请权限；
- 真实网关探测：附件 AppKey 可被 `open-api.alibaba.com` 识别，但 OAuth code 仍需店铺主账号在浏览器授权（**真实店铺数据尚未拉取**）。

## 验证

- `npm test`：unit / tools / mcp / alibaba / library / updates / ops / demo 全部通过。
- 无头 Chrome + CDP：运营页 Schema→草稿→发布确认、资料库编辑保存、MCP 测试与设置版本均通过。
- 真实网关：AppKey 解析成功（伪造 key 返回 InvalidAppKey）；OAuth 授权未完成。
- **未验证**：Windows 真机、自动更新批处理替换、sbroenne 实际安装、真实店铺 OAuth。

## 已知限制

- 自动更新安装方式为批处理替换 + 重启，尚未在 Windows 真机验证；失败时请手动下载 Release ZIP。
- Schema 编辑目前是 XML 编辑，不是逐字段表单；计划 v0.4.2 增强。
- 真实店铺 OAuth 授权需要你本人用主账号完成（回调 `https://www.alibaba.com`，授权后把 code 粘贴回连接器，或改成可接收的 HTTPS 回调）。
- 订单 API 未在当前应用权限内。
