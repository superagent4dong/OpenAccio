/** 消息渠道（Telegram / Discord / 飞书 / 钉钉 / 企业微信）——纯 Node / CommonJS。
 * 只做 HTTP 发送与请求构造；密钥字段由主进程加密存储后再传入这里。
 */
"use strict";
const crypto = require("node:crypto");
const KINDS = ["telegram", "discord", "feishu", "dingtalk", "wecom"];
const KIND_LABELS = { telegram: "Telegram", discord: "Discord", feishu: "飞书", dingtalk: "钉钉", wecom: "企业微信" };
function need(value, label) { if (!value || String(value).trim() === "") throw new Error("缺少 " + label); return String(value).trim(); }
function tinyUrl(s) { return s.replace(/\/+$/, ""); }
function signDingTalk(secret, timestamp) { const stringToSign = timestamp + "\n" + secret; return crypto.createHmac("sha256", secret).update(stringToSign).digest("base64"); }
function signFeishu(secret, timestamp) { const stringToSign = timestamp + "\n" + secret; return crypto.createHmac("sha256", stringToSign).update("").digest("base64"); }
function buildRequest(channel, text, now = Date.now()) {
  const kind = String(channel.kind || ""); const c = channel.config || {}; const content = String(text == null ? "" : text);
  if (content.trim() === "") throw new Error("消息内容不能为空");
  if (kind === "telegram") {
    const token = need(c.token, "Telegram Bot Token"); const chatId = need(c.chatId, "Telegram chat_id");
    return { url: "https://api.telegram.org/bot" + token + "/sendMessage", method: "POST", headers: { "Content-Type": "application/json" }, body: { chat_id: chatId, text: content, disable_web_page_preview: true } };
  }
  if (kind === "discord") {
    if (c.webhookUrl) return { url: tinyUrl(String(c.webhookUrl)), method: "POST", headers: { "Content-Type": "application/json" }, body: { content } };
    const token = need(c.botToken, "Discord Bot Token"); const channelId = need(c.channelId, "Discord channelId");
    return { url: "https://discord.com/api/v10/channels/" + encodeURIComponent(channelId) + "/messages", method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bot " + token }, body: { content } };
  }
  if (kind === "feishu") {
    const url = need(c.webhookUrl, "飞书 webhook"); const body = { msg_type: "text", content: { text: content } };
    if (c.secret) { const ts = String(Math.floor(now / 1000)); body.timestamp = ts; body.sign = signFeishu(String(c.secret), ts); }
    return { url, method: "POST", headers: { "Content-Type": "application/json" }, body };
  }
  if (kind === "dingtalk") {
    let url = need(c.webhookUrl, "钉钉 webhook"); const body = { msgtype: "text", text: { content } };
    if (c.secret) { const ts = String(now); const sign = signDingTalk(String(c.secret), ts); url += (url.includes("?") ? "&" : "?") + "timestamp=" + encodeURIComponent(ts) + "&sign=" + encodeURIComponent(sign); }
    return { url, method: "POST", headers: { "Content-Type": "application/json" }, body };
  }
  if (kind === "wecom") { const url = need(c.webhookUrl, "企业微信 webhook"); return { url, method: "POST", headers: { "Content-Type": "application/json" }, body: { msgtype: "text", text: { content } } }; }
  throw new Error("未知渠道类型：" + kind);
}
function checkPlatformResult(kind, json) {
  if (!json || typeof json !== "object") return;
  if (kind === "telegram" && json.ok === false) throw new Error("Telegram 发送失败：" + (json.description || "unknown"));
  if (kind === "feishu" && json.code !== undefined && Number(json.code) !== 0) throw new Error("飞书发送失败：" + (json.msg || json.code));
  if ((kind === "dingtalk" || kind === "wecom") && json.errcode !== undefined && Number(json.errcode) !== 0) throw new Error((KIND_LABELS[kind] || kind) + " 发送失败：" + (json.errmsg || json.errcode));
  if (kind === "discord" && json.code !== undefined && Number(json.code) >= 400) throw new Error("Discord 发送失败：" + (json.message || json.code));
}
async function sendChannel(channel, text, { fetchImpl = fetch, timeoutMs = 15000, now } = {}) {
  const req = buildRequest(channel, text, now);
  let res;
  try { res = await fetchImpl(req.url, { method: req.method, headers: req.headers, body: JSON.stringify(req.body), signal: AbortSignal.timeout(timeoutMs) }); }
  catch (error) { throw new Error("渠道网络请求失败：" + (error.message || error)); }
  const raw = await res.text(); let json = null; try { json = raw ? JSON.parse(raw) : null; } catch { /* non-json */ }
  if (!res.ok) throw new Error("渠道 HTTP " + res.status + "：" + ((json && (json.message || json.description || json.msg)) || raw.slice(0, 200) || "HTTP " + res.status));
  checkPlatformResult(channel.kind, json);
  return { ok: true, status: res.status, response: json || raw.slice(0, 300) };
}
async function testChannel(channel, options = {}) { return sendChannel(channel, "OpenAccio 渠道测试消息：配置成功。", options); }
module.exports = { KINDS, KIND_LABELS, buildRequest, sendChannel, testChannel, signDingTalk, signFeishu };
