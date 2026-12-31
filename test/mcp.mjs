import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const core = require("../gui/lib/core.js");
const repoDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const userData = fs.mkdtempSync(path.join(os.tmpdir(), "openaccio-mcp-"));
const saved = core.saveMcpServers(userData, [
  { name: "fs", transport: "stdio", command: "npx", args: ["-y", "@modelcontextprotocol/server-filesystem", "C:\\workspace"], env: { TOKEN: "abc" }, enabled: true },
  { name: "web", transport: "streamable-http", url: "https://example.com/mcp", headers: { Authorization: "Bearer x" }, enabled: true },
  { name: "off", transport: "stdio", command: "node", enabled: false },
  { name: "bad name", transport: "stdio", command: "node" },
]);
assert.equal(saved.length, 3);
assert.equal(core.loadMcpServers(userData).length, 3);
const patch = core.buildProfilePatch(saved);
assert.equal(patch.length, 1);
assert.equal(patch[0].insert.length, 2);
const fsRow = patch[0].insert.find((row) => row.config.serverName === "fs");
assert.equal(fsRow.id, "mcp-fs");
assert.equal(fsRow.name, "@deepseek-ai/dsh-mcp-client");
assert.equal(fsRow.config.command, "npx");
assert.deepEqual(fsRow.config.args, ["-y", "@modelcontextprotocol/server-filesystem", "C:\\workspace"]);
assert.equal(fsRow.config.env.TOKEN, "abc");
const webRow = patch[0].insert.find((row) => row.config.serverName === "web");
assert.equal(webRow.config.transport, "streamable-http");
assert.equal(webRow.config.url, "https://example.com/mcp");
assert.equal(webRow.config.headers.Authorization, "Bearer x");

const bundle = path.join(userData, "bundle");
fs.mkdirSync(bundle, { recursive: true });
fs.copyFileSync(path.join(repoDir, "package.json"), path.join(bundle, "package.json"));
fs.copyFileSync(path.join(repoDir, "cordis.patch.yml"), path.join(bundle, "cordis.patch.yml"));
fs.cpSync(path.join(repoDir, "lib"), path.join(bundle, "lib"), { recursive: true });
const profileDir = core.ensureProfile({ bundleSrc: bundle, dshHome: path.join(userData, "dsh-home"), mcpServers: saved });
const written = JSON.parse(fs.readFileSync(path.join(profileDir, "cordis.patch.yml"), "utf8"));
assert.equal(written[0].insert.length, 2);
assert.ok(fs.existsSync(path.join(profileDir, "node_modules", "openaccio", "cordis.patch.yml")));
console.log("mcp tests passed");
