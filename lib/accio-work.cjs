/**
 * Accio Work 鉴权与媒体接口（纯 Node / CommonJS）。
 * 登录：OAuth 2.0 + PKCE，client_id=accio-work；token 交换 /api/oauth/token。
 * 媒体：图片 /api/media/image/generate/stream（SSE），视频 /api/video/generate（异步）。
 * 说明：接口路径与请求字段来自原版 Accio Work 0.44.2 静态分析；未提供任何凭据。
 */
"use strict";
const crypto = require("node:crypto");

const LOGIN_BASE = "https://www.accio.com/login";
const GATEWAY_BASE = "https://phoenix-gw.alibaba.com";
const CLIENT_ID = "accio-work";
const APP_VERSION = "0.44.2";
const DEFAULT_IMAGE_MODEL = "gemini-3-pro-image";
const IMAGE_MODELS = ["gemini-3-pro-image", "gemini-3.1-flash-image", "gpt-image-2"];
const VIDEO_MODELS = ["veo-3.1-fast-generate-001", "happyhorse-1.0-t2v", "happyhorse-1.0-i2v", "gemini-omni-flash-preview"];

class AccioError extends Error {
  constructor(message, code = "ACCIO_ERROR", raw = null, status = 0) {
    super(message); this.name = "AccioError"; this.code = String(code); this.raw = raw; this.status = status;
  }
}

