import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const experts = require("../gui/lib/experts.js");
const ws = fs.mkdtempSync(path.join(os.tmpdir(), "openaccio-experts-"));
const st = experts.state(ws);
assert.equal(st.experts.length, 5);
assert.ok(st.teams.length >= 1);
assert.equal(st.experts.find((e) => e.id === "content").builtin, true);
// 新建自定义专家
const added = experts.upsertExpert(ws, { name: "SEO 专家", badge: "SEO", desc: "关键词研究与站内优化", prompt: "你是阿里国际站 SEO 专家，基于真实数据给关键词建议。", skills: "关键词, 标题优化, 搜索" });
assert.ok(added.expert.id.startsWith("x-"));
assert.equal(added.experts.length, 6);
assert.equal(added.expert.builtin, false);
assert.deepEqual(added.expert.skills, ["关键词", "标题优化", "搜索"]);
// 编辑内置专家（覆盖保存）
const edited = experts.upsertExpert(ws, { id: "content", name: "内容与上架专家", desc: "更新后的描述", prompt: "自定义的 Listing 提示词" });
assert.equal(edited.expert.builtin, true);
assert.equal(experts.loadExperts(ws).find((e) => e.id === "content").prompt, "自定义的 Listing 提示词");
assert.equal(experts.loadExperts(ws).find((e) => e.id === "content").desc, "更新后的描述");
// 新建专家团：成员过滤到存在的专家，负责人必须在成员中
const team = experts.upsertTeam(ws, { name: "上新攻坚队", description: "选品 + 内容", lead: "nope", members: ["content", "sourcing", "ghost"], mode: "parallel", prompt: "先给结论再写文案" });
assert.ok(team.team.id.startsWith("team-"));
assert.deepEqual(team.team.members.sort(), ["content", "lead", "sourcing"].sort());
assert.ok(team.team.members.includes(team.team.lead));
assert.equal(team.team.mode, "parallel");
// 删除自定义专家：从专家团成员中移除
experts.upsertTeam(ws, { id: team.team.id, name: "上新攻坚队", lead: added.expert.id, members: ["content", "sourcing", added.expert.id], mode: "sequential" });
const del = experts.deleteExpert(ws, added.expert.id);
assert.equal(del.experts.length, 5);
assert.ok(!del.teams.find((t) => t.id === team.team.id).members.includes(added.expert.id));
// 内置专家不可删除
assert.throws(() => experts.deleteExpert(ws, "lead"), /内置专家不可删除/);
// 删除专家团
experts.deleteTeam(ws, team.team.id);
assert.ok(!experts.loadTeams(ws).some((t) => t.id === team.team.id));
// 校验
assert.throws(() => experts.upsertExpert(ws, { name: "  " }), /名称不能为空/);
assert.throws(() => experts.upsertTeam(ws, { name: "" }), /名称不能为空/);
// 持久化文件
assert.ok(fs.existsSync(path.join(ws, ".openaccio", "experts.json")));
assert.ok(fs.existsSync(path.join(ws, ".openaccio", "teams.json")));
// 重新加载（保留编辑过的内置提示词）
assert.equal(experts.loadExperts(ws).find((e) => e.id === "content").prompt, "自定义的 Listing 提示词");
console.log("experts and teams tests passed");
