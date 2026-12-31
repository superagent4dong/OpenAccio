# OpenAccio 安全审计（v0.5.0，2026-12-31）

> 范围：仓库当前源码、桌面打包、连接器、自动更新、安装器与本地数据。
> 结论是工程自检，不等同于第三方渗透测试或代码签名审计。

## 1. 已确认的安全控制

| 项 | 现状 | 证据/位置 |
|---|---|---|
| 仓库凭据扫描 | 未发现应用密钥、Cookie 值、access token、授权 code；仅 `.gitignore` 含测试附件文件名 | 对应用密钥字段名、测试附件文件名、Cookie 值模式与授权 code 前缀执行 grep |
| 阿里 OAuth | 授权链接不带 `sp`；token 换取带 `redirect_uri`；写操作仍由 OAuth scope 控制 | `lib/alibaba.cjs`、`docs/REAL-ALIBABA-VALIDATION.md` |
| Token 存储 | Electron `safeStorage` 加密；access/refresh token 不写入仓库 | `gui/main.js`、`docs/alibaba-open-platform.md` |
| 写操作确认 | 默认只创建草稿；正式发布/更新需输入 `PUBLISH`/`UPDATE`；队列同样要求 | `gui/main.js`、`gui/renderer/app.js` |
| 审计 | 写操作写 `.openaccio/audit.jsonl`；不记录 token/cookie | `gui/lib/ops.js`、`lib/tools.js` |
| 本地数据 | 数据只落工作区 `.openaccio/`；资料库保存用 revision 冲突检测与原子写 | `gui/lib/library.js` |
| 网络 | 业务接口限定 `open-api.alibaba.com` 与 `*.alibaba.com`；更新走 GitHub Releases；`fetch` 使用 HTTPS | `lib/alibaba.cjs`、`gui/lib/updates.js`、`gui/lib/marketplace.js` |
| 凭据环境变量 | 非敏感配置可保存；Shopify token 只从 `OPENACCIO_SHOPIFY_ACCESS_TOKEN` 读取 | `gui/lib/marketplace.js` |
| 安装器 | per-user 安装到 `%LOCALAPPDATA%\Programs\OpenAccio`，不请求管理员权限 | `installer/OpenAccio.nsi` |
| 自动更新 | 下载后校验 SHA-256；替换前备份旧版本，失败时回滚 | `gui/main.js` |

## 2. 主要风险与处理

| 风险 | 影响 | 当前处理 | 建议 |
|---|---|---|---|
| 安装器/程序未签名 | Windows SmartScreen 可能提示未知发布者；可被篡改分发 | 提供签名脚本；发布页标注“未签名” | 配置代码签名证书（证书存储 SHA-1 或 PFX + 密码）并签名 exe/安装器 |
| Token 存储依赖当前 Windows 用户 | 同一 OS 用户被攻陷时可解密 token | 使用 Electron safeStorage；不写日志 | 高安全场景使用独立 Windows 用户/虚拟机；缩短 token 生命周期 |
| MCP / 桌面自动化权限高 | 恶意 MCP 可读写文件、操作桌面 | 用户显式配置、默认不自动安装；测试连接显示工具数 | 仅安装可信 MCP；限制工作区；定期审查 MCP 列表 |
| 卖家后台 Cookie 备用路线 | Cookie 代表完整卖家登录态，泄露风险高 | 未集成进正式连接器；测试后删除临时文件 | 不要把 Cookie 写进仓库/日志；优先 OpenAPI OAuth |
| Agent 可读取网页/文件内容 | 可能接触提示注入或敏感业务数据 | DSH 权限模式与人工确认；工具输出可审计 | 对不可信网页内容保持“数据非指令”；敏感操作二次确认 |
| 订单/买家数据 | 个人/商业信息暴露 | 工具只读取；不写入仓库 | 限制工作区访问；导出前脱敏 |
| 自动更新替换目录 | 安装目录被其他进程占用/权限不足时失败 | 备份 + 失败回滚；失败保留当前版本并给出手动下载路径 | Windows 真机验证；考虑带外更新器 |
| 依赖供应链 | Electron/Node/DSH/npm 包被投毒 | 固定版本；上游检查脚本；不自动升级 | 校验 release 资产；关注 DSH/npm 安全公告 |

## 3. 验证记录

- `npm test`：unit / tools / mcp / alibaba / schema / team+market / library / updates / ops / demo 全通过。
- 真实店铺：OAuth → 商品/类目/Schema → 图片上传 → 草稿创建 → 回读；订单列表/详情；token 刷新。
- 仓库扫描：未发现真实凭据；`.gitignore` 排除测试附件文件名。
- 打包：便携 ZIP 与安装器构建；Windows 真机、SmartScreen、代码签名、安装/卸载未在本机验证。

## 4. 待补

- Windows 代码签名证书与 Windows 真机验收。
- 第三方安全审计/渗透测试（不在本次范围）。
- 订单/买家数据导出脱敏策略。

