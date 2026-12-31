#!/usr/bin/env node
/**
 * openaccio CLI：init / status / tools / run / tick / demo / doctor。
 * 所有命令都可加 --dir <工作区目录>；数据落在 <工作区>/.openaccio。
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createStore } from "../lib/store.js";
import { createTools } from "../lib/tools.js";
import { runDemo, copyExampleSkills } from "../lib/demo.js";
import { ensureProfile, profileName, dshHome } from "../scripts/setup-profile.mjs";

const repoDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const VERSION = JSON.parse(fs.readFileSync(path.join(repoDir, "package.json"), "utf8")).version;

const HELP = [
  `openaccio ${VERSION} — OpenAccio：基于 DeepSeek Harness 的开源电商 AI 团队`,
  "",
  "用法：openaccio <command> [--dir <工作区>] [args]",
  "",
  "  init        初始化 <工作区>/.openaccio 数据目录并注册 DSH profile",
  "  status      查看工作区概览",
  "  tools       列出 accio_* Agent 工具",
  "  run <任务>  通过 DSH headless 运行一个任务（需要 DEEPSEEK_API_KEY）",
  "  tick        运行到期的定时任务（--execute 会真正执行）",
  "  demo        离线端到端演示（不调用模型）",
  "  doctor      自检：Node / DSH / profile / API Key",
  "  help        显示帮助",
  "",
  "环境变量：DEEPSEEK_API_KEY、OPENACCIO_DATA_DIR、OPENACCIO_WORKSPACE、DSH_HOME",
].join("\n");

function parse(argv) {
  let explicitDir = false;
  let workspace = process.env.OPENACCIO_WORKSPACE?.trim() ? path.resolve(process.env.OPENACCIO_WORKSPACE) : process.cwd();
  const rest = [];
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "--dir" || token === "-d") {
      const value = argv[i + 1];
      if (value === undefined) throw new Error("--dir 需要一个目录参数");
      workspace = path.resolve(value);
      explicitDir = true;
      i += 1;
      continue;
    }
    rest.push(token);
  }
  const dataDir = process.env.OPENACCIO_DATA_DIR?.trim() ? path.resolve(process.env.OPENACCIO_DATA_DIR) : path.join(workspace, ".openaccio");
  return { workspace, dataDir, explicitDir, rest };
}

function findKey(workspace) {
  if (process.env.DEEPSEEK_API_KEY?.trim()) return "环境变量 DEEPSEEK_API_KEY";
  for (const file of [path.join(workspace, ".env"), path.join(dshHome(), ".env")]) {
    if (!fs.existsSync(file)) continue;
    const match = /^\s*DEEPSEEK_API_KEY\s*=\s*(.+)\s*$/m.exec(fs.readFileSync(file, "utf8"));
    if (match && match[1].trim().replace(/^["\x27]|["\x27]$/g, "") !== "") return file;
  }
  return null;
}

// Windows 上 dsh 是 dsh.cmd：用 shell 解析 PATHEXT；任务文本改走 stdin，绕开 cmd 引号问题。
function runDsh(flags, task, workspace, dataDir) {
  const env = { ...process.env, OPENACCIO_DATA_DIR: dataDir };
  const options = { cwd: workspace, env, shell: process.platform === "win32", stdio: ["pipe", "inherit", "inherit"] };
  if (typeof task === "string" && task.trim() !== "") options.input = `${task}\n`;
  else options.stdio = "inherit";
  return spawnSync("dsh", ["--profile", profileName, ...flags], options);
}

const VALUE_FLAGS = new Set(["--session-id", "--permission-mode", "--approval-policy", "--add-dir"]);
function splitRunArgs(tokens) {
  const flags = [];
  const words = [];
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (token === "--") { words.push(...tokens.slice(i + 1)); break; }
    if (token.startsWith("-") && token !== "-") {
      if (VALUE_FLAGS.has(token) && i + 1 < tokens.length) { flags.push(token, tokens[i + 1]); i += 1; }
      else flags.push(token);
    } else {
      words.push(token);
    }
  }
  return { flags, task: words.join(" ") };
}

const parsed = parse(process.argv.slice(2));
let command = process.argv[2] !== undefined && !process.argv[2].startsWith("-") ? process.argv[2] : "help";
// remove the command token from rest if present
if (parsed.rest[0] === command) parsed.rest.shift();
const { workspace, dataDir, explicitDir, rest } = parsed;
const store = createStore({ dir: dataDir });

if (command === "help" || command === "--help" || command === "-h") {
  console.log(HELP);
  process.exit(0);
}
if (command === "--version" || command === "version") {
  console.log(VERSION);
  process.exit(0);
}

if (command === "init") {
  store.ensure();
  copyExampleSkills(dataDir);
  let profileDir = "";
  try {
    profileDir = ensureProfile();
  } catch (error) {
    console.log(`profile 注册失败：${error.message}`);
  }
  console.log(`OpenAccio 工作区已初始化`);
  console.log(`  工作区：${workspace}`);
  console.log(`  数据目录：${dataDir}`);
  console.log(`  示例技能：${path.join(dataDir, "skills", "merchant-daily-brief", "SKILL.md")}`);
  if (profileDir !== "") console.log(`  DSH profile：${profileDir}`);
  console.log("");
  console.log(process.platform === "win32" ? "下一步（PowerShell）：" : "下一步：");
  console.log(process.platform === "win32" ? "  $env:DEEPSEEK_API_KEY = \"sk-...\"" : "  export DEEPSEEK_API_KEY=sk-...");
  console.log(`  openaccio run --dir "${workspace}" "读取我的业务档案并给出一条选品建议"`);
  console.log("或离线自检：");
  console.log("  openaccio demo --dir \".\"");
  process.exit(0);
}

if (command === "status") {
  const status = store.status();
  console.log(`数据目录：${status.dataDir}`);
  console.log(`品牌：${status.profile.brandName || "未设置"}  品类：${status.profile.niche || "未设置"}  市场：${status.profile.targetMarkets.join(", ") || "未设置"}`);
  console.log(`店铺 ${status.stores} · 任务 ${status.tasks} · 定时任务 ${status.automations}（到期 ${status.dueAutomations}）· 技能 ${status.skills}`);
  process.exit(0);
}

if (command === "tools") {
  const tools = createTools(store);
  for (const tool of tools) console.log(`- ${tool.name}: ${tool.description}`);
  console.log(`共 ${tools.length} 个工具`);
  process.exit(0);
}

if (command === "demo") {
  if (!explicitDir) {
    store.ensure();
    copyExampleSkills(dataDir);
  }
  const result = await runDemo({ dir: dataDir });
  console.log(`\nOpenAccio demo 通过：${result.steps.length} 步，数据目录 ${result.dataDir}`);
  process.exit(0);
}

if (command === "run") {
  const key = findKey(workspace);
  if (key === null) {
    console.error("未找到 DEEPSEEK_API_KEY。请在环境变量、工作区 .env 或 $DSH_HOME/.env 中配置。");
    process.exit(1);
  }
  try {
    ensureProfile();
  } catch (error) {
    console.error(`profile 注册失败：${error.message}`);
    process.exit(1);
  }
  fs.mkdirSync(workspace, { recursive: true });
  const { flags, task } = splitRunArgs(rest);
  const result = runDsh(flags, task, workspace, dataDir);
  if (result.error) {
    console.error(`无法启动 dsh：${result.error.message}`);
    process.exit(1);
  }
  process.exit(result.status ?? 1);
}

if (command === "tick") {
  const execute = rest.includes("--execute");
  const taskArgs = rest.filter((token) => token !== "--execute");
  const due = store.dueAutomations();
  if (due.length === 0) {
    console.log("没有到期的定时任务。");
    process.exit(0);
  }
  let failed = 0;
  for (const automation of due) {
    const updated = store.runAutomation(automation.id);
    console.log(`- ${updated.name}（${updated.id}）：${updated.instruction}`);
    if (execute) {
      const { flags } = splitRunArgs(taskArgs);
      const result = runDsh(flags, updated.instruction, workspace, dataDir);
      if (result.error || result.status !== 0) failed += 1;
    }
  }
  console.log(`到期 ${due.length} 条，已记录运行${execute ? `，执行失败 ${failed} 条` : "（加 --execute 可真正执行）"}。`);
  process.exit(failed === 0 ? 0 : 1);
}

if (command === "doctor") {
  const checks = [];
  const add = (ok, label, detail) => checks.push({ ok, label, detail });
  add(Number(process.versions.node.split(".")[0]) >= 20, "Node >= 20.11", process.versions.node);
  const dsh = spawnSync("dsh", ["--version"], { encoding: "utf8", shell: process.platform === "win32" });
  add(dsh.status === 0, "dsh 可用", dsh.status === 0 ? dsh.stdout.trim() : (dsh.error?.message ?? "未找到 dsh"));
  const profileDir = path.join(dshHome(), "profiles", profileName);
  add(fs.existsSync(path.join(profileDir, "package.json")), "DSH profile", profileDir);
  if (fs.existsSync(path.join(profileDir, "package.json"))) {
    const pkg = JSON.parse(fs.readFileSync(path.join(profileDir, "package.json"), "utf8"));
    const bundles = pkg?.dsh?.profile?.bundles ?? [];
    add(bundles.includes("openaccio"), "profile 已选择 openaccio bundle", bundles.join(", "));
  }
  add(fs.existsSync(dataDir), "数据目录已初始化", dataDir);
  const key = findKey(workspace);
  add(key !== null, "DEEPSEEK_API_KEY", key ?? "未找到");
  for (const check of checks) console.log(`${check.ok ? "✓" : "✗"} ${check.label}: ${check.detail}`);
  const critical = checks.filter((check) => ["Node >= 20.11", "dsh 可用"].includes(check.label));
  process.exit(critical.every((check) => check.ok) ? 0 : 1);
}

console.error(`未知命令：${command}\n`);
console.log(HELP);
process.exit(2);