import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const accio = require("../lib/accio-work.cjs");
const gateway = require("../gui/lib/accio-gateway.js");
const media = require("../gui/lib/media.js");

// ---------- PKCE 与登录 URL ----------
{
  const login = accio.buildLogin({ port: 4097, language: "zh", utdid: "utd-test-123" });
  const url = new URL(login.loginUrl);
  assert.equal(url.origin + url.pathname, "https://www.accio.com/login");
  assert.equal(url.searchParams.get("client_id"), "accio-work");
  assert.equal(url.searchParams.get("code_challenge_method"), "S256");
  assert.equal(url.searchParams.get("utdid"), "utd-test-123");
  assert.equal(url.searchParams.get("language"), "zh");
  const ret = new URL(url.searchParams.get("return_url"));
  assert.equal(ret.hostname, "127.0.0.1");
  assert.equal(ret.port, "4097");
  assert.equal(ret.pathname, "/auth/callback");
  assert.ok(ret.searchParams.get("login_trace_id").startsWith("ttid_"));
  assert.ok(ret.searchParams.get("startup_trace_id").startsWith("startup_"));
  assert.ok(ret.searchParams.get("launcher_timestamp"));
  const expected = crypto.createHash("sha256").update(login.codeVerifier).digest("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  assert.equal(url.searchParams.get("code_challenge"), expected);
  assert.equal(url.searchParams.get("state"), login.state);
  assert.equal(login.redirectUri, url.searchParams.get("return_url"));
  assert.ok(login.codeVerifier.length >= 43);
  assert.throws(() => accio.buildLogin({ port: 0 }), /端口/);
  const a = accio.buildLogin({ port: 4098 }); assert.notEqual(a.state, login.state);
}

// ---------- 请求体与 SSE ----------
{
  const body = accio.imageBody({ accessToken: "t", prompt: "  a mug  ", modelCode: "gpt-image-2", aspectRatio: "1:1", resolution: "2K" });
  assert.equal(body.operation, "IMAGE_GENERATION");
  assert.equal(body.modelCode, "gpt-image-2");
  assert.equal(body.prompt, "a mug");
  assert.equal(body.aspectRatio, "1:1");
  assert.equal(body.resolution, "2K");
  assert.ok(body.requestId && body.messageId);
  assert.throws(() => accio.imageBody({ accessToken: "t", prompt: "  " }), /prompt/);
  const vb = accio.videoBody({ accessToken: "t", modelCode: "veo-3.1-fast-generate-001", mode: "i2v", prompt: "p", imageUrl: "https://x/1.png", duration: 8, ratio: "16:9", resolution: "720P", watermark: false });
  assert.equal(vb.model_code, "veo-3.1-fast-generate-001");
  assert.equal(vb.mode, "i2v");
  assert.equal(vb.image_url, "https://x/1.png");
  assert.equal(vb.duration, 8);
  assert.equal(vb.ratio, "16:9");
  assert.equal(vb.watermark, false);
  const sse = "event: delta\ndata: {\"text\":\"x\"}\n\nevent: result\ndata: {\"data\":{\"url\":\"https://cdn.example/a.png\"}}\n\n";
  const parsed = accio.parseSseResult(sse);
  assert.equal(parsed.data.url, "https://cdn.example/a.png");
  const errFrame = accio.parseSseResult("event: error\ndata: {\"message\":\"boom\"}\n\n");
  assert.equal(errFrame.message, "boom");
  assert.throws(() => accio.parseSseResult(""), /SSE/);
}

// ---------- mock HTTP: OAuth / 媒体 ----------
const calls = [];
let failNext = "";
const server = http.createServer(async (req, res) => {
  let raw = ""; for await (const chunk of req) raw += chunk;
  const body = raw ? JSON.parse(raw) : null; calls.push({ url: req.url, method: req.method, body, headers: req.headers });
  const send = (code, obj, ct = "application/json") => { res.writeHead(code, { "Content-Type": ct }); res.end(typeof obj === "string" ? obj : JSON.stringify(obj)); };
  if (failNext === req.url) { failNext = ""; send(200, { success: false, code: "90001", message: "invalid_code", data: null }); return; }
  if (req.url === "/api/oauth/token") { send(200, { success: true, data: { accessToken: "AT-1", refreshToken: "RT-1", expiresAt: 1900000000, sgcookie: "c=1" } }); return; }
  if (req.url === "/api/auth/refresh_token") { send(200, { success: true, data: { accessToken: "AT-2", refreshToken: "RT-2", expiresAt: 1900000000123 } }); return; }
  if (req.url === "/api/auth/userinfo") { send(200, { success: true, data: { id: "u1", name: "Demo" } }); return; }
  if (req.url === "/api/media/image/generate/stream") { send(200, "event: result\ndata: {\"data\":{\"url\":\"https://cdn.example/gen.png\",\"mimeType\":\"image/png\",\"actualModel\":\"gemini-3-pro-image\"}}\n\n", "text/event-stream"); return; }
  if (req.url === "/api/image/cdn/upload") { send(200, { success: true, data: { url: "https://cdn.example/ref.png" } }); return; }
  if (req.url === "/api/media/image/edit/stream") { send(200, "event: result\ndata: {\"data\":{\"url\":\"https://cdn.example/edit.png\",\"mimeType\":\"image/png\",\"actualModel\":\"gemini-3-pro-image\"}}\n\n", "text/event-stream"); return; }
  if (req.url === "/api/video/generate") { send(200, { success: true, data: { taskId: "task-1" } }); return; }
  if (req.url === "/api/video/query") { send(200, { success: true, data: { status: "SUCCEEDED", videoUrl: "https://cdn.example/v.mp4" } }); return; }
  if (req.url === "/api/video/models") { send(200, { success: true, data: [{ provider: "google-veo", modelId: "veo-3.1-fast-generate-001" }] }); return; }
  send(404, { success: false, code: "404", message: "not found" });
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = "http://127.0.0.1:" + server.address().port;
{
  const token = await accio.exchangeCode({ code: "CODE1", codeVerifier: "VERIFIER1", redirectUri: "http://127.0.0.1:4097/auth/callback", utdid: "utd-1", gatewayBase: base });
  assert.equal(token.accessToken, "AT-1");
  assert.equal(token.refreshToken, "RT-1");
  assert.equal(token.expiresAt, 1900000000000);
  assert.equal(token.sgcookie, "c=1");
  const exchange = calls.find((c) => c.url === "/api/oauth/token");
  assert.deepEqual(exchange.body, { code: "CODE1", codeVerifier: "VERIFIER1", clientId: "accio-work", redirectUri: "http://127.0.0.1:4097/auth/callback" });
  assert.equal(exchange.headers["x-utdid"], "utd-1");
  const refreshed = await accio.refreshToken({ accessToken: "AT-1", refreshToken: "RT-1", utdid: "utd-1", gatewayBase: base });
  assert.equal(refreshed.accessToken, "AT-2");
  assert.equal(refreshed.expiresAt, 1900000000123);
  const user = await accio.fetchUserInfo({ accessToken: "AT-1", utdid: "utd-1", gatewayBase: base });
  assert.equal(user.name, "Demo");
  const img = await accio.generateImage({ accessToken: "AT-1", prompt: "mug", modelCode: "gemini-3-pro-image", aspectRatio: "1:1", resolution: "2K", utdid: "utd-1", gatewayBase: base });
  assert.equal(img.url, "https://cdn.example/gen.png");
  assert.equal(img.actualModel, "gemini-3-pro-image");
  const imgCall = calls.find((c) => c.url === "/api/media/image/generate/stream");
  const edited = await accio.editImage({ accessToken: "AT-1", prompt: "make it blue", referenceImages: [{ url: "https://cdn.example/ref.png" }], modelCode: "gemini-3-pro-image", aspectRatio: "1:1", utdid: "utd-1", gatewayBase: base });
  assert.equal(edited.url, "https://cdn.example/edit.png");
  const editCall = calls.find((c) => c.url === "/api/media/image/edit/stream");
  assert.equal(editCall.body.operation, "IMAGE_EDIT");
  assert.deepEqual(editCall.body.referenceImages, [{ url: "https://cdn.example/ref.png" }]);
  assert.equal(editCall.body.prompt, "make it blue");
  assert.equal(imgCall.headers["content-type"].includes("json"), true);
  assert.equal(imgCall.headers["accept"], "text/event-stream");
  const vid = await accio.generateVideo({ accessToken: "AT-1", modelCode: "veo-3.1-fast-generate-001", prompt: "p", duration: 8, utdid: "utd-1", gatewayBase: base });
  assert.equal(vid.taskId, "task-1");
  const q = await accio.queryVideo({ accessToken: "AT-1", taskId: "task-1", utdid: "utd-1", gatewayBase: base });
  assert.equal(q.status, "SUCCEEDED");
  assert.equal(q.videoUrl, "https://cdn.example/v.mp4");
  const models = await accio.videoModels({ accessToken: "AT-1", utdid: "utd-1", gatewayBase: base });
  assert.equal(models[0].provider, "google-veo");
  failNext = "/api/oauth/token";
  await assert.rejects(accio.exchangeCode({ code: "bad", codeVerifier: "v", redirectUri: "http://127.0.0.1:4097/auth/callback", gatewayBase: base }), (error) => error.code === "90001" && /invalid_code/.test(error.message));
  await assert.rejects(accio.generateImage({ accessToken: "AT-1", prompt: "p", gatewayBase: base.replace("127.0.0.1", "127.0.0.2") }), /网络/);
  assert.equal(accio.normalizeToken({ data: { accessToken: "x", expiresAt: 0 } }).expiresAt, 0);
}

// ---------- 本地 Accio Work 网关 ----------
{
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "openaccio-gw-"));
  const dir = path.join(home, "accounts", "acct1", ".accio", "runtime");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "gateway-cli.json"), JSON.stringify({ url: "http://127.0.0.1:65530", username: "phoenix", password: "pw", createdAt: "2026-01-01T00:00:00Z" }));
  fs.writeFileSync(path.join(home, "accounts", "acct1", "connected-accounts.json"), JSON.stringify({ alibaba: { accounts: [{ label: "Demo Store", metadata: { connector_id: "c1" } }] } }));
  const found = gateway.findGateway({ home, env: {} });
  assert.equal(found.password, "pw");
  assert.equal(found.accountName, "acct1");
  const gwEdit = { body: null };
  const st = gateway.status({ home, env: {} });
  assert.equal(st.available, true);
  assert.deepEqual(st.alibabaAccounts, ["Demo Store"]);
  const gwServer = http.createServer(async (req, res) => {
    let raw = ""; for await (const chunk of req) raw += chunk;
    const auth = req.headers.authorization || "";
    if (auth !== "Basic " + Buffer.from("phoenix:pw").toString("base64")) { res.writeHead(401, { "Content-Type": "application/json" }); res.end(JSON.stringify({ message: "unauthorized" })); return; }
    res.writeHead(200, { "Content-Type": "application/json" });
    if (req.url === "/mcp/proxy/tools") { res.end(JSON.stringify({ tools: [{ name: "alibaba_product_list", description: "list products", inputSchema: { type: "object" } }], status: { ok: true } })); return; }
    if (req.url === "/mcp/proxy") { const b = raw ? JSON.parse(raw) : {}; res.end(JSON.stringify({ content: [{ type: "text", text: JSON.stringify({ ok: true, echo: b.name, args: b.arguments }) }] })); return; }
    if (req.url === "/api/image/cdn/upload") { const b = raw ? JSON.parse(raw) : {}; assert.ok(String(b.data_uri || "").startsWith("data:image/png;base64,")); res.end(JSON.stringify({ url: "https://cdn.example/ref-gw.png" })); return; }
    if (req.url === "/api/image/edit") { const b = raw ? JSON.parse(raw) : {}; gwEdit.body = b; res.end(JSON.stringify({ success: true, image: "https://cdn.example/edit-local.png" })); return; }
    res.end(JSON.stringify({}));
  });
  await new Promise((r) => gwServer.listen(0, "127.0.0.1", r));
  const info = { ...found, url: "http://127.0.0.1:" + gwServer.address().port };
  const tools = await gateway.listTools(info);
  assert.equal(tools.tools.length, 1);
  assert.equal(tools.tools[0].name, "alibaba_product_list");
  const result = await gateway.callTool(info, { name: "alibaba_product_list", arguments: { page: 1 } });
  assert.equal(result.ok, true);
  assert.equal(result.echo, "alibaba_product_list");
  assert.deepEqual(result.args, { page: 1 });
  await assert.rejects(gateway.callTool(info, {}), /缺少工具名/);
  await assert.rejects(gateway.listTools({ ...info, password: "wrong" }), /HTTP 401/);
  const gwUp = await gateway.uploadCdnImage(info, "data:image/png;base64,AAAA");
  assert.equal(gwUp.url, "https://cdn.example/ref-gw.png");
  const gwEd = await gateway.editImage(info, { prompt: "make it blue", referenceImageUrl: gwUp.url, aspectRatio: "1:1" });
  assert.equal(gwEd.url, "https://cdn.example/edit-local.png");
  assert.deepEqual(gwEdit.body.reference_images, ["https://cdn.example/ref-gw.png"]);
  assert.equal(gwEdit.body.prompt, "make it blue");
  assert.equal(gwEdit.body.aspect_ratio, "1:1");
  await assert.rejects(gateway.uploadCdnImage(info, "not-a-data-uri"), /data:image/);
  assert.equal(gateway.findGateway({ home: path.join(home, "missing"), env: {} }), null);
  gwServer.close();
}

