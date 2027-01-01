/**
 * OpenAccio Desktop (Windows) — Electron 主进程。
 * 负责：窗口、配置、会话、DSH profile、运行时安装、多会话并发、MCP 配置、阿里国际站 OAuth/Token、对话子进程。
 */
const { app, BrowserWindow, ipcMain, dialog, shell, Menu, safeStorage } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const http = require("node:http");
const crypto = require("node:crypto");
const { pathToFileURL } = require("node:url");
const { spawn, spawnSync } = require("node:child_process");
const core = require("./lib/core.js");
const alibaba = require("./lib/alibaba.js");
const library = require("./lib/library.js");
const updates = require("./lib/updates.js");
const ops = require("./lib/ops.js");
const team = require("./lib/team.js");
const market = require("./lib/marketplace.js");
const remoteMarket = require("./lib/remote-market.js");
const mcpPolicy = require("./lib/mcp-policy.js");
const channels = require("./lib/channels.js");
const teamRun = require("./lib/team-run.js");
const expertsLib = require("./lib/experts.js");
const schemaTools = require("./lib/schema.js");
const accio = require("./lib/accio-work.js");
const sessionSummary = require("./lib/sessions.js");
const shopify = require("./lib/shopify.js");
const woocommerce = require("./lib/woocommerce.js");
const accioGateway = require("./lib/accio-gateway.js");
const media = require("./lib/media.js");
const { testMcpServer } = require("./lib/mcp-test.js");

app.setName("OpenAccio");

let mainWindow = null;
const chatChildren = new Map();
let runtimeChild = null;
let alibabaCallbackServer = null;
let pendingAlibabaState = "";
let updateState = { info: null, path: "", error: "" };
const UPDATE_REPO = "superagent4dong/OpenAccio";

function paths() {
  const userData = app.getPath("userData");
  const resourcesRoot = process.resourcesPath;
  return {
    userData,
    documents: app.getPath("documents"),
    resourcesRoot,
    bundleSrc: path.join(resourcesRoot, "openaccio-bundle"),
    nodeZip: path.join(resourcesRoot, "node-win-x64.zip"),
    dshHome: path.join(userData, "dsh-home"),
    runtimeDir: path.join(userData, "runtime"),
    dshPrefix: path.join(userData, "runtime", "dsh"),
    nodesDir: path.join(userData, "runtime", "node"),
  };
}

function send(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send(channel, payload);
}

function readMcp() { return core.loadMcpServers(paths().userData); }

function prepareProfile() {
  const p = paths();
  try {
    return core.ensureProfile({ bundleSrc: p.bundleSrc, dshHome: p.dshHome, mcpServers: readMcp() });
  } catch (error) {
    console.error("[openaccio] ensureProfile failed:", error);
    return null;
  }
}

function appInfo() {
  const p = paths();
  const config = core.loadConfig(p.userData, p.documents);
  const runtime = core.runtimeInfo({ userData: p.userData, resourcesRoot: p.resourcesRoot });
  return {
    version: app.getVersion(),
    platform: process.platform,
    config,
    runtime,
    workspaceInfo: core.workspaceInfo(config.workspace),
    sessions: core.loadSessions(p.userData),
    mcpServers: readMcp(),
    alibaba: alibabaStatus(),
    userData: p.userData,
  };
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1320,
    height: 880,
    minWidth: 1080,
    minHeight: 700,
    frame: false,
    show: false,
    backgroundColor: "#f4fbf8",
    title: "OpenAccio",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: false,
    },
  });
  mainWindow.loadFile(path.join(__dirname, "renderer", "index.html"));
  mainWindow.once("ready-to-show", () => mainWindow.show());
  mainWindow.on("closed", () => { mainWindow = null; });
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
}

function killTree(child) {
  if (!child || child.killed) return;
  try {
    if (process.platform === "win32") {
      spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { windowsHide: true });
    } else {
      child.kill("SIGTERM");
    }
  } catch { /* ignore */ }
}

// ------------------------------------------------------------ Alibaba 连接器
function alibabaFile() { return path.join(paths().userData, "alibaba.json"); }

function encryptSecret(value) {
  if (typeof value !== "string" || value === "") return null;
  try {
    if (safeStorage.isEncryptionAvailable()) return { enc: safeStorage.encryptString(value).toString("base64") };
  } catch { /* fall through */ }
  return { plain: value };
}

function decryptSecret(record) {
  if (!record || typeof record !== "object") return "";
  try {
    if (record.enc) return safeStorage.decryptString(Buffer.from(record.enc, "base64"));
    if (record.plain !== undefined) return String(record.plain);
  } catch { /* ignore */ }
  return "";
}

function loadAlibaba() {
  const data = core.readJson(alibabaFile(), {});
  let token = null;
  try { const raw = decryptSecret(data.token); if (raw) token = JSON.parse(raw); } catch { token = null; }
  return {
    appKey: String(data.appKey || ""),
    appSecret: decryptSecret(data.appSecret),
    redirectUri: String(data.redirectUri || ""),
    apiBase: String(data.apiBase || alibaba.DEFAULT_API_BASE),
    syncBase: String(data.syncBase || alibaba.DEFAULT_SYNC_BASE),
    authBase: String(data.authBase || alibaba.DEFAULT_AUTH_BASE),
    token,
  };
}

function saveAlibaba(patch) {
  const current = loadAlibaba();
  const next = { ...current, ...patch };
  core.writeJson(alibabaFile(), {
    appKey: next.appKey,
    redirectUri: next.redirectUri,
    apiBase: next.apiBase,
    syncBase: next.syncBase,
    authBase: next.authBase,
    appSecret: encryptSecret(next.appSecret),
    token: next.token ? encryptSecret(JSON.stringify(next.token)) : null,
  });
  return next;
}

function callbackModeFor(redirectUri) {
  try {
    const url = new URL(redirectUri);
    if (url.protocol === "http:" && ["127.0.0.1", "localhost"].includes(url.hostname)) return "local";
  } catch { /* ignore */ }
  return "manual";
}

function alibabaStatus() {
  const cfg = loadAlibaba();
  const token = cfg.token || {};
  return {
    configured: Boolean(cfg.appKey && cfg.appSecret),
    authorized: Boolean(token.accessToken),
    appKey: cfg.appKey ? `${cfg.appKey.slice(0, 4)}…${cfg.appKey.slice(-4)}` : "",
    redirectUri: cfg.redirectUri,
    apiBase: cfg.apiBase,
    syncBase: cfg.syncBase,
    authBase: cfg.authBase,
    account: token.account || "",
    sellerId: token.sellerId || "",
    expiresAt: Number(token.expiresAt || 0),
    refreshExpiresAt: Number(token.refreshExpiresAt || 0),
    hasRefreshToken: Boolean(token.refreshToken),
    callbackMode: callbackModeFor(cfg.redirectUri),
  };
}

function alibabaEnv(cfg) {
  const token = cfg.token || {};
  return {
    OPENACCIO_ALIBABA_APP_KEY: cfg.appKey,
    OPENACCIO_ALIBABA_APP_SECRET: cfg.appSecret,
    OPENACCIO_ALIBABA_ACCESS_TOKEN: token.accessToken || "",
    OPENACCIO_ALIBABA_REFRESH_TOKEN: token.refreshToken || "",
    OPENACCIO_ALIBABA_EXPIRES_AT: String(token.expiresAt || 0),
    OPENACCIO_ALIBABA_REFRESH_EXPIRES_AT: String(token.refreshExpiresAt || 0),
    OPENACCIO_ALIBABA_API_BASE: cfg.apiBase,
    OPENACCIO_ALIBABA_SYNC_BASE: cfg.syncBase,
    OPENACCIO_ALIBABA_AUTH_BASE: cfg.authBase,
    OPENACCIO_ALIBABA_ACCOUNT: token.account || "",
    OPENACCIO_ALIBABA_SELLER_ID: token.sellerId || "",
  };
}

async function refreshAlibabaIfNeeded(force = false) {
  const cfg = loadAlibaba();
  if (!cfg.token || !cfg.token.accessToken) return cfg;
  if (!force && (!alibaba.isExpiring(cfg.token) || !cfg.token.refreshToken)) return cfg;
  if (!cfg.token.refreshToken) return cfg;
  const client = new alibaba.AlibabaClient({ appKey: cfg.appKey, appSecret: cfg.appSecret, apiBase: cfg.apiBase, syncBase: cfg.syncBase });
  const fresh = await client.refreshToken(cfg.token.refreshToken);
  return saveAlibaba({ token: { ...cfg.token, ...fresh } });
}

async function completeAlibabaAuth(code, state) {
  if (pendingAlibabaState && state && state !== pendingAlibabaState) throw new Error("OAuth state 不匹配，请重新授权");
  const cfg = loadAlibaba();
  if (!cfg.appKey || !cfg.appSecret) throw new Error("请先填写 AppKey 和 AppSecret");
  const client = new alibaba.AlibabaClient({ appKey: cfg.appKey, appSecret: cfg.appSecret, apiBase: cfg.apiBase, syncBase: cfg.syncBase });
  const tokens = await client.createToken(String(code).trim());
  saveAlibaba({ token: tokens });
  pendingAlibabaState = "";
  return alibabaStatus();
}

function stopAlibabaCallbackServer() {
  if (alibabaCallbackServer) { try { alibabaCallbackServer.close(); } catch { /* ignore */ } alibabaCallbackServer = null; }
}

function startAlibabaCallbackServer(redirectUri, state) {
  stopAlibabaCallbackServer();
  let target;
  try { target = new URL(redirectUri); } catch { return; }
  const port = Number(target.port || 80);
  const expectedPath = target.pathname || "/";
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, `http://127.0.0.1:${port}`);
      if (url.pathname !== expectedPath) { res.writeHead(404); res.end("Not found"); return; }
      const code = url.searchParams.get("code");
      const gotState = url.searchParams.get("state") || "";
      if (!code) { res.writeHead(400); res.end("missing code"); return; }
      await completeAlibabaAuth(code, gotState || state);
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end("<html><body style=\"font-family:Segoe UI,Microsoft YaHei;padding:40px\"><h2>OpenAccio 授权成功</h2><p>可以回到 OpenAccio 窗口并关闭本页。</p></body></html>");
      send("alibaba-auth", { ok: true, status: alibabaStatus() });
      stopAlibabaCallbackServer();
    } catch (error) {
      res.writeHead(400, { "Content-Type": "text/html; charset=utf-8" });
      res.end(`<h3>授权失败：${String(error.message || error)}</h3>`);
      send("alibaba-auth", { ok: false, error: String(error.message || error), status: alibabaStatus() });
    }
  });
  server.on("error", (error) => send("alibaba-auth", { ok: false, error: error.message, status: alibabaStatus() }));
  server.listen(port, "127.0.0.1");
  alibabaCallbackServer = server;
  const timer = setTimeout(() => { if (alibabaCallbackServer === server) stopAlibabaCallbackServer(); }, 10 * 60 * 1000);
  if (timer.unref) timer.unref();
}

