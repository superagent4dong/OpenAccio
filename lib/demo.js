/**
 * 离线端到端演示：不调用模型，直接驱动全部 accio_* 工具。
 * 用于 `openaccio demo` 与 `npm test`。
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createStore } from "./store.js";
import { createTools } from "./tools.js";

const repoDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export function copyExampleSkills(dataDir) {
  const source = path.join(repoDir, "examples", "skills", "merchant-daily-brief", "SKILL.md");
  if (!fs.existsSync(source)) return false;
  const targetDir = path.join(dataDir, "skills", "merchant-daily-brief");
  fs.mkdirSync(targetDir, { recursive: true });
  fs.copyFileSync(source, path.join(targetDir, "SKILL.md"));
  return true;
}

export async function runDemo({ dir, gallery = true } = {}) {
  const dataDir = dir ?? fs.mkdtempSync(path.join(os.tmpdir(), "openaccio-demo-"));
  const store = createStore({ dir: dataDir });
  store.ensure();
  copyExampleSkills(dataDir);
  const tools = new Map(createTools(store).map((tool) => [tool.name, tool]));
  const steps = [];
  const log = gallery ? (line) => console.log(line) : () => {};
  const call = (name, args) => {
    const tool = tools.get(name);
    assert.ok(tool !== undefined, `缺少工具 ${name}`);
    return tool.execute(args, { signal: new AbortController().signal });
  };
  const step = (label, fn) => {
    const value = fn();
    steps.push(label);
    log(`[${steps.length}] ${label}`);
    return value;
  };

  const profileResult = step("更新商家档案", () => call("accio_profile_update", { brandName: "OpenAccio Demo", website: "https://example.com", niche: "outdoor gear", targetMarkets: ["US", "DE"], monthlyBudgetUsd: 3000, tone: "concise" }));
  assert.equal(profileResult.profile.brandName, "OpenAccio Demo");

  const storeResult = step("登记 Shopify 店铺", () => call("accio_store_add", { platform: "shopify", name: "Demo Store", domain: "demo.myshopify.com" }));
  assert.equal(storeResult.created, true);
  assert.equal(call("accio_store_list", {}).count, 1);

  const scored = step("商品机会评分", () => call("accio_product_score", { name: "Insulated Bottle", category: "Outdoor", monthlySearchVolume: 12000, competition: 6, supplierCost: 4.2, targetPrice: 19.9, trendScore: 72, supplierRating: 4.3 }));
  assert.ok(scored.score >= 0 && scored.score <= 100);
  assert.ok(["validate", "test", "skip"].includes(scored.verdict));

  const compared = step("供应商对比", () => call("accio_supplier_compare", { offers: [
    { supplier: "Alpha", unitPrice: 4.2, shippingCost: 0.4, moq: 500, leadTimeDays: 18, rating: 4.4 },
    { supplier: "Beta", unitPrice: 3.8, shippingCost: 0.6, moq: 1000, leadTimeDays: 25, rating: 4.0 },
    { supplier: "Gamma", unitPrice: 4.6, shippingCost: 0.2, moq: 300, leadTimeDays: 12, rating: 4.7 },
  ] }));
  assert.ok(compared.best.length > 0);
  assert.equal(compared.ranked.length, 3);

  const listing = step("生成上架草稿", () => call("accio_listing_draft", { marketplace: "amazon", product: { name: "Insulated Stainless Bottle", category: "Outdoor Drinkware", features: ["Keeps cold 24h", "BPA-free", "Leak-proof lid"], keywords: ["insulated bottle", "camping water bottle"] } }));
  assert.ok(fs.existsSync(listing.path));

  const createdTasks = step("创建团队任务", () => call("accio_task_create", { items: [
    { title: "核对包装尺寸", assignee: "ops", priority: "p1" },
    { title: "准备 A+ 图文案", assignee: "content", priority: "p2" },
  ] }));
  assert.equal(createdTasks.count, 2);
  const taskId = createdTasks.created[0].id;
  const updatedTask = step("推进任务状态", () => call("accio_task_update", { id: taskId, status: "doing" }));
  assert.equal(updatedTask.task.status, "doing");
  assert.equal(call("accio_task_list", { status: "doing" }).count, 1);

  const automation = step("创建定时任务", () => call("accio_automation_create", { name: "每日经营简报", instruction: "读取昨日订单并生成简报", schedule: { kind: "daily", time: "09:00" } })).automation;
  assert.ok(automation.nextRunAt !== "");
  const ran = step("触发定时任务", () => call("accio_automation_run", { id: automation.id }));
  assert.equal(ran.count, 1);
  assert.equal(store.listAutomations()[0].runCount, 1);
  const paused = step("暂停定时任务", () => call("accio_automation_toggle", { id: automation.id, enabled: false })).automation;
  assert.equal(paused.enabled, false);

  step("写入并检索记忆", () => {
    call("accio_memory_save", { text: "Alpha 供应商交期稳定，适合主力款", tags: ["supplier", "alpha"] });
    const found = call("accio_memory_search", { query: "Alpha" });
    assert.equal(found.count >= 1, true);
    return found;
  });

  const skills = step("列出技能", () => call("accio_skill_list", {}));
  assert.ok(skills.count >= 1);
  const skill = call("accio_skill_read", { id: "merchant-daily-brief" });
  assert.ok(skill.content.includes("daily-brief"));

  const report = step("保存报告", () => call("accio_report_save", { title: "选品结论", content: `评分 ${scored.score}，首选供应商 ${compared.best}。` }));
  assert.ok(fs.existsSync(report.path));

  const status = step("工作区概览", () => call("accio_workspace_status", {}));
  assert.equal(status.tasks, 2);
  assert.equal(status.stores, 1);

  return { dataDir, steps, status };
}

if (process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = await runDemo({});
  console.log(`\nOpenAccio demo 通过：${result.steps.length} 步，数据目录 ${result.dataDir}`);
}
