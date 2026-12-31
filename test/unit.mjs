import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createStore, computeNextRun, nextCronTime } from "../lib/store.js";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "openaccio-unit-"));
const store = createStore({ dir });
store.ensure();

// ---- 调度计算
{
  const from = new Date("2026-01-01T10:00:00");
  const interval = computeNextRun({ kind: "interval", minutes: 30 }, from);
  assert.equal(new Date(interval).getTime() - from.getTime(), 30 * 60000);
  const daily = computeNextRun({ kind: "daily", time: "09:00" }, from);
  assert.equal(new Date(daily).getDate(), 2);
  const cron = nextCronTime("*/15 * * * *", from);
  const next = new Date(cron);
  assert.equal(next.getMinutes() % 15, 0);
  assert.ok(next.getTime() > from.getTime() && next.getTime() - from.getTime() <= 15 * 60000);
  assert.throws(() => computeNextRun({ kind: "nope" }, from));
}

// ---- 档案 / 店铺
{
  const result = store.updateProfile({ brandName: "UnitBrand", niche: "home", targetMarkets: ["US"], monthlyBudgetUsd: 1000 });
  assert.equal(result.profile.brandName, "UnitBrand");
  assert.equal(store.getProfile().monthlyBudgetUsd, 1000);
  const first = store.addStore({ platform: "shopify", name: "S1" });
  const second = store.addStore({ platform: "shopify", name: "s1" });
  assert.equal(first.created, true);
  assert.equal(second.created, false);
  assert.equal(store.listStores().length, 1);
}

// ---- 任务
{
  const task = store.createTask({ title: "A", assignee: "ops" });
  assert.equal(task.status, "todo");
  const updated = store.updateTask(task.id, { status: "done" });
  assert.equal(updated.status, "done");
  assert.equal(store.listTasks({ status: "done" }).length, 1);
  assert.equal(store.updateTask("missing", { status: "done" }), null);
}

// ---- 定时任务
{
  const automation = store.createAutomation({ name: "A", instruction: "do", schedule: { kind: "interval", minutes: 5 } }, new Date("2026-01-01T00:00:00"));
  assert.equal(automation.enabled, true);
  const due = store.dueAutomations(new Date("2026-01-01T00:06:00"));
  assert.equal(due.length, 1);
  const ran = store.runAutomation(automation.id, new Date("2026-01-01T00:06:00"));
  assert.equal(ran.runCount, 1);
  const paused = store.setAutomationEnabled(automation.id, false);
  assert.equal(paused.enabled, false);
  assert.equal(paused.nextRunAt, "");
}

// ---- 记忆
{
  store.saveMemory("Alpha supplier is reliable", ["supplier"]);
  store.saveMemory("Beta supplier is slow", ["supplier"]);
  const results = store.searchMemory("Alpha reliable");
  assert.equal(results.length, 1);
  assert.ok(results[0].text.includes("Alpha"));
}

console.log("unit tests passed");
