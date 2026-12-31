"use strict";
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const core = require("./core.js");

function dataDir(workspace) { return path.join(workspace, ".openaccio"); }
function draftsFile(workspace) { return path.join(dataDir(workspace), "drafts.json"); }
function queueFile(workspace) { return path.join(dataDir(workspace), "publish-queue.json"); }
function snapshotFile(workspace) { return path.join(dataDir(workspace), "alibaba-snapshot.json"); }

function uid(prefix) { return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`; }
function nowIso() { return new Date().toISOString(); }

function loadDrafts(workspace) {
  const data = core.readJson(draftsFile(workspace), { drafts: [] });
  return Array.isArray(data.drafts) ? data.drafts : [];
}
function saveDraft(workspace, input) {
  const drafts = loadDrafts(workspace);
  let draft = input.id ? drafts.find((d) => d.id === input.id) : null;
  if (!draft) {
    draft = { id: uid("draft"), createdAt: nowIso(), productId: "", status: "local", lastError: "", source: "ui" };
    drafts.unshift(draft);
  }
  for (const key of ["title", "catId", "language", "publishType", "version", "xml", "productId", "status", "lastError", "source"]) {
    if (typeof input[key] === "string") draft[key] = input[key];
  }
  if (typeof input.title !== "string") draft.title = draft.title || `类目 ${draft.catId || "?"}`;
  draft.updatedAt = nowIso();
  core.writeJson(draftsFile(workspace), { drafts });
  return draft;
}
function deleteDraft(workspace, id) {
  const drafts = loadDrafts(workspace).filter((d) => d.id !== id);
  core.writeJson(draftsFile(workspace), { drafts });
  return { ok: true };
}
function patchDraft(workspace, id, patch) {
  const drafts = loadDrafts(workspace);
  const draft = drafts.find((d) => d.id === id);
  if (!draft) throw new Error(`草稿不存在：${id}`);
  Object.assign(draft, patch, { updatedAt: nowIso() });
  core.writeJson(draftsFile(workspace), { drafts });
  return draft;
}

function loadQueue(workspace) {
  const data = core.readJson(queueFile(workspace), { items: [] });
  return Array.isArray(data.items) ? data.items.map(normalizeQueueItem) : [];
}
function saveQueue(workspace, items) { core.writeJson(queueFile(workspace), { items }); return items; }
function normalizeQueueItem(item) {
  return {
    retryCount: 0, maxRetries: 3, failureKind: "", userMessage: "", nextRetryAt: "", history: [],
    ...item,
  };
}
function enqueue(workspace, { draftId, action = "draft" }) {
  const items = loadQueue(workspace);
  const item = { id: uid("q"), draftId, action, status: "pending", attempts: 0, retryCount: 0, maxRetries: 3, failureKind: "", userMessage: "", nextRetryAt: "", productId: "", error: "", history: [], createdAt: nowIso(), updatedAt: nowIso() };
  items.push(item);
  saveQueue(workspace, items);
  return item;
}
function updateQueueItem(workspace, id, patch) {
  const items = loadQueue(workspace);
  const item = items.find((x) => x.id === id);
  if (!item) throw new Error(`队列项不存在：${id}`);
  Object.assign(item, patch, { updatedAt: nowIso() });
  saveQueue(workspace, items);
  return item;
}

const FAILURE_MESSAGES = {
  auth: "授权已失效，请在连接器页重新连接阿里国际站",
  permission: "应用缺少该接口权限，请在开放平台申请权限后重试",
  validation: "提交内容不符合接口要求，请检查必填字段与参数",
  network: "网络或阿里接口超时，可稍后重试",
  rate_limit: "请求过于频繁，已限流，请稍后重试",
  unknown: "提交失败，请展开错误详情或稍后重试",
};
const FAILURE_LABELS = { auth: "授权", permission: "权限", validation: "参数/校验", network: "网络", rate_limit: "限流", unknown: "未知" };
function classifyError(error) {
  const text = String((error && (error.code || error.message)) || error || "");
  if (/InvalidAccessToken|InvalidRefreshToken|access_token|unauthorized|not login|session expired|授权已失效|未授权|\b401\b/i.test(text)) return "auth";
  if (/permission|forbidden|no permission|未开通|无权限|\b403\b/i.test(text)) return "permission";
  if (/rate.?limit|too many requests|\b429\b|限流|频繁/i.test(text)) return "rate_limit";
  if (/timeout|ETIMEDOUT|ECONN|ENOTFOUND|EAI_AGAIN|fetch failed|network|socket|HTTP 5\d\d/i.test(text)) return "network";
  if (/MissingParameter|InvalidParameter|InvalidCode|InvalidApiPath|isv\.402|invalid|缺少发布确认|缺少更新确认|草稿不存在|参数/i.test(text)) return "validation";
  return "unknown";
}
function isRetryableFailure(kind) { return ["auth", "network", "rate_limit", "unknown"].includes(kind); }
function recordQueueFailure(workspace, id, error) {
  const items = loadQueue(workspace);
  const item = items.find((x) => x.id === id);
  if (!item) throw new Error("队列项不存在：" + id);
  const message = String((error && error.message) || error || "未知错误");
  const kind = classifyError(error);
  const attempts = Number(item.attempts || item.retryCount || 0);
  const maxRetries = Number(item.maxRetries || 3);
  const retry = isRetryableFailure(kind) && attempts < maxRetries;
  const delayMinutes = Math.min(60, Math.pow(2, Math.max(0, attempts - 1)));
  Object.assign(item, {
    status: retry ? "retrying" : "failed",
    retryCount: attempts,
    failureKind: kind,
    userMessage: FAILURE_MESSAGES[kind] || FAILURE_MESSAGES.unknown,
    error: message,
    nextRetryAt: retry ? new Date(Date.now() + delayMinutes * 60000).toISOString() : "",
    history: [...(item.history || []), { at: nowIso(), attempt: attempts, kind, error: message, retrying: retry }].slice(-20),
  });
  item.updatedAt = nowIso();
  saveQueue(workspace, items);
  return item;
}
function retryQueueItem(workspace, id) {
  const items = loadQueue(workspace);
  const item = items.find((x) => x.id === id);
  if (!item) throw new Error("队列项不存在：" + id);
  Object.assign(item, { status: "pending", attempts: 0, retryCount: 0, error: "", failureKind: "", userMessage: "", nextRetryAt: "", updatedAt: nowIso() });
  saveQueue(workspace, items);
  return item;
}
function failureSummary(queue) {
  const counts = {};
  for (const item of queue) if (item.status === "failed" || item.status === "retrying") counts[item.failureKind || "unknown"] = (counts[item.failureKind || "unknown"] || 0) + 1;
  return Object.entries(counts).map(([kind, count]) => ({ kind, label: FAILURE_LABELS[kind] || kind, count }));
}

function loadSnapshot(workspace) { return core.readJson(snapshotFile(workspace), { syncedAt: "", products: [], orders: [], errors: [] }); }
function saveSnapshot(workspace, snapshot) { core.writeJson(snapshotFile(workspace), snapshot); return snapshot; }

function auditTail(workspace, limit = 20) {
  const file = path.join(dataDir(workspace), "audit.jsonl");
  if (!fs.existsSync(file)) return [];
  return fs.readFileSync(file, "utf8").trim().split(/\r?\n/).filter(Boolean).slice(-limit).map((line) => { try { return JSON.parse(line); } catch { return { raw: line }; } });
}
function appendAudit(workspace, action, payload) {
  fs.mkdirSync(dataDir(workspace), { recursive: true });
  const entry = { ts: nowIso(), action, ...payload };
  fs.appendFileSync(path.join(dataDir(workspace), "audit.jsonl"), JSON.stringify(entry) + "\n", "utf8");
  return entry;
}

function dashboard(workspace) {
  const drafts = loadDrafts(workspace);
  const queue = loadQueue(workspace);
  const snapshot = loadSnapshot(workspace);
  const pending = queue.filter((q) => q.status === "pending" || q.status === "running").length;
  const retrying = queue.filter((q) => q.status === "retrying").length;
  const failed = queue.filter((q) => q.status === "failed").length;
  return {
    syncedAt: snapshot.syncedAt || "",
    products: Array.isArray(snapshot.products) ? snapshot.products.length : 0,
    orders: Array.isArray(snapshot.orders) ? snapshot.orders.length : 0,
    drafts: drafts.length,
    published: drafts.filter((d) => d.productId && d.status !== "local").length,
    queuePending: pending,
    queueRetrying: retrying,
    queueFailed: failed,
    failureSummary: failureSummary(queue),
    errors: snapshot.errors || [],
    auditCount: auditTail(workspace, 1000).length,
    recentAudit: auditTail(workspace, 8),
    recentDrafts: drafts.slice(0, 8),
    recentProducts: (snapshot.products || []).slice(0, 8),
    recentOrders: (snapshot.orders || []).slice(0, 8),
  };
}

function dailyReport(workspace) {
  const dash = dashboard(workspace);
  const date = new Date().toISOString().slice(0, 10);
  const lines = [
    `# 店铺日报 ${date}`,
    "",
    `- 数据同步时间：${dash.syncedAt || "尚未同步"}`,
    `- 商品：${dash.products}，订单：${dash.orders}，本地草稿：${dash.drafts}，已提交：${dash.published}`,
    `- 队列：待处理 ${dash.queuePending}，失败 ${dash.queueFailed}，审计记录 ${dash.auditCount}`,
    "",
    "## 最近商品",
    ...(dash.recentProducts.length ? dash.recentProducts.map((p) => `- ${p.id || "-"} ${p.title || ""} [${p.status || "-"}]`) : ["- 暂无（点击“同步数据”）"]),
    "",
    "## 最近订单",
    ...(dash.recentOrders.length ? dash.recentOrders.map((o) => `- ${o.tradeId || "-"} ${o.status || ""}`) : ["- 暂无（或应用未开通订单接口权限）"]),
    "",
    "## 最近草稿",
    ...(dash.recentDrafts.length ? dash.recentDrafts.map((d) => `- ${d.title}（类目 ${d.catId}，状态 ${d.status}${d.productId ? "，product_id=" + d.productId : ""}）`) : ["- 暂无"]),
  ];
  const content = lines.join("\n");
  const file = path.join(dataDir(workspace), "artifacts", `daily-${date}.md`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content + "\n", "utf8");
  return { date, path: file, content };
}

module.exports = {
  loadDrafts, saveDraft, deleteDraft, patchDraft, loadQueue, enqueue, updateQueueItem, saveQueue,
  retryQueueItem, recordQueueFailure, classifyError, failureSummary, FAILURE_MESSAGES, FAILURE_LABELS,
  loadSnapshot, saveSnapshot, dashboard, dailyReport, auditTail, appendAudit, uid,
};
