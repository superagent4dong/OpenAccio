#!/usr/bin/env node
/** OpenAccio MCP 白名单代理（stdio 逐行 JSON-RPC）。
 * DSH 的 mcp-client 没有工具级过滤字段，所以把白名单非空的 stdio 服务包一层：
 * - tools/list 响应只保留 allow 中的工具；
 * - tools/call 非白名单工具直接返回 JSON-RPC 错误，不转发给真实服务。
 * 配置通过环境变量 OPENACCIO_MCP_PROXY 传入：{command,args,env,cwd,allow}。
 */
"use strict";
const { spawn } = require("node:child_process");
let cfg = {};
try { cfg = JSON.parse(process.env.OPENACCIO_MCP_PROXY || "{}"); } catch { process.stderr.write("[openaccio-mcp-proxy] invalid OPENACCIO_MCP_PROXY\n"); process.exit(2); }
if (!cfg || typeof cfg.command !== "string" || cfg.command.trim() === "") { process.stderr.write("[openaccio-mcp-proxy] missing target command\n"); process.exit(2); }
const allow = Array.isArray(cfg.allow) ? cfg.allow.map(String) : null;
const childEnv = { ...process.env, ...(cfg.env && typeof cfg.env === "object" ? cfg.env : {}) };
delete childEnv.OPENACCIO_MCP_PROXY;
const child = spawn(cfg.command, Array.isArray(cfg.args) ? cfg.args.map(String) : [], { cwd: cfg.cwd || undefined, env: childEnv, stdio: ["pipe", "pipe", "pipe"], windowsHide: true, shell: false });
child.stderr.on("data", (chunk) => process.stderr.write(chunk));
child.on("error", (error) => { process.stderr.write("[openaccio-mcp-proxy] spawn failed: " + (error.message || error) + "\n"); process.exit(1); });
child.on("exit", (code) => process.exit(code == null ? 0 : code));
function readLines(stream, onLine) { let buf = ""; stream.on("data", (chunk) => { buf += chunk.toString("utf8"); let i; while ((i = buf.indexOf("\n")) >= 0) { const line = buf.slice(0, i); buf = buf.slice(i + 1); onLine(line); } }); stream.on("end", () => { if (buf.trim() !== "") onLine(buf); }); }
function writeLine(message) { process.stdout.write(JSON.stringify(message) + "\n"); }
const pendingList = new Set();
readLines(process.stdin, (line) => {
  if (line.trim() === "") return;
  let msg; try { msg = JSON.parse(line); } catch { child.stdin.write(line + "\n"); return; }
  const method = msg && msg.method;
  if (method === "tools/list" && msg.id !== undefined && msg.id !== null) pendingList.add(String(msg.id));
  if (method === "tools/call" && allow) {
    const name = msg.params && msg.params.name;
    if (typeof name === "string" && !allow.includes(name)) { writeLine({ jsonrpc: "2.0", id: msg.id, error: { code: -32601, message: "MCP tool not allowed by OpenAccio allowlist: " + name } }); return; }
  }
  child.stdin.write(JSON.stringify(msg) + "\n");
});
readLines(child.stdout, (line) => {
  if (line.trim() === "") return;
  let msg; try { msg = JSON.parse(line); } catch { process.stdout.write(line + "\n"); return; }
  if (msg && msg.id !== undefined && msg.id !== null && pendingList.has(String(msg.id))) {
    pendingList.delete(String(msg.id));
    if (allow && msg.result && Array.isArray(msg.result.tools)) msg.result.tools = msg.result.tools.filter((t) => t && typeof t.name === "string" && allow.includes(t.name));
  }
  process.stdout.write(JSON.stringify(msg) + "\n");
});
process.stdin.on("end", () => { try { child.stdin.end(); } catch { /* ignore */ } });
process.on("SIGTERM", () => { try { child.kill(); } catch { /* ignore */ } process.exit(0); });
