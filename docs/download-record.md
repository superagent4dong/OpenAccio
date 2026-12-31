# accio work 下载与留存记录

> 采集时间：2026-12-31（Asia/Shanghai）。入口：<https://www.accio.com/work?src=f_web_direct>。

## 1. 下载来源与产物

页面内联 `window.__BIZ_DATA__`（见 [evidence/accio-work-page.html](evidence/accio-work-page.html)）给出三个下载地址；版本为 **v0.44.2**，构建时间 2026-12-28。

| 平台 | 下载 URL | 大小 (bytes) | SHA-256 | 留存状态 |
|---|---|---:|---|---|
| Windows x64 installer | `https://work-download.accio.com/package/v0.44.2/Accio-0.44.2-20261228-1651-win-installer.exe?dl_name=Accio-0.44.2-20261228-1651-win-installer_gba932a06c.exe` | 297,265,312 | `1e83212f1dacf69e34b69a582ebd3a1e2acb1b67fffa8b17277c64b6f66b9164` | 已留存：`projects/OpenAccio-work/accio-downloads/Accio-0.44.2-20261228-1651-win-installer.exe` |
| macOS arm64 pkg | `https://work-download.accio.com/package/v0.44.2/Accio-0.44.2-20261228-1648-arm64.pkg?dl_name=Accio-0.44.2-20261228-1648-arm64_gb295d5e7b.pkg` | 293,323,165 | `fb6c493972f19c1abd9b4d48a3662fcdfa4e6dce48a69106c023719459c98993` | 已下载并计算哈希；因宿主 overlay 磁盘写满（df 可用 0）分析后删除，可按 URL 重下 |
| macOS x64 pkg | `https://work-download.accio.com/package/v0.44.2/Accio-0.44.2-20261228-1648-x64.pkg?dl_name=Accio-0.44.2-20261228-1648-x64_gbb97a75d7.pkg` | 307,696,150 | `2b97e86e269079689b22723fb42b922fb0ef3a0c8ca13f5a08458479ff237cdf` | 同上 |

哈希与原始 URL 列表见 [evidence/SHA256SUMS.txt](evidence/SHA256SUMS.txt)、[evidence/download-urls.txt](evidence/download-urls.txt)。更新时间源头 `last-modified: Mon, 28 Dec 2026 09:52:11 GMT`。

## 2. 解包记录（Windows 安装包）

1. `7z x Accio-...-win-installer.exe` → NSIS 内容 20 个文件（含 `$PLUGINSDIR/app-64.7z`）。
2. `7z x app-64.7z` → Electron 应用目录（366 files / 825 MB）：`Accio.exe`、`resources/app.asar`（209,718,719 bytes）、`resources/app.asar.unpacked`、`resources/accio-mcp-cli`、`chrome-extension`、`iab-guard-extension`、`phoenix-im`、`wiki-skills`、`global-memory-workflow`、`browser-setup`、`pre-install`、`native`、`ut`。
3. 解析 `app.asar` 头（自写 asar 解析器）：3044 个文件，最大文件/目录清单见 [evidence/asar-top-files.txt](evidence/asar-top-files.txt)。
4. 应用内 `package.json`（[evidence/accio-app-package.json](evidence/accio-app-package.json)）：`@phoenix/desktop` v0.44.2，`main: ./out/main/index.js`，packageManager `bun@1.3.14`。

> 磁盘说明：宿主 root overlay 79G 已用 ~100%，下载三个包后可用为 0；为完成解包删除了 macOS 两个 pkg（哈希已留）。若需保留全部三平台安装包，请补充 ≥1GB 磁盘。

## 3. 运行环境要求

- **官方支持平台**：macOS（Apple Silicon 与 Intel）与 Windows x64（桌面官网原文：“macOS (Apple Silicon and Intel) and Windows (x64). It is a native desktop application”）。
- **安装形态**：Electron 桌面应用（app-update 渠道 `beta-win`；自动更新地址 `https://work-download.accio-ai.com/package/`，见 [evidence/app-update.yml](evidence/app-update.yml)）。
- **随包运行时**（`resources/pre-install`，见 [evidence/preinstall-files.txt](evidence/preinstall-files.txt)）：Node.js v22.23.2 x64、Python 3.12.2、PortableGit 2.44.0、lark-cli 1.0.0、zip.exe。
- **按需下载的远程工具**（[evidence/remote-tools.json](evidence/remote-tools.json)）：pre-install 0.7.1（darwin-arm64 / darwin-x64 / win32-x64）与 PowerShell 7.6.6（win32-x64）。
- **账号与网络**：需要阿里/Accio 账号登录（`/auth/login`、`/auth/callback` 等），运行时访问 `phoenix-gw.alibaba.com`（模型、心跳、同步）、`work-download.accio.com` / `work-download.accio-ai.com`（更新与资源）、以及各 connector/IM 的云端点。
- **Electron 版本**：安装包未显式标注（`LICENSE.electron.txt` 为空/极小），未能在 Linux 上启动读取 `process.versions`，因此**未确认**；不作为结论使用。

## 4. 在本机（Linux x86_64）的运行结论

- **已获得可运行产物**：Windows 安装包已完整留存；应用内容已解包并完成 REA。
- **未能在本机原生运行**：官方只提供 Windows / macOS 安装包，Linux 无原生构建；本机无 DISPLAY（无 Xvfb/Chrome 之外桌面）、也无阿里账号登录态，无法完成 GUI 首启与云端鉴权。
- **替代验证**：静态解包 + asar 解析 + 本地网关 API 清单（1076 条唯一 method+path，见 [evidence/gateway-api-list.txt](evidence/gateway-api-list.txt)）。

## 5. 若要在真实环境跑通，需要你补充的最小信息集

1. 一台 **Windows 10/11 x64** 或 **macOS（arm64/x64）** 机器（或允许用 Wine/虚拟机）。
2. 一个可登录的 **Accio / 阿里账号**（完成 `/auth/login` 并保持网络可达 `phoenix-gw.alibaba.com`）。
3. 如需验证团队/店铺能力：**Team workspace 权限** 与至少一个 **Shopify / Amazon / eBay / 1688 等 connector 的授权**（OAuth 回调会回到本机浏览器）。
4. 如需本机 Linux 原生运行：允许下载 **Electron Linux 运行时**（~100 MB）或有可用显示服务器；以及接受账号只在云端登录、不在本机持久化。
