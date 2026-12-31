"use strict";
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { Readable } = require("node:stream");

function parseVersion(value) {
  const clean = String(value || "").trim().replace(/^v/i, "");
  const [core, pre = ""] = clean.split("-");
  const nums = core.split(".").map((x) => Number(x.replace(/[^0-9].*$/, "")) || 0);
  while (nums.length < 3) nums.push(0);
  return { nums: nums.slice(0, 3), pre };
}

/** 语义化版本比较：a>b 返回 1，a<b 返回 -1，相等 0。 */
function compareVersions(a, b) {
  const av = parseVersion(a); const bv = parseVersion(b);
  for (let i = 0; i < 3; i += 1) {
    if (av.nums[i] > bv.nums[i]) return 1;
    if (av.nums[i] < bv.nums[i]) return -1;
  }
  if (av.pre === bv.pre) return 0;
  if (av.pre === "") return 1;
  if (bv.pre === "") return -1;
  return av.pre > bv.pre ? 1 : -1;
}

async function checkForUpdate({ repo, currentVersion, fetchImpl = fetch }) {
  const res = await fetchImpl(`https://api.github.com/repos/${repo}/releases/latest`, {
    headers: { Accept: "application/vnd.github+json", "User-Agent": "OpenAccio-Desktop" },
  });
  if (!res.ok) throw new Error(`GitHub Releases 请求失败：HTTP ${res.status}`);
  const release = await res.json();
  const latestVersion = String(release.tag_name || "").replace(/^v/i, "");
  const available = latestVersion !== "" && compareVersions(latestVersion, currentVersion) > 0;
  const assets = Array.isArray(release.assets) ? release.assets : [];
  const asset = assets.find((a) => /-windows-x64\.zip$/i.test(a.name)) || null;
  const checksumAsset = assets.find((a) => /-windows-x64\.zip\.sha256$/i.test(a.name)) || null;
  return { available, currentVersion, latestVersion, releaseUrl: release.html_url || "", notes: release.body || "", publishedAt: release.published_at || "", asset, checksumAsset };
}

async function downloadFile(url, dest, { fetchImpl = fetch, expectedSha256, onProgress } = {}) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const res = await fetchImpl(url, { headers: { "User-Agent": "OpenAccio-Desktop" } });
  if (!res.ok) throw new Error(`下载失败：HTTP ${res.status}`);
  const total = Number(res.headers.get("content-length") || 0);
  const tmp = `${dest}.part`;
  const out = fs.createWriteStream(tmp);
  const hash = crypto.createHash("sha256");
  let received = 0;
  const body = res.body;
  if (!body) throw new Error("下载响应为空");
  for await (const chunk of Readable.fromWeb(body)) {
    hash.update(chunk); received += chunk.length;
    if (!out.write(chunk)) await new Promise((r) => out.once("drain", r));
    if (typeof onProgress === "function") onProgress({ received, total });
  }
  await new Promise((resolve, reject) => out.end((error) => (error ? reject(error) : resolve())));
  const digest = hash.digest("hex");
  if (expectedSha256 && digest.toLowerCase() !== String(expectedSha256).trim().toLowerCase()) {
    fs.rmSync(tmp, { force: true });
    throw new Error(`SHA-256 校验失败：期望 ${expectedSha256}，实际 ${digest}`);
  }
  fs.rmSync(dest, { force: true });
  fs.renameSync(tmp, dest);
  return { path: dest, size: received, sha256: digest };
}

async function fetchChecksum(url, { fetchImpl = fetch } = {}) {
  const res = await fetchImpl(url, { headers: { "User-Agent": "OpenAccio-Desktop" } });
  if (!res.ok) throw new Error(`校验文件下载失败：HTTP ${res.status}`);
  const text = await res.text();
  return text.trim().split(/\s+/)[0] || "";
}

module.exports = { parseVersion, compareVersions, checkForUpdate, downloadFile, fetchChecksum };
