"use strict";
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

function accioHome(env = process.env) { return env.ACCIO_HOME || path.join(os.homedir(), ".accio"); }

function findGateway({ home = accioHome(), env = process.env } = {}) {
  const dir = path.join(home, "accounts");
  if (!fs.existsSync(dir)) return null;
  const found = [];
  for (const name of fs.readdirSync(dir)) {
    const accountDir = path.join(dir, name);
    const file = path.join(accountDir, ".accio", "runtime", "gateway-cli.json");
    try {
      const g = JSON.parse(fs.readFileSync(file, "utf8"));
      found.push({ accountDir, accountName: name, url: String(env.ACCIO_GATEWAY_URL || g.url || "http://127.0.0.1:4097").replace(/\/+$/, ""), username: g.username || "phoenix", password: String(g.password || ""), createdAt: g.createdAt || "" });
    } catch { /* not an app account */ }
  }
  found.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  return found[0] || null;
}

function connectedAccounts(info) {
  if (!info || !info.accountDir) return [];
  try {
    const data = JSON.parse(fs.readFileSync(path.join(info.accountDir, "connected-accounts.json"), "utf8"));
    const accounts = (data.alibaba && Array.isArray(data.alibaba.accounts)) ? data.alibaba.accounts : [];
    return accounts.map((a) => ({ label: String(a.label || ""), connectId: "alibaba:" + String((a.metadata || {}).connector_id || "") })).filter((a) => a.connectId !== "alibaba:");
  } catch { return []; }
}

function basicAuth(info) { return "Basic " + Buffer.from(`${info.username}:${info.password}`).toString("base64"); }

async function gatewayRequest(info, method, pathname, body, timeoutMs = 30000) {
  if (!info || !info.url || !info.password) throw new Error("Accio Work 本地网关不可用：未找到 gateway-cli.json 或密码");
  let res;
  try {
    res = await fetch(info.url + pathname, {
      method, headers: { Authorization: basicAuth(info), Accept: "application/json", "Content-Type": "application/json" },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }), signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) { throw new Error(`Accio Work 网关连接失败（${info.url}）：请确认 Accio Work 正在运行`); }
  const text = await res.text();
  let json = null; try { json = text ? JSON.parse(text) : null; } catch { /* ignore */ }
  if (!res.ok) throw new Error(`Accio Work 网关 HTTP ${res.status}${json && (json.message || json.error) ? "：" + (json.message || json.error) : ""}`);
  if (!json) throw new Error(`Accio Work 网关返回非 JSON（HTTP ${res.status}）`);
  return json;
}

async function listTools(info) {
  const json = await gatewayRequest(info, "GET", "/mcp/proxy/tools");
  const data = json.data && typeof json.data === "object" ? json.data : json;
  const tools = Array.isArray(data.tools) ? data.tools : Array.isArray(data) ? data : [];
  return { tools: tools.map((t) => ({ name: String(t.name || t.toolName || ""), description: String(t.description || ""), inputSchema: t.inputSchema || t.schema || null })), status: data.status || {} };
}

async function callTool(info, { name, arguments: args, server } = {}) {
  if (!name) throw new Error("缺少工具名 name");
  const json = await gatewayRequest(info, "POST", "/mcp/proxy", { name, arguments: args || {}, ...(server ? { server } : {}) }, 60000);
  const data = json.data && typeof json.data === "object" ? json.data : json;
  const content = data.content || (data.result && data.result.content) || data;
  if (Array.isArray(content)) {
    const textItem = content.find((c) => c && c.type === "text");
    if (textItem) { try { return JSON.parse(textItem.text); } catch { return { text: textItem.text }; } }
  }
  return { result: content };
}

function status({ home = accioHome(), env = process.env } = {}) {
  const info = findGateway({ home, env });
  if (!info) return { available: false, reason: "未找到 ~/.accio/accounts/*/.accio/runtime/gateway-cli.json；请打开并登录 Accio Work" };
  const accounts = connectedAccounts(info);
  return { available: true, url: info.url, accountName: info.accountName, hasPassword: Boolean(info.password), createdAt: info.createdAt, alibabaAccounts: accounts.map((a) => a.label) };
}


/** 上传图片（data URL）到 Accio CDN（通过 Accio Work 本地网关，POST /api/image/cdn/upload，body {data_uri} → {url}）。 */
async function uploadCdnImage(info, dataUri) {
  if (typeof dataUri !== "string" || !/^data:image\/(png|jpe?g|webp|gif);base64,/i.test(dataUri)) throw new Error("需要 data:image/...;base64 数据");
  const json = await gatewayRequest(info, "POST", "/api/image/cdn/upload", { data_uri: dataUri }, 60000);
  const url = json && typeof json === "object" ? (json.url || (json.data && json.data.url) || "") : "";
  if (!url) throw new Error("Accio 本地网关未返回 CDN 图片 URL");
  return { url: String(url), raw: json };
}
/** 通过 Accio 本地网关做图片编辑（POST /api/image/edit，body {prompt, reference_images:[url], task_type, aspect_ratio?, resolution?}）。 */
async function editImage(info, { prompt, referenceImageUrl, taskType = "auto_generation", aspectRatio, resolution } = {}) {
  if (!prompt) throw new Error("缺少图片编辑提示词");
  if (!referenceImageUrl) throw new Error("缺少参考图 URL");
  const body = { prompt: String(prompt), reference_images: [String(referenceImageUrl)], task_type: taskType || "auto_generation" };
  if (aspectRatio) body.aspect_ratio = aspectRatio;
  if (resolution) body.resolution = resolution;
  const json = await gatewayRequest(info, "POST", "/api/image/edit", body, 330000);
  if (json && json.success === false) throw new Error(String(json.error || json.message || "Accio 本地网关图片编辑失败"));
  const url = json && typeof json === "object" ? (json.image || json.imageUrl || (json.data && (json.data.url || json.data.image)) || "") : "";
  if (!url) throw new Error("Accio 本地网关未返回编辑后的图片");
  return { url: String(url), mimeType: (json && json.mimeType) || "image/png", raw: json };
}

module.exports = { accioHome, findGateway, connectedAccounts, gatewayRequest, listTools, callTool, status, uploadCdnImage, editImage };
