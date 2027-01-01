"use strict";
const fs = require("node:fs");
const path = require("node:path");
const core = require("./core.js");

const SKILLS = [
  { id: "listing-optimizer", name: "Alibaba Listing Optimizer", description: "按类目 Schema 生成标题、卖点、关键词与详情模块。", content: ["---", "name: Alibaba Listing Optimizer", "description: 优化阿里国际站商品标题、关键词与详情结构", "---", "", "# Alibaba Listing Optimizer", "", "1. 先读取类目 Schema 与必填属性。", "2. 用真实产品事实生成标题（<=128 字符），不编造认证、销量或价格。", "3. 输出：标题、关键词、5 条卖点、详情模块大纲、缺失必填项。", "4. 生成 XML 前先做本地校验；默认只创建草稿，不直接发布。"].join("\n") },
  { id: "weekly-store-report", name: "Weekly Store Report", description: "汇总商品、订单、队列与审核状态，生成周报。", content: ["---", "name: Weekly Store Report", "description: 汇总店铺数据并输出周报", "---", "", "# Weekly Store Report", "", "1. 读取商品、订单、草稿、队列与审计记录。", "2. 标注数据源异常与缺失，不用 0 代替未知。", "3. 输出：本周变化、Top 商品、订单状态、失败队列、下周行动。", "4. 报告保存到资料库，不包含账号、Cookie 或密钥。"].join("\n") },
  { id: "inquiry-followup", name: "Inquiry Follow-up", description: "按询盘阶段生成跟进计划与回复草稿。", content: ["---", "name: Inquiry Follow-up", "description: 询盘分级、跟进与回复草稿", "---", "", "# Inquiry Follow-up", "", "1. 按买家问题、数量、国家与时效分级。", "2. 回复草稿必须引用真实报价/交期/MOQ；缺失信息标注待确认。", "3. 输出：优先级、下一步动作、回复草稿、风险提示。"].join("\n") },
  { id: "competitor-research", name: "Competitor Research", "description": "收集竞品公开信息并做差异对照。", content: ["---", "name: Competitor Research", "description: 竞品公开信息对照", "---", "", "# Competitor Research", "", "1. 仅使用公开页面与可引用来源。", "2. 输出：竞品、价格/配置、卖点、证据链接、未知项。", "3. 不复制竞品受版权保护的文案。"].join("\n") },
];
const MCP_PRESETS = [
  { id: "sbroenne-windows", name: "sbroenne Windows MCP", transport: "stdio", action: "sbroenne", description: "Windows 桌面 UI 自动化（截图、点击、窗口/文件操作）。" },
  { id: "cursortouch-windows", name: "CursorTouch Windows-MCP", transport: "stdio", action: "cursortouch", command: "uvx", args: ["windows-mcp", "serve"], description: "桌面 UI 自动化；需要本机已安装 uv/Python 3.14+。" },
];
const CONNECTORS = [
  { id: "alibaba", name: "阿里国际站（ICBU）", status: "implemented", auth: "OAuth 2.0", fields: [], note: "在连接器页配置；支持商品/订单/类目/图片/Schema 草稿。" },
  { id: "shopify", name: "Shopify", status: "implemented", auth: "Admin API access token（加密保存或环境变量）", fields: [{ key: "shopDomain", label: "店铺域名（xxx.myshopify.com）", placeholder: "example.myshopify.com" }, { key: "apiVersion", label: "Admin API 版本", placeholder: "2024-10" }], note: "Admin API：店铺信息、商品/订单读取（最近 50 条）、创建草稿商品（draft）；token 在连接器页加密保存，或使用 OPENACCIO_SHOPIFY_ACCESS_TOKEN。" },
  { id: "woocommerce", name: "WooCommerce", status: "implemented", auth: "REST v3 consumer key/secret（加密保存）", fields: [{ key: "baseUrl", label: "店铺地址（https://shop.example.com）", placeholder: "https://shop.example.com" }], note: "WooCommerce REST API v3：商品/订单读取（最近 50 条）、创建草稿商品（draft）；consumer key/secret 在连接器页加密保存。" },
  { id: "amazon", name: "Amazon Seller", status: "planned", auth: "SP-API（待接入）", fields: [{ key: "sellerId", label: "Seller ID", placeholder: "" }, { key: "region", label: "区域（NA/EU/FE）", placeholder: "NA" }], note: "仅保存非敏感配置；尚未实现 SP-API 签名与实时调用。" },
  { id: "ebay", name: "eBay", status: "planned", auth: "OAuth（待接入）", fields: [{ key: "marketplaceId", label: "Marketplace ID", placeholder: "EBAY_US" }], note: "仅保存非敏感配置；尚未实现 eBay 授权。" },
  { id: "tiktok", name: "TikTok Shop", status: "planned", auth: "OAuth（待接入）", fields: [{ key: "shopId", label: "Shop ID", placeholder: "" }, { key: "region", label: "区域", placeholder: "US" }], note: "仅保存非敏感配置；尚未实现 TikTok Shop API。" },
  { id: "1688", name: "1688 采购", status: "planned", auth: "开放平台（待接入）", fields: [{ key: "appKeyRef", label: "AppKey 引用名（只存引用）", placeholder: "my-1688-app" }], note: "仅保存非敏感配置；AppSecret 需放入环境变量。" },
];
function skillsDir(workspace) { return path.join(workspace, ".openaccio", "skills"); }
function connectorFile(workspace) { return path.join(workspace, ".openaccio", "connectors.json"); }
function loadConnectors(workspace) { const data = core.readJson(connectorFile(workspace), { connectors: {} }); return data.connectors || {}; }
function saveConnector(workspace, id, patch) {
  const item = CONNECTORS.find((c) => c.id === id); if (!item) throw new Error("未知连接器：" + id);
  const all = loadConnectors(workspace); const next = { ...(all[id] || {}) };
  for (const field of item.fields) if (typeof patch[field.key] === "string") next[field.key] = patch[field.key].trim();
  all[id] = next; core.writeJson(connectorFile(workspace), { connectors: all }); return all;
}
function installedSkillIds(workspace) {
  const dir = skillsDir(workspace); if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory() && fs.existsSync(path.join(dir, e.name, "SKILL.md"))).map((e) => e.name);
}
function installSkill(workspace, id) {
  const item = SKILLS.find((s) => s.id === id); if (!item) throw new Error("未知技能：" + id);
  const dir = path.join(skillsDir(workspace), id); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "SKILL.md"), item.content + "\n", "utf8"); return { id, name: item.name, path: path.join(dir, "SKILL.md") };
}
function uninstallSkill(workspace, id) { const dir = path.join(skillsDir(workspace), id); if (!fs.existsSync(dir)) return { ok: true }; fs.rmSync(dir, { recursive: true, force: true }); return { ok: true }; }
function marketState(workspace, mcpServers = []) {
  const installed = installedSkillIds(workspace); const connectors = loadConnectors(workspace);
  const mcpNames = new Set((mcpServers || []).map((m) => String(m.id || m.name || "").toLowerCase()));
  return {
    skills: SKILLS.map((s) => ({ id: s.id, name: s.name, description: s.description, installed: installed.includes(s.id) })),
    mcp: MCP_PRESETS.map((p) => ({ ...p, installed: mcpNames.has(p.id) || [...mcpNames].some((n) => n.includes(p.id.split("-")[0])) })),
    connectors: CONNECTORS.map((c) => ({ ...c, config: connectors[c.id] || {} })),
  };
}
async function testConnector(workspace, id, env = process.env) {
  const item = CONNECTORS.find((c) => c.id === id); if (!item) throw new Error("未知连接器：" + id);
  if (id === "alibaba") return { ok: true, note: "请在连接器页使用“测试连接”。" };
  if (id === "shopify") {
    const cfg = (loadConnectors(workspace)[id] || {}); const domain = String(cfg.shopDomain || "").replace(/^https?:\/\//, "").replace(/\/$/, "");
    const token = env.OPENACCIO_SHOPIFY_ACCESS_TOKEN; if (!domain) throw new Error("缺少 Shopify 店铺域名"); if (!token) throw new Error("缺少环境变量 OPENACCIO_SHOPIFY_ACCESS_TOKEN");
    const version = cfg.apiVersion || "2024-10"; const res = await fetch("https://" + domain + "/admin/api/" + version + "/shop.json", { headers: { "X-Shopify-Access-Token": token, Accept: "application/json" } });
    const body = await res.text(); if (!res.ok) throw new Error("Shopify HTTP " + res.status + "：" + body.slice(0, 200));
    const json = JSON.parse(body); return { ok: true, shop: { name: json.shop && json.shop.name, domain: json.shop && json.shop.myshopify_domain, currency: json.shop && json.shop.currency } };
  }
  return { ok: false, planned: true, error: "该连接器目前只支持保存配置，实时 API 尚未接入" };
}
module.exports = { SKILLS, MCP_PRESETS, CONNECTORS, marketState, installSkill, uninstallSkill, loadConnectors, saveConnector, testConnector };
