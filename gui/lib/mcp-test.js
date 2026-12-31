"use strict";
const { spawn, spawnSync } = require("node:child_process");

function testStdio(server, timeoutMs) {
  return new Promise((resolve) => {
    let done = false;
    let buffer = "";
    let stderr = "";
    let nextId = 1;
    const pending = new Map();
    let child;
    const finish = (ok, extra = {}) => {
      if (done) return;
      done = true;
      try { if (child) child.kill(); } catch { /* ignore */ }
      resolve({ ok, ...extra });
    };
    const timer = setTimeout(() => finish(false, { error: `连接超时（${timeoutMs}ms）` }), timeoutMs);
    if (timer.unref) timer.unref();
    try {
      child = spawn(server.command, Array.isArray(server.args) ? server.args : [], {
        cwd: server.cwd || undefined,
        env: { ...process.env, ...(server.env || {}) },
        windowsHide: true,
        stdio: ["pipe", "pipe", "pipe"],
      });
    } catch (error) { finish(false, { error: error.message }); return; }
    child.on("error", (error) => finish(false, { error: error.message }));
    child.on("exit", (code) => finish(false, { error: `进程退出（code ${code}）${stderr ? "：" + stderr.slice(-300) : ""}` }));
    child.stderr.on("data", (chunk) => { stderr = (stderr + chunk.toString()).slice(-2000); });
    child.stdout.on("data", (chunk) => {
      buffer += chunk.toString();
      let index;
      while ((index = buffer.indexOf("\n")) >= 0) {
        const line = buffer.slice(0, index).trim();
        buffer = buffer.slice(index + 1);
        if (!line.startsWith("{")) continue;
        let message;
        try { message = JSON.parse(line); } catch { continue; }
        if (message.id && pending.has(message.id)) {
          const waiter = pending.get(message.id);
          pending.delete(message.id);
          if (message.error) waiter.reject(new Error(message.error.message || JSON.stringify(message.error)));
          else waiter.resolve(message.result);
        }
      }
    });
    const send = (message) => { child.stdin.write(JSON.stringify(message) + "\n"); };
    const request = (method, params) => new Promise((resolve, reject) => {
      const id = nextId; nextId += 1;
      pending.set(id, { resolve, reject });
      send({ jsonrpc: "2.0", id, method, params });
    });
    (async () => {
      try {
        const init = await request("initialize", {
          protocolVersion: "2025-06-18",
          capabilities: {},
          clientInfo: { name: "OpenAccio", version: "0.4.0" },
        });
        send({ jsonrpc: "2.0", method: "notifications/initialized", params: {} });
        const list = await request("tools/list", {});
        const tools = Array.isArray(list.tools) ? list.tools.map((tool) => tool.name) : [];
        finish(true, { tools, serverInfo: init && init.serverInfo ? init.serverInfo : null });
      } catch (error) {
        finish(false, { error: String(error && error.message ? error.message : error) });
      }
    })();
  });
}

function parseSseOrJson(text) {
  const trimmed = text.trim();
  if (trimmed.startsWith("{")) { try { return JSON.parse(trimmed); } catch { return null; } }
  const dataLines = trimmed.split(/\r?\n/).filter((line) => line.startsWith("data:"));
  for (const line of dataLines.reverse()) {
    try { const msg = JSON.parse(line.slice(5).trim()); if (msg && (msg.result || msg.error)) return msg; } catch { /* ignore */ }
  }
  return null;
}

async function testHttp(server, timeoutMs) {
  const headers = { "Content-Type": "application/json", Accept: "application/json, text/event-stream", ...(server.headers || {}) };
  let sessionId = "";
  const post = async (message) => {
    const res = await fetch(server.url, {
      method: "POST",
      headers: sessionId ? { ...headers, "mcp-session-id": sessionId } : headers,
      body: JSON.stringify(message),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const sid = res.headers.get("mcp-session-id");
    if (sid) sessionId = sid;
    const text = await res.text();
    if (!res.ok) throw new Error(`HTTP ${res.status}：${text.slice(0, 200)}`);
    const parsed = parseSseOrJson(text);
    if (parsed && parsed.error) throw new Error(parsed.error.message || "MCP error");
    return parsed && parsed.result;
  };
  await post({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "OpenAccio", version: "0.4.0" } } });
  await post({ jsonrpc: "2.0", method: "notifications/initialized", params: {} }).catch(() => undefined);
  const list = await post({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} });
  const tools = list && Array.isArray(list.tools) ? list.tools.map((tool) => tool.name) : [];
  return { ok: true, tools };
}

async function testMcpServer(server, { timeoutMs = 20000 } = {}) {
  if (!server || !server.name) return { ok: false, error: "缺少 MCP 服务器配置" };
  if (server.transport === "streamable-http") {
    if (!/^https?:\/\//i.test(server.url || "")) return { ok: false, error: "streamable-http 需要 http(s) URL" };
    try { return await testHttp(server, timeoutMs); } catch (error) { return { ok: false, error: String(error && error.message ? error.message : error) }; }
  }
  if (!server.command) return { ok: false, error: "stdio 缺少命令" };
  if (process.platform === "win32") {
    const check = spawnSync("where", [server.command], { encoding: "utf8", windowsHide: true });
    if (check.status !== 0) {
      const local = spawnSync("where", [server.command + ".exe"], { encoding: "utf8", windowsHide: true });
      if (local.status !== 0) return { ok: false, error: `找不到命令：${server.command}` };
    }
  }
  return testStdio(server, timeoutMs);
}

module.exports = { testMcpServer };