function base64url(buffer) { return Buffer.from(buffer).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
function randomHex(bytes) { return crypto.randomBytes(bytes).toString("hex"); }
function makeUtdid() { return `utd-${Date.now()}-${crypto.randomBytes(8).toString("hex")}`; }
function makePkce() { const verifier = base64url(crypto.randomBytes(48)); const challenge = base64url(crypto.createHash("sha256").update(verifier).digest()); return { verifier, challenge }; }
function makeTrace() { return { ttid: `ttid_${randomHex(16)}`, startupTraceId: `startup_${randomHex(16)}`, launcherTimestamp: Date.now() }; }

function buildLogin({ port = 4097, language = "zh", utdid, ttid, startupTraceId, launcherTimestamp, loginBase = LOGIN_BASE } = {}) {
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new AccioError("登录回调端口无效", "INVALID_PORT");
  const trace = makeTrace();
  const state = randomHex(32);
  const pkce = makePkce();
  const finalTtid = ttid || trace.ttid;
  const finalStartup = startupTraceId || trace.startupTraceId;
  const finalTs = launcherTimestamp || trace.launcherTimestamp;
  const device = utdid || makeUtdid();
  const redirectUri = `http://127.0.0.1:${port}/auth/callback?login_trace_id=${encodeURIComponent(finalTtid)}&startup_trace_id=${encodeURIComponent(finalStartup)}&launcher_timestamp=${finalTs}`;
  const url = new URL(loginBase);
  url.searchParams.set("return_url", redirectUri);
  url.searchParams.set("state", state);
  url.searchParams.set("code_challenge", pkce.challenge);
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set("client_id", CLIENT_ID);
  url.searchParams.set("utdid", device);
  url.searchParams.set("ttid", finalTtid);
  url.searchParams.set("language", language || "zh");
  return { loginUrl: url.toString(), state, codeVerifier: pkce.verifier, redirectUri, utdid: device, ttid: finalTtid, startupTraceId: finalStartup, launcherTimestamp: finalTs };
}

function headersFor(utdid) {
  return {
    "Content-Type": "application/json", Accept: "application/json",
    "x-app-version": APP_VERSION, "x-platform": process.platform === "win32" ? "pc-win" : "pc-linux",
    "x-os": process.platform === "win32" ? "win32" : process.platform,
    ...(utdid ? { "x-utdid": utdid } : {}),
  };
}

async function requestJson(url, { method = "POST", body, headers = {}, timeoutMs = 30000 } = {}) {
  let res;
  try { res = await fetch(url, { method, headers: headersFor(headers.utdid), ...(body === undefined ? {} : { body: JSON.stringify(body) }), signal: AbortSignal.timeout(timeoutMs) }); }
  catch (error) { throw new AccioError(`Accio 网络请求失败：${error.message || error}`, "NETWORK", null, 0); }
  const text = await res.text();
  let json = null; try { json = text ? JSON.parse(text) : null; } catch { /* non-json */ }
  if (!res.ok || (json && json.success === false)) {
    const code = json && (json.code || (json.error && json.error.code)) || `HTTP_${res.status}`;
    const message = json && (json.message || (json.error && (json.error.message || json.error))) || text.slice(0, 300) || `HTTP ${res.status}`;
    throw new AccioError(String(message), String(code), json, res.status);
  }
  if (!json) throw new AccioError(`Accio 返回非 JSON（HTTP ${res.status}）：${text.slice(0, 200)}`, "BAD_JSON", null, res.status);
  return json;
}

function normalizeToken(json) {
  const p = json && typeof json === "object" && json.data && typeof json.data === "object" ? json.data : json;
  if (!p || !p.accessToken) throw new AccioError("Accio token 响应缺少 accessToken", "BAD_TOKEN", json);
  const expires = Number(p.expiresAt || p.expires_at || 0);
  return {
    accessToken: String(p.accessToken), refreshToken: String(p.refreshToken || p.refresh_token || ""),
    expiresAt: expires > 0 ? (expires > 1e12 ? expires : expires * 1000) : 0,
    sgcookie: typeof p.sgcookie === "string" ? p.sgcookie : "",
  };
}

async function exchangeCode({ code, codeVerifier, redirectUri, utdid, gatewayBase = GATEWAY_BASE, headers = {} } = {}) {
  if (!code || !codeVerifier || !redirectUri) throw new AccioError("缺少 code/codeVerifier/redirectUri", "MISSING_CODE");
  const json = await requestJson(`${gatewayBase.replace(/\/+$/, "")}/api/oauth/token`, {
    body: { code, codeVerifier, clientId: CLIENT_ID, redirectUri }, headers: { ...headers, utdid },
  });
  return normalizeToken(json);
}

async function refreshToken({ accessToken, refreshToken, utdid, gatewayBase = GATEWAY_BASE } = {}) {
  if (!refreshToken) throw new AccioError("缺少 refreshToken", "MISSING_REFRESH_TOKEN");
  const json = await requestJson(`${gatewayBase.replace(/\/+$/, "")}/api/auth/refresh_token`, { body: { accessToken: accessToken || "", refreshToken }, headers: { utdid } });
  return normalizeToken(json);
}

async function fetchUserInfo({ accessToken, utdid, gatewayBase = GATEWAY_BASE } = {}) {
  if (!accessToken) throw new AccioError("缺少 accessToken", "MISSING_ACCESS_TOKEN");
  const json = await requestJson(`${gatewayBase.replace(/\/+$/, "")}/api/auth/userinfo`, { body: { accessToken }, headers: { utdid } });
  return json.data && typeof json.data === "object" ? json.data : json;
}

function imageBody({ accessToken, prompt, modelCode = DEFAULT_IMAGE_MODEL, aspectRatio, resolution, size, messageId, requestId, clientVersion = APP_VERSION, operation = "IMAGE_GENERATION", referenceImages, conversationId, agentId, sessionKey } = {}) {
  if (!accessToken) throw new AccioError("缺少 accessToken", "MISSING_ACCESS_TOKEN");
  if (!prompt || !String(prompt).trim()) throw new AccioError("prompt 不能为空", "MISSING_PROMPT");
  const body = { accessToken, operation, modelCode: modelCode || DEFAULT_IMAGE_MODEL, prompt: String(prompt).trim(), messageId: messageId || crypto.randomUUID(), requestId: requestId || crypto.randomUUID(), clientVersion };
  if (aspectRatio) body.aspectRatio = aspectRatio;
  if (resolution) body.resolution = resolution;
  if (size) body.size = size;
  if (referenceImages) body.referenceImages = referenceImages;
  if (conversationId) body.conversationId = conversationId;
  if (agentId) body.agentId = agentId;
  if (sessionKey) body.sessionKey = sessionKey;
  return body;
}

function parseSseResult(text) {
  const blocks = String(text || "").replace(/\r\n/g, "\n").split("\n\n");
  let lastData = [];
  for (const block of blocks) {
    let event = "message"; const data = [];
    for (const line of block.split("\n")) {
      if (!line || line.startsWith(":")) continue;
      const idx = line.indexOf(":");
      const field = idx < 0 ? line : line.slice(0, idx);
      const value = idx < 0 ? "" : line.slice(idx + 1).replace(/^ /, "");
      if (field === "event") event = value; else if (field === "data") data.push(value);
    }
    if (data.length) lastData = data;
    if (event === "result") {
      const raw = data.join("\n");
      try { return JSON.parse(raw); } catch { return { success: true, data: { base64: raw } }; }
    }
  }
  if (lastData.length) { try { return JSON.parse(lastData.join("\n")); } catch { /* fallthrough */ } }
  throw new AccioError("图片 SSE 未返回 result 事件", "SSE_NO_RESULT");
}

async function generateImage({ accessToken, prompt, modelCode, aspectRatio, resolution, size, utdid, gatewayBase = GATEWAY_BASE, timeoutMs = 330000 } = {}) {
  const body = imageBody({ accessToken, prompt, modelCode, aspectRatio, resolution, size });
  const url = `${gatewayBase.replace(/\/+$/, "")}/api/media/image/generate/stream`;
  let res;
  try { res = await fetch(url, { method: "POST", headers: { ...headersFor(utdid), Accept: "text/event-stream" }, body: JSON.stringify(body), signal: AbortSignal.timeout(timeoutMs) }); }
  catch (error) { throw new AccioError(`图片生成网络失败：${error.message || error}`, "NETWORK", null, 0); }
  const ct = String(res.headers.get("content-type") || "").toLowerCase();
  let text;
  try { text = await res.text(); }
  catch (error) { throw new AccioError("图片生成响应中断（连接被关闭）：" + (error.message || error), "STREAM_TERMINATED", null, res.status); }
  if (!res.ok || !ct.includes("text/event-stream")) {
    let json = null; try { json = JSON.parse(text); } catch { /* ignore */ }
    const code = json && (json.code || (json.error && json.error.code)) || `HTTP_${res.status}`;
    const message = json && (json.message || (json.error && (json.error.message || json.error))) || text.slice(0, 300) || `HTTP ${res.status}`;
    throw new AccioError(String(message), String(code), json || text, res.status);
  }
  const event = parseSseResult(text);
  const data = event && event.data && typeof event.data === "object" ? event.data : event;
  if (!data || (!data.url && !data.base64)) {
    const err = (event && (event.error || event.message)) || (data && (data.error || data.message)) || "图片响应缺少 url/base64";
    throw new AccioError(String(err), (event && event.code) || "IMAGE_NO_RESULT", event);
  }
  return { url: data.url || "", base64: data.base64 || "", mimeType: data.mimeType || "image/png", width: data.width, height: data.height, requestedModel: data.requestedModel || modelCode, actualModel: data.actualModel || data.requestedModel || modelCode, fallbackApplied: data.fallbackApplied === true, raw: event };
}

/** 说明：参考图上传（/api/image/cdn/upload）与本地图片编辑（/api/image/edit）属于 Accio Work 本地网关（默认 4097，Basic Auth），
 *  不是云端 phoenix-gw 接口；对应函数在 gui/lib/accio-gateway.js（uploadCdnImage / editImage）。这里只保留云端 SSE 图片编辑。 */
async function editImage({ accessToken, prompt, referenceImages, modelCode, aspectRatio, resolution, size, utdid, gatewayBase = GATEWAY_BASE, timeoutMs = 330000 } = {}) {
  if (!Array.isArray(referenceImages) || referenceImages.length === 0) throw new AccioError("图片编辑需要 referenceImages", "MISSING_REFERENCES");
  const body = imageBody({ accessToken, prompt, modelCode, aspectRatio, resolution, size, operation: "IMAGE_EDIT", referenceImages });
  const url = gatewayBase.replace(/\/+$/, "") + "/api/media/image/edit/stream";
  let lastError = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    let res;
    try { res = await fetch(url, { method: "POST", headers: { ...headersFor(utdid), Accept: "text/event-stream" }, body: JSON.stringify(body), signal: AbortSignal.timeout(timeoutMs) }); }
    catch (error) { lastError = new AccioError("图片编辑网络失败：" + (error.message || error), "NETWORK", null, 0); continue; }
    let text;
    try { text = await res.text(); }
    catch (error) { lastError = new AccioError("图片编辑响应中断（连接被关闭）：" + (error.message || error), "STREAM_TERMINATED", null, res.status); continue; }
    const ct = String(res.headers.get("content-type") || "").toLowerCase();
    if (!res.ok || !ct.includes("text/event-stream")) { throw new AccioError("图片编辑请求被拒绝（HTTP " + res.status + "）：" + text.slice(0, 300), "HTTP_" + res.status, text, res.status); }
    let event = null;
    try {
      event = parseSseResult(text); const data = event && event.data && typeof event.data === "object" ? event.data : event;
      if (!data || (!data.url && !data.base64)) throw new AccioError("图片编辑响应缺少 url/base64", "IMAGE_NO_RESULT", event);
      return { url: data.url || "", base64: data.base64 || "", mimeType: data.mimeType || "image/png", width: data.width, height: data.height, actualModel: data.actualModel || modelCode || "", raw: event };
    } catch (error) { if (error instanceof AccioError) throw error; lastError = new AccioError("图片编辑响应解析失败：" + (error.message || error), "BAD_RESPONSE", event); }
  }
  throw lastError || new AccioError("图片编辑失败", "EDIT_FAILED");
}

