/**
 * OpenAccio Desktop (Windows) — Electron 主进程。
 * 负责：窗口、配置、会话、DSH profile、运行时安装、多会话并发、MCP 配置、阿里国际站 OAuth/Token、对话子进程。
 */
const { app, BrowserWindow, ipcMain, dialog, shell, Menu, safeStorage } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const http = require("node:http");
const crypto = require("node:crypto");
const { spawn, spawnSync } = require("node:child_process");
const core = require("./lib/core.js");
const alibaba = require("./lib/alibaba.js");

app.setName("OpenAccio");

let mainWindow = null;
const chatChildren = new Map();
let runtimeChild = null;
let alibabaCallbackServer = null;
let pendingAlibabaState = "";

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
  core.ensureProfile({ bundleSrc: p.bundleSrc, dshHome: p.dshHome, mcpServers: readMcp() });
  let alibabaCfg;
  try { alibabaCfg = await refreshAlibabaIfNeeded(); } catch (error) { console.error("[openaccio] alibaba refresh failed:", error); alibabaCfg = loadAlibaba(); }
  const permission = payload.permission === "workspace" ? "workspace-write" : "danger-full-access";
  const args = ["--profile", "openaccio", "--json", "--approval-policy", "never", "--permission-mode", permission];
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
