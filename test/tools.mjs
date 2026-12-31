import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createStore } from "../lib/store.js";
import { createTools } from "../lib/tools.js";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "openaccio-tools-"));
const store = createStore({ dir });
store.ensure();
const tools = createTools(store);
const byName = new Map(tools.map((tool) => [tool.name, tool]));
const call = (name, args) => byName.get(name).execute(args ?? {}, { signal: new AbortController().signal });
const expectError = (name, args) => assert.throws(() => call(name, args));

const NAMES = [
  "accio_profile_get", "accio_profile_update", "accio_store_list", "accio_store_add",
  "accio_product_score", "accio_supplier_compare", "accio_listing_draft",
  "accio_task_create", "accio_task_list", "accio_task_update",
  "accio_automation_create", "accio_automation_list", "accio_automation_run", "accio_automation_toggle",
  "accio_skill_list", "accio_skill_read", "accio_memory_save", "accio_memory_search",
  "alibaba_status", "alibaba_product_list", "alibaba_product_get", "alibaba_product_status",
  "alibaba_order_list", "alibaba_order_get", "alibaba_category_get", "alibaba_category_attributes", "alibaba_schema_get",
  "alibaba_upload_image", "alibaba_publish_product", "alibaba_audit_log",
  "accio_report_save", "accio_workspace_status",
];
assert.deepEqual(tools.map((tool) => tool.name), NAMES);

for (const tool of tools) {
  assert.ok(tool.description.length > 10, `${tool.name} description`);
  assert.equal(tool.parameters.type, "object", `${tool.name} parameters`);
  assert.equal(tool.output.schema.type, "object", `${tool.name} output schema`);
  assert.equal(typeof tool.output.render, "function", `${tool.name} render`);
  assert.equal(typeof tool.execute, "function", `${tool.name} execute`);
}

assert.equal(call("accio_profile_get").profile.brandName, "");
assert.equal(call("accio_profile_update", { brandName: "ToolBrand", targetMarkets: ["US"], monthlyBudgetUsd: 500 }).profile.brandName, "ToolBrand");
assert.equal(call("accio_store_add", { platform: "amazon", name: "Main" }).created, true);
assert.equal(call("accio_store_list").count, 1);

const scored = call("accio_product_score", { name: "X", monthlySearchVolume: 5000, competition: 5, supplierCost: 3, targetPrice: 15 });
assert.ok(scored.score >= 0 && scored.score <= 100);
assert.ok(["validate", "test", "skip"].includes(scored.verdict));
expectError("accio_product_score", { name: "X", monthlySearchVolume: 5000, competition: 5, supplierCost: 3, targetPrice: -1 });

const compared = call("accio_supplier_compare", { offers: [
  { supplier: "A", unitPrice: 5, moq: 100, leadTimeDays: 10, rating: 4 },
  { supplier: "B", unitPrice: 4, moq: 200, leadTimeDays: 20, rating: 4.5 },
] });
assert.equal(compared.ranked.length, 2);
expectError("accio_supplier_compare", { offers: [] });

const listing = call("accio_listing_draft", { marketplace: "ebay", product: { name: "Widget", category: "Tools", features: ["Durable"], keywords: ["widget"] } });
assert.ok(fs.existsSync(listing.path));
assert.ok(listing.title.includes("Widget"));

const created = call("accio_task_create", { items: [{ title: "T1", assignee: "ops" }] });
assert.equal(created.count, 1);
const taskId = created.created[0].id;
assert.equal(call("accio_task_update", { id: taskId, status: "doing" }).task.status, "doing");
assert.equal(call("accio_task_list", { status: "doing" }).count, 1);
expectError("accio_task_update", { id: "nope", status: "done" });

const automation = call("accio_automation_create", { name: "A", instruction: "do it", schedule: { kind: "cron", expression: "*/5 * * * *" } }).automation;
assert.ok(automation.nextRunAt !== "");
assert.equal(call("accio_automation_list").count, 1);
assert.equal(call("accio_automation_run", { id: automation.id }).count, 1);
assert.equal(call("accio_automation_toggle", { id: automation.id, enabled: false }).automation.enabled, false);
expectError("accio_automation_create", { name: "A", instruction: "do", schedule: { kind: "daily", time: "99:99" } });

assert.equal(call("accio_skill_list").count, 0);
expectError("accio_skill_read", { id: "missing" });

call("accio_memory_save", { text: "remember this", tags: ["t"] });
assert.equal(call("accio_memory_search", { query: "remember" }).count, 1);
assert.equal(call("accio_memory_search", { query: "zzz" }).count, 0);

const report = call("accio_report_save", { title: "R", content: "body" });
assert.ok(fs.existsSync(report.path));

const status = call("accio_workspace_status");
assert.equal(status.tasks, 1);
assert.equal(status.stores, 1);
assert.equal(status.automations, 1);

assert.equal(call("alibaba_status").configured, false);
console.log("tool tests passed");
