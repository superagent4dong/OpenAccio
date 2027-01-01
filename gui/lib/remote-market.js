/** 远程插件/技能市场（纯 Node / CommonJS）。
 * 索引为 JSON：{ version, skills:[{id,name,description,version,content|url,sha256?}], plugins:[{id,name,description,version,files:{path:content},content?,url?,sha256?}] }
 * 技能安装到 <workspace>/.openaccio/skills/<id>/SKILL.md；插件包装到 <workspace>/.openaccio/plugins/<id>/（含 plugin.json）。
 * 插件包由 OpenAccio 记录与管理（说明/模板/清单），不会自动注入 DSH 插件加载器。
 */
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const core = require("./core.js");
const DEFAULT_INDEX_URL = "https://raw.githubusercontent.com/superagent4dong/OpenAccio/main/examples/marketplace/index.json";
function settingsFile(workspace) { return path.join(workspace, ".openaccio", "marketplace.json"); }
function installedFile(workspace) { return path.join(workspace, ".openaccio", "market-installed.json"); }
function loadSettings(workspace) { const data = core.readJson(settingsFile(workspace), {}); return { indexUrl: typeof data.indexUrl === "string" && data.indexUrl.trim() ? data.indexUrl.trim() : DEFAULT_INDEX_URL }; }
function saveSettings(workspace, patch = {}) { const next = { ...loadSettings(workspace) }; if (typeof patch.indexUrl === "string" && patch.indexUrl.trim()) next.indexUrl = patch.indexUrl.trim(); core.writeJson(settingsFile(workspace), next); return next; }
function validId(id) { return typeof id === "string" && /^[A-Za-z0-9._-]{1,64}$/.test(id) && id !== "." && id !== ".."; }
function validateIndex(index) {
  if (!index || typeof index !== "object" || Array.isArray(index)) throw new Error("远程市场索引格式无效");
  const out = { version: String(index.version || ""), updatedAt: String(index.updatedAt || ""), skills: [], plugins: [] };
  for (const kind of ["skills", "plugins"]) {
    const list = Array.isArray(index[kind]) ? index[kind] : [];
    for (const raw of list) {
      if (!raw || typeof raw !== "object" || !validId(raw.id)) throw new Error("远程市场条目 id 无效");
      out[kind].push({ id: String(raw.id), name: String(raw.name || raw.id), description: String(raw.description || ""), version: String(raw.version || "0.0.0"), content: typeof raw.content === "string" ? raw.content : "", url: typeof raw.url === "string" ? raw.url : "", sha256: typeof raw.sha256 === "string" ? raw.sha256 : "", files: raw.files && typeof raw.files === "object" && !Array.isArray(raw.files) ? raw.files : {}, tags: Array.isArray(raw.tags) ? raw.tags : [] });
    }
  }
  return out;
}
async function fetchIndex({ indexUrl, fetchImpl = fetch } = {}) {
  const url = indexUrl || DEFAULT_INDEX_URL;
  let res;
  try { res = await fetchImpl(url, { headers: { Accept: "application/json", "User-Agent": "OpenAccio-Desktop" } }); }
  catch (error) { throw new Error("远程市场请求失败：" + (error.message || error)); }
  if (!res.ok) throw new Error("远程市场 HTTP " + res.status);
  let json; try { json = await res.json(); } catch { throw new Error("远程市场返回非 JSON"); }
  return { index: validateIndex(json), url };
}
function sha256(text) { return crypto.createHash("sha256").update(Buffer.from(text, "utf8")).digest("hex"); }
async function resolveContent(item, fetchImpl = fetch) {
  if (typeof item.content === "string" && item.content !== "") return item.content;
  if (item.url) {
    const res = await fetchImpl(item.url, { headers: { "User-Agent": "OpenAccio-Desktop" } });
    if (!res.ok) throw new Error("下载失败 HTTP " + res.status + "：" + item.id);
    const text = await res.text();
    if (item.sha256 && sha256(text).toLowerCase() !== item.sha256.toLowerCase()) throw new Error("SHA-256 校验失败：" + item.id);
    return text;
  }
  throw new Error("条目缺少 content 或 url：" + item.id);
}
function loadInstalled(workspace) { const data = core.readJson(installedFile(workspace), {}); return { skills: data.skills && typeof data.skills === "object" ? data.skills : {}, plugins: data.plugins && typeof data.plugins === "object" ? data.plugins : {} }; }
function saveInstalled(workspace, data) { core.writeJson(installedFile(workspace), data); return data; }
function safeJoin(root, rel) {
  const clean = String(rel || "").replace(/\\/g, "/");
  if (!clean || clean.startsWith("/") || /^[A-Za-z]:/.test(clean) || clean.split("/").some((p) => p === "..")) throw new Error("插件包路径非法：" + rel);
  const full = path.join(root, ...clean.split("/"));
  const rootWithSep = root.endsWith(path.sep) ? root : root + path.sep;
  if (!full.startsWith(rootWithSep)) throw new Error("插件包路径越界：" + rel);
  return full;
}
async function installItem(workspace, kind, item, { fetchImpl = fetch } = {}) {
  if (kind !== "skills" && kind !== "plugins") throw new Error("未知市场条目类型：" + kind);
  if (!item || !validId(item.id)) throw new Error("市场条目 id 无效");
  const base = path.join(workspace, ".openaccio", kind === "skills" ? "skills" : "plugins", item.id);
  fs.rmSync(base, { recursive: true, force: true });
  fs.mkdirSync(base, { recursive: true });
  if (kind === "skills") {
    const content = await resolveContent(item, fetchImpl);
    fs.writeFileSync(path.join(base, "SKILL.md"), content.endsWith("\n") ? content : content + "\n", "utf8");
    fs.writeFileSync(path.join(base, "skill.json"), JSON.stringify({ id: item.id, name: item.name, version: item.version, description: item.description, source: "remote-market" }, null, 2) + "\n", "utf8");
  } else {
    const files = { ...(item.files || {}) };
    if (Object.keys(files).length === 0) files["plugin.json"] = await resolveContent(item, fetchImpl);
    for (const [rel, text] of Object.entries(files)) { const target = safeJoin(base, rel); fs.mkdirSync(path.dirname(target), { recursive: true }); fs.writeFileSync(target, String(text), "utf8"); }
    if (!fs.existsSync(path.join(base, "plugin.json"))) fs.writeFileSync(path.join(base, "plugin.json"), JSON.stringify({ id: item.id, name: item.name, version: item.version, description: item.description, source: "remote-market" }, null, 2) + "\n", "utf8");
  }
  const installed = loadInstalled(workspace);
  installed[kind][item.id] = { version: item.version, name: item.name, installedAt: new Date().toISOString() };
  saveInstalled(workspace, installed);
  return { ok: true, kind, id: item.id, version: item.version, path: base };
}
async function installFromRemote(workspace, { kind, id, indexUrl } = {}, { fetchImpl = fetch } = {}) {
  const settings = loadSettings(workspace); const url = indexUrl || settings.indexUrl;
  const { index } = await fetchIndex({ indexUrl: url, fetchImpl });
  const list = kind === "skills" ? index.skills : kind === "plugins" ? index.plugins : [];
  const item = list.find((x) => x.id === id); if (!item) throw new Error("远程市场没有该条目：" + id);
  return installItem(workspace, kind, item, { fetchImpl });
}
function uninstallItem(workspace, { kind, id } = {}) {
  if (kind !== "skills" && kind !== "plugins") throw new Error("未知市场条目类型：" + kind);
  if (!validId(id)) throw new Error("市场条目 id 无效");
  const base = path.join(workspace, ".openaccio", kind, id);
  fs.rmSync(base, { recursive: true, force: true });
  const installed = loadInstalled(workspace); delete installed[kind][id]; saveInstalled(workspace, installed);
  return { ok: true, kind, id };
}
function remoteState(workspace) { const settings = loadSettings(workspace); return { indexUrl: settings.indexUrl, installed: loadInstalled(workspace) }; }
module.exports = { DEFAULT_INDEX_URL, validateIndex, fetchIndex, resolveContent, installItem, installFromRemote, uninstallItem, loadSettings, saveSettings, loadInstalled, remoteState, safeJoin };
