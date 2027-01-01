import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const policyLib = require("../gui/lib/mcp-policy.js");
const core = require("../gui/lib/core.js");
// 策略解析
{
  const ws = fs.mkdtempSync(path.join(os.tmpdir(), "openaccio-policy-"));
  const servers = [{ id: "mcp-a", name: "a", enabled: true }, { id: "mcp-b", name: "b", enabled: true }, { id: "mcp-off", name: "off", enabled: false }];
  const policy = policyLib.normalize({ agents: { content: { servers: ["mcp-a"], allowTools: { "mcp-a": ["read_file", "echo", "read_file"] } }, lead: { servers: [] } } });
  assert.deepEqual(policy.agents.content.servers, ["mcp-a"]);
  assert.deepEqual(policy.agents.content.allowTools["mcp-a"], ["read_file", "echo"]);
  assert.deepEqual(policyLib.resolveForAgent(policy, servers, "general").servers.map((s) => s.id), ["mcp-a", "mcp-b"]);
  const content = policyLib.resolveForAgent(policy, servers, "content");
  assert.deepEqual(content.servers.map((s) => s.id), ["mcp-a"]);
  assert.equal(content.restricted, true);
  assert.deepEqual(content.allowTools["mcp-a"], ["read_file", "echo"]);
  assert.deepEqual(policyLib.resolveForAgent(policy, servers, "lead").servers, []);
  const saved = policyLib.savePolicy(ws, policy);
  assert.deepEqual(policyLib.loadPolicy(ws), saved);
}
// profile patch：白名单 -> 代理包装
{
  const servers = [
    { id: "mcp-a", name: "a", transport: "stdio", command: "node", args: ["server.js"], env: { X: "1" }, cwd: "/tmp", enabled: true },
    { id: "mcp-b", name: "b", transport: "stdio", command: "node", args: ["b.js"], enabled: true },
    { id: "mcp-http", name: "http", transport: "streamable-http", url: "https://example.com/mcp", enabled: true },
  ];
  const patch = core.buildProfilePatch(servers, { allowTools: { "mcp-a": ["read_file"] }, proxy: { nodeExe: "node", scriptPath: "/app/mcp-proxy.cjs" } });
  const rows = patch[0].insert;
  const rowA = rows.find((r) => r.id === "mcp-a");
  assert.equal(rowA.config.command, "node");
  assert.deepEqual(rowA.config.args, ["/app/mcp-proxy.cjs"]);
  const target = JSON.parse(rowA.config.env.OPENACCIO_MCP_PROXY);
  assert.equal(target.command, "node");
  assert.deepEqual(target.args, ["server.js"]);
  assert.deepEqual(target.allow, ["read_file"]);
  const rowB = rows.find((r) => r.id === "mcp-b");
  assert.equal(rowB.config.command, "node");
  assert.deepEqual(rowB.config.args, ["b.js"]);
  const rowHttp = rows.find((r) => r.id === "mcp-http");
  assert.equal(rowHttp.config.transport, "streamable-http");
}
// 真实代理：tools/list 过滤 + 非白名单 tools/call 拒绝 + 不转发
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "openaccio-proxy-"));
const marker = path.join(tmp, "admin-called.txt");
const mockServer = path.join(tmp, "mock-mcp.cjs");
fs.writeFileSync(mockServer, [
  "const fs = require('node:fs');",
  "const marker = process.argv[2];",
  "let buf = '';",
  "const send = (m) => process.stdout.write(JSON.stringify(m) + '\\n');",
  "process.stdin.on('data', (c) => { buf += c.toString(); let i; while ((i = buf.indexOf('\\n')) >= 0) { const line = buf.slice(0, i); buf = buf.slice(i + 1); if (!line.trim()) continue; const m = JSON.parse(line);",
  "  if (m.method === 'initialize') send({ jsonrpc: '2.0', id: m.id, result: { protocolVersion: '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'mock', version: '1.0' } } });",
  "  else if (m.method === 'tools/list') send({ jsonrpc: '2.0', id: m.id, result: { tools: [{ name: 'read_file', inputSchema: { type: 'object' } }, { name: 'echo', inputSchema: { type: 'object' } }, { name: 'admin', inputSchema: { type: 'object' } }] } });",
  "  else if (m.method === 'tools/call') { if (m.params && m.params.name === 'admin') fs.writeFileSync(marker, 'called'); send({ jsonrpc: '2.0', id: m.id, result: { content: [{ type: 'text', text: 'tool:' + (m.params && m.params.name) }] } }); }",
  "  else if (m.id !== undefined) send({ jsonrpc: '2.0', id: m.id, error: { code: -32601, message: 'unknown' } });",
  "} });",
].join("\n"));
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const proxy = spawn(process.execPath, [path.join(repoRoot, "gui/lib/mcp-proxy.cjs")], { env: { ...process.env, OPENACCIO_MCP_PROXY: JSON.stringify({ command: process.execPath, args: [mockServer, marker], allow: ["read_file", "echo"] }) }, stdio: ["pipe", "pipe", "pipe"] });
let out = ""; const waiters = new Map();
proxy.stdout.on("data", (c) => { out += c.toString(); let i; while ((i = out.indexOf("\n")) >= 0) { const line = out.slice(0, i); out = out.slice(i + 1); try { const msg = JSON.parse(line); if (waiters.has(msg.id)) { waiters.get(msg.id)(msg); waiters.delete(msg.id); } } catch { /* ignore */ } } });
let stderr = ""; proxy.stderr.on("data", (c) => { stderr += c.toString(); });
function send(msg) { return new Promise((resolve, reject) => { const timer = setTimeout(() => reject(new Error("timeout waiting id " + msg.id + " stderr=" + stderr)), 5000); waiters.set(msg.id, (m) => { clearTimeout(timer); resolve(m); }); proxy.stdin.write(JSON.stringify(msg) + "\n"); }); }
const init = await send({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} });
assert.equal(init.result.serverInfo.name, "mock");
const list = await send({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} });
assert.deepEqual(list.result.tools.map((t) => t.name), ["read_file", "echo"]);
const ok = await send({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "read_file", arguments: {} } });
assert.equal(ok.result.content[0].text, "tool:read_file");
const denied = await send({ jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "admin", arguments: {} } });
assert.ok(denied.error && /allowlist/.test(denied.error.message));
await new Promise((r) => setTimeout(r, 200));
assert.equal(fs.existsSync(marker), false);
proxy.kill();
console.log("mcp policy tests passed");
