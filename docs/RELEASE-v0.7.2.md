# OpenAccio v0.7.2 发布说明

> 发布日期：2027-01-01
> 目标平台：Windows 10/11 x64
> 修复：点击“重启更新”后弹出黑色终端窗口（标题 `find "<PID>"`）并停在等待循环的问题。

## 1. 问题现象

在 0.7.0/0.7.1 上点“重启更新”，会弹出一个黑色终端（Windows 11 默认终端），标签标题为 `find "93028"` 之类的进程号，看起来像卡住/报错。

## 2. 根因

1. **黑窗可见**：主进程用 `spawn(cmd.exe, …, { detached: true, windowsHide: true })`。Node/libuv 在 Windows 上 `detached: true` 时会忽略 `windowsHide`（不设置 CREATE_NO_WINDOW），于是 cmd 窗口被 Windows 11 默认终端显示出来。
2. **等待循环不可靠**：`tasklist /FI … | find "<PID>"` 的循环里用了 `timeout /t 1`；批处理以 `stdio: ignore` 启动、没有可交互控制台时，`timeout` 可能直接报“输入重定向不受支持”退出，循环变成空转。
3. **未校验拷贝结果**：旧脚本只看目标 `OpenAccio.exe` 是否存在就视为成功，替换实际失败（文件被占用/xcopy 失败）时仍可能启动旧版本。
4. **退出依赖 app.quit()**：改为显式清理子进程后 `app.exit(0)`，确保更新批处理等待的 PID 真正消失。

## 3. 修复

- 新增隐藏启动器：写入 `launch-update.vbs`（`WScript.Shell.Run """<batch>""", 0, False`），用 GUI 子系统的 `wscript.exe` 启动批处理，窗口样式 0 完全隐藏；`wscript.exe` 不存在时回退到 `cmd.exe`（不 detached + `windowsHide: true`）。
- 等待循环改用 `ping -n 2 127.0.0.1 >nul` 代替 `timeout`；计数器用延迟展开；最长等待 120 秒后写入 `failed:wait-timeout`。
- `xcopy` 检查 `errorlevel`：失败 → 回滚并记录原因；回滚成功/失败分别写入 `failed:copy-rolled-back` / `failed:copy-rollback-failed`；源缺失、安装目录缺失、备份失败等也分别写入状态。
- 批处理运行前删除旧状态文件；成功写 `update-status.txt` 为 `ok`，失败写 `failed:<原因>`；同时写 `apply-update.log`（含时间与状态）。
- 下次启动时，主进程读取最近一次更新状态，通过 `update-status` IPC 返回；设置页“版本与更新”下显示：`上次更新（v0.7.2）：成功` 或 `失败（copy-rolled-back），日志：<路径>`。
- 主进程在更新前 800ms 清理对话子进程/运行时/回调服务器，然后 `app.exit(0)`。

## 4. 验证

- `test/updates.mjs` 新增断言：批处理不含 `timeout`、包含 `ping -n 2`、使用延迟展开、包含 `%UPDATE_STATUS%`、`failed:wait-timeout`/`failed:copy-rolled-back`、xcopy 失败跳转；VBS 启动器含 `WScript.Shell` 与 `, 0, False`；环境变量含 `UPDATE_STATUS`。
- 语法检查与 `npm test` 通过。
- 预览 CDP：设置页读取到 `lastUpdate` 时正常渲染（无 JS 异常）。
- **未验证**：Windows 真机上的实际更新替换与回滚（本机为 Linux，无 Windows 环境）。

## 5. 已知限制

- 如果系统策略禁用了 VBScript/wscript，会自动回退到 cmd 隐藏启动；若仍失败，请手动解压新版本覆盖或运行 `%APPDATA%\OpenAccio\updates\<版本>\apply-update.cmd`。
- 更新日志与状态在 `%APPDATA%\OpenAccio\updates\<版本>\`（`apply-update.log`、`update-status.txt`）。

## 资产

- `OpenAccio-0.7.2-windows-x64.zip`（便携包）
  - 大小：193,327,490 字节（184.4 MB）
  - SHA-256：`6bc91d801290e9c8e6305a5e02be0405ad279a2b28b9fce1c04c952153b5f24a`
- `OpenAccio-Setup-0.7.2-x64.exe`（NSIS 安装器，**未签名**）
  - 大小：192,971,108 字节（184.0 MB）
  - SHA-256：`b6ac20b87e106aa8c58f47bdaf5e6d387f1ba2fcbb1e6f015cb5cee35def54ee`
- 对应 `.sha256` 文件随 Release 一并上传。
