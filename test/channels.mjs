import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const channels = require("../gui/lib/channels.js");
const { planGoal } = require("../gui/lib/team-run.js");
const calls = [];
const fakeFetch = async (url, init) => { calls.push({ url, init, body: init && init.body ? JSON.parse(init.body) : null }); return new Response(JSON.stringify({ ok: true, code: 0, errcode: 0, id: "1" }), { status: 200, headers: { "Content-Type": "application/json" } }); };
const now = 1700000000000;
{ const r = channels.buildRequest({ kind: "telegram", config: { token: "tg-token", chatId: "123" } }, "hello"); assert.ok(r.url.includes("/bottg-token/sendMessage")); assert.equal(r.body.chat_id, "123"); assert.equal(r.body.text, "hello"); }
{ const r = channels.buildRequest({ kind: "discord", config: { webhookUrl: "https://discord.com/api/webhooks/1/abc" } }, "hi"); assert.ok(r.url.endsWith("/api/webhooks/1/abc")); assert.equal(r.body.content, "hi"); }
{ const r = channels.buildRequest({ kind: "discord", config: { botToken: "disc-bot", channelId: "99" } }, "hi"); assert.equal(r.url, "https://discord.com/api/v10/channels/99/messages"); assert.equal(r.headers.Authorization, "Bot disc-bot"); }
{ const r = channels.buildRequest({ kind: "feishu", config: { webhookUrl: "https://open.feishu.cn/open-apis/bot/v2/hook/x", secret: "s" } }, "hi", now); assert.equal(r.body.msg_type, "text"); assert.equal(r.body.content.text, "hi"); assert.equal(r.body.timestamp, String(Math.floor(now / 1000))); assert.ok(r.body.sign); }
{ const r = channels.buildRequest({ kind: "dingtalk", config: { webhookUrl: "https://oapi.dingtalk.com/robot/send?access_token=x", secret: "sec" } }, "hi", now); assert.ok(r.url.includes("timestamp=" + now)); assert.ok(r.url.includes("sign=")); assert.equal(r.body.msgtype, "text"); assert.equal(r.body.text.content, "hi"); }
{ const r = channels.buildRequest({ kind: "wecom", config: { webhookUrl: "https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=x" } }, "hi"); assert.equal(r.body.msgtype, "text"); assert.equal(r.body.text.content, "hi"); }
{ const r = await channels.sendChannel({ kind: "telegram", config: { token: "t", chatId: "1" } }, "ok", { fetchImpl: fakeFetch }); assert.equal(r.ok, true); assert.equal(calls[0].body.text, "ok"); }
{ await assert.rejects(() => channels.sendChannel({ kind: "telegram", config: { token: "t" } }, "x", { fetchImpl: fakeFetch }), /chat_id/); }
{ await assert.rejects(() => channels.sendChannel({ kind: "dingtalk", config: { webhookUrl: "https://x" } }, "x", { fetchImpl: async () => new Response(JSON.stringify({ errcode: 310000, errmsg: "keywords not in content" }), { status: 200 }) }), /发送失败/); }
{ const plan = planGoal("帮我优化咖啡杯的标题和主图", [{ id: "lead" }, { id: "content" }, { id: "design" }, { id: "ops" }]); const ids = plan.map((t) => t.assignee); assert.ok(ids.includes("content")); assert.ok(ids.includes("design")); assert.ok(ids.includes("lead")); assert.ok(plan.some((t) => t.summary)); }
{ const plan = planGoal("查订单和库存", [{ id: "lead" }, { id: "ops" }]); assert.equal(plan[0].assignee, "ops"); }
{ const plan = planGoal("随便聊聊", [{ id: "lead" }]); assert.equal(plan.length, 1); assert.equal(plan[0].assignee, "lead"); assert.throws(() => planGoal(" "), /不能为空/); }
console.log("channel and team-plan tests passed");
