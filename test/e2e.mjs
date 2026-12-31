/**
 * 在线端到端：真实 DSH headless + 模型，验证 init → run → 工具落盘。
 * 需要 DEEPSEEK_API_KEY；没有则 SKIP（退出码 0）。
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const repoDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cli = path.join(repoDir, "bin", "openaccio.mjs");
const workspace = fs.mkdtempSync(path.join(os.tmpdir(), "openaccio-e2e-"));
const dshHome = process.env.OPENACCIO_E2E_DSH_HOME || path.join(workspace, ".dsh-home");
const env = { ...process.env, DSH_HOME: dshHome };

if (!env.DEEPSEEK_API_KEY || env.DEEPSEEK_API_KEY.trim() === "") {
  console.log("SKIP e2e: DEEPSEEK_API_KEY 未设置");
  process.exit(0);
}

const init = spawnSync(process.execPath, [cli, "init", "--dir", workspace], { encoding: "utf8", env });
assert.equal(init.status, 0, `init 失败: ${init.stderr}${init.stdout}`);
assert.ok(fs.existsSync(path.join(workspace, ".openaccio", "profile.json")), "缺少 profile.json");
assert.ok(fs.existsSync(path.join(dshHome, "profiles", "openaccio", "package.json")), "缺少 DSH profile");

const task = "请依次调用工具：1) accio_profile_update 把 brandName 设为 E2E Brand；2) accio_task_create 创建一条标题为 E2E 验证任务、assignee 为 ops 的任务；3) 最后用一句中文告诉我结果。不要使用其它工具。";
const started = Date.now();
const run = spawnSync(process.execPath, [cli, "run", "--dir", workspace, task], { encoding: "utf8", env, timeout: 300000 });
const elapsed = Math.round((Date.now() - started) / 1000);
console.log(`run 用时 ${elapsed}s，退出码 ${run.status}`);
assert.equal(run.status, 0, `run 失败:\nSTDOUT:\n${run.stdout}\nSTDERR:\n${run.stderr}`);

const tasks = JSON.parse(fs.readFileSync(path.join(workspace, ".openaccio", "tasks.json"), "utf8")).tasks;
const found = tasks.find((item) => item.title === "E2E 验证任务");
assert.ok(found !== undefined, `任务未创建：${JSON.stringify(tasks)}`);
assert.equal(found.assignee, "ops");
const profile = JSON.parse(fs.readFileSync(path.join(workspace, ".openaccio", "profile.json"), "utf8"));
assert.equal(profile.brandName, "E2E Brand");
console.log(`e2e passed：profile.brandName=${profile.brandName}，task=${found.id}（${found.status}），用时 ${elapsed}s`);
