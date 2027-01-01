"use strict";
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { Readable } = require("node:stream");

function parseVersion(value) {
  const clean = String(value || "").trim().replace(/^v/i, "");
  const [core, pre = ""] = clean.split("-");
  const nums = core.split(".").map((x) => Number(x.replace(/[^0-9].*$/, "")) || 0);
  while (nums.length < 3) nums.push(0);
  return { nums: nums.slice(0, 3), pre };
}

/** 语义化版本比较：a>b 返回 1，a<b 返回 -1，相等 0。 */
function compareVersions(a, b) {
  const av = parseVersion(a); const bv = parseVersion(b);
  for (let i = 0; i < 3; i += 1) {
    if (av.nums[i] > bv.nums[i]) return 1;
    if (av.nums[i] < bv.nums[i]) return -1;
  }
  if (av.pre === bv.pre) return 0;
  if (av.pre === "") return 1;
  if (bv.pre === "") return -1;
  return av.pre > bv.pre ? 1 : -1;
}

async function checkForUpdate({ repo, currentVersion, fetchImpl = fetch }) {
  const res = await fetchImpl(`https://api.github.com/repos/${repo}/releases/latest`, {
    headers: { Accept: "application/vnd.github+json", "User-Agent": "OpenAccio-Desktop" },
  });
  if (!res.ok) throw new Error(`GitHub Releases 请求失败：HTTP ${res.status}`);
  const release = await res.json();
  const latestVersion = String(release.tag_name || "").replace(/^v/i, "");
  const available = latestVersion !== "" && compareVersions(latestVersion, currentVersion) > 0;
  const assets = Array.isArray(release.assets) ? release.assets : [];
  const asset = assets.find((a) => /-windows-x64\.zip$/i.test(a.name)) || null;
  const checksumAsset = assets.find((a) => /-windows-x64\.zip\.sha256$/i.test(a.name)) || null;
  return { available, currentVersion, latestVersion, releaseUrl: release.html_url || "", notes: release.body || "", publishedAt: release.published_at || "", asset, checksumAsset };
}

async function downloadFile(url, dest, { fetchImpl = fetch, expectedSha256, onProgress } = {}) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const res = await fetchImpl(url, { headers: { "User-Agent": "OpenAccio-Desktop" } });
  if (!res.ok) throw new Error(`下载失败：HTTP ${res.status}`);
  const total = Number(res.headers.get("content-length") || 0);
  const tmp = `${dest}.part`;
  const out = fs.createWriteStream(tmp);
  const hash = crypto.createHash("sha256");
  let received = 0;
  const body = res.body;
  if (!body) throw new Error("下载响应为空");
  for await (const chunk of Readable.fromWeb(body)) {
    hash.update(chunk); received += chunk.length;
    if (!out.write(chunk)) await new Promise((r) => out.once("drain", r));
    if (typeof onProgress === "function") onProgress({ received, total });
  }
  await new Promise((resolve, reject) => out.end((error) => (error ? reject(error) : resolve())));
  const digest = hash.digest("hex");
  if (expectedSha256 && digest.toLowerCase() !== String(expectedSha256).trim().toLowerCase()) {
    fs.rmSync(tmp, { force: true });
    throw new Error(`SHA-256 校验失败：期望 ${expectedSha256}，实际 ${digest}`);
  }
  fs.rmSync(dest, { force: true });
  fs.renameSync(tmp, dest);
  return { path: dest, size: received, sha256: digest };
}

async function fetchChecksum(url, { fetchImpl = fetch } = {}) {
  const res = await fetchImpl(url, { headers: { "User-Agent": "OpenAccio-Desktop" } });
  if (!res.ok) throw new Error(`校验文件下载失败：HTTP ${res.status}`);
  const text = await res.text();
  return text.trim().split(/\s+/)[0] || "";
}

/**
 * 生成更新替换批处理。脚本内容保持纯 ASCII，所有路径通过环境变量传入（Windows 环境变量是 UTF-16，
 * 中文/空格/括号路径都安全；旧实现把路径直接写进 ASCII 文件，中文路径会变成问号，导致“找不到文件”）。
 * 安装目录由调用方在“执行安装时”从 process.execPath 重新计算，不使用下载时缓存的路径。
 */
