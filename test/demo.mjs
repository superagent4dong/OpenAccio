import assert from "node:assert/strict";
import { runDemo } from "../lib/demo.js";

const result = await runDemo({ gallery: false });
assert.ok(result.steps.length >= 10, "demo 步骤不足");
assert.equal(result.status.tasks, 2);
assert.equal(result.status.stores, 1);
console.log(`demo e2e passed (${result.steps.length} steps)`);
