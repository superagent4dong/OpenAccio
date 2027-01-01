/** 专家与专家团数据层（纯 Node / CommonJS）。
 * 存储：<workspace>/.openaccio/experts.json / teams.json
 * 内置专家可修改提示词/描述（覆盖保存），不可删除；自定义专家可增删改。 */
"use strict";
const path = require("node:path");
const core = require("./core.js");

const DEFAULT_EXPERTS = [
  { id: "general", name: "国际站生意助手", badge: "国际站生意助手", desc: "通用电商任务：选品、运营、客服、数据整理", prompt: "", skills: [], builtin: true },
  { id: "lead", name: "团队负责人", badge: "团队负责人", desc: "拆解任务、创建任务卡、指挥专家团协作", prompt: "你现在是团队负责人（Team Lead），先读取业务档案与任务板，再拆解与派发任务。", skills: ["任务拆解", "汇总", "风险检查"], builtin: true },
  { id: "sourcing", name: "选品专家", badge: "选品专家", desc: "商品评分、供应商对比、选品结论", prompt: "你现在是选品专家，优先使用 accio_product_score 与 accio_supplier_compare 工具。", skills: ["选品", "供应商", "成本分析"], builtin: true },
  { id: "content", name: "内容与上架专家", badge: "内容与上架专家", desc: "Listing 草稿、卖点提炼、关键词", prompt: "你现在是内容与上架专家，优先使用 accio_listing_draft 工具，不编造商品参数。", skills: ["Listing", "关键词", "详情页"], builtin: true },
  { id: "service", name: "客服与运营专家", badge: "客服与运营专家", desc: "任务跟进、店铺检查、日常简报", prompt: "你现在是客服与运营专家，先查看任务板与档案，再给出可执行动作。", skills: ["客服", "跟进", "日常简报"], builtin: true },
];
const DEFAULT_TEAMS = [
  { id: "team-full", name: "国际站全链路专家团", description: "负责人统筹，内容、选品、客服协作推进上架与运营任务", lead: "lead", members: ["lead", "content", "sourcing", "service"], mode: "sequential", prompt: "" },
  { id: "team-listing", name: "上架冲刺小组", description: "围绕新品上架：选品结论 → Listing 文案 → 上架执行", lead: "lead", members: ["lead", "sourcing", "content"], mode: "sequential", prompt: "" },
];
function dataFile(workspace, name) { return path.join(workspace, ".openaccio", name); }
function expertsFile(workspace) { return dataFile(workspace, "experts.json"); }
function teamsFile(workspace) { return dataFile(workspace, "teams.json"); }
function cleanId(id) { return String(id || "").trim().toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 32); }
function cleanSkills(value) {
  if (Array.isArray(value)) return Array.from(new Set(value.map((x) => String(x || "").trim()).filter(Boolean))).slice(0, 12);
  return String(value || "").split(/[,，、]/).map((x) => x.trim()).filter(Boolean).slice(0, 12);
}
function normalizeExpert(raw, builtin) {
  const id = cleanId(raw && raw.id) || ("x-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5));
  const name = String((raw && raw.name) || "").trim().slice(0, 40); if (!name) throw new Error("专家名称不能为空");
  return {
    id, name, badge: String((raw && raw.badge) || name).trim().slice(0, 40), desc: String((raw && raw.desc) || "").trim().slice(0, 200),
    prompt: String((raw && raw.prompt) || "").trim().slice(0, 4000), skills: cleanSkills(raw && raw.skills),
    builtin: Boolean(builtin), updatedAt: new Date().toISOString(),
  };
}
function normalizeTeam(raw, expertIds) {
  const id = cleanId(raw && raw.id) || ("team-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5));
  const name = String((raw && raw.name) || "").trim().slice(0, 40); if (!name) throw new Error("专家团名称不能为空");
  const hasLead = expertIds.includes("lead") ? "lead" : (expertIds[0] || "general");
  let lead = cleanId(raw && raw.lead); if (!expertIds.includes(lead)) lead = hasLead;
  const members = Array.from(new Set((Array.isArray(raw && raw.members) ? raw.members : []).map(cleanId).filter((x) => expertIds.includes(x))));
  if (!members.includes(lead)) members.unshift(lead);
  const mode = raw && raw.mode === "parallel" ? "parallel" : "sequential";
  return { id, name, description: String((raw && raw.description) || "").trim().slice(0, 200), lead, members, mode, prompt: String((raw && raw.prompt) || "").trim().slice(0, 2000), updatedAt: new Date().toISOString() };
}
function seedExperts() { return DEFAULT_EXPERTS.map((e) => ({ ...e, updatedAt: "" })); }
function loadExperts(workspace) {
  const stored = core.readJson(expertsFile(workspace), { experts: [] });
  const list = Array.isArray(stored.experts) ? stored.experts : [];
  const byId = new Map(DEFAULT_EXPERTS.map((e) => [e.id, { ...e, updatedAt: "" }]));
  for (const raw of list) {
    if (!raw || typeof raw !== "object") continue;
    try { const e = normalizeExpert(raw, byId.has(cleanId(raw.id))); byId.set(e.id, e); } catch { /* skip invalid */ }
  }
  return Array.from(byId.values());
}
function saveExperts(workspace, experts) { core.writeJson(expertsFile(workspace), { experts }); return experts; }
function upsertExpert(workspace, input = {}) {
  const experts = loadExperts(workspace);
  const id = cleanId(input.id); const index = experts.findIndex((e) => e.id === id);
  const existing = index >= 0 ? experts[index] : null;
  const builtin = existing ? existing.builtin : false;
  const merged = normalizeExpert({ ...(existing || {}), ...input, id: existing ? existing.id : (id || undefined) }, builtin);
  if (existing) { if (existing.builtin) merged.builtin = true; experts[index] = merged; } else experts.push(merged);
  saveExperts(workspace, experts); return { expert: merged, experts };
}
function deleteExpert(workspace, id) {
  const clean = cleanId(id); const experts = loadExperts(workspace);
  const target = experts.find((e) => e.id === clean);
  if (!target) throw new Error("专家不存在：" + clean);
  if (target.builtin) throw new Error("内置专家不可删除（可以编辑提示词）");
  const next = experts.filter((e) => e.id !== clean); saveExperts(workspace, next);
  // 从专家团中移除该成员；若为负责人则改为 lead/第一个成员
  const teams = loadTeams(workspace);
  let changed = false;
  for (const team of teams) {
    if (team.members.includes(clean)) { team.members = team.members.filter((m) => m !== clean); changed = true; }
    if (team.lead === clean) { team.lead = next.some((e) => e.id === "lead") ? "lead" : (team.members[0] || next[0].id); changed = true; }
    if (!team.members.includes(team.lead)) team.members.unshift(team.lead);
  }
  if (changed) saveTeams(workspace, teams);
  return { ok: true, experts: next, teams };
}
function seedTeams() { return DEFAULT_TEAMS.map((t) => ({ ...t, updatedAt: "" })); }
function loadTeams(workspace) {
  const stored = core.readJson(teamsFile(workspace), { teams: [] });
  const list = Array.isArray(stored.teams) ? stored.teams : [];
  if (!list.length) return seedTeams();
  const expertIds = loadExperts(workspace).map((e) => e.id);
  const out = [];
  for (const raw of list) { try { out.push(normalizeTeam(raw, expertIds)); } catch { /* skip */ } }
  return out.length ? out : seedTeams();
}
function saveTeams(workspace, teams) { core.writeJson(teamsFile(workspace), { teams }); return teams; }
function upsertTeam(workspace, input = {}) {
  const teams = loadTeams(workspace); const expertIds = loadExperts(workspace).map((e) => e.id);
  const id = cleanId(input.id); const index = teams.findIndex((t) => t.id === id);
  const existing = index >= 0 ? teams[index] : null;
  const merged = normalizeTeam({ ...(existing || {}), ...input, id: existing ? existing.id : (id || undefined) }, expertIds);
  if (existing) teams[index] = merged; else teams.push(merged);
  saveTeams(workspace, teams); return { team: merged, teams };
}
function deleteTeam(workspace, id) {
  const clean = cleanId(id); const teams = loadTeams(workspace);
  if (!teams.some((t) => t.id === clean)) throw new Error("专家团不存在：" + clean);
  const next = teams.filter((t) => t.id !== clean); saveTeams(workspace, next); return { ok: true, teams: next };
}
function state(workspace) { return { experts: loadExperts(workspace), teams: loadTeams(workspace) }; }
module.exports = { DEFAULT_EXPERTS, DEFAULT_TEAMS, loadExperts, loadTeams, saveExperts, saveTeams, upsertExpert, upsertTeam, deleteExpert, deleteTeam, state, cleanId };

