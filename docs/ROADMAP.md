# OpenAccio 迭代路线图

> 目标：在 Windows 上做一个可用的开源“accio work”——AI 电商业务团队。
> 原则：**先只读、后写入；先草稿、后发布；先单店、后多店；每个版本都必须有可复跑验收。**

## 已完成

| 版本 | 内容 | 状态 |
|---|---|---|
| **v0.1.0** | DSH bundle + 20 个 `accio_*` 工具 + CLI（init/run/tick/demo/doctor）+ 本地数据层 + 离线/在线测试 + Windows `install.ps1` | 已发布 |
| **v0.2.0** | Electron 桌面界面（仿 accio work 左侧导航、派活输入卡、专家切换、会话、自动任务、资料库）+ 内置 Node 22 运行时 + 一键安装 DSH + Windows 便携包（184MB） | 已发布 |
| **v0.3.0** | 多会话并发（每会话独立 DSH 进程）+ MCP 配置页（stdio / streamable-http 写入 profile）+ 阿里国际站连接器（OAuth、加密 token 自动刷新、商品/订单/类目只读、图片上传、schema.get + add.draft、写操作确认与审计） | 已发布 |
| **v0.4.0** | 自动更新（GitHub Releases + SHA-256 校验）+ 资料库双向读写（冲突/重试）+ 发布运营闭环（Schema 表单、草稿箱、确认发布/更新、批量队列、审核同步、看板与日报）+ MCP 连接测试与 sbroenne/CursorTouch 预设 + 上游检查脚本与 Action + 按授权清单适配阿里 API | 已发布 |
| **v0.5.0** | 真实店铺链路（OAuth 修复、token 刷新、商品/类目/Schema、图片上传、草稿、订单）+ Schema 字段表单/草稿差异 + 队列失败聚合与重试 + 团队/群聊/任务板/记忆 + 技能与连接器市场 + NSIS 安装器 + 自动更新备份回滚 + 安全审计/兼容性矩阵 | 已发布（Windows 真机待验；安装器未签名） |
| **v0.8.0** | 专家与专家团升级：自定义专家增删改（提示词/技能）；自定义专家团（成员/负责人/顺序或并行/团队指令）；专家团名册注入对话；团队自动派发按所选专家团；新增 experts 测试与 UI 冒烟 | 已发布（真实模型效果未验证） |
| **v0.7.3** | 参考图生图修复：本地网关上传 CDN + 云端编辑 + 本地回退；素材库按当前会话过滤；生成张数 1–4；新增 media-scope/网关图片测试 | 已发布（真实 Accio 图片编辑未验证） |
| **v0.7.2** | 修复更新黑窗：`detached`+`windowsHide` 在 Windows 失效 → wscript 隐藏启动；等待循环用 ping；xcopy 失败回滚并写原因；`update-status.txt`；下次启动显示上次更新结果/日志；`app.exit(0)` | 已发布（Windows 真机更新未验证） |
| **v0.7.1** | 更新横幅右上角悬浮；左下角 Accio Work 登录状态与点击登录、消息/设置图标可用；设计页上传参考图 + 提示词生成新图（Accio CDN 上传 + 图片编辑 SSE）；新增上传/编辑请求断言 | 已发布（真实 Accio 图片编辑未验证） |
| **v0.7.0** | 更新修复（ASCII 批处理 + 环境变量路径 + 运行期安装目录 + 回滚日志）；会话删除并归档到 MEMORY.md（修正 tags 解析与 chatCancel 转发）；远程技能/插件市场；MCP 按 Agent profile 绑定 + stdio 工具白名单代理；Shopify Admin API / WooCommerce REST 与密钥加密；Telegram/Discord/飞书/钉钉/企微渠道 + Telegram 入站；团队多 Agent 自动派发（关键词拆解、顺序执行、汇总通知）；新增 5 组测试 | 已发布（真实店铺/渠道/派发与 Windows 真机待验） |
| **v0.6.0** | Accio Work OAuth PKCE 登录 + token 加密存储/刷新/userinfo + 本地网关 seller tools；图片 SSE 生成（gemini-3-pro-image / gemini-3.1-flash-image / gpt-image-2）+ 视频异步提交/查询（Veo 3.1 Fast / HappyHorse / gemini-omni-flash-preview）；模板库与素材库；生成→选择→上传图片银行→回填 scImages→草稿；Windows CI + 可选签名；文档 | 已发布（真实 Accio 登录/媒体/网关未验证；Windows 真机与签名待验） |