function absorbAlibabaSessionToken(workspace) {
  try {
    const file = path.join(workspace, ".openaccio", alibaba.SESSION_FILE);
    if (!fs.existsSync(file)) return;
    const fresh = JSON.parse(fs.readFileSync(file, "utf8"));
    if (fresh && fresh.accessToken) {
      const cfg = loadAlibaba();
      saveAlibaba({ token: { ...(cfg.token || {}), ...fresh } });
    }
    fs.unlinkSync(file);
  } catch { /* ignore */ }
}

function findFile(dir, name, depth = 3) {
  if (!dir || !fs.existsSync(dir) || depth < 0) return null;
  let entries = [];
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return null; }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isFile() && entry.name.toLowerCase() === name.toLowerCase()) return full;
    if (entry.isDirectory()) {
      const found = findFile(full, name, depth - 1);
      if (found) return found;
    }
  }
  return null;
}

function workspaceDir() {
  const p = paths();
  return core.loadConfig(p.userData, p.documents).workspace;
}

async function withAlibabaClient() {
  const cfg = await refreshAlibabaIfNeeded();
  if (!cfg.appKey || !cfg.appSecret) throw new Error("未配置阿里国际站 AppKey/AppSecret");
  if (!cfg.token || !cfg.token.accessToken) throw new Error("未授权阿里国际站，请先在连接器完成 OAuth");
  const client = new alibaba.AlibabaClient({ appKey: cfg.appKey, appSecret: cfg.appSecret, accessToken: cfg.token.accessToken, apiBase: cfg.apiBase, syncBase: cfg.syncBase });
  return { cfg, client };
}

// ------------------------------------------------------------ 运行时安装
function extractNodeZip(zipPath, dest) {
  fs.rmSync(dest, { recursive: true, force: true });
  fs.mkdirSync(dest, { recursive: true });
  const esc = (value) => String(value).replace(/\x27/g, "\x27\x27");
  if (process.platform === "win32") {
    const ps = `Expand-Archive -LiteralPath \x27${esc(zipPath)}\x27 -DestinationPath \x27${esc(dest)}\x27 -Force`;
    const r = spawnSync("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", ps], { windowsHide: true, encoding: "utf8" });
    if (r.status === 0) return;
    const t = spawnSync("tar.exe", ["-xf", zipPath, "-C", dest], { windowsHide: true, encoding: "utf8" });
    if (t.status === 0) return;
    throw new Error(`解压 Node 运行时失败：${r.stderr || t.stderr || "未知错误"}`);
  }
  const r = spawnSync("unzip", ["-q", "-o", zipPath, "-d", dest], { encoding: "utf8" });
  if (r.status !== 0) throw new Error(`解压 Node 运行时失败：${r.stderr || "缺少 unzip"}`);
}

