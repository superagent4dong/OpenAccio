# OpenAccio v0.1.0 — Windows 测试版

面向 **Windows 10/11 x64** 的首个测试版，基于 DeepSeek Harness 0.4.0-rc.1。把 accio work 的产品骨架（Agent 团队、技能、定时任务、记忆、选品/供应商/上架/报告）换成 DSH 基座，本地数据落在 `.openaccio/`。

## 下载

- **OpenAccio-0.1.0-windows.zip**（推荐）
- OpenAccio-0.1.0-windows.zip.sha256（校验：`Get-FileHash .\OpenAccio-0.1.0-windows.zip -Algorithm SHA256`）

## 环境要求

- Windows 10（1909+）/ Windows 11 x64，PowerShell 5.1+
- Node.js ≥ 20.11
- 首次安装需要网络（`npm install -g @deepseek-ai/dsh@0.4.0-rc.1`；已装可加 `-SkipDshInstall`）
- 一个 DeepSeek API Key（`openaccio run` 需要）

## 安装

1. 解压 `OpenAccio-0.1.0-windows.zip`。
2. 在解压目录打开 PowerShell：

```powershell
powershell -ExecutionPolicy Bypass -File .\install.ps1
```

   可选参数：`-InstallDir D:\OpenAccio`、`-Workspace D:\OpenAccio\demo-workspace`、`-SkipDshInstall`、`-SkipTest`。

3. 安装完成后**新开一个 PowerShell 窗口**：

```powershell
$env:DEEPSEEK_API_KEY = "sk-..."
openaccio run --dir "$env:LOCALAPPDATA\OpenAccio\demo-workspace" "先读取我的业务档案，登记一个 Shopify 店铺，并创建一条负责人为 ops 的任务"
```

## install.ps1 做什么

检查 Node.js（≥20.11）→ 检查/安装 `@deepseek-ai/dsh@0.4.0-rc.1` → 复制文件到安装目录（默认 `%LOCALAPPDATA%\OpenAccio`）→ 运行 `npm.cmd test`（离线自检）→ 执行 `openaccio init`（注册 `%USERPROFILE%\.dsh\profiles\openaccio`，用 junction 链接，无需管理员权限）→ 把安装目录加入用户 PATH。

## 验收建议

```powershell
openaccio doctor                 # 自检 Node / dsh / profile / 数据目录 / API Key
openaccio demo                   # 离线 14 步演示（不调模型）
npm run test:e2e                 # 在线端到端（需要 DEEPSEEK_API_KEY）
```

## 已知限制

- 仅面向 Windows 10/11 x64；本次 Release 的 CI 回归在 Linux 开发机完成，**Windows 真机验收待你完成**。
- 连接器仅本地注册表，不调用 Shopify/Amazon 等 API；无 IM 渠道、无图片/视频生成、无浏览器 CDP 接管、无云同步/配额。
- 选品/供应商评分为确定性算法（输入驱动），不接实时市场数据。
- 详细对照见仓库 `docs/feature-comparison.md`。

完整说明：README.md、docs/REA-accio-work.md、docs/feature-comparison.md、docs/download-record.md。
