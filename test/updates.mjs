import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const updates = require("../gui/lib/updates.js");
assert.equal(updates.compareVersions("0.4.0", "0.3.9"), 1);
assert.equal(updates.compareVersions("0.4.0", "0.4.0"), 0);
assert.equal(updates.compareVersions("0.4.0", "0.4.1"), -1);
assert.equal(updates.compareVersions("0.4.0", "0.4.0-rc.1"), 1);
const fakeFetch = async (url) => {
  if (String(url).includes("/releases/latest")) {
    return new Response(JSON.stringify({ tag_name: "v0.5.0", html_url: "https://example/release", body: "notes", assets: [{ name: "OpenAccio-0.5.0-windows-x64.zip", browser_download_url: "https://example/a.zip" }, { name: "OpenAccio-0.5.0-windows-x64.zip.sha256", browser_download_url: "https://example/a.sha" }] }), { status: 200, headers: { "content-type": "application/json" } });
  }
  return new Response("hello", { status: 200, headers: { "content-length": "5" } });
};
const info = await updates.checkForUpdate({ repo: "o/r", currentVersion: "0.4.0", fetchImpl: fakeFetch });
assert.equal(info.available, true);
assert.equal(info.latestVersion, "0.5.0");
assert.equal(info.asset.name, "OpenAccio-0.5.0-windows-x64.zip");
assert.ok(info.checksumAsset);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "openaccio-upd-"));
const expected = crypto.createHash("sha256").update("hello").digest("hex");
const result = await updates.downloadFile("https://example/a.zip", path.join(dir, "a.zip"), { fetchImpl: fakeFetch, expectedSha256: expected });
assert.equal(result.size, 5);
assert.equal(result.sha256, expected);
await assert.rejects(async () => updates.downloadFile("https://example/a.zip", path.join(dir, "b.zip"), { fetchImpl: fakeFetch, expectedSha256: "deadbeef" }));
const sha = await updates.fetchChecksum("https://example/a.sha", { fetchImpl: async () => new Response("abc  file.zip\n", { status: 200 }) });
assert.equal(sha, "abc");
// 更新替换脚本：纯 ASCII，路径从环境变量读取（中文路径不再被 ascii 写坏）
const batch = updates.buildApplyUpdateBatch();
assert.equal(/^[\x00-\x7f]*$/.test(batch), true);
assert.ok(batch.includes("%UPDATE_INSTALL_DIR%"));
assert.ok(batch.includes("%UPDATE_SOURCE_DIR%"));
assert.ok(!batch.includes("C:\\Users"));
const env = updates.buildApplyUpdateEnv({ pid: 1234, installDir: "C:\\Users\\info\\OneDrive\\桌面\\OpenAccio", sourceRoot: "C:\\tmp\\new", backupDir: "C:\\b", logFile: "C:\\l.log" });
assert.equal(env.UPDATE_PID, "1234");
assert.equal(env.UPDATE_INSTALL_DIR, "C:\\Users\\info\\OneDrive\\桌面\\OpenAccio");
assert.equal(env.UPDATE_EXE, "OpenAccio.exe");
assert.ok(batch.includes("start \"\" \"%UPDATE_INSTALL_DIR%\\%UPDATE_EXE%\""));
// v0.7.2：隐藏启动器 + 去掉 timeout（无控制台输入时会失败）+ 校验拷贝结果 + 状态文件
assert.ok(batch.includes("ping -n 2 127.0.0.1 >nul"));
assert.ok(!batch.includes("timeout /t"));
assert.ok(batch.includes("%UPDATE_STATUS%"));
assert.ok(batch.includes("if errorlevel 1 goto rollback"));
assert.ok(batch.includes('set \"STATUS=failed:backup\"'));
assert.ok(batch.includes("failed:copy-rolled-back"));
assert.ok(batch.includes("failed:wait-timeout"));
const vbs = updates.buildHiddenLauncherVbs();
assert.ok(vbs.includes("WScript.Shell"));
assert.ok(vbs.includes(", 0, False"));
assert.ok(vbs.includes("WScript.Arguments(0)"));
const env2 = updates.buildApplyUpdateEnv({ pid: 1, installDir: "C:\\Users\\info\\OneDrive\\桌面\\OpenAccio", sourceRoot: "C:\\tmp\\new", backupDir: "C:\\b", logFile: "C:\\l.log", statusFile: "C:\\s.txt" });
assert.equal(env2.UPDATE_STATUS, "C:\\s.txt");
console.log("update tests passed");