function startRuntimeInstall(sender) {
  if (runtimeChild) { sender.send("runtime-done", { ok: false, error: "运行时正在安装中" }); return; }
  const p = paths();
  const log = (text) => { if (text && text.trim() !== "") sender.send("runtime-log", text); };
  try {
    let nodeExe = core.findNodeExe(paths().nodesDir);
    if (nodeExe === null) {
      log("首次运行：解压 Node.js 运行时……");
      extractNodeZip(p.nodeZip, p.nodesDir);
      nodeExe = core.findNodeExe(p.nodesDir);
    }
    if (nodeExe === null) throw new Error("未找到 node.exe（node-win-x64.zip 可能缺失）");
    const nodeRoot = path.dirname(nodeExe);
    const npmCli = path.join(nodeRoot, "node_modules", "npm", "bin", "npm-cli.js");
    if (!fs.existsSync(npmCli)) throw new Error(`未找到 npm：${npmCli}`);
    fs.mkdirSync(p.dshPrefix, { recursive: true });
    const pkgFile = path.join(p.dshPrefix, "package.json");
    if (!fs.existsSync(pkgFile)) fs.writeFileSync(pkgFile, JSON.stringify({ name: "openaccio-runtime", private: true }, null, 2));
    log(`正在安装 DeepSeek Harness ${core.DSH_VERSION}（首次约 800MB，请保持网络畅通）……`);
    const env = { ...process.env, PATH: `${nodeRoot};${process.env.PATH || ""}`, npm_config_update_notifier: "false" };
    runtimeChild = spawn(nodeExe, [npmCli, "install", "--prefix", p.dshPrefix, "--no-audit", "--no-fund", "--loglevel=error", `@deepseek-ai/dsh@${core.DSH_VERSION}`], {
      cwd: p.dshPrefix,
      env,
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let tail = "";
    const onData = (chunk) => {
      const text = chunk.toString();
      tail = (tail + text).slice(-2000);
      log(text);
    };
    runtimeChild.stdout.on("data", onData);
    runtimeChild.stderr.on("data", onData);
    runtimeChild.on("error", (error) => {
      runtimeChild = null;
      sender.send("runtime-done", { ok: false, error: error.message });
    });
    runtimeChild.on("close", (code) => {
      runtimeChild = null;
      const dshBin = path.join(p.dshPrefix, "node_modules", "@deepseek-ai", "dsh", "lib", "bin.js");
      const ok = code === 0 && fs.existsSync(dshBin);
      sender.send("runtime-done", { ok, code, error: ok ? null : (tail || `npm 退出码 ${code}`) });
    });
  } catch (error) {
    sender.send("runtime-done", { ok: false, error: error.message });
  }
}

// ------------------------------------------------------------ IPC: 基础
ipcMain.handle("app:info", () => appInfo());

ipcMain.handle("config:set", (_event, patch) => {
  const p = paths();
  const current = core.loadConfig(p.userData, p.documents);
  const next = core.saveConfig(p.userData, patch || {}, p.documents);
  if (next.workspace && next.workspace !== current.workspace) fs.mkdirSync(next.workspace, { recursive: true });
  return { config: next, workspaceInfo: core.workspaceInfo(next.workspace) };
});

ipcMain.handle("sessions:load", () => core.loadSessions(paths().userData));
ipcMain.handle("sessions:save", (_event, data) => { core.saveSessions(paths().userData, data); return { ok: true }; });
ipcMain.handle("sessions:delete", async (_event, payload = {}) => {
  const id = String(payload.id || ""); if (!id) throw new Error("缺少会话 id");
  const p = paths(); const store = core.loadSessions(p.userData);
  const index = store.sessions.findIndex((s) => s.id === id);
  if (index < 0) throw new Error("会话不存在");
  const session = store.sessions[index];
  if (chatChildren.has(id)) { try { killTree(chatChildren.get(id)); } catch { /* ignore */ } chatChildren.delete(id); }
  let summary = null; let memorySaved = false; let memoryError = ""; let memoryFile = "";
  try {
    summary = sessionSummary.summarizeSession(session);
    if (summary.messageCount > 0) { const saved = team.saveMemory(workspaceDir(), { tags: summary.tags, text: summary.text }); memorySaved = true; memoryFile = saved.file; }
  } catch (error) { memoryError = String(error && error.message ? error.message : error); }
  store.sessions.splice(index, 1);
  core.saveSessions(p.userData, store);
  return { ok: true, id, memorySaved, memoryError, memoryFile, messages: summary ? summary.messageCount : 0, sessions: store.sessions };
});

ipcMain.handle("workspace:info", () => {
  const p = paths();
  const config = core.loadConfig(p.userData, p.documents);
  return core.workspaceInfo(config.workspace);
});

ipcMain.handle("workspace:choose", async () => {
  const p = paths();
  const config = core.loadConfig(p.userData, p.documents);
  const result = await dialog.showOpenDialog(mainWindow, {
    title: "选择 OpenAccio 工作目录",
    defaultPath: config.workspace,
    properties: ["openDirectory", "createDirectory"],
  });
  if (result.canceled || result.filePaths.length === 0) return { canceled: true };
  const workspace = result.filePaths[0];
  fs.mkdirSync(workspace, { recursive: true });
  const next = core.saveConfig(p.userData, { workspace }, p.documents);
  return { canceled: false, config: next, workspaceInfo: core.workspaceInfo(workspace) };
});

ipcMain.handle("runtime:install", (event) => { startRuntimeInstall(event.sender); return { started: true }; });
ipcMain.handle("runtime:status", () => core.runtimeInfo({ userData: paths().userData, resourcesRoot: paths().resourcesRoot }));

// ------------------------------------------------------------ IPC: MCP
ipcMain.handle("mcp:list", () => readMcp());
ipcMain.handle("mcp:policy-get", () => mcpPolicy.loadPolicy(workspaceDir()));
ipcMain.handle("mcp:policy-save", (_event, payload) => mcpPolicy.savePolicy(workspaceDir(), payload || { agents: {} }));
ipcMain.handle("mcp:save", (_event, servers) => {
  const p = paths();
  const saved = core.saveMcpServers(p.userData, servers);
  core.ensureProfile({ bundleSrc: p.bundleSrc, dshHome: p.dshHome, mcpServers: saved });
  return { servers: saved, profileDir: path.join(p.dshHome, "profiles", "openaccio") };
});

// ------------------------------------------------------------ IPC: Alibaba
ipcMain.handle("alibaba:status", () => alibabaStatus());
ipcMain.handle("alibaba:save-config", (_event, patch) => {
  const current = loadAlibaba();
  const next = {
    appKey: typeof patch?.appKey === "string" ? patch.appKey.trim() : current.appKey,
    appSecret: typeof patch?.appSecret === "string" && patch.appSecret.trim() !== "" ? patch.appSecret.trim() : current.appSecret,
    redirectUri: typeof patch?.redirectUri === "string" ? patch.redirectUri.trim() : current.redirectUri,
    apiBase: typeof patch?.apiBase === "string" && patch.apiBase.trim() !== "" ? patch.apiBase.trim() : current.apiBase,
    syncBase: typeof patch?.syncBase === "string" && patch.syncBase.trim() !== "" ? patch.syncBase.trim() : current.syncBase,
    authBase: typeof patch?.authBase === "string" && patch.authBase.trim() !== "" ? patch.authBase.trim() : current.authBase,
    token: current.token,
  };
  saveAlibaba(next);
  return alibabaStatus();
});
ipcMain.handle("alibaba:authorize", async () => {
  const cfg = loadAlibaba();
  if (!cfg.appKey || !cfg.appSecret) throw new Error("请先填写 AppKey 和 AppSecret");
  if (!cfg.redirectUri) throw new Error("请先填写回调地址 redirect_uri");
  const state = crypto.randomBytes(12).toString("hex");
  pendingAlibabaState = state;
  const authUrl = alibaba.buildAuthUrl({ authBase: cfg.authBase, appKey: cfg.appKey, redirectUri: cfg.redirectUri, state });
  const mode = callbackModeFor(cfg.redirectUri);
  if (mode === "local") startAlibabaCallbackServer(cfg.redirectUri, state);
  return { authUrl, state, mode };
});
ipcMain.handle("alibaba:complete", async (_event, payload) => {
  return completeAlibabaAuth(payload?.code || "", payload?.state || pendingAlibabaState);
});
ipcMain.handle("alibaba:refresh", async () => {
  await refreshAlibabaIfNeeded(true);
  return alibabaStatus();
});
ipcMain.handle("alibaba:disconnect", () => {
  saveAlibaba({ token: null });
  pendingAlibabaState = "";
  return alibabaStatus();
});
ipcMain.handle("alibaba:test", async () => {
  try {
    const cfg = await refreshAlibabaIfNeeded();
    const client = new alibaba.AlibabaClient({ appKey: cfg.appKey, appSecret: cfg.appSecret, accessToken: cfg.token?.accessToken, apiBase: cfg.apiBase, syncBase: cfg.syncBase });
    const res = await client.productList({ current_page: "1", page_size: "1", language: "en_US" });
    return { ok: true, sample: JSON.stringify(res).slice(0, 500) };
  } catch (error) {
    return { ok: false, error: String(error.message || error) };
  }
});

// ------------------------------------------------------------ IPC: 资料库
ipcMain.handle("library:read", (_event, payload) => {
  try { return { ok: true, item: library.readItem(workspaceDir(), payload?.kind, payload?.id) }; }
  catch (error) { return { ok: false, error: String(error.message || error) }; }
});
ipcMain.handle("library:save", (_event, payload) => {
  try { return library.saveItem(workspaceDir(), payload || {}); }
  catch (error) { return { ok: false, error: String(error.message || error) }; }
});
ipcMain.handle("library:delete", (_event, payload) => {
  try { return library.deleteItem(workspaceDir(), payload?.kind, payload?.id); }
  catch (error) { return { ok: false, error: String(error.message || error) }; }
});

// ------------------------------------------------------------ IPC: 自动更新
function lastUpdateStatus() {
  try {
    const root = path.join(paths().userData, "updates");
    if (!fs.existsSync(root)) return null;
    const entries = fs.readdirSync(root).map((name) => {
      const dir = path.join(root, name); const log = path.join(dir, "apply-update.log"); const st = path.join(dir, "update-status.txt");
      if (!fs.existsSync(log) && !fs.existsSync(st)) return null;
      const m = Math.max(fs.existsSync(log) ? fs.statSync(log).mtimeMs : 0, fs.existsSync(st) ? fs.statSync(st).mtimeMs : 0);
      return { version: name, m, log, status: fs.existsSync(st) ? fs.readFileSync(st, "utf8").trim() : "unknown" };
    }).filter(Boolean).sort((a, b) => b.m - a.m);
    if (!entries.length) return null;
    const latest = entries[0];
    return { version: latest.version, status: latest.status || "unknown", log: latest.log };
  } catch { return null; }
}
ipcMain.handle("update:check", async () => {
  try {
    const info = await updates.checkForUpdate({ repo: UPDATE_REPO, currentVersion: app.getVersion() });
    updateState = { ...updateState, info, error: "" };
    return { ...info, currentVersion: app.getVersion() };
  } catch (error) {
    return { available: false, currentVersion: app.getVersion(), error: String(error.message || error) };
  }
});
ipcMain.handle("update:status", () => ({ currentVersion: app.getVersion(), info: updateState.info, downloaded: Boolean(updateState.path), error: updateState.error, lastUpdate: lastUpdateStatus() }));
ipcMain.handle("update:download", async (event) => {
  try {
    if (!updateState.info) updateState.info = await updates.checkForUpdate({ repo: UPDATE_REPO, currentVersion: app.getVersion() });
    const info = updateState.info;
    if (!info.available || !info.asset) throw new Error("没有可用更新或缺少 Windows 安装包");
    const dir = path.join(paths().userData, "updates", info.latestVersion);
    const dest = path.join(dir, info.asset.name);
    let checksum = "";
    if (info.checksumAsset) checksum = await updates.fetchChecksum(info.checksumAsset.browser_download_url);
    const result = await updates.downloadFile(info.asset.browser_download_url, dest, {
      expectedSha256: checksum || undefined,
      onProgress: (progress) => { if (!event.sender.isDestroyed()) event.sender.send("update-progress", { ...progress, version: info.latestVersion }); },
    });
    updateState = { ...updateState, path: dest, error: "" };
    return { ok: true, ...result, version: info.latestVersion };
  } catch (error) {
    updateState.error = String(error.message || error);
    return { ok: false, error: updateState.error };
  }
});
ipcMain.handle("update:install", async () => {
  try {
    if (process.platform !== "win32") throw new Error("自动安装仅在 Windows 上可用");
    if (!updateState.path || !fs.existsSync(updateState.path)) throw new Error("尚未下载更新包");
    const version = updateState.info && updateState.info.latestVersion;
    if (!version) throw new Error("缺少更新版本信息，请重新检查更新");
    const updateDir = path.join(paths().userData, "updates", version);
    const extractDir = path.join(updateDir, "extracted");
    fs.rmSync(extractDir, { recursive: true, force: true });
    extractNodeZip(updateState.path, extractDir);
    const exe = findFile(extractDir, "OpenAccio.exe", 3);
    if (!exe) throw new Error("更新包中未找到 OpenAccio.exe");
    const sourceRoot = path.dirname(exe);
    // 安装目录在“执行安装时”重新计算：用户可能在下载后移动了程序目录（例如从 OneDrive\Lb 移到 OneDrive\桌面）。
    const installDir = path.dirname(process.execPath);
    if (!fs.existsSync(path.join(installDir, "OpenAccio.exe"))) throw new Error("当前安装目录无效：" + installDir);
    const backupDir = path.join(updateDir, "backup");
    const logFile = path.join(updateDir, "apply-update.log");
    const statusFile = path.join(updateDir, "update-status.txt");
    const batch = path.join(updateDir, "apply-update.cmd");
    const vbs = path.join(updateDir, "launch-update.vbs");
    fs.writeFileSync(batch, updates.buildApplyUpdateBatch(), "ascii");
    fs.writeFileSync(vbs, updates.buildHiddenLauncherVbs(), "ascii");
    try { fs.rmSync(statusFile, { force: true }); } catch { /* ignore */ }
    const env = { ...process.env, ...updates.buildApplyUpdateEnv({ pid: process.pid, installDir, sourceRoot, backupDir, logFile, statusFile }) };
    // 用 wscript 隐藏启动批处理：Windows 11 默认终端下直接 spawn cmd 会弹出黑窗（之前用户看到的 find "<PID>" 窗口）。
    const wscript = path.join(process.env.SystemRoot || "C:\\Windows", "System32", "wscript.exe");
    const child = fs.existsSync(wscript)
      ? spawn(wscript, [vbs, batch], { cwd: updateDir, env, detached: true, stdio: "ignore", windowsHide: true })
      : spawn(process.env.ComSpec || "cmd.exe", ["/d", "/c", batch], { cwd: updateDir, env, stdio: "ignore", windowsHide: true }); // 不 detached：detached+windowsHide 在 Windows 上会忽略隐藏标志而弹出黑窗
    child.unref();
    // 主动结束主进程（写状态文件后由批处理等待该 PID 消失再替换文件）：不依赖可能被阻塞的 app.quit。
    setTimeout(() => {
      for (const c of chatChildren.values()) killTree(c);
      killTree(runtimeChild);
      try { stopAlibabaCallbackServer(); } catch { /* ignore */ }
      try { closeAccioLoginServer(); } catch { /* ignore */ }
      app.exit(0);
    }, 800);
    return { ok: true, launching: true, backupDir, installDir, logFile };
  } catch (error) {
    return { ok: false, error: String(error.message || error), fallbackPath: updateState.path || "" };
  }
});


// ------------------------------------------------------------ Accio Work 登录 / 媒体
let accioLoginServer = null;
let accioLoginPending = null;
let accioLoginTimer = null;

function accioWorkFile() { return path.join(paths().userData, "accio-work.json"); }
function loadAccioWork() {
  const data = core.readJson(accioWorkFile(), {});
  let token = null;
  try { const raw = decryptSecret(data.token); if (raw) token = JSON.parse(raw); } catch { token = null; }
  return { token, user: data.user || null, utdid: String(data.utdid || ""), updatedAt: data.updatedAt || "" };
}
function saveAccioWork(patch) {
  const current = loadAccioWork(); const next = { ...current, ...patch };
  core.writeJson(accioWorkFile(), { user: next.user || null, utdid: next.utdid || "", updatedAt: new Date().toISOString(), token: next.token ? encryptSecret(JSON.stringify(next.token)) : null });
  return next;
}
function accioWorkStatus() {
  const cfg = loadAccioWork(); const token = cfg.token || {};
  return { loggedIn: Boolean(token.accessToken), user: cfg.user || null, expiresAt: Number(token.expiresAt || 0), gateway: accioGateway.status() };
}
async function ensureAccioToken(force = false) {
  const cfg = loadAccioWork(); let token = cfg.token;
  if (!token || !token.accessToken) throw new Error("未登录 Accio Work，请在连接器页登录");
  const near = token.expiresAt && token.expiresAt <= Date.now() + 120000;
  if ((force || near) && token.refreshToken) {
    const next = await accio.refreshToken({ accessToken: token.accessToken, refreshToken: token.refreshToken, utdid: cfg.utdid });
    token = next; saveAccioWork({ token, utdid: cfg.utdid });
  }
  return token;
}
function sendAccioAuth(payload) { if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("accio-auth", payload); }
function accioCallbackPage(ok, message) { return `<!doctype html><html><head><meta charset="utf-8"><title>Accio Work</title><style>body{font-family:system-ui,sans-serif;background:#f6f8fa;color:#222;display:flex;align-items:center;justify-content:center;height:100vh;margin:0}.card{background:#fff;padding:32px 40px;border-radius:16px;box-shadow:0 12px 40px rgba(0,0,0,.08);max-width:480px;text-align:center}h1{font-size:20px;margin:0 0 12px}p{color:#555;line-height:1.6;margin:0}</style></head><body><div class="card"><h1>${ok ? "Accio Work 登录成功" : "Accio Work 登录未完成"}</h1><p>${String(message || "").replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" }[c]))}</p></div></body></html>`; }
function closeAccioLoginServer() {
  if (accioLoginTimer) { clearTimeout(accioLoginTimer); accioLoginTimer = null; }
  if (accioLoginServer) { try { accioLoginServer.close(); } catch { /* ignore */ } accioLoginServer = null; }
  accioLoginPending = null;
}
async function handleAccioCallback(req, res) {
  try {
    const url = new URL(req.url, `http://${req.headers.host || "127.0.0.1"}`);
    if (url.pathname !== "/auth/callback") { res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }); res.end("Not found"); return; }
    const code = url.searchParams.get("code"); const state = url.searchParams.get("state"); const error = url.searchParams.get("error") || url.searchParams.get("error_description");
    const pending = accioLoginPending;
    if (error) throw new Error(error);
    if (!code) throw new Error("回调中没有 code");
    if (!pending || !state || state !== pending.state) throw new Error("state 校验失败或登录已超时");
    accioLoginPending = null;
    const token = await accio.exchangeCode({ code, codeVerifier: pending.codeVerifier, redirectUri: pending.redirectUri, utdid: pending.utdid });
    let user = null;
    try { user = await accio.fetchUserInfo({ accessToken: token.accessToken, utdid: pending.utdid }); } catch { /* token 已有效；userinfo 可稍后重试 */ }
    saveAccioWork({ token, user, utdid: pending.utdid });
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(accioCallbackPage(true, "已保存登录状态，可以关闭此页面并回到 OpenAccio。"));
    sendAccioAuth({ ok: true, status: accioWorkStatus() });
    if (accioLoginServer) { const s = accioLoginServer; accioLoginServer = null; setTimeout(() => { try { s.close(); } catch { /* ignore */ } }, 800); }
  } catch (error) {
    const message = String(error && error.message ? error.message : error);
    res.writeHead(400, { "Content-Type": "text/html; charset=utf-8" });
    res.end(accioCallbackPage(false, message));
    sendAccioAuth({ ok: false, error: message });
    accioLoginPending = null;
    if (accioLoginServer) { const s = accioLoginServer; accioLoginServer = null; setTimeout(() => { try { s.close(); } catch { /* ignore */ } }, 800); }
  }
}
function listenAccioCallback() {
  return new Promise((resolve, reject) => {
    let port = 4097;
    const attempt = () => {
      if (port > 4125) { reject(new Error("无法找到空闲回调端口（4097-4125）；请关闭占用端口的程序")); return; }
      const server = http.createServer(handleAccioCallback);
      const onError = (error) => { server.removeListener("listening", onListening); if (error && error.code === "EADDRINUSE") { port += 1; attempt(); } else reject(error); };
      const onListening = () => { server.removeListener("error", onError); resolve({ server, port }); };
      server.once("error", onError); server.once("listening", onListening); server.listen(port, "127.0.0.1");
    };
    attempt();
  });
}
ipcMain.handle("accio:status", () => accioWorkStatus());
ipcMain.handle("accio:login", async () => {
  if (accioLoginServer) closeAccioLoginServer();
  const { server, port } = await listenAccioCallback();
  accioLoginServer = server;
  const cfg = loadAccioWork(); const utdid = cfg.utdid || accio.makeUtdid(); saveAccioWork({ utdid });
  const login = accio.buildLogin({ port, language: "zh", utdid });
  accioLoginPending = { ...login, startedAt: Date.now() };
  accioLoginTimer = setTimeout(() => { if (accioLoginPending) { accioLoginPending = null; sendAccioAuth({ ok: false, error: "登录超时（10 分钟）" }); closeAccioLoginServer(); } }, 10 * 60 * 1000);
  try { await shell.openExternal(login.loginUrl); } catch (error) { closeAccioLoginServer(); throw new Error("打开 Accio 登录页失败：" + String(error.message || error)); }
  return { ok: true, loginUrl: login.loginUrl, port };
});
ipcMain.handle("accio:logout", () => { closeAccioLoginServer(); saveAccioWork({ token: null, user: null }); const status = accioWorkStatus(); sendAccioAuth({ ok: true, status }); return status; });
ipcMain.handle("accio:refresh", async () => { const token = await ensureAccioToken(true); const status = accioWorkStatus(); sendAccioAuth({ ok: true, status }); return { ok: true, expiresAt: token.expiresAt, status }; });
ipcMain.handle("accio:gateway-status", () => accioGateway.status());
ipcMain.handle("accio:gateway-tools", async () => { const info = accioGateway.findGateway(); if (!info) throw new Error("未找到 Accio Work 本地网关；请先打开 Accio Work 并登录"); const result = await accioGateway.listTools(info); return { gateway: accioGateway.status(), ...result }; });
ipcMain.handle("accio:gateway-call", async (_event, args = {}) => { const info = accioGateway.findGateway(); if (!info) throw new Error("未找到 Accio Work 本地网关；请先打开 Accio Work 并登录"); return accioGateway.callTool(info, args); });
function withMediaFileUrl(asset) { return { ...asset, fileUrl: pathToFileURL(asset.path).href }; }
ipcMain.handle("accio:media-generate", async (_event, args = {}) => {
  const ws = workspaceDir(); const cfg = loadAccioWork(); const token = await ensureAccioToken();
  const count = Math.min(Math.max(Number(args.count) || 1, 1), 4);
  const sessionId = String(args.sessionId || "");
  const assets = []; const errors = []; let model = ""; let requestedModel = ""; let fallbackApplied = false;
  for (let i = 0; i < count; i += 1) {
    try {
      const res = await accio.generateImage({ accessToken: token.accessToken, prompt: args.prompt, modelCode: args.modelCode, aspectRatio: args.aspectRatio, resolution: args.resolution, size: args.size, utdid: cfg.utdid });
      const asset = await media.saveAsset(ws, { url: res.url, base64: res.base64, mimeType: res.mimeType, fileName: count === 1 ? args.outputName : undefined, kind: "image", sessionId });
      assets.push(withMediaFileUrl(asset)); model = res.actualModel || model; requestedModel = res.requestedModel || requestedModel; fallbackApplied = res.fallbackApplied === true || fallbackApplied;
      ops.appendAudit(ws, "accio.work.image.generate", { model: res.actualModel, file: asset.name, sessionId });
    } catch (error) { errors.push(String(error && error.message ? error.message : error)); }
  }
  if (!assets.length) throw new Error(errors[0] || "图片生成失败");
  return { ok: true, assets, asset: assets[0], model, requestedModel, fallbackApplied, errors };
});
ipcMain.handle("accio:media-edit", async (_event, args = {}) => {
  const ws = workspaceDir(); const cfg = loadAccioWork(); const token = await ensureAccioToken();
  const dataUri = String(args.dataUri || "");
  if (!/^data:image\/(png|jpe?g|webp);base64,/i.test(dataUri)) throw new Error("请先上传 PNG/JPEG/WebP 参考图");
  if (dataUri.length > 26 * 1024 * 1024) throw new Error("参考图过大（约 18MB 上限）");
  const prompt = String(args.prompt || "").trim(); if (!prompt) throw new Error("请填写生成提示词");
  const count = Math.min(Math.max(Number(args.count) || 1, 1), 4);
  const sessionId = String(args.sessionId || "");
  const mime = (dataUri.match(/^data:(image\/[a-z+]+);base64/i) || [])[1] || "image/png";
  const source = await media.saveAsset(ws, { base64: dataUri, mimeType: mime, fileName: "ref-" + Date.now(), kind: "image", sessionId });
  // 参考图上传 /api/image/cdn/upload 与本地图片编辑 /api/image/edit 都属于 Accio Work 本地网关（默认 127.0.0.1:4097，Basic Auth），不是云端接口。
  const gw = accioGateway.findGateway();
  if (!gw) throw new Error("参考图生成需要本机 Accio Work 正在运行并已登录（参考图需通过 Accio 本地网关上传到 CDN）。请启动 Accio Work 后重试，或改用“生成图片”（文生图）。");
  let uploaded;
  try { uploaded = await accioGateway.uploadCdnImage(gw, dataUri); }
  catch (error) { throw new Error("参考图上传到 Accio CDN 失败（本地网关 " + gw.url + "）：" + String(error && error.message ? error.message : error)); }
  const assets = []; const errors = []; let model = ""; let via = "cloud"; let useLocal = false;
  for (let i = 0; i < count; i += 1) {
    let res = null; let lastErr = "";
    if (!useLocal) {
      try { res = await accio.editImage({ accessToken: token.accessToken, prompt, referenceImages: [{ url: uploaded.url }], modelCode: args.modelCode, aspectRatio: args.aspectRatio, resolution: args.resolution, size: args.size, utdid: cfg.utdid }); }
      catch (cloudError) { lastErr = "云端：" + String(cloudError && cloudError.message ? cloudError.message : cloudError); useLocal = true; }
    }
    if (!res) {
      try { const local = await accioGateway.editImage(gw, { prompt, referenceImageUrl: uploaded.url, aspectRatio: args.aspectRatio, resolution: args.resolution }); res = { url: local.url, mimeType: local.mimeType || "image/png", actualModel: args.modelCode || "" }; via = "local-gateway"; }
      catch (localError) { errors.push((lastErr ? lastErr + "；" : "") + "本地网关：" + String(localError && localError.message ? localError.message : localError)); continue; }
    }
    try {
      const asset = await media.saveAsset(ws, { url: res.url, base64: res.base64, mimeType: res.mimeType, fileName: count === 1 ? args.outputName : undefined, kind: "image", sessionId });
      assets.push(withMediaFileUrl(asset)); model = res.actualModel || args.modelCode || model;
      ops.appendAudit(ws, "accio.work.image.edit", { model: res.actualModel || args.modelCode || "", file: asset.name, sessionId, via });
    } catch (error) { errors.push("保存结果失败：" + String(error && error.message ? error.message : error)); }
  }
  if (!assets.length) throw new Error("图片编辑失败：" + (errors[0] || "未知错误"));
  return { ok: true, assets, asset: assets[0], source: withMediaFileUrl(source), model, uploadedUrl: uploaded.url, via, errors };
});
ipcMain.handle("accio:media-video-generate", async (_event, args = {}) => {
  const ws = workspaceDir(); const cfg = loadAccioWork(); const token = await ensureAccioToken();
  const res = await accio.generateVideo({ accessToken: token.accessToken, modelCode: args.modelCode, mode: args.mode, prompt: args.prompt, imageUrl: args.imageUrl, imageUrls: args.imageUrls, duration: args.duration, ratio: args.ratio, resolution: args.resolution, outputName: args.outputName, utdid: cfg.utdid });
  ops.appendAudit(ws, "accio.work.video.generate", { taskId: res.taskId, model: args.modelCode || "" });
  return { ok: true, taskId: res.taskId, raw: res.raw || {} };
});
function findVideoUrl(data) { return data && (data.videoUrl || data.video_url || data.url || data.result?.videoUrl || data.result?.video_url || data.data?.videoUrl || data.data?.video_url) || ""; }
function videoSucceeded(data) { const status = String(data && (data.status || data.state || data.taskStatus || data.task_status || data.result?.status || "")).toLowerCase(); return Boolean(findVideoUrl(data)) || /succe|complete|done|finish/.test(status); }
ipcMain.handle("accio:media-video-query", async (_event, args = {}) => {
  const cfg = loadAccioWork(); const token = await ensureAccioToken(); const ws = workspaceDir();
  const data = await accio.queryVideo({ accessToken: token.accessToken, taskId: args.taskId, utdid: cfg.utdid });
  let asset = null; const url = findVideoUrl(data);
  if (url && videoSucceeded(data)) { asset = await media.saveAsset(ws, { url, fileName: `video-${String(args.taskId || Date.now()).slice(0, 40)}`, kind: "video", sessionId: String(args.sessionId || "") }); }
  return { ok: true, data, asset: asset ? withMediaFileUrl(asset) : null };
});
ipcMain.handle("accio:media-video-models", async () => { const cfg = loadAccioWork(); const token = await ensureAccioToken(); const data = await accio.videoModels({ accessToken: token.accessToken, utdid: cfg.utdid }); return { ok: true, models: data }; });
ipcMain.handle("media:assets", (_event, payload = {}) => media.listAssets(workspaceDir(), { sessionId: String((payload && payload.sessionId) || "") }).map(withMediaFileUrl));
ipcMain.handle("media:templates", () => media.loadTemplates(workspaceDir()));
ipcMain.handle("media:save-templates", (_event, templates) => media.saveTemplates(workspaceDir(), Array.isArray(templates) ? templates : []));
ipcMain.handle("alibaba:upload-image", async (_event, args = {}) => {
  const ws = workspaceDir(); const filePath = path.isAbsolute(args.path || "") ? args.path : path.resolve(ws, String(args.path || ""));
  if (!filePath || !fs.existsSync(filePath)) throw new Error("图片不存在：" + String(args.path || ""));
  const { client } = await withAlibabaClient();
  const res = await client.uploadImage({ filePath, fileName: args.fileName });
  const inner = res.upload_image_response || res; const rawUrl = inner.photobank_url || inner.url || "";
  const url = rawUrl.startsWith("//") ? "https:" + rawUrl : rawUrl;
  ops.appendAudit(ws, "alibaba.photobank.upload", { file: path.basename(filePath), fileId: inner.file_id || "" });
  return { ok: true, file_id: String(inner.file_id || inner.image_id || ""), url, raw: inner };
});

