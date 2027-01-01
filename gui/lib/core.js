/**
 * OpenAccio Desktop 的纯 Node 辅助层（不依赖 Electron，可单独测试）。
 */
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const DSH_VERSION = "0.4.0-rc.1";

function ensureDir(dir) { fs.mkdirSync(dir, { recursive: true }); return dir; }
function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch (error) {
    if (error && error.code === "ENOENT") return fallback;
    return fallback;
  }
}
function writeJson(file, value) {
  ensureDir(path.dirname(file));
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(value, null, 2)}\n`, "utf8");
  fs.renameSync(tmp, file);
}

function defaultConfig(userData, documentsDir) {
  return {
    apiKey: "",
    workspace: path.join(documentsDir || path.join(userData, "workspace"), "OpenAccio"),
    permission: "full",
    agent: "general",
    agentMode: "expert",
    totalTokens: 0,
    model: "auto",
  };
}
function loadConfig(userData, documentsDir) {
  const defaults = defaultConfig(userData, documentsDir);
  const stored = readJson(path.join(userData, "config.json"), {});
  return { ...defaults, ...stored };
}
function saveConfig(userData, patch, documentsDir) {
  const current = loadConfig(userData, documentsDir);
  const next = { ...current };
  for (const key of ["apiKey", "workspace", "permission", "agent", "agentMode", "model", "teamId"]) {
    if (typeof patch[key] === "string") next[key] = patch[key];
  }
  if (Number.isFinite(patch.totalTokens)) next.totalTokens = Math.max(0, Math.trunc(patch.totalTokens));
  writeJson(path.join(userData, "config.json"), next);
  return next;
}

function loadSessions(userData) {
  const data = readJson(path.join(userData, "sessions.json"), { sessions: [] });
  return Array.isArray(data.sessions) ? data : { sessions: [] };
}
function saveSessions(userData, data) {
  writeJson(path.join(userData, "sessions.json"), { sessions: Array.isArray(data?.sessions) ? data.sessions : [] });
}

/** ---------------------------------------------------------------- MCP 配置 */
function mcpFile(userData) { return path.join(userData, "mcp.json"); }

function normalizeMcpServers(servers) {
  const out = [];
  const seen = new Set();
  for (const raw of Array.isArray(servers) ? servers : []) {
    if (!raw || typeof raw !== "object") continue;
    const name = String(raw.name || "").trim();
    if (!/^[A-Za-z0-9_-]{1,32}$/.test(name) || seen.has(name)) continue;
    const transport = raw.transport === "streamable-http" ? "streamable-http" : "stdio";
    const server = {
      id: String(raw.id || `mcp-${name}`),
      name,
      transport,
      enabled: raw.enabled !== false,
      command: "", args: [], env: {}, cwd: "", url: "", headers: {},
    };
    if (transport === "stdio") {
      server.command = String(raw.command || "").trim();
      if (!server.command) continue;
      server.args = Array.isArray(raw.args) ? raw.args.map((x) => String(x)) : [];
      if (raw.env && typeof raw.env === "object") {
        for (const [key, value] of Object.entries(raw.env)) {
          if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(key) && String(value).trim() !== "") server.env[key] = String(value);
        }
      }
      server.cwd = String(raw.cwd || "").trim();
    } else {
      const url = String(raw.url || "").trim();
      if (!/^https?:\/\//i.test(url)) continue;
      server.url = url;
      if (raw.headers && typeof raw.headers === "object") {
        for (const [key, value] of Object.entries(raw.headers)) {
          if (String(key).trim() !== "" && String(value).trim() !== "") server.headers[String(key)] = String(value);
        }
      }
    }
    seen.add(name);
    out.push(server);
  }
  return out;
}

function loadMcpServers(userData) {
  const data = readJson(mcpFile(userData), { servers: [] });
  return normalizeMcpServers(data.servers);
}

function saveMcpServers(userData, servers) {
  const normalized = normalizeMcpServers(servers);
  writeJson(mcpFile(userData), { servers: normalized });
  return normalized;
}

/** 生成 DSH profile patch（JSON 是合法 YAML）。
 * options.allowTools: { [serverId]: ["工具名", ...] }。非空的 stdio 服务会通过 mcp-proxy.cjs 启动，
 * 由代理过滤 tools/list 并拒绝白名单外的 tools/call；streamable-http 服务不支持工具级白名单（仅按 Agent 绑定）。
 * options.proxy: { nodeExe, scriptPath }。 */
function buildProfilePatch(servers, options = {}) {
  const rows = [];
  const allowTools = options.allowTools && typeof options.allowTools === "object" ? options.allowTools : {};
  const proxy = options.proxy || null;
  for (const server of normalizeMcpServers(servers)) {
    if (!server.enabled) continue;
    const config = { serverName: server.name, transport: server.transport, failOnStartupError: false };
    const allowed = Array.isArray(allowTools[server.id]) ? allowTools[server.id].filter((t) => typeof t === "string" && t.trim() !== "") : [];
    if (server.transport === "stdio" && allowed.length > 0 && proxy && proxy.scriptPath) {
      // 白名单代理：把真实命令/参数/环境交给 mcp-proxy.cjs，由它过滤工具列表与调用。
      const target = { command: server.command, args: server.args, env: server.env, cwd: server.cwd, allow: allowed };
      config.command = proxy.nodeExe || "node";
      config.args = [proxy.scriptPath];
      config.env = { OPENACCIO_MCP_PROXY: JSON.stringify(target) };
    } else if (server.transport === "stdio") {
      config.command = server.command;
      if (server.args.length > 0) config.args = server.args;
      if (Object.keys(server.env).length > 0) config.env = server.env;
      if (server.cwd !== "") config.cwd = server.cwd;
    } else {
      config.url = server.url;
      if (Object.keys(server.headers).length > 0) config.headers = server.headers;
    }
    rows.push({ id: `mcp-${server.name}`, name: "@deepseek-ai/dsh-mcp-client", config });
  }
  return rows.length > 0 ? [{ insert: rows }] : [];
}
/** 把 OpenAccio 包复制进 DSH profile，返回 profile 目录。 */
function ensureProfile({ bundleSrc, dshHome, mcpServers = [], profileName = "openaccio", allowTools = {}, proxy = null }) {
  const safeName = /^[a-z0-9][a-z0-9-]{1,40}$/.test(String(profileName || "")) ? String(profileName) : "openaccio";
  const profileDir = path.join(dshHome, "profiles", safeName);
  const dest = path.join(profileDir, "node_modules", "openaccio");
  ensureDir(path.join(profileDir, "node_modules"));
  fs.rmSync(dest, { recursive: true, force: true });
  fs.cpSync(bundleSrc, dest, { recursive: true });
  const pkgPath = path.join(profileDir, "package.json");
  const pkg = {
    name: "dsh-profile-" + safeName,
    private: true,
    dependencies: {},
    dsh: { profile: { bundles: ["@deepseek-ai/dsh-base", "@deepseek-ai/dsh-headless", "openaccio"] } },
  };
  writeJson(pkgPath, pkg);
  const patch = path.join(profileDir, "cordis.patch.yml");
  fs.writeFileSync(patch, JSON.stringify(buildProfilePatch(mcpServers, { allowTools, proxy }), null, 2) + "\n", "utf8");
  return profileDir;
}

/** 递归找 node 可执行文件（兼容 Node zip 的顶层目录）。 */
function findNodeExe(dir) {
  const names = process.platform === "win32" ? ["node.exe"] : ["node.exe", "node"];
  if (!dir || !fs.existsSync(dir)) return null;
  const stack = [{ dir, depth: 0 }];
  while (stack.length > 0) {
    const { dir: current, depth } = stack.pop();
    if (depth > 4) continue;
    let entries = [];
    try { entries = fs.readdirSync(current, { withFileTypes: true }); } catch { continue; }
    for (const entry of entries) {
      const full = path.join(current, entry.name);
      if (entry.isFile() && names.includes(entry.name)) return full;
      if (entry.isDirectory() && entry.name !== "node_modules") stack.push({ dir: full, depth: depth + 1 });
    }
  }
  return null;
}

function systemDshVersion() {
  const result = spawnSync("dsh", ["--version"], {
    shell: process.platform === "win32",
    encoding: "utf8",
    timeout: 15000,
    windowsHide: true,
  });
  if (result.status === 0 && result.stdout) return result.stdout.trim().split(/\r?\n/)[0];
  return null;
}

function runtimeInfo({ userData, resourcesRoot }) {
  const runtimeDir = path.join(userData, "runtime");
  const nodeExe = findNodeExe(path.join(runtimeDir, "node"));
  const dshBin = path.join(runtimeDir, "dsh", "node_modules", "@deepseek-ai", "dsh", "lib", "bin.js");
  const nodeZip = path.join(resourcesRoot, "node-win-x64.zip");
  const embedded = fs.existsSync(dshBin) && nodeExe !== null;
  const systemVersion = systemDshVersion();
  return {
    ready: embedded || systemVersion !== null,
    kind: embedded ? "embedded" : systemVersion !== null ? "system" : "missing",
    nodeExe,
    dshBin,
    nodeZip,
    nodeZipExists: fs.existsSync(nodeZip),
    systemVersion,
    dshVersion: DSH_VERSION,
  };
}

function folderSize(dir) {
  let total = 0;
  try {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) total += folderSize(full);
      else if (entry.isFile()) total += fs.statSync(full).size;
    }
  } catch { /* ignore */ }
  return total;
}

function workspaceInfo(workspace) {
  const dataDir = path.join(workspace, ".openaccio");
  const profile = readJson(path.join(dataDir, "profile.json"), {});
  const stores = readJson(path.join(dataDir, "stores.json"), { stores: [] }).stores || [];
  const tasks = readJson(path.join(dataDir, "tasks.json"), { tasks: [] }).tasks || [];
  const automations = readJson(path.join(dataDir, "automations.json"), { automations: [] }).automations || [];
  const artifacts = [];
  const skills = [];
  try {
    for (const name of fs.readdirSync(path.join(dataDir, "artifacts")).sort().reverse().slice(0, 12)) {
      const full = path.join(dataDir, "artifacts", name);
      const stat = fs.statSync(full);
      if (+stat.isFile()) {
        const content = fs.readFileSync(full, "utf8");
        const title = (/^#\s+(.+)$/m.exec(content) || [])[1] || name;
        artifacts.push({ name, title, size: stat.size, updatedAt: stat.mtime.toISOString(), preview: content.slice(0, 300) });
      }
    }
  } catch { /* ignore */ }
  try {
    for (const name of fs.readdirSync(path.join(dataDir, "skills"))) {
      const file = path.join(dataDir, "skills", name, "SKILL.md");
      if (!fs.existsSync(file)) continue;
      const content = fs.readFileSync(file, "utf8");
      const field = (key) => {
        const match = new RegExp(`^${key}:\\s*(.+)$`, "m").exec(content);
        return match ? match[1].trim().replace(/^["\x27]|["\x27]$/g, "") : "";
      };
      skills.push({ id: name, name: field("name") || name, description: field("description") || "" });
    }
  } catch { /* ignore */ }
  return {
    workspace,
    dataDir,
    brandName: profile.brandName || "",
    niche: profile.niche || "",
    stores: stores.length,
    tasks: tasks.length,
    automations,
    artifacts,
    skills,
    hasData: fs.existsSync(dataDir),
  };
}

function toggleAutomation(workspace, id, enabled) {
  const file = path.join(workspace, ".openaccio", "automations.json");
  const state = readJson(file, { automations: [] });
  const automation = (state.automations || []).find((item) => item.id === id);
  if (!automation) return null;
  automation.enabled = enabled === true;
  if (!automation.enabled) automation.nextRunAt = "";
  writeJson(file, state);
  return automation;
}

function libraryInfo(workspace) {
  const info = workspaceInfo(workspace);
  return { artifacts: info.artifacts, skills: info.skills };
}

module.exports = {
  DSH_VERSION, ensureDir, readJson, writeJson, defaultConfig, loadConfig, saveConfig,
  loadSessions, saveSessions, ensureProfile, findNodeExe, systemDshVersion, runtimeInfo,
  workspaceInfo, toggleAutomation, libraryInfo, folderSize,
  mcpFile, normalizeMcpServers, loadMcpServers, saveMcpServers, buildProfilePatch,
};
