# OpenAccio 兼容性矩阵（v0.7.0）

> 开发/构建环境：Linux x64（本机）；目标运行环境：Windows 10/11 x64。
> “已验证”指本机真实执行；“代码支持”指已实现但未在对应真机跑过。

## 操作系统

| 环境 | 状态 | 说明 |
|---|---|---|
| Windows 11 x64（23H2/24H2） | 代码支持，未真机验证 | Electron 45.8.3 + Node 22.23.2；需 Windows 真机跑 `npm test`、安装器、自动更新 |
| Windows 10 22H2 x64 | 代码支持，未真机验证 | 同上；不支持 32 位 |
| Linux x64 | 已验证（开发/测试） | 单测、真实阿里 API、NSIS 交叉编译、CDP 界面冒烟 |
| macOS | 不支持 | 产品定位仅 Windows 桌面 |

## 运行时与依赖

| 组件 | 版本 | 状态 |
|---|---|---|
| Electron | 45.8.3 | 打包指定版本；Linux 上未启动 Electron 主进程（用渲染层 mock/CDP 验证） |
| 内置 Node | 22.23.2 | 打包内置；开发机 Node 24 跑测试 |
| DSH | 0.4.0-rc.1 | pin 在 `gui/lib/core.js`；`docs/UPSTREAM.md` 记录升级流程 |
| NSIS | 3.08 | 本机 Linux 交叉编译；生成 Windows 安装器 |
| Python | 3.11+（构建脚本） | 仅构建时需要，运行时不需要 |

## 功能兼容

| 能力 | 状态 | 证据/限制 |
|---|---|---|
| 阿里 OAuth / token 刷新 | 已真实验证 | 无 `sp` 授权、`redirect_uri` 换 token、refresh 成功 |
| 商品/类目/Schema 读取 | 已真实验证 | 137 商品、类目 2123 Schema 49 字段 |
| 图片上传 | 已真实验证 | `photobank.upload` 返回 file_id/CDN URL |
| 草稿创建/回读 | 已真实验证 | `product_id=1602075661489`，未正式发布 |
| 订单列表/详情 | 已真实验证 | `alibaba.seller.order.list/get`；订单详情含买家/卖家敏感信息 |
| 正式发布/更新 | 代码支持，未真实验证 | 需 PUBLISH/UPDATE 二次确认；未真实发布 |
| 资料库读写 | 已测试 | revision 冲突、原子写重试 |
| 自动更新 | 代码支持；Linux 不可执行安装 | Windows 真机未验证；已加备份/回滚 |
| MCP stdio/streamable-http | 已测试 | 本地 demo MCP 工具调用通过 |
| sbroenne / CursorTouch | 代码支持，未 Windows 真机验证 | sbroenne 需下载；CursorTouch 需 uv |
| NSIS 安装器 | 构建成功（见 release） | 未 Windows 安装/卸载验证 |
| 代码签名 | 未完成 | 缺证书；脚本已提供 |
| 技能市场/团队/任务/记忆 | 已测试 | 离线测试 + 界面 CDP 冒烟 |
| 平台连接器 | 部分 | Shopify 仅配置+测试实现；Amazon/eBay/TikTok/1688 仅配置占位 |
| Accio Work OAuth 登录 | 代码支持；真实登录未完成 | PKCE 登录 URL、回调服务器、token 交换/刷新/userinfo；无真实 token（滑块阻断）；mock 单测 + 预览 CDP 通过 |
| Accio 媒体接口（图片 SSE / 视频异步） | 代码支持；真实调用未验证 | `lib/accio-work.cjs` + `test/accio.mjs`（本地 mock）；真实云端未验证 |
| Accio 本地网关 seller tools | 代码支持；未真实验证 | `gui/lib/accio-gateway.js`；需本机 Accio Work 运行并登录 |
| 模板库 / 素材库 | 已测试 | JSON 模板、`.openaccio/media/` 素材、保存/列表/变量替换 |
| 生成→选择→上传图片银行→Schema 主图 | 代码支持；真实上传未验证 | 预览 mock 全链路通过；真实上传需重新授权阿里；详情图未自动回填 |
| Windows CI | 已添加，未运行 | `.github/workflows/windows.yml`：测试、打包、安装器、可选签名、静默安装/卸载 |
| 自动更新（v0.7.0 修复） | 单测/静态检查通过；Windows 真机未验证 | ASCII 批处理 + 环境变量路径 + 运行期安装目录 + 校验/回滚；`test/updates.mjs` 断言 |
| 会话删除 + 记忆归档 | 已测试 | 摘要写 MEMORY.md；tags 解析修复；预览 CDP 验证 |
| 远程插件/技能市场 | 已测试（本地 HTTP 索引） | 安装/更新/卸载/SHA-256/路径校验；真实 GitHub raw URL 未验证 |
| MCP 按 Agent 绑定 + 白名单 | 已测试 | 每 Agent profile（`openaccio-<agent>`）经 DSH `--dump-config` 验证；代理真实进程测试；streamable-http 无工具级白名单 |
| Shopify Admin API / WooCommerce REST | 客户端已测试（mock 服务器） | 真实店铺未验证；token 加密存储 |
| 消息渠道（Telegram/Discord/飞书/钉钉/企微） | 请求构造/响应检查已测试 | 真实 webhook 未验证；仅 Telegram 入站 |
| 团队多 Agent 自动派发 | 拆解规则已测试；真实执行未验证 | 顺序执行，需要 API Key/运行时；预览 CDP 事件通过 |

## 已知不兼容/未验证

- 未在 Windows 上执行 PowerShell 工具链端到端；DSH 在 Windows 会自动切换 PowerShell 工具。
- 32 位 Windows 未支持；安装器会拒绝非 x64。
- 自动更新依赖对安装目录的写权限；per-user 安装默认有权限。
- 未验证多显示器/高 DPI 下的桌面 UI；可后续在 Windows 真机跑截图检查。
- Accio 登录页对 4098+ 回调端口的接受情况未验证（Accio Work 自身占用 4097）。
- Accio 图片/视频真实返回结构、错误码、模型目录未在真实 token 下验证。
- 本地网关 seller tools 的工具名/参数与实际可用性依赖 Accio Work 版本（0.44.2 分析）。
- 远程市场索引需网络；插件包不注入 DSH 插件加载器。
- 团队派发与 Telegram 入站需要真实 API Key、运行时与网络。
- 自动更新修复尚未在 Windows 真机实跑。