// ------------------------------------------------------------ IPC: MCP 检测与预设
ipcMain.handle("mcp:test", async (_event, server) => testMcpServer(server));
ipcMain.handle("mcp:install-sbroenne", async () => {
  try {
    const res = await fetch("https://api.github.com/repos/sbroenne/mcp-windows/releases/latest", { headers: { "User-Agent": "OpenAccio-Desktop", Accept: "application/vnd.github+json" } });
    if (!res.ok) throw new Error("GitHub Releases 请求失败：HTTP " + res.status);
    const release = await res.json();
    const assets = Array.isArray(release.assets) ? release.assets : [];
    const asset = assets.find((a) => /windows-mcp-server-.*-win-x64\.zip$/i.test(a.name));
    if (!asset) throw new Error("未找到 win-x64 安装包");
    const dir = path.join(paths().userData, "tools", "sbroenne");
    const zip = path.join(dir, asset.name);
    await updates.downloadFile(asset.browser_download_url, zip, {});
    const extractDir = path.join(dir, "extracted");
    extractNodeZip(zip, extractDir);
    const exe = findFile(extractDir, "Sbroenne.WindowsMcp.exe", 3);
    if (!exe) throw new Error("未找到 Sbroenne.WindowsMcp.exe");
    return { ok: true, server: { id: "mcp-sbroenne-windows", name: "sbroenne-windows", transport: "stdio", command: exe, args: [], env: {}, enabled: true } };
  } catch (error) { return { ok: false, error: String(error.message || error) }; }
});

