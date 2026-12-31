# Windows 安装器、代码签名与自动更新

## 1. 便携包

```sh
python3 scripts/build-windows-gui.py
```

输出：`release/OpenAccio-0.5.0-windows-x64.zip`（约 184MB）。

## 2. NSIS 安装器

需要 NSIS 3.x。Linux 可 `apt-get install -y nsis`；Windows 安装 NSIS 并把 `makensis` 加入 PATH。

```sh
python3 scripts/build-windows-installer.py
```

输出：`release/OpenAccio-Setup-0.5.0-x64.exe`（约 184MB）与 `.sha256`。

安装器行为：

- 仅 64 位 Windows；per-user 安装到 `%LOCALAPPDATA%\Programs\OpenAccio`，不请求管理员权限；
- 创建桌面与开始菜单快捷方式；
- 卸载删除程序目录与快捷方式，**保留** `%APPDATA%\OpenAccio` 中的工作区数据。

当前已构建的 0.5.0 安装器为未签名；在 Windows 上首次运行可能触发 SmartScreen。

## 3. 代码签名（需要证书）

签名脚本：`scripts/sign-windows.mjs`。它不保存密码，只从环境变量读取。

方式 A（推荐，证书已导入 Windows 证书存储）：

```bat
set WINDOWS_CERT_SHA1=<证书 SHA-1 指纹>
node scripts/sign-windows.mjs release\OpenAccio-Setup-0.5.0-x64.exe OpenAccio-0.5.0\OpenAccio.exe
```

方式 B（PFX）：

```bat
set WINDOWS_CERT_PFX=C:\secrets\openaccio.pfx
set WINDOWS_CERT_PASSWORD=<证书密码>
node scripts/sign-windows.mjs release\OpenAccio-Setup-0.5.0-x64.exe OpenAccio-0.5.0\OpenAccio.exe
```

校验：

```bat
signtool verify /pa /all release\OpenAccio-Setup-0.5.0-x64.exe
```

当前构建未签名，因为本机没有代码签名证书。最小补充信息：证书存储中的 SHA-1 指纹，或 PFX 路径与密码；以及可用的时间戳服务器（默认 `http://timestamp.digicert.com`）。

## 4. 自动更新

- 检查 GitHub Releases，比较 semver；下载资产与 `.sha256`；校验通过才允许安装。
- 安装前把当前安装目录备份到 `%APPDATA%\OpenAccio\updates\<version>\backup`；替换失败时自动回滚。
- 安装批处理等待旧进程退出后替换并重启；失败时保留旧版本文件。
- 没有代码签名时，Windows SmartScreen 可能拦截；用户需手动允许或等待签名版本。

## 5. Windows 真机验收清单

1. 解压便携包，运行 `OpenAccio.exe`；
2. `npm test`（或发布包内无测试时跳过）与 `openaccio doctor`；
3. 连接器页完成 OAuth、读取商品/类目、上传图片、创建草稿；
4. 运行 NSIS 安装器，确认开始菜单/桌面快捷方式；
5. 卸载并确认程序删除、用户数据保留；
6. 自动更新：从旧版本检查更新，确认备份、替换、重启；
7. 如已签名，检查 SmartScreen 与 `signtool verify`。

