"use strict";
const fs = require("node:fs");
const path = require("node:path");
const core = require("./core.js");

const DEFAULT_TEMPLATES = [
  { id: "main-white", name: "主图 · 白底", kind: "image", prompt: "Professional e-commerce product photo of {product}, centered, pure white background, soft studio lighting, no text, no logo, no watermark, high detail, 1:1", aspectRatio: "1:1", resolution: "2K" },
  { id: "main-scene", name: "主图 · 使用场景", kind: "image", prompt: "Lifestyle product photo of {product} in a realistic {scene} setting, natural light, shallow depth of field, product clearly visible, no text, no watermark", aspectRatio: "1:1", resolution: "2K" },
  { id: "detail-feature", name: "详情 · 卖点特写", kind: "image", prompt: "Close-up detail photo of {product}, showing {feature}, clean composition, soft light, e-commerce detail image, no text, no watermark", aspectRatio: "1:1", resolution: "2K" },
  { id: "video-product", name: "视频 · 商品展示", kind: "video", prompt: "A short e-commerce product video of {product}, slow camera orbit, clean studio background, soft light, realistic motion, no text, no watermark", mode: "t2v", duration: 8, ratio: "16:9", resolution: "720P" },
];

function mediaDir(workspace) { return path.join(workspace, ".openaccio", "media"); }
function templateFile(workspace) { return path.join(workspace, ".openaccio", "media-templates.json"); }
function loadTemplates(workspace) { const data = core.readJson(templateFile(workspace), { templates: DEFAULT_TEMPLATES }); return Array.isArray(data.templates) && data.templates.length ? data.templates : DEFAULT_TEMPLATES; }
function saveTemplates(workspace, templates) { core.writeJson(templateFile(workspace), { templates }); return templates; }
function indexFile(workspace) { return path.join(workspace, ".openaccio", "media-index.json"); }
function loadIndex(workspace) { const data = core.readJson(indexFile(workspace), {}); return data && typeof data === "object" && !Array.isArray(data) ? data : {}; }
function saveIndex(workspace, index) { core.writeJson(indexFile(workspace), index); return index; }
function tagAsset(workspace, name, patch = {}) { const index = loadIndex(workspace); index[name] = { ...(index[name] || {}), ...patch }; saveIndex(workspace, index); }
function listAssets(workspace, options = {}) {
  const dir = mediaDir(workspace); if (!fs.existsSync(dir)) return [];
  const index = loadIndex(workspace); const sessionId = options && options.sessionId ? String(options.sessionId) : "";
  return fs.readdirSync(dir).filter((name) => /\.(png|jpe?g|webp|gif|mp4|webm)$/i.test(name)).map((name) => { const file = path.join(dir, name); const st = fs.statSync(file); const entry = index[name] || {}; return { name, path: file, size: st.size, mtimeMs: st.mtimeMs, kind: /\.(png|jpe?g|webp|gif)$/i.test(name) ? "image" : "video", sessionId: String(entry.sessionId || "") }; }).filter((a) => !sessionId || a.sessionId === sessionId).sort((a, b) => b.mtimeMs - a.mtimeMs);
}

function extensionFor(mimeType, fallback = ".png") {
  if (/jpeg|jpg/i.test(mimeType || "")) return ".jpg"; if (/webp/i.test(mimeType || "")) return ".webp"; if (/gif/i.test(mimeType || "")) return ".gif"; if (/mp4/i.test(mimeType || "")) return ".mp4"; if (/webm/i.test(mimeType || "")) return ".webm"; return fallback;
}
async function saveAsset(workspace, { url, base64, mimeType, fileName, kind = "image", sessionId = "" } = {}) {
  const dir = mediaDir(workspace); fs.mkdirSync(dir, { recursive: true });
  let buffer; let ext = extensionFor(mimeType, kind === "video" ? ".mp4" : ".png");
  if (base64) { buffer = Buffer.from(base64.replace(/^data:[^;]+;base64,/, ""), "base64"); }
  else if (url) {
    const res = await fetch(url, { signal: AbortSignal.timeout(120000) }); if (!res.ok) throw new Error(`素材下载失败 HTTP ${res.status}`);
    buffer = Buffer.from(await res.arrayBuffer()); const ct = res.headers.get("content-type") || mimeType || ""; ext = extensionFor(ct, ext);
  } else throw new Error("缺少图片 url/base64");
  const safe = String(fileName || `media-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`).replace(/[^A-Za-z0-9._-]+/g, "_");
  const name = /\.(png|jpe?g|webp|gif|mp4|webm)$/i.test(safe) ? safe : safe + ext;
  const file = path.join(dir, name); fs.writeFileSync(file, buffer);
  tagAsset(workspace, name, { sessionId: String(sessionId || ""), kind, createdAt: new Date().toISOString() });
  return { name, path: file, size: buffer.length, kind, mimeType, url: url || "", sessionId: String(sessionId || "") };
}

function fillPrompt(template, facts = {}) {
  let text = String(template.prompt || "");
  for (const [key, value] of Object.entries(facts)) text = text.split(`{${key}}`).join(String(value == null ? "" : value));
  return text;
}

module.exports = { DEFAULT_TEMPLATES, mediaDir, templateFile, loadTemplates, saveTemplates, listAssets, saveAsset, fillPrompt, extensionFor, indexFile, loadIndex, saveIndex, tagAsset };