// ------------------------------------------------------------ IPC: 阿里运营 API
ipcMain.handle("alibaba:product-list", async (_event, args = {}) => {
  const { client } = await withAlibabaClient();
  return client.productList({ current_page: String(args.current_page ?? 1), page_size: String(Math.min(100, Math.max(1, args.page_size ?? 20))), ...(args.subject ? { subject: args.subject } : {}), ...(args.status ? { status: args.status } : {}), language: args.language || "en_US" });
});
ipcMain.handle("alibaba:product-get", async (_event, args = {}) => {
  const { client } = await withAlibabaClient();
  return client.productGet(String(args.productId || ""), args.language || "en_US");
});
ipcMain.handle("alibaba:order-list", async (_event, args = {}) => {
  const { client } = await withAlibabaClient();
  return client.orderList({ page_size: String(Math.min(100, Math.max(1, args.page_size ?? 20))) });
});
ipcMain.handle("alibaba:schema-get", async (_event, args = {}) => {
  const { client } = await withAlibabaClient();
  const res = await client.schemaGet({ catId: args.catId, language: args.language || "en_US", publishType: args.publishType || "default", version: args.version || "trade.1.1" });
  const xml = typeof res.data === "string" ? res.data : JSON.stringify(res.data ?? res);
  let summary = { fieldCount: 0, required: [], fields: [] };
  try { summary = schemaTools.describeSchema(xml); } catch (error) { summary.error = String(error.message || error); }
  return { ok: true, data: xml, fields: summary.fields || [], required: summary.required || [], fieldCount: summary.fieldCount || 0, summaryError: summary.error || "" };
});
ipcMain.handle("alibaba:schema-build", (_event, args = {}) => {
  const xml = schemaTools.buildValueXml(args.fields || [], args.values || {});
  return { ok: true, xml };
});
ipcMain.handle("alibaba:schema-values", (_event, args = {}) => {
  return { ok: true, values: schemaTools.valuesFromXml(args.xml || "", args.fields || []) };
});
ipcMain.handle("alibaba:schema-diff", (_event, args = {}) => {
  const diff = schemaTools.diffXml(args.oldXml || "", args.newXml || "");
  return { ok: true, ...diff };
});
ipcMain.handle("alibaba:schema-add", async (_event, args = {}) => {
  const draft = args.draft !== false;
  if (!draft && !(args.confirm === true && args.confirmationText === "PUBLISH")) throw new Error("正式发布需要二次确认（confirmationText=PUBLISH）");
  const { client } = await withAlibabaClient();
  const res = await client.schemaAdd({ catId: args.catId, xml: args.xml, language: args.language || "en_US", publishType: args.publishType || "default", version: args.version || "trade.1.1", draft });
  ops.appendAudit(workspaceDir(), draft ? "alibaba.schema.add.draft" : "alibaba.schema.add", { catId: args.catId, productId: String(res.product_id ?? res.data?.product_id ?? ""), draft });
  return res;
});
ipcMain.handle("alibaba:schema-update", async (_event, args = {}) => {
  if (!(args.confirm === true && args.confirmationText === "UPDATE")) throw new Error("更新商品需要二次确认（confirmationText=UPDATE）");
  const { client } = await withAlibabaClient();
  const res = await client.schemaUpdate({ catId: args.catId, xml: args.xml, productId: args.productId, language: args.language || "en_US", publishType: args.publishType || "default", version: args.version || "trade.1.1" });
  ops.appendAudit(workspaceDir(), "alibaba.schema.update", { catId: args.catId, productId: String(args.productId || ""), productIdResult: String(res.product_id ?? res.data?.product_id ?? "") });
  return res;
});

// ------------------------------------------------------------ IPC: 发布运营
ipcMain.handle("ops:dashboard", () => ops.dashboard(workspaceDir()));
ipcMain.handle("ops:sync", async () => {
  const ws = workspaceDir();
  const errors = [];
  let products = [];
  let orders = [];
  try {
    const { client } = await withAlibabaClient();
    const res = await client.productList({ current_page: "1", page_size: "50", language: "en_US" });
    const result = res.result || (res.data && res.data.result) || res.data || res;
    const list = result.products || result.product_list || [];
    products = list.map((p) => ({ id: String(p.id ?? p.product_id ?? ""), title: p.subject ?? p.title ?? "", status: p.status ?? "", categoryId: String(p.category_id ?? ""), updatedAt: p.gmt_modified ?? "" }));
  } catch (error) { errors.push("商品同步失败：" + String(error.message || error)); }
  try {
    const { client } = await withAlibabaClient();
    const res = await client.orderList({ page_size: "50" });
    const value = res.result?.value || res.value || res.data?.value || res.data || res.result || res;
    const list = value.order_list || value.orders || [];
    orders = list.map((o) => ({ tradeId: String(o.trade_id ?? o.tradeId ?? ""), status: o.trade_status ?? o.status ?? "", createdAt: o.create_date ?? "" }));
  } catch (error) { errors.push("订单同步失败：" + String(error.message || error)); }
  const snapshot = { syncedAt: new Date().toISOString(), products, orders, errors };
  ops.saveSnapshot(ws, snapshot);
  return snapshot;
});
ipcMain.handle("ops:sync-status", async () => {
  const ws = workspaceDir();
  const drafts = ops.loadDrafts(ws);
  let client = null;
  try { client = (await withAlibabaClient()).client; } catch (error) { return { ok: false, error: String(error.message || error), drafts }; }
  for (const draft of drafts) {
    if (!draft.productId) continue;
    try {
      const res = await client.productGet(draft.productId);
      const info = res.product_info || res.data || {};
      const basic = info.basic_info || info;
      ops.patchDraft(ws, draft.id, { status: basic.audit_status || basic.status || draft.status, lastError: "" });
    } catch (error) { ops.patchDraft(ws, draft.id, { lastError: String(error.message || error) }); }
  }
  return { ok: true, drafts: ops.loadDrafts(ws) };
});
ipcMain.handle("ops:daily-report", () => ops.dailyReport(workspaceDir()));
ipcMain.handle("ops:audit", (_event, limit) => ops.auditTail(workspaceDir(), limit || 30));
ipcMain.handle("drafts:list", () => ops.loadDrafts(workspaceDir()));
ipcMain.handle("drafts:save", (_event, draft) => ops.saveDraft(workspaceDir(), draft || {}));
ipcMain.handle("drafts:delete", (_event, id) => ops.deleteDraft(workspaceDir(), id));
ipcMain.handle("queue:list", () => ops.loadQueue(workspaceDir()));
ipcMain.handle("queue:enqueue", (_event, payload) => ops.enqueue(workspaceDir(), payload || {}));
ipcMain.handle("queue:clear", () => { ops.saveQueue(workspaceDir(), ops.loadQueue(workspaceDir()).filter((item) => ["pending", "retrying", "running"].includes(item.status))); return ops.loadQueue(workspaceDir()); });
ipcMain.handle("queue:retry", (_event, id) => ops.retryQueueItem(workspaceDir(), id));
ipcMain.handle("queue:run", async (_event, args = {}) => {
  const ws = workspaceDir();
  const items = ops.loadQueue(ws);
  let client;
  try { client = (await withAlibabaClient()).client; } catch (error) { return { ok: false, error: String(error.message || error), items }; }
  const runnable = items.filter((x) => x.status === "pending" || (x.status === "retrying" && (!x.nextRetryAt || Date.parse(x.nextRetryAt) <= Date.now())));
  for (const item of runnable) {
    if (item.action === "publish" && args.confirmationText !== "PUBLISH") { ops.recordQueueFailure(ws, item.id, new Error("缺少发布确认")); continue; }
    if (item.action === "update" && !["PUBLISH", "UPDATE"].includes(args.confirmationText)) { ops.recordQueueFailure(ws, item.id, new Error("缺少更新确认")); continue; }
    const draft = ops.loadDrafts(ws).find((d) => d.id === item.draftId);
    if (!draft) { ops.recordQueueFailure(ws, item.id, new Error("草稿不存在")); continue; }
    ops.updateQueueItem(ws, item.id, { status: "running", attempts: Number(item.attempts || 0) + 1, retryCount: Number(item.attempts || 0) + 1, error: "", nextRetryAt: "" });
    try {
      let res;
      if (item.action === "update") res = await client.schemaUpdate({ catId: draft.catId, xml: draft.xml, productId: draft.productId, language: draft.language || "en_US", publishType: draft.publishType || "default", version: draft.version || "trade.1.1" });
      else res = await client.schemaAdd({ catId: draft.catId, xml: draft.xml, language: draft.language || "en_US", publishType: draft.publishType || "default", version: draft.version || "trade.1.1", draft: item.action !== "publish" });
      const productId = String(res.product_id ?? res.data?.product_id ?? draft.productId ?? "");
      ops.patchDraft(ws, draft.id, { productId, status: item.action === "publish" ? "submitted" : item.action === "update" ? "updated" : "draft", lastError: "" });
      ops.updateQueueItem(ws, item.id, { status: "done", productId, error: "", failureKind: "", userMessage: "", nextRetryAt: "" });
      ops.appendAudit(ws, "alibaba.queue." + item.action, { draftId: draft.id, productId, action: item.action });
    } catch (error) {
      ops.recordQueueFailure(ws, item.id, error);
      ops.patchDraft(ws, draft.id, { lastError: String(error.message || error) });
    }
  }
  return { ok: true, items: ops.loadQueue(ws) };
});

