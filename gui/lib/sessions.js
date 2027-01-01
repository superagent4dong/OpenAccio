/**
 * 会话归档摘要：删除会话前，把对话重点提取成 Markdown 文本，写入长期记忆文件（.openaccio/memory/MEMORY.md）。
 * 纯函数，不依赖 Electron。
 */
"use strict";
function clip(text, max) {
  const s = String(text == null ? "" : text).replace(/\s+/g, " ").trim();
  if (s.length <= max) return s;
  return s.slice(0, Math.max(0, max - 1)) + "…";
}
function extractText(message) {
  if (!message) return "";
  if (typeof message.content === "string") return message.content;
  if (Array.isArray(message.content)) return message.content.map((p) => (typeof p === "string" ? p : (p && (p.text || p.content)) || "")).join(" ");
  if (typeof message.text === "string") return message.text;
  return "";
}
function summarizeSession(session, options = {}) {
  const maxUser = Number(options.maxUser) > 0 ? Number(options.maxUser) : 8;
  const maxAssistant = Number(options.maxAssistant) > 0 ? Number(options.maxAssistant) : 6;
  const maxText = Number(options.maxText) > 0 ? Number(options.maxText) : 200;
  const title = String((session && session.title) || "未命名会话").trim() || "未命名会话";
  const messages = Array.isArray(session && session.messages) ? session.messages : [];
  const userPoints = []; const assistantPoints = [];
  for (const message of messages) {
    const role = message && message.role;
    if (role !== "user" && role !== "assistant") continue;
    const text = clip(extractText(message), maxText);
    if (!text) continue;
    if (role === "user") userPoints.push(text); else assistantPoints.push(text);
  }
  const uniq = (list) => Array.from(new Set(list));
  const users = uniq(userPoints).slice(-maxUser);
  const assistants = uniq(assistantPoints).slice(-maxAssistant);
  const lines = ["【会话归档】" + title, "会话时间：" + String((session && (session.updatedAt || session.createdAt)) || "") + "；消息数：" + messages.length];
  if (users.length) { lines.push("用户关注："); for (const t of users) lines.push("- " + t); }
  if (assistants.length) { lines.push("关键结论："); for (const t of assistants) lines.push("- " + t); }
  if (!users.length && !assistants.length) lines.push("（会话无可提取文本）");
  return { title, messageCount: messages.length, userPoints: users, assistantPoints: assistants, text: lines.join("\n"), tags: ["会话归档", "已删除会话"] };
}
module.exports = { summarizeSession, extractText, clip };
