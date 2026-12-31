# OpenAccio v0.2.0 — Windows 桌面版

首个带桌面界面的 Windows 测试版：界面结构仿照 accio work（左侧导航、专家/专家团切换、历史会话、自动任务、资料库、派活输入卡片与推荐卡片），底层仍由 DeepSeek Harness 0.4.0-rc.1 驱动。

## 下载

- **OpenAccio-0.2.0-windows-x64.zip**（约 184MB，解压后双击 `OpenAccio.exe`）
- OpenAccio-0.2.0-windows-x64.zip.sha256

## 安装 / 首次启动

1. 解压 ZIP（任意目录均可，无需安装）。
2. 双击 `OpenAccio.exe`。
3. 首次启动设置页：填写 **DeepSeek API Key** → 确认工作目录 → 点击 **「一键安装运行时」**（联网下载 `@deepseek-ai/dsh@0.4.0-rc.1`，约 800MB，1-3 分钟，页面内显示安装日志）。
4. 完成后即可在中间输入框派活，例如：“先读取我的业务档案，登记一个 Shopify 店铺，并创建一条负责人为 ops 的任务”。

不需要预装 Node.js / PowerShell，也不需要管理员权限。

## 包内包含

- Electron 45.8.3（`OpenAccio.exe`）
- 桌面界面（`resources/app`）：左侧导航、专家/专家团、会话、派活输入卡、推荐卡片、自动任务、资料库、设置页
- OpenAccio DSH bundle（`resources/openaccio-bundle`）：20 个 `accio_*` 工具 + 提示词段
- Node.js 22.23.2 Windows x64 运行时 ZIP（首次启动解压到 `%APPDATA%\OpenAccio\runtime\`）

## 已验证 / 未验证

- 界面：无头 Chrome 渲染 + CDP 驱动验证（导航 10 项、专家卡 5 个、发送消息、工具卡片、会话保存）。
- 打包：7z 完整性测试通过；主进程语法检查通过；ZIP 内 `OpenAccio.exe`、`resources/app`、bundle、Node ZIP 均存在。
- **Windows 真机尚未验证**（本机为 Linux 开发环境）。首次运行如遇问题，请截图设置页日志或 `%APPDATA%\OpenAccio\runtime\` 下的报错。

## 已知限制

- 首次安装 DSH 依赖需要网络；安装失败会在设置页显示日志。
- 手机遥控电脑、消息渠道、图片/视频生成等页面为占位。
- 连接器仅本地注册表；无 IM 渠道、无云同步/配额。
- 更多对照见仓库 `docs/feature-comparison.md`。