function connectorSecretFile() { return path.join(paths().userData, "connector-secrets.json"); }
function loadConnectorSecrets() {
  const data = core.readJson(connectorSecretFile(), {}); const out = {};
  for (const [id, fields] of Object.entries(data)) { out[id] = {}; for (const [k, v] of Object.entries(fields || {})) { const value = decryptSecret(v); if (value) out[id][k] = value; } }
  return out;
}
function saveConnectorSecret(id, patch) {
  const data = core.readJson(connectorSecretFile(), {});
  const current = data[id] && typeof data[id] === "object" ? data[id] : {};
  for (const [k, v] of Object.entries(patch || {})) { if (typeof v !== "string") continue; const trimmed = v.trim(); if (trimmed === "") continue; current[k] = encryptSecret(trimmed); }
  data[id] = current; core.writeJson(connectorSecretFile(), data);
  return { ok: true, fields: Object.keys(current) };
}
function connectorConfig(id) { return market.loadConnectors(workspaceDir())[id] || {}; }
function makeShopifyClient() { const cfg = connectorConfig("shopify"); const secrets = loadConnectorSecrets().shopify || {}; return new shopify.ShopifyClient({ shopDomain: cfg.shopDomain, apiVersion: cfg.apiVersion || "2024-10", accessToken: secrets.accessToken || process.env.OPENACCIO_SHOPIFY_ACCESS_TOKEN || "" }); }
function makeWooClient() { const cfg = connectorConfig("woocommerce"); const secrets = loadConnectorSecrets().woocommerce || {}; return new woocommerce.WooClient({ baseUrl: cfg.baseUrl, consumerKey: secrets.consumerKey || process.env.OPENACCIO_WOOCOMMERCE_KEY || "", consumerSecret: secrets.consumerSecret || process.env.OPENACCIO_WOOCOMMERCE_SECRET || "" }); }
function normalizeShopifyProduct(p) { return { id: String(p.id || ""), title: String(p.title || ""), status: String(p.status || ""), price: (p.variants && p.variants[0] && p.variants[0].price) || "" }; }
function normalizeWooProduct(p) { return { id: String(p.id || ""), title: String(p.name || ""), status: String(p.status || ""), price: String(p.price || "") }; }
ipcMain.handle("connector:secret-save", (_event, payload = {}) => { const id = String(payload.id || ""); if (!id) throw new Error("缺少连接器 id"); return saveConnectorSecret(id, payload.fields || {}); });
ipcMain.handle("connector:products", async (_event, payload = {}) => {
  const id = String(payload.id || ""); const limit = Math.min(Math.max(Number(payload.limit) || 10, 1), 50);
  if (id === "shopify") { const items = (await makeShopifyClient().products({ limit })).map(normalizeShopifyProduct); return { ok: true, items }; }
  if (id === "woocommerce") { const items = (await makeWooClient().products({ limit })).map(normalizeWooProduct); return { ok: true, items }; }
  throw new Error("该连接器尚未实现商品读取：" + id);
});
ipcMain.handle("connector:orders", async (_event, payload = {}) => {
  const id = String(payload.id || ""); const limit = Math.min(Math.max(Number(payload.limit) || 10, 1), 50);
  if (id === "shopify") { const items = (await makeShopifyClient().orders({ limit })).map((o) => ({ id: String(o.id || ""), name: String(o.name || ""), status: String(o.financial_status || o.status || ""), total: String(o.total_price || ""), createdAt: o.created_at || "" })); return { ok: true, items }; }
  if (id === "woocommerce") { const items = (await makeWooClient().orders({ limit })).map((o) => ({ id: String(o.id || ""), name: "#" + String(o.number || o.id || ""), status: String(o.status || ""), total: String(o.total || ""), createdAt: o.date_created || "" })); return { ok: true, items }; }
  throw new Error("该连接器尚未实现订单读取：" + id);
});
ipcMain.handle("connector:create-draft", async (_event, payload = {}) => {
  const id = String(payload.id || ""); const title = String(payload.title || "OpenAccio 测试草稿").trim();
  if (id === "shopify") { const p = await makeShopifyClient().createDraftProduct({ title, price: payload.price || "0.00", bodyHtml: payload.bodyHtml || "" }); return { ok: true, product: { id: String(p.id || ""), title: String(p.title || title), status: String(p.status || "draft") } }; }
  if (id === "woocommerce") { const p = await makeWooClient().createDraftProduct({ title, price: payload.price || "" }); return { ok: true, product: { id: String(p.id || ""), title: String(p.name || title), status: String(p.status || "draft") } }; }
  throw new Error("该连接器尚未实现草稿创建：" + id);
});
// ------------------------------------------------------------ IPC: 团队 / 市场
ipcMain.handle("experts:state", () => expertsLib.state(workspaceDir()));
ipcMain.handle("experts:save", (_event, payload = {}) => { const ws = workspaceDir(); const res = expertsLib.upsertExpert(ws, payload || {}); return { ok: true, expert: res.expert, ...expertsLib.state(ws) }; });
ipcMain.handle("experts:delete", (_event, payload = {}) => { const ws = workspaceDir(); const res = expertsLib.deleteExpert(ws, String(payload.id || "")); return { ok: true, ...expertsLib.state(ws), ...res }; });
ipcMain.handle("teams:save", (_event, payload = {}) => { const ws = workspaceDir(); const res = expertsLib.upsertTeam(ws, payload || {}); return { ok: true, team: res.team, ...expertsLib.state(ws) }; });
ipcMain.handle("teams:delete", (_event, payload = {}) => { const ws = workspaceDir(); const res = expertsLib.deleteTeam(ws, String(payload.id || "")); return { ok: true, ...expertsLib.state(ws), ...res }; });
ipcMain.handle("team:state", () => team.teamState(workspaceDir()));
ipcMain.handle("team:member-add", (_event, payload) => team.addMember(workspaceDir(), payload || {}));
ipcMain.handle("team:member-remove", (_event, id) => team.removeMember(workspaceDir(), String(id || "")));
ipcMain.handle("team:post", (_event, payload) => team.postMessage(workspaceDir(), payload || {}));
ipcMain.handle("team:task-create", (_event, payload) => team.createTask(workspaceDir(), payload || {}));
ipcMain.handle("team:task-update", (_event, payload = {}) => team.updateTask(workspaceDir(), String(payload.id || ""), payload || {}));
ipcMain.handle("team:memory-save", (_event, payload) => team.saveMemory(workspaceDir(), payload || {}));
ipcMain.handle("team:memory-search", (_event, payload = {}) => team.searchMemory(workspaceDir(), payload.query || "", payload.limit || 5));
ipcMain.handle("market:state", () => market.marketState(workspaceDir(), readMcp() || []));
ipcMain.handle("market:install-skill", (_event, id) => market.installSkill(workspaceDir(), String(id || "")));
ipcMain.handle("market:uninstall-skill", (_event, id) => market.uninstallSkill(workspaceDir(), String(id || "")));
ipcMain.handle("market:save-connector", (_event, payload = {}) => market.saveConnector(workspaceDir(), String(payload.id || ""), payload || {}));
ipcMain.handle("market:test-connector", async (_event, payload = {}) => {
  const id = String(payload.id || "");
  try {
    if (id === "shopify") { const shop = await makeShopifyClient().shop(); return { ok: true, shop: { name: shop.name, domain: shop.myshopify_domain, currency: shop.currency } }; }
    if (id === "woocommerce") { const items = await makeWooClient().products({ limit: 1 }); return { ok: true, shop: { name: "WooCommerce", products: items.length } }; }
    return await market.testConnector(workspaceDir(), id, process.env);
  } catch (error) { return { ok: false, error: String(error && error.message ? error.message : error) }; }
});

