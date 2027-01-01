/** MCP 按 Agent 绑定与工具白名单（纯 Node / CommonJS）。
 * 数据结构：<workspace>/.openaccio/mcp-policy.json
 * { agents: { "<agentId>": { servers: ["mcp-xxx", ...], allowTools: { "mcp-xxx": ["toolA", "toolB"] } } } }
 * 没有条目的 Agent 默认可用全部已启用 MCP（向后兼容）；有条目但 servers 为空表示该 Agent 禁用全部 MCP。
 */
"use strict";
const path = require("node:path");
const core = require("./core.js");
function policyFile(workspace) { return path.join(workspace, ".openaccio", "mcp-policy.json"); }
function normalize(input) {
  const agents = {};
  const src = input && typeof input.agents === "object" && input.agents !== null ? input.agents : {};
  for (const [agentId, entry] of Object.entries(src)) {
    if (!/^[A-Za-z0-9_-]{1,32}$/.test(agentId)) continue;
    if (!entry || typeof entry !== "object") continue;
    const servers = Array.isArray(entry.servers) ? Array.from(new Set(entry.servers.filter((x) => typeof x === "string" && x.trim() !== "").map((x) => x.trim()))) : [];
    const allowTools = {};
    if (entry.allowTools && typeof entry.allowTools === "object") {
      for (const [sid, tools] of Object.entries(entry.allowTools)) { if (!Array.isArray(tools)) continue; const list = Array.from(new Set(tools.filter((t) => typeof t === "string" && t.trim() !== "").map((t) => t.trim()))); if (list.length) allowTools[sid] = list; }
    }
    agents[agentId] = { servers, allowTools };
  }
  return { agents };
}
function loadPolicy(workspace) { return normalize(core.readJson(policyFile(workspace), { agents: {} })); }
function savePolicy(workspace, input) { const next = normalize(input); core.writeJson(policyFile(workspace), next); return next; }
function serverId(server) { return String((server && (server.id || server.name)) || ""); }
function resolveForAgent(policy, servers, agentId) {
  const list = Array.isArray(servers) ? servers.filter((s) => s && s.enabled !== false) : [];
  const agent = policy && policy.agents ? policy.agents[String(agentId || "")] : null;
  if (!agent) return { servers: list, allowTools: {}, restricted: false };
  const allowed = new Set(agent.servers);
  return { servers: list.filter((s) => allowed.has(serverId(s))), allowTools: { ...(agent.allowTools || {}) }, restricted: true };
}
module.exports = { policyFile, normalize, loadPolicy, savePolicy, resolveForAgent, serverId };