// ---------- 模板与素材存储 ----------
await (async () => {
  const ws = fs.mkdtempSync(path.join(os.tmpdir(), "openaccio-media-"));
  assert.equal(media.loadTemplates(ws).length, media.DEFAULT_TEMPLATES.length);
  const saved = media.saveTemplates(ws, [{ id: "t1", name: "T1", kind: "image", prompt: "p" }]);
  assert.equal(saved.length, 1);
  assert.equal(media.loadTemplates(ws)[0].id, "t1");
  const asset = await media.saveAsset(ws, { base64: "data:image/png;base64," + Buffer.from("fakepng").toString("base64"), mimeType: "image/png", fileName: "hero", kind: "image" });
  assert.equal(asset.name, "hero.png");
  assert.equal(asset.kind, "image");
  const assets = media.listAssets(ws);
  assert.equal(assets.length, 1);
  assert.equal(assets[0].name, "hero.png");
  assert.equal(media.fillPrompt({ prompt: "a {product} in {scene}" }, { product: "mug", scene: "kitchen" }), "a mug in kitchen");
  assert.equal(media.extensionFor("image/jpeg"), ".jpg");
  assert.equal(media.extensionFor("video/mp4"), ".mp4");
  await assert.rejects(media.saveAsset(ws, {}), /缺少图片/);
})();

server.close();
console.log("accio tests passed");