ipcMain.handle("market:remote-state", () => remoteMarket.remoteState(workspaceDir()));
ipcMain.handle("market:remote-set-url", (_event, payload = {}) => remoteMarket.saveSettings(workspaceDir(), payload));
ipcMain.handle("market:remote-fetch", async (_event, payload = {}) => { const ws = workspaceDir(); const settings = remoteMarket.loadSettings(ws); const indexUrl = String(payload.indexUrl || settings.indexUrl || "").trim() || settings.indexUrl; const result = await remoteMarket.fetchIndex({ indexUrl }); return { ok: true, indexUrl, index: result.index }; });
ipcMain.handle("market:remote-install", async (_event, payload = {}) => { const ws = workspaceDir(); const result = await remoteMarket.installFromRemote(ws, { kind: String(payload.kind || ""), id: String(payload.id || ""), indexUrl: payload.indexUrl || undefined }); return { ...result, state: remoteMarket.remoteState(ws) }; });
ipcMain.handle("market:remote-uninstall", (_event, payload = {}) => { const ws = workspaceDir(); const result = remoteMarket.uninstallItem(ws, { kind: String(payload.kind || ""), id: String(payload.id || "") }); return { ...result, state: remoteMarket.remoteState(ws) }; });
// ------------------------------------------------------------ 消息渠道
const channelSecretFields = { telegram: ["token"], discord: ["webhookUrl", "botToken"], feishu: ["webhookUrl", "secret"], dingtalk: ["webhookUrl", "secret"], wecom: ["webhookUrl"] };
function channelsFile() { return path.join(paths().userData, "channels.json"); }
function loadChannels() {
  const data = core.readJson(channelsFile(), { channels: [] });
  const list = Array.isArray(data.channels) ? data.channels : [];
  return list.map((ch) => {
    const secrets = {}; const raw = ch.secrets && typeof ch.secrets === "object" ? ch.secrets : {};
    for (const [k, v] of Object.entries(raw)) { const val = decryptSecret(v); if (val) secrets[k] = val; }
    return { id: String(ch.id || ""), kind: String(ch.kind || ""), name: String(ch.name || ""), enabled: ch.enabled !== false, events: Array.isArray(ch.events) ? ch.events : ["team.dispatch"], config: { ...(ch.config && typeof ch.config === "object" ? ch.config : {}), ...secrets } };
  });
}
function persistChannels(list) {
  const saved = list.map((ch) => {
    const secretKeys = channelSecretFields[ch.kind] || []; const config = {}; const secrets = {};
    for (const [k, v] of Object.entries(ch.config || {})) { if (secretKeys.includes(k)) { if (typeof v === "string" && v.trim()) secrets[k] = encryptSecret(v.trim()); } else config[k] = v; }
    return { id: ch.id, kind: ch.kind, name: ch.name, enabled: ch.enabled !== false, events: ch.events || ["team.dispatch"], config, secrets };
  });
  core.writeJson(channelsFile(), { channels: saved }); return loadChannels();
}
function channelsForUi() {
  return loadChannels().map((ch) => {
    const secretKeys = channelSecretFields[ch.kind] || []; const config = {}; const has = {};
    for (const [k, v] of Object.entries(ch.config)) { if (secretKeys.includes(k)) has[k] = Boolean(v); else config[k] = v; }
    return { id: ch.id, kind: ch.kind, name: ch.name, enabled: ch.enabled, events: ch.events, config, has };
  });
}
async function notifyChannels(event, text) {
  const list = loadChannels().filter((ch) => ch.enabled && Array.isArray(ch.events) && ch.events.includes(event));
  const results = [];
  for (const ch of list) { try { await channels.sendChannel(ch, text); results.push({ id: ch.id, ok: true }); } catch (error) { results.push({ id: ch.id, ok: false, error: String(error && error.message ? error.message : error) }); } }
  return results;
}
ipcMain.handle("channels:list", () => channelsForUi());
ipcMain.handle("channels:add", (_event, payload = {}) => {
  const kind = String(payload.kind || ""); if (!channels.KINDS.includes(kind)) throw new Error("未知渠道类型：" + kind);
  const config = payload.config && typeof payload.config === "object" ? payload.config : {}; const clean = {};
  for (const [k, v] of Object.entries(config)) { if (typeof v === "string") clean[k] = v.trim(); else if (typeof v === "boolean") clean[k] = v; }
  if (kind === "telegram") clean.inbound = clean.inbound === true || clean.inbound === "true";
  const ch = { id: "ch-" + kind + "-" + Date.now().toString(36), kind, name: String(payload.name || channels.KIND_LABELS[kind] || kind), enabled: payload.enabled !== false, events: Array.isArray(payload.events) && payload.events.length ? payload.events : ["team.dispatch"], config: clean };
  try { channels.buildRequest(ch, "validation"); } catch (error) { throw new Error(String(error && error.message ? error.message : error)); }
  const list = loadChannels(); list.push(ch); persistChannels(list);
  return { ok: true, channels: channelsForUi() };
});
ipcMain.handle("channels:delete", (_event, payload = {}) => { const id = String(payload.id || ""); persistChannels(loadChannels().filter((c) => c.id !== id)); return { ok: true, channels: channelsForUi() }; });
ipcMain.handle("channels:toggle", (_event, payload = {}) => { const list = loadChannels(); const ch = list.find((c) => c.id === String(payload.id || "")); if (!ch) throw new Error("渠道不存在"); ch.enabled = payload.enabled !== false; persistChannels(list); return { ok: true, channels: channelsForUi() }; });
ipcMain.handle("channels:test", async (_event, payload = {}) => { const ch = loadChannels().find((c) => c.id === String(payload.id || "")); if (!ch) throw new Error("渠道不存在"); try { await channels.testChannel(ch); return { ok: true }; } catch (error) { return { ok: false, error: String(error && error.message ? error.message : error) }; } });

// Telegram 入站轮询（getUpdates）；其他渠道仅出站通知（入站需要公网回调地址）
let telegramPollBusy = false; let telegramOffset = 0;
async function pollTelegram() {
  if (telegramPollBusy) return; telegramPollBusy = true;
  try {
    const list = loadChannels().filter((c) => c.enabled && c.kind === "telegram" && (c.config.inbound === true || c.config.inbound === "true"));
    for (const ch of list) {
      const token = ch.config.token; if (!token) continue;
      try {
        const res = await fetch("https://api.telegram.org/bot" + token + "/getUpdates?timeout=0&offset=" + telegramOffset, { signal: AbortSignal.timeout(10000) });
        if (!res.ok) continue;
        const json = await res.json(); if (!json.ok || !Array.isArray(json.result)) continue;
        for (const update of json.result) {
          telegramOffset = Math.max(telegramOffset, Number(update.update_id || 0) + 1);
          const msg = update.message || update.edited_message; if (!msg || !msg.chat || typeof msg.text !== "string") continue;
          const chatId = String(msg.chat.id); const allowed = String(ch.config.allowedChatIds || "").split(/[\s,，]+/).filter(Boolean);
          if (allowed.length > 0 && !allowed.includes(chatId)) continue;
          if (teamDispatchRunning) { try { await channels.sendChannel(ch, "已有团队任务在执行，请稍后再发。"); } catch { /* ignore */ } continue; }
          try { await channels.sendChannel(ch, "收到，已派发给团队：" + msg.text.slice(0, 200)); } catch { /* ignore */ }
          dispatchTeamGoal(msg.text, { channelId: ch.id }).catch(() => {});
        }
      } catch { /* ignore poll errors */ }
    }
  } finally { telegramPollBusy = false; }
}

