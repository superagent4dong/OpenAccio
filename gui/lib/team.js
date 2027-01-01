"use strict";
const fs = require("node:fs");
const path = require("node:path");
const core = require("./core.js");

const DEFAULT_MEMBERS = [
  { id: "lead", name: "Team Lead", role: "团队负责人", description: "拆解目标、分派任务、汇总与风险检查", skills: ["任务拆解", "汇总", "风险检查"] },
  { id: "sourcing", name: "Sourcing", role: "选品与供应链", description: "选品、供应商对比、成本与交期", skills: ["选品", "供应商", "成本分析"] },
  { id: "content", name: "Content", role: "内容与 Listing", description: "标题、卖点、关键词与详情页文案", skills: ["标题", "关键词", "详情页"] },
  { id: "ops", name: "Ops", role: "运营与上架", description: "类目、Schema、草稿与发布队列", skills: ["上架", "Schema", "审核"] },
  { id: "service", name: "Service", role: "客服与询盘", description: "询盘回复、买家跟进与异常处理", skills: ["询盘", "跟进", "售后"] },
  { id: "design", name: "Design", role: "设计与素材", description: "主图、详情图与素材清单", skills: ["主图", "详情图", "素材"] },
];
function dataDir(workspace) { return path.join(workspace, ".openaccio"); }
function teamFile(workspace) { return path.join(dataDir(workspace), "team.json"); }
function chatFile(workspace) { return path.join(dataDir(workspace), "team-chat.json"); }
function tasksFile(workspace) { return path.join(dataDir(workspace), "tasks.json"); }
function memoryFile(workspace) { return path.join(dataDir(workspace), "memory", "MEMORY.md"); }
function uid(prefix) { return prefix + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7); }
function nowIso() { return new Date().toISOString(); }

function loadTeam(workspace) {
  const data = core.readJson(teamFile(workspace), { members: DEFAULT_MEMBERS });
  if (!Array.isArray(data.members) || data.members.length === 0) data.members = DEFAULT_MEMBERS;
  return data;
}
function saveTeam(workspace, data) { core.writeJson(teamFile(workspace), data); return data; }
function addMember(workspace, input) {
  const data = loadTeam(workspace);
  const id = String(input.id || input.name || "").trim().toLowerCase().replace(/[^a-z0-9_-]+/g, "-") || uid("member");
  if (data.members.some((m) => m.id === id)) throw new Error("成员已存在：" + id);
  const member = { id, name: String(input.name || id), role: String(input.role || "成员"), description: String(input.description || ""), skills: Array.isArray(input.skills) ? input.skills : [], createdAt: nowIso() };
  data.members.push(member); saveTeam(workspace, data); return member;
}
function removeMember(workspace, id) {
  const data = loadTeam(workspace);
  data.members = data.members.filter((m) => m.id !== id || m.id === "lead");
  saveTeam(workspace, data); return data.members;
}

function loadChat(workspace) {
  const data = core.readJson(chatFile(workspace), { messages: [] });
  if (!Array.isArray(data.messages)) data.messages = [];
  return data;
}
function postMessage(workspace, input) {
  const data = loadChat(workspace);
  const text = String(input.text || "").trim();
  if (!text) throw new Error("消息不能为空");
  const mentions = Array.from(new Set([...text.matchAll(/@([a-zA-Z0-9_-]+)/g)].map((m) => m[1])));
  const message = { id: uid("msg"), author: String(input.author || "lead"), role: String(input.role || ""), text, mentions, at: nowIso() };
  data.messages.push(message);
  if (data.messages.length > 500) data.messages = data.messages.slice(-500);
  core.writeJson(chatFile(workspace), data); return message;
}

function loadTasks(workspace) {
  const data = core.readJson(tasksFile(workspace), { tasks: [] });
  return Array.isArray(data.tasks) ? data.tasks : [];
}
function saveTasks(workspace, tasks) { core.writeJson(tasksFile(workspace), { tasks }); return tasks; }
function createTask(workspace, input) {
  const tasks = loadTasks(workspace);
  const task = { id: uid("task"), title: String(input.title || "").trim(), description: String(input.description || ""), status: input.status || "todo", priority: input.priority || "p2", assignee: input.assignee || "lead", createdAt: nowIso(), updatedAt: nowIso() };
  if (!task.title) throw new Error("任务标题不能为空");
  tasks.unshift(task); saveTasks(workspace, tasks); return task;
}
function updateTask(workspace, id, patch) {
  const tasks = loadTasks(workspace); const task = tasks.find((t) => t.id === id);
  if (!task) throw new Error("任务不存在：" + id);
  for (const field of ["title", "description", "status", "priority", "assignee"]) if (typeof patch[field] === "string" && patch[field].trim() !== "") task[field] = patch[field].trim();
  task.updatedAt = nowIso(); saveTasks(workspace, tasks); return task;
}

function ensureMemory(workspace) {
  const file = memoryFile(workspace);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (!fs.existsSync(file)) fs.writeFileSync(file, "# OpenAccio Team Memory\n\n", "utf8");
  return file;
}
function saveMemory(workspace, input) {
  const file = ensureMemory(workspace);
  const tags = Array.isArray(input.tags) ? input.tags.filter((t) => typeof t === "string" && t.trim()) : [];
  const text = String(input.text || "").trim(); if (!text) throw new Error("记忆内容不能为空");
  fs.appendFileSync(file, "\n## " + nowIso() + "\n" + (tags.length ? "tags: " + tags.join(", ") + "\n" : "") + text + "\n", "utf8");
  return { file, tags };
}
function listMemory(workspace) {
  const file = ensureMemory(workspace);
  const content = fs.readFileSync(file, "utf8");
  return content.split(/^## /m).slice(1).map((block, index) => { const lines = block.trim().split("\n"); const at = lines.shift() || ""; const tagsLine = (lines[0] || "").startsWith("tags:") ? lines.shift().slice(5).trim() : ""; return { id: String(index + 1), at, tags: tagsLine ? tagsLine.split(/,\s*/).filter(Boolean) : [], text: lines.join("\n").trim() }; });
}
function searchMemory(workspace, query, limit = 5) {
  const terms = String(query || "").toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  return listMemory(workspace).map((m, index) => ({ ...m, score: terms.reduce((sum, term) => sum + ((m.text + " " + m.tags.join(" ")).toLowerCase().includes(term) ? 1 : 0), 0), index })).filter((m) => m.score > 0).sort((a, b) => b.score - a.score || b.index - a.index).slice(0, Math.max(1, Math.min(20, limit)));
}

function teamState(workspace) {
  const team = loadTeam(workspace); const chat = loadChat(workspace); const tasks = loadTasks(workspace); const memory = listMemory(workspace);
  return { members: team.members, messages: chat.messages.slice(-80), tasks, memory: memory.slice(-30).reverse(), stats: { members: team.members.length, messages: chat.messages.length, openTasks: tasks.filter((t) => t.status !== "done").length, doneTasks: tasks.filter((t) => t.status === "done").length, memories: memory.length } };
}
module.exports = { DEFAULT_MEMBERS, loadTeam, addMember, removeMember, loadChat, postMessage, loadTasks, createTask, updateTask, saveMemory, listMemory, searchMemory, teamState };
