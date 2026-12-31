/**
 * OpenAccio Desktop (Windows) — Electron 主进程。
 * 负责：窗口、配置、会话存储、DSH profile、内嵌 Node 运行时、一键安装 DSH、通过 headless JSON 流驱动对话。
 */
const { app, BrowserWindow, ipcMain, dialog, shell, Menu } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const { spawn, spawnSync } = require("node:child_process");
const core = require("./lib/core.js");

app.setName("OpenAccio");

let mainWindow = null;
let chatChild = null;
let runtimeChild = null;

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
    userData: p.userData,
  };
}

function prepareProfile() {
  const p = paths();
  try {
    return core.ensureProfile({ bundleSrc: p.bundleSrc, dshHome: p.dshHome });
  } catch (error) {
    console.error("[openaccio] ensureProfile failed:", error);
    return null;
  }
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
    let nodeExe = core.findNodeExe(p.nodesDir);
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

ipcMain.handle("chat:send", (_event, payload) => {
  const sender = _event.sender;
  if (chatChild) throw new Error("已有任务正在运行，请等待完成或取消");
  const p = paths();
  const config = core.loadConfig(p.userData, p.documents);
  if (!config.apiKey || config.apiKey.trim() === "") throw new Error("missing-api-key");
  const runtime = core.runtimeInfo({ userData: p.userData, resourcesRoot: p.resourcesRoot });
  if (!runtime.ready) throw new Error("runtime-not-ready");
  const workspace = config.workspace;
  fs.mkdirSync(workspace, { recursive: true });
  core.ensureProfile({ bundleSrc: p.bundleSrc, dshHome: p.dshHome });
  const permission = payload.permission === "workspace" ? "workspace-write" : "danger-full-access";
  const args = ["--profile", "openaccio", "--json", "--approval-policy", "never", "--permission-mode", permission];
  if (typeof payload.dshSessionId === "string" && payload.dshSessionId.trim() !== "") args.push("--session-id", payload.dshSessionId.trim());
  const env = {
    ...process.env,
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
  chatChild = child;
  const sessionId = payload.sessionId;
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
    chatChild = null;
    sender.send("chat-done", { sessionId, code: -1, error: error.message, stderr: stderrTail });
  });
  child.on("close", (code) => {
    if (buffer.trim() !== "") handleLine(buffer);
    chatChild = null;
    sender.send("chat-done", { sessionId, code, stderr: stderrTail });
  });
  const rolePrompt = typeof payload.rolePrompt === "string" ? payload.rolePrompt.trim() : "";
  const task = rolePrompt === "" ? String(payload.task || "") : `${rolePrompt}\n\n${payload.task}`;
  child.stdin.write(`${task}\n`);
  child.stdin.end();
  return { started: true };
});

ipcMain.handle("chat:cancel", () => {
  if (chatChild) killTree(chatChild);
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
  killTree(chatChild);
  killTree(runtimeChild);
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