## 下一步版本

### v0.7.4 — 真实链路验证与 Windows 真机验收

- 在 Windows 10/11 x64 上跑 `npm test`、桌面端启动、首次运行时安装、连接器真实授权；
- 完成真实 Accio Work 登录（滑块验证码需人工），验证图片/视频接口真实返回与错误分支；
- 运行 Accio Work 后验证本地网关 seller tools 列出/调用（替代或补充阿里 OpenAPI）；
- 验证 NSIS 安装/卸载、自动更新备份/替换/回滚；GitHub Actions windows-latest 走通；
- 接入代码签名证书，签名安装器（以及包内 OpenAccio.exe），`signtool verify` 通过；
- 验证 sbroenne / CursorTouch MCP；
- 真实验证 Shopify/WooCommerce 店铺读写与草稿、消息渠道 webhook、团队派发（DeepSeek API Key + 运行时）、远程市场 URL；
- Windows 真机验证 v0.7.0 更新修复：中文路径、移动程序目录后的更新安装与失败回滚。

**验收**：Windows 真机完成“安装 → 授权 → 草稿 → 更新 → 卸载”全链路，安装器签名校验通过；真实媒体生成与 v0.7.0 更新流程成功。

### v0.8.1 — 数据同步与自动化

- 商品/订单/库存定时同步到本地，支持离线查询；
- 自动任务执行：`openaccio tick` / 桌面调度调用 DSH 任务；
- 多店铺切换；数据变更提醒（补货、价格、审核驳回）；
- 日报/周报自动生成并保存到资料库。

**验收**：断网可查最近一次同步数据；定时任务按计划运行并落盘报告。

### v0.9.0 — 渠道深化、更多平台连接器与生态

- 渠道入站全渠道（飞书/钉钉/企微回调、Discord 网关）、审批卡片、关键事件推送（审核驳回、订单变化）；
- 团队派发增强：模型规划拆解、并发执行、会话内 @ 专家；
- Amazon SP-API / eBay / TikTok Shop / 1688 OAuth 与实时 API；
- DSH 插件加载器集成远程插件（当前仅工作区插件包）；
- MCP 健康检查、streamable-http 工具级白名单。

### v1.0.0 — 稳定版

- Windows 安装器（NSIS/MSIX）+ 代码签名 + 自动更新完善；
- 崩溃上报（可关闭）与性能优化；
- 安全审计、权限模型、审计日志导出；
- Windows 10/11 兼容性矩阵与完整文档。

## 技术债与风险

- `gui/main.js` 与渲染层 `app.js` 仍偏大，建议拆分 IPC / 视图模块；
- IPC 参数需要统一 schema 与权限校验；
- 阿里接口方法名/权限包可能随控制台调整；已记录真实返回差异；
- OpenAPI 商品 137 与卖家后台 367 的口径差异未对账；
- 正式发布/更新未真实执行；测试草稿需要人工清理；
- Windows 真机、自动更新、NSIS 安装器、代码签名未验证；
- 平台连接器除阿里外多为配置占位，不能当作已接入；
- 多 Agent 团队页目前是本地协作层，实际并行执行仍依赖 DSH 团队模式。

## 暂不做 / 非目标

- 云同步、云端账号与配额计费；
- 除 Windows 外的原生桌面端（Linux/macOS 仅开发回归）；
- 绕过平台审核、风控或权限控制；
- 未经人工确认的批量发布/改价/改库存。

## 关键依赖与风险

1. **阿里开放平台审核**：企业认证、应用审核、API 权限审批周期不可控；没有权限就没有数据/发布能力。
2. **接口/控制台变化**：网关域名、权限包名称、schema 规则可能调整，需按控制台文档适配。
3. **Windows 真机验证**：v0.3.0 的桌面版、首次运行时安装与连接器仍待 Windows 真机确认。
4. **写入风险**：商品发布与价格/库存修改会影响真实业务，必须保留草稿、二次确认与回滚路径。