// ------------------------------------------------------------ 团队自动派发
let teamDispatchRunning = false;
function sendTeamDispatch(payload) { if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("team-dispatch", payload || {}); }
function runDshForAgent(agentId, taskText) {
  const p = paths(); const config = core.loadConfig(p.userData, p.documents);
  if (!config.apiKey || config.apiKey.trim() === "") return Promise.reject(new Error("未配置 DeepSeek API Key"));
  const workspace = config.workspace; const runtime = core.runtimeInfo({ userData: p.userData, resourcesRoot: p.resourcesRoot });
  if (!runtime.ready) return Promise.reject(new Error("AI 运行时未就绪"));
  fs.mkdirSync(workspace, { recursive: true });
  const safeAgent = String(agentId || "general").toLowerCase().replace(/[^a-z0-9_-]/g, "").replace(/^-+|-+$/g, "") || "general";
  const resolvedMcp = mcpPolicy.resolveForAgent(mcpPolicy.loadPolicy(workspace), readMcp(), safeAgent);
  const profileName = "openaccio-" + safeAgent;
  core.ensureProfile({ bundleSrc: p.bundleSrc, dshHome: p.dshHome, mcpServers: resolvedMcp.servers, profileName, allowTools: resolvedMcp.allowTools, proxy: { nodeExe: runtime.nodeExe || "node", scriptPath: path.join(__dirname, "lib", "mcp-proxy.cjs") } });
  const env = { ...process.env, DSH_HOME: p.dshHome, OPENACCIO_DATA_DIR: path.join(workspace, ".openaccio"), OPENACCIO_WORKSPACE: workspace };
  let alibabaCfg = null; try { alibabaCfg = loadAlibaba(); } catch { /* ignore */ }
  if (alibabaCfg) { try { Object.assign(env, alibabaEnv(alibabaCfg)); } catch { /* ignore */ } }
  const args = ["--profile", profileName, "--json", "--approval-policy", "never", "--permission-mode", "danger-full-access"];
  return new Promise((resolve, reject) => {
    let child;
    if (runtime.kind === "embedded") child = spawn(runtime.nodeExe, [runtime.dshBin, ...args], { cwd: workspace, env, windowsHide: true, stdio: ["pipe", "pipe", "pipe"] });
    else child = spawn("dsh", args, { cwd: workspace, env, shell: process.platform === "win32", windowsHide: true, stdio: ["pipe", "pipe", "pipe"] });
    let buffer = ""; let finalText = ""; let lastText = ""; let stderrTail = "";
    const handleLine = (line) => { const t = line.trim(); if (!t || t[0] !== "{") return; try { const ev = JSON.parse(t); if (ev.type === "final" && typeof ev.text === "string") finalText = ev.text; else if (ev.type === "text" && typeof ev.text === "string") lastText = ev.text; } catch { /* ignore */ } };
    child.stdout.on("data", (chunk) => { buffer += chunk.toString(); let i; while ((i = buffer.indexOf("\n")) >= 0) { handleLine(buffer.slice(0, i)); buffer = buffer.slice(i + 1); } });
    child.stderr.on("data", (chunk) => { stderrTail = (stderrTail + chunk.toString()).slice(-2000); });
    child.on("error", (error) => reject(new Error("启动团队任务失败：" + (error.message || error))));
    child.on("close", (code) => { if (buffer.trim() !== "") handleLine(buffer); const text = (finalText || lastText || "").trim(); if (code === 0) resolve(text || "（已完成，无文本输出）"); else reject(new Error(text || stderrTail.trim().split(/\r?\n/).slice(-2).join(" ") || ("退出码 " + code))); });
    child.stdin.write(taskText + "\n"); child.stdin.end();
  });
}
async function dispatchTeamGoal(goal, options = {}) {
  const text = String(goal || "").trim(); if (!text) throw new Error("团队目标不能为空");
  if (teamDispatchRunning) throw new Error("已有团队任务在执行，请稍后再试");
  teamDispatchRunning = true;
  const ws = workspaceDir(); const channelId = options.channelId || "";
  try {
    let members = null;
    if (options.teamId) {
      const st = expertsLib.state(ws); const selected = st.teams.find((t) => t.id === String(options.teamId));
      if (selected) { const byId = new Map(st.experts.map((e) => [e.id, e])); members = selected.members.map((id) => { const e = byId.get(id) || { id, name: id, badge: "", desc: "", skills: [] }; return { id: e.id, name: e.name, role: e.badge || e.name, description: e.desc || "", skills: e.skills || [] }; }); }
    }
    if (!members || !members.length) members = team.loadTeam(ws).members;
    const plan = teamRun.planGoal(text, members);
    const memberById = new Map(members.map((m) => [m.id, m]));
    const tasks = plan.map((p) => team.createTask(ws, { title: p.title, description: p.description, assignee: p.assignee, priority: "p2" }));
    team.postMessage(ws, { author: "lead", role: "团队负责人", text: "收到目标，派发 " + tasks.length + " 个任务：" + plan.map((t) => "@" + t.assignee).join(" ") });
    sendTeamDispatch({ phase: "plan", goal: text, tasks: tasks.map((t) => ({ id: t.id, title: t.title, assignee: t.assignee })) });
    if (channelId) { try { const ch = loadChannels().find((c) => c.id === channelId); if (ch) await channels.sendChannel(ch, "已拆解 " + tasks.length + " 个子任务，开始执行…"); } catch { /* ignore */ } }
    const failed = [];
    for (let i = 0; i < tasks.length; i++) {
      const task = tasks[i]; const member = memberById.get(task.assignee) || { id: task.assignee, name: task.assignee, role: "" };
      team.updateTask(ws, task.id, { status: "doing" });
      sendTeamDispatch({ phase: "start", taskId: task.id, assignee: task.assignee, title: task.title, index: i, total: tasks.length });
      const rolePrompt = "你是 " + member.name + "（" + (member.role || member.id) + "）。" + (member.description || "") + (Array.isArray(member.skills) && member.skills.length ? " 擅长：" + member.skills.join("、") : "");
      const prompt = rolePrompt + "\n\n团队目标：" + text + "\n\n你的子任务：" + task.title + "\n" + (plan[i] && plan[i].summary ? "请汇总前面各专家的产出，给出结论与下一步行动。" : (task.description || "")) + "\n\n请直接输出结果，不要重复目标原文。";
      try {
        const result = await runDshForAgent(task.assignee, prompt);
        team.updateTask(ws, task.id, { status: "done", description: (task.description ? task.description + "\n\n" : "") + "结果：" + result });
        team.postMessage(ws, { author: task.assignee, role: member.role || "", text: result.slice(0, 1500) });
        sendTeamDispatch({ phase: "done", taskId: task.id, assignee: task.assignee, result: result.slice(0, 600) });
        if (channelId) { try { const ch = loadChannels().find((c) => c.id === channelId); if (ch) await channels.sendChannel(ch, "【" + member.name + "】\n" + result.slice(0, 3500)); } catch { /* ignore */ } }
      } catch (error) {
        const msg = String(error && error.message ? error.message : error); failed.push(task.assignee);
        team.updateTask(ws, task.id, { status: "blocked", description: (task.description ? task.description + "\n\n" : "") + "失败：" + msg });
        team.postMessage(ws, { author: task.assignee, role: member.role || "", text: "执行失败：" + msg });
        sendTeamDispatch({ phase: "failed", taskId: task.id, assignee: task.assignee, error: msg });
      }
    }
    const finalTasks = team.loadTasks(ws).filter((t) => tasks.some((x) => x.id === t.id));
    const summary = "团队目标执行" + (failed.length ? "完成（" + failed.length + " 个失败）" : "完成") + "：\n" + finalTasks.map((t) => "- [" + t.status + "] " + t.assignee + "：" + t.title).join("\n");
    team.postMessage(ws, { author: "lead", role: "团队负责人", text: summary });
    sendTeamDispatch({ phase: "complete", goal: text, summary });
    await notifyChannels("team.dispatch", summary);
    if (channelId) { try { const ch = loadChannels().find((c) => c.id === channelId); if (ch) await channels.sendChannel(ch, summary); } catch { /* ignore */ } }
    return { ok: true, tasks: finalTasks.length, summary };
  } finally { teamDispatchRunning = false; }
}
ipcMain.handle("team:dispatch", async (_event, payload = {}) => {
  const goal = String(payload.goal || "").trim(); if (!goal) throw new Error("请输入团队目标");
  if (teamDispatchRunning) throw new Error("已有团队任务在执行，请稍后再试");
  dispatchTeamGoal(goal, { teamId: String(payload.teamId || "") }).catch((error) => sendTeamDispatch({ phase: "error", error: String(error && error.message ? error.message : error) }));
  return { ok: true, started: true };
});

// ------------------------------------------------------------ IPC: 对话
ipcMain.handle("chat:send", async (_event, payload) => {
  const sender = _event.sender;
  const sessionId = payload.sessionId;
  if (!sessionId) throw new Error("缺少 sessionId");
  if (chatChildren.has(sessionId)) throw new Error("该会话正在运行，请等待完成或停止");
  const p = paths();
  const config = core.loadConfig(p.userData, p.documents);
  if (!config.apiKey || config.apiKey.trim() === "") throw new Error("missing-api-key");
  const runtime = core.runtimeInfo({ userData: p.userData, resourcesRoot: p.resourcesRoot });
  if (!runtime.ready) throw new Error("runtime-not-ready");
  const workspace = config.workspace;
  fs.mkdirSync(workspace, { recursive: true });
  // 按 Agent 绑定 MCP：每个 Agent 一个 DSH profile（openaccio-<agent>），只挂该 Agent 允许的 MCP；
  // 有工具白名单的 stdio 服务通过 mcp-proxy.cjs 过滤 tools/list 与 tools/call。
  const rawAgent = String(payload.agent || "general").toLowerCase().replace(/[^a-z0-9_-]/g, "");
  const agentId = rawAgent || "general";
  const resolvedMcp = mcpPolicy.resolveForAgent(mcpPolicy.loadPolicy(workspace), readMcp(), agentId);
  const profileName = "openaccio-" + agentId;
  core.ensureProfile({ bundleSrc: p.bundleSrc, dshHome: p.dshHome, mcpServers: resolvedMcp.servers, profileName, allowTools: resolvedMcp.allowTools, proxy: { nodeExe: runtime.nodeExe || "node", scriptPath: path.join(__dirname, "lib", "mcp-proxy.cjs") } });
  let alibabaCfg;
  try { alibabaCfg = await refreshAlibabaIfNeeded(); } catch (error) { console.error("[openaccio] alibaba refresh failed:", error); alibabaCfg = loadAlibaba(); }
  const permission = payload.permission === "workspace" ? "workspace-write" : "danger-full-access";
  const args = ["--profile", profileName, "--json", "--approval-policy", "never", "--permission-mode", permission];
  if (typeof payload.dshSessionId === "string" && payload.dshSessionId.trim() !== "") args.push("--session-id", payload.dshSessionId.trim());
  const env = {
    ...process.env,
    ...alibabaEnv(alibabaCfg),
    DSH_HOME: p.dshHome,
    OPENACCIO_DATA_DIR: path.join(workspace, ".openaccio"),
    OPENACCIO_WORKSPACE: workspace,
    DEEPSEEK_API_KEY: config.apiKey.trim(),
  };
  let child;
  if (runtime.kind === "embedded") {
    child = spawn(runtime.nodeExe, [runtime.dshBin, ...args], { cwd: workspace, env, windowsHide: true, stdio: ["pipe", "pipe", "pipe"] });
  } else {
    child = spawn("dsh", args, { cwd: workspace, env, shell: process.platform === "win32", windowsHide: true, stdio: ["pipe", "pipe", "pipe"] });
  }
  chatChildren.set(sessionId, child);
  let buffer = "";
  const handleLine = (line) => {
    const trimmed = line.trim();
    if (trimmed === "") return;
    if (trimmed.startsWith("{")) {
      try {
        const event = JSON.parse(trimmed);
        sender.send("chat-event", { sessionId, event });
        return;
      } catch { /* fall through */ }
    }
    if (!trimmed.startsWith("[llm-deepseek-api-key]")) sender.send("chat-log", { sessionId, line: trimmed });
  };
  child.stdout.on("data", (chunk) => {
    buffer += chunk.toString();
    let index;
    while ((index = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, index);
      buffer = buffer.slice(index + 1);
      handleLine(line);
    }
  });
  let stderrTail = "";
  child.stderr.on("data", (chunk) => {
    const text = chunk.toString();
    stderrTail = (stderrTail + text).slice(-2000);
  });
  child.on("error", (error) => {
    chatChildren.delete(sessionId);
    sender.send("chat-done", { sessionId, code: -1, error: error.message, stderr: stderrTail });
  });
  child.on("close", (code) => {
    if (buffer.trim() !== "") handleLine(buffer);
    chatChildren.delete(sessionId);
    absorbAlibabaSessionToken(workspace);
    sender.send("chat-done", { sessionId, code, stderr: stderrTail });
  });
  const rolePrompt = typeof payload.rolePrompt === "string" ? payload.rolePrompt.trim() : "";
  const task = rolePrompt === "" ? String(payload.task || "") : `${rolePrompt}\n\n${payload.task}`;
  child.stdin.write(`${task}\n`);
  child.stdin.end();
  return { started: true };
});

ipcMain.handle("chat:cancel", (_event, payload) => {
  const sessionId = payload && payload.sessionId;
  if (sessionId) { const child = chatChildren.get(sessionId); if (child) killTree(child); }
  else for (const child of chatChildren.values()) killTree(child);
  return { ok: true };
});

ipcMain.handle("automations:toggle", (_event, { id, enabled }) => {
  const p = paths();
  const config = core.loadConfig(p.userData, p.documents);
  core.toggleAutomation(config.workspace, id, enabled);
  return core.workspaceInfo(config.workspace);
});

ipcMain.handle("library:info", () => {
  const p = paths();
  const config = core.loadConfig(p.userData, p.documents);
  return core.libraryInfo(config.workspace);
});

ipcMain.handle("open:external", (_event, url) => {
  if (typeof url === "string" && /^https?:\/\//i.test(url)) shell.openExternal(url);
  return { ok: true };
});

ipcMain.handle("win:minimize", () => { mainWindow?.minimize(); });
ipcMain.handle("win:maximize", () => {
  if (!mainWindow) return;
  if (mainWindow.isMaximized()) mainWindow.unmaximize(); else mainWindow.maximize();
});
ipcMain.handle("win:close", () => { mainWindow?.close(); });

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  prepareProfile();
  createWindow();
  setInterval(pollTelegram, 5000);
  setTimeout(pollTelegram, 3000);
});

app.on("before-quit", () => {
  for (const child of chatChildren.values()) killTree(child);
  killTree(runtimeChild);
  stopAlibabaCallbackServer();
});

app.on("window-all-closed", () => { app.quit(); });

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}