function videoBody({ accessToken, modelCode, mode = "t2v", prompt, imageUrl, imageUrls, references, referenceImages, duration, resolution, ratio, outputName, seed, watermark } = {}) {
  if (!accessToken) throw new AccioError("缺少 accessToken", "MISSING_ACCESS_TOKEN");
  const body = { accessToken, mode: mode || "t2v" };
  if (modelCode) body.model_code = modelCode;
  if (prompt) body.prompt = String(prompt);
  if (imageUrl) body.image_url = imageUrl;
  if (Array.isArray(imageUrls) && imageUrls.length) body.image_urls = imageUrls;
  if (Array.isArray(references) && references.length) body.references = references;
  if (Array.isArray(referenceImages) && referenceImages.length) body.reference_images = referenceImages;
  if (duration !== undefined) body.duration = Number(duration);
  if (resolution) body.resolution = resolution;
  if (ratio) body.ratio = ratio;
  if (outputName) body.output_name = outputName;
  if (seed !== undefined) body.seed = Number(seed);
  if (watermark !== undefined) body.watermark = Boolean(watermark);
  return body;
}

async function generateVideo({ accessToken, modelCode, mode, prompt, imageUrl, imageUrls, references, referenceImages, duration, resolution, ratio, outputName, seed, watermark, utdid, gatewayBase = GATEWAY_BASE, timeoutMs = 60000 } = {}) {
  const json = await requestJson(`${gatewayBase.replace(/\/+$/, "")}/api/video/generate`, { body: videoBody({ accessToken, modelCode, mode, prompt, imageUrl, imageUrls, references, referenceImages, duration, resolution, ratio, outputName, seed, watermark }), headers: { utdid }, timeoutMs });
  const data = json.data && typeof json.data === "object" ? json.data : json;
  return { taskId: String(data.taskId || data.task_id || ""), raw: data };
}

