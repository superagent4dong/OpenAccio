/** 团队自动派发：把团队目标确定性地拆成子任务（按关键词选择专家）。纯函数，不依赖 Electron。 */
"use strict";
const RULES = [
  { agent: "content", words: ["listing", "标题", "文案", "关键词", "详情", "卖点", "描述", "五点"] },
  { agent: "design", words: ["图片", "主图", "视频", "设计", "海报", "素材"] },
  { agent: "sourcing", words: ["选品", "供应商", "采购", "比价", "成本", "报价", "询价"] },
  { agent: "service", words: ["客服", "询盘", "售后", "回复", "买家", "投诉", "跟进"] },
  { agent: "ops", words: ["运营", "上架", "订单", "库存", "审核", "发布", "价格", "店铺", "草稿"] },
];
function planGoal(goal, members = [], options = {}) {
  const text = String(goal == null ? "" : goal).trim();
  if (!text) throw new Error("团队目标不能为空");
  const list = Array.isArray(members) ? members.filter((m) => m && m.id) : [];
  const byId = new Map(list.map((m) => [String(m.id), m]));
  const picked = [];
  const lower = text.toLowerCase();
  for (const rule of RULES) { if (rule.words.some((w) => lower.includes(String(w).toLowerCase()))) { if (list.length === 0 || byId.has(rule.agent)) picked.push(rule.agent); } }
  if (picked.length === 0) picked.push(byId.has("lead") ? "lead" : "general");
  const max = Math.max(1, Math.min(4, Number(options.maxTasks) || 3));
  const chosen = picked.slice(0, max);
  const short = text.length > 40 ? text.slice(0, 40) + "…" : text;
  const tasks = chosen.map((agent) => ({ title: (byId.get(agent) ? byId.get(agent).name : agent) + "：" + short, assignee: agent, description: "来自团队目标：" + text }));
  if (byId.has("lead") && !chosen.includes("lead") && tasks.length < 4) tasks.push({ title: "汇总：" + short, assignee: "lead", description: "汇总各专家结果并给出结论与下一步行动", summary: true });
  return tasks;
}
module.exports = { planGoal, RULES };
