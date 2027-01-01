import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { summarizeSession } = require("../gui/lib/sessions.js");
const team = require("../gui/lib/team.js");
const session = {
  id: "s1", title: "咖啡杯 Listing 优化", updatedAt: "2027-01-01T08:00:00Z",
  messages: [
    { role: "user", content: "帮我优化咖啡杯的标题和关键词" },
    { role: "assistant", content: "标题建议：Stainless Steel Travel Mug 500ml", tools: [] },
    { role: "tool", content: "忽略工具内容" },
    { role: "user", content: "价格用 USD 4.5" },
    { role: "assistant", content: [{ type: "text", text: "已生成三点卖点，未发布" }], status: "done" },
  ],
};
const summary = summarizeSession(session);
assert.equal(summary.title, "咖啡杯 Listing 优化");
assert.equal(summary.messageCount, 5);
assert.equal(summary.userPoints.length, 2);
assert.equal(summary.assistantPoints.length, 2);
assert.ok(summary.text.includes("【会话归档】咖啡杯 Listing 优化"));
assert.ok(summary.text.includes("用户关注："));
assert.ok(summary.text.includes("关键结论："));
assert.ok(summary.text.includes("Stainless Steel Travel Mug"));
assert.ok(!summary.text.includes("忽略工具内容"));
assert.ok(summary.tags.includes("会话归档"));
const empty = summarizeSession({ id: "s2", title: "", messages: [] });
assert.equal(empty.title, "未命名会话");
assert.ok(empty.text.includes("无可提取文本"));
const ws = fs.mkdtempSync(path.join(os.tmpdir(), "openaccio-session-"));
const saved = team.saveMemory(ws, { tags: summary.tags, text: summary.text });
assert.ok(fs.existsSync(saved.file));
const memories = team.listMemory(ws);
assert.equal(memories.length, 1);
assert.ok(memories[0].text.includes("咖啡杯 Listing 优化"));
assert.ok(memories[0].tags.includes("会话归档"));
const found = team.searchMemory(ws, "咖啡杯", 5);
assert.ok(found.length >= 1);
console.log("session archive tests passed");