async function queryVideo({ accessToken, taskId, utdid, gatewayBase = GATEWAY_BASE } = {}) {
  if (!taskId) throw new AccioError("缺少 taskId", "MISSING_TASK_ID");
  const json = await requestJson(`${gatewayBase.replace(/\/+$/, "")}/api/video/query`, { body: { accessToken, taskId }, headers: { utdid } });
  return json.data && typeof json.data === "object" ? json.data : json;
}
async function videoModels({ accessToken, utdid, gatewayBase = GATEWAY_BASE } = {}) {
  const json = await requestJson(`${gatewayBase.replace(/\/+$/, "")}/api/video/models`, { body: { accessToken }, headers: { utdid } });
  return json.data || json;
}
async function mediaCatalog({ accessToken, utdid, gatewayBase = GATEWAY_BASE, mediaTypeList = ["image", "video"], supportAuto = true } = {}) {
  const json = await requestJson(`${gatewayBase.replace(/\/+$/, "")}/api/media/catalog`, { body: { accessToken, mediaTypeList, supportAuto }, headers: { utdid } });
  return json.data || json;
}
async function logout({ accessToken, utdid, gatewayBase = GATEWAY_BASE } = {}) {
  try { await requestJson(`${gatewayBase.replace(/\/+$/, "")}/api/auth/logout`, { body: { accessToken }, headers: { utdid } }); return { ok: true }; } catch (error) { return { ok: false, error: String(error.message || error) }; }
}

module.exports = {
  AccioError, LOGIN_BASE, GATEWAY_BASE, CLIENT_ID, APP_VERSION, DEFAULT_IMAGE_MODEL, IMAGE_MODELS, VIDEO_MODELS,
  makeUtdid, makePkce, makeTrace, buildLogin, exchangeCode, refreshToken, fetchUserInfo, imageBody, videoBody,
  parseSseResult, generateImage, editImage, generateVideo, queryVideo, videoModels, mediaCatalog, logout, normalizeToken,
};
