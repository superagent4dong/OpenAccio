import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const remote = require("../gui/lib/remote-market.js");
let index = {
  version: "1",
  skills: [{ id: "demo-skill", name: "Demo Skill", description: "demo", version: "1.0.0", content: "---\nname: Demo Skill\n---\n# Demo\n" }],
  plugins: [{ id: "demo-plugin", name: "Demo Plugin", version: "1.0.0", description: "pack", files: { "plugin.json": "{\"id\":\"demo-plugin\"}", "prompts/a.md": "prompt A" } }],
};
const server = http.createServer((req, res) => {
  if (req.url === "/index.json") { res.writeHead(200, { "Content-Type": "application/json" }); res.end(JSON.stringify(index)); return; }
  if (req.url === "/skill.md") { res.writeHead(200, { "Content-Type": "text/plain" }); res.end("---\nname: Remote\n---\n# Remote skill\n"); return; }
  res.writeHead(404); res.end("not found");
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = "http://127.0.0.1:" + server.address().port;
const ws = fs.mkdtempSync(path.join(os.tmpdir(), "openaccio-market-"));
// URL 优先：内容从 url 拉取并校验 sha256
{
  const text = "---\nname: Remote\n---\n# Remote skill\n";
  const sha = crypto.createHash("sha256").update(text).digest("hex");
  const item = await remote.resolveContent({ id: "remote-skill", url: base + "/skill.md", sha256: sha });
  assert.ok(item.includes("Remote skill"));
  await assert.rejects(() => remote.resolveContent({ id: "remote-skill", url: base + "/skill.md", sha256: "deadbeef" }), /SHA-256/);
}
// 索引校验与安装
{
  const settings = remote.saveSettings(ws, { indexUrl: base + "/index.json" });
  assert.equal(settings.indexUrl, base + "/index.json");
  const { index: idx } = await remote.fetchIndex({ indexUrl: settings.indexUrl });
  assert.equal(idx.skills.length, 1);
  const result = await remote.installFromRemote(ws, { kind: "skills", id: "demo-skill" });
  assert.equal(result.version, "1.0.0");
  const skillFile = path.join(ws, ".openaccio", "skills", "demo-skill", "SKILL.md");
  assert.ok(fs.readFileSync(skillFile, "utf8").includes("Demo Skill"));
  const pluginResult = await remote.installFromRemote(ws, { kind: "plugins", id: "demo-plugin" });
  assert.equal(pluginResult.ok, true);
  const pluginFile = path.join(ws, ".openaccio", "plugins", "demo-plugin", "prompts", "a.md");
  assert.equal(fs.readFileSync(pluginFile, "utf8"), "prompt A");
  const state = remote.remoteState(ws);
  assert.equal(state.installed.skills["demo-skill"].version, "1.0.0");
  // 更新版本
  index = { ...index, version: "2", skills: [{ ...index.skills[0], version: "1.1.0", content: "# Updated\n" }], plugins: index.plugins };
  const updated = await remote.installFromRemote(ws, { kind: "skills", id: "demo-skill" });
  assert.equal(updated.version, "1.1.0");
  assert.ok(fs.readFileSync(skillFile, "utf8").includes("Updated"));
  assert.equal(remote.remoteState(ws).installed.skills["demo-skill"].version, "1.1.0");
  // 卸载
  remote.uninstallItem(ws, { kind: "skills", id: "demo-skill" });
  assert.equal(fs.existsSync(path.join(ws, ".openaccio", "skills", "demo-skill")), false);
  assert.equal(remote.remoteState(ws).installed.skills["demo-skill"], undefined);
  await assert.rejects(() => remote.installFromRemote(ws, { kind: "skills", id: "missing" }), /没有该条目/);
}
// 非法索引与插件包路径穿越
{
  assert.throws(() => remote.validateIndex({ skills: [{ id: "../evil" }] }), /id 无效/);
  assert.throws(() => remote.validateIndex(null), /格式无效/);
  assert.throws(() => remote.safeJoin(ws, "../outside.txt"), /非法|越界/);
  assert.throws(() => remote.safeJoin(ws, "/etc/passwd"), /非法|越界/);
  const evil = { id: "evil-plugin", name: "Evil", version: "1.0.0", files: { "../outside.txt": "x" } };
  await assert.rejects(() => remote.installItem(ws, "plugins", evil), /非法|越界/);
  assert.equal(fs.existsSync(path.join(ws, "outside.txt")), false);
}
server.close();
console.log("remote market tests passed");
