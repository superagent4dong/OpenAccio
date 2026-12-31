"use strict";
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

function sha256(text) { return crypto.createHash("sha256").update(String(text), "utf8").digest("hex"); }
function resolveKind(kind) { return kind === "skill" ? "skill" : "artifact"; }
function safeName(value) {
  const name = String(value || "").trim();
  if (name === "" || name === "." || name === ".." || /[\\/:*?"<>|]/.test(name)) return null;
  return name;
}
function itemPath(workspace, kind, id) {
  const dataDir = path.join(workspace, ".openaccio");
  if (resolveKind(kind) === "skill") return path.join(dataDir, "skills", id, "SKILL.md");
  return path.join(dataDir, "artifacts", id);
}
function ensureDir(dir) { fs.mkdirSync(dir, { recursive: true }); }

function retryWrite(fn, attempts = 4) {
  let last;
  for (let i = 0; i < attempts; i += 1) {
    try { return fn(); } catch (error) {
      last = error;
      const code = error && error.code;
      if (!["EBUSY", "EPERM", "EACCES", "ENOTEMPTY"].includes(code)) throw error;
      const wait = Date.now() + 50 * (i + 1);
      while (Date.now() < wait) { /* brief synchronous backoff */ }
    }
  }
  throw last;
}

function writeAtomic(file, content) {
  ensureDir(path.dirname(file));
  retryWrite(() => {
    const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, content, "utf8");
    try {
      fs.renameSync(tmp, file);
    } catch (error) {
      try { fs.rmSync(file, { force: true }); } catch { /* ignore */ }
      fs.renameSync(tmp, file);
    }
  });
}

function titleOf(content, fallback) {
  const match = /^#\s+(.+)$/m.exec(String(content || ""));
  return match ? match[1].trim() : fallback;
}

function readItem(workspace, kind, id) {
  const type = resolveKind(kind);
  const name = safeName(id);
  if (name === null) throw new Error("无效的资料 ID");
  const file = itemPath(workspace, type, name);
  if (!fs.existsSync(file)) throw new Error(`资料不存在：${name}`);
  const content = fs.readFileSync(file, "utf8");
  const stat = fs.statSync(file);
  return { kind: type, id: name, title: titleOf(content, name), content, revision: sha256(content), mtimeMs: stat.mtimeMs, path: file };
}

/** 保存资料；artifact 按 revision 做乐观并发控制；冲突返回 {conflict:true,current}。 */
function saveItem(workspace, input) {
  const type = resolveKind(input.kind);
  let id = input.id ? safeName(input.id) : null;
  const contentInput = String(input.content == null ? "" : input.content);
  if (type === "skill") {
    if (id === null) { id = safeName(String(input.title || "").trim().replace(/\s+/g, "-")); }
    if (id === null) throw new Error("技能需要 id 或标题");
  }
  if (type === "artifact" && id !== null) {
    const file = itemPath(workspace, type, id);
    if (fs.existsSync(file)) {
      const currentContent = fs.readFileSync(file, "utf8");
      const currentRevision = sha256(currentContent);
      if (input.expectedRevision && input.expectedRevision !== currentRevision) {
        return { conflict: true, current: readItem(workspace, type, id) };
      }
    }
  }
  if (id === null) {
    id = `artifact-${Date.now().toString(36)}.md`;
  }
  let content = contentInput;
  if (type === "artifact" && input.expectedRevision === undefined && !/^#\s+/m.test(content)) {
    content = `# ${String(input.title || "未命名资料").trim()}\n\n${content}`;
  }
  const file = itemPath(workspace, type, id);
  writeAtomic(file, content);
  return { conflict: false, item: readItem(workspace, type, id) };
}

function deleteItem(workspace, kind, id) {
  const type = resolveKind(kind);
  const name = safeName(id);
  if (name === null) throw new Error("无效的资料 ID");
  const file = itemPath(workspace, type, name);
  if (!fs.existsSync(file)) return { deleted: false };
  fs.rmSync(file, { force: true });
  if (type === "skill") {
    const dir = path.dirname(file);
    try { if (fs.readdirSync(dir).length === 0) fs.rmdirSync(dir); } catch { /* ignore */ }
  }
  return { deleted: true };
}

module.exports = { readItem, saveItem, deleteItem, sha256, writeAtomic };