function buildApplyUpdateBatch({ maxWaitSec = 120 } = {}) {
  return [
    "@echo off",
    "setlocal EnableExtensions EnableDelayedExpansion",
    "set /a WAITED=0",
    'set "HAD_BACKUP=0"',
    'set "STATUS=failed"',
    ":wait",
    'tasklist /FI "PID eq %UPDATE_PID%" 2>nul | find "%UPDATE_PID%" >nul',
    "if errorlevel 1 goto appgone",
    "if !WAITED! GEQ %UPDATE_MAX_WAIT% ( set \"STATUS=failed:wait-timeout\" & goto failed )",
    "set /a WAITED+=1",
    "ping -n 2 127.0.0.1 >nul",
    "goto wait",
    ":appgone",
    'if not exist "%UPDATE_SOURCE_DIR%\\%UPDATE_EXE%" ( set "STATUS=failed:source-missing" & goto failed )',
    'if not exist "%UPDATE_INSTALL_DIR%" ( set "STATUS=failed:install-missing" & goto failed )',
    'if exist "%UPDATE_INSTALL_DIR%\\%UPDATE_EXE%" (',
    '  if exist "%UPDATE_BACKUP_DIR%" rmdir /S /Q "%UPDATE_BACKUP_DIR%"',
    '  xcopy /E /I /Y /Q "%UPDATE_INSTALL_DIR%\\*" "%UPDATE_BACKUP_DIR%\\" >nul 2>nul',
    "  if errorlevel 1 ( set \"STATUS=failed:backup\" & goto failed )",
    '  set "HAD_BACKUP=1"',
    ")",
    'xcopy /E /I /Y /Q "%UPDATE_SOURCE_DIR%\\*" "%UPDATE_INSTALL_DIR%\\" >nul 2>nul',
    "if errorlevel 1 goto rollback",
    'if not exist "%UPDATE_INSTALL_DIR%\\%UPDATE_EXE%" goto rollback',
    '>"%UPDATE_STATUS%" echo ok',
    '>>"%UPDATE_LOG%" echo [%DATE% %TIME%] update ok',
    'start "" "%UPDATE_INSTALL_DIR%\\%UPDATE_EXE%"',
    "endlocal",
    "exit /b 0",
    ":rollback",
    '>>"%UPDATE_LOG%" echo [%DATE% %TIME%] copy failed, rolling back',
    'if not "!HAD_BACKUP!"=="1" ( set "STATUS=failed:copy-no-backup" & goto failed )',
    'xcopy /E /I /Y /Q "%UPDATE_BACKUP_DIR%\\*" "%UPDATE_INSTALL_DIR%\\" >nul 2>nul',
    "if errorlevel 1 (",
    '  set "STATUS=failed:copy-rollback-failed"',
    '  >>"%UPDATE_LOG%" echo [%DATE% %TIME%] rollback failed',
    ") else (",
    '  set "STATUS=failed:copy-rolled-back"',
    '  >>"%UPDATE_LOG%" echo [%DATE% %TIME%] rollback ok',
    ")",
    ":failed",
    '>"%UPDATE_STATUS%" echo !STATUS!',
    '>>"%UPDATE_LOG%" echo [%DATE% %TIME%] update failed status=!STATUS!',
    "endlocal",
    "exit /b 1",
  ].join("\r\n") + "\r\n";
}
/** Windows 隐藏启动器：wscript 是 GUI 子系统程序，窗口样式 0 运行批处理，避免 Windows 11 默认终端弹出黑窗。 */
function buildHiddenLauncherVbs() {
  return ['Set sh = CreateObject("WScript.Shell")', 'sh.Run """" & WScript.Arguments(0) & """", 0, False', ""].join("\r\n");
}
function buildApplyUpdateEnv({ pid, exeName = "OpenAccio.exe", installDir, sourceRoot, backupDir, logFile, statusFile, maxWaitSec = 120 }) {
  return { UPDATE_PID: String(pid), UPDATE_EXE: exeName, UPDATE_INSTALL_DIR: installDir, UPDATE_SOURCE_DIR: sourceRoot, UPDATE_BACKUP_DIR: backupDir, UPDATE_LOG: logFile, UPDATE_STATUS: statusFile || "", UPDATE_MAX_WAIT: String(maxWaitSec) };
}

module.exports = { parseVersion, compareVersions, checkForUpdate, downloadFile, fetchChecksum, buildApplyUpdateBatch, buildApplyUpdateEnv, buildHiddenLauncherVbs };
