#!/usr/bin/env node
/**
 * 上游版本检查：@deepseek-ai/dsh（npm）与 accio work（官网下载配置）。
 * 用法：node scripts/upstream-check.mjs [--fail-on-update]
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DSH_PIN = "0.4.0-rc.1"; // 与 gui/lib/core.js 的 DSH_VERSION 保持一致
const ACCIO_BASELINE = "0.44.2";

function parseVersion(value) {
  const clean = String(value || "").trim().replace(/^v/i, "");
  const [core, pre = ""] = clean.split("-");
  const nums = core.split(".").map((x) => Number(x.replace(/[^0-9].*$/, "")) || 0);
  while (nums.length < 3) nums.push(0);
  return { nums: nums.slice(0, 3), pre };
}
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

async function checkDsh() {
  try {
    const res = await fetch("https://registry.npmjs.org/@deepseek-ai/dsh", { headers: { "User-Agent": "OpenAccio-UpstreamCheck" } });
    if (!res.ok) throw new Error(`npm registry HTTP ${res.status}`);
    const data = await res.json();
    const tags = data["dist-tags"] || {};
    const latest = tags.latest || tags.next || "";
    const versions = Object.keys(data.versions || {});
    return {
      current: DSH_PIN,
      latest,
      update: latest !== "" && compareVersions(latest, DSH_PIN) > 0,
      alpha: tags.alpha || "",
      latestVersions: versions.slice(-5),
    };
  } catch (error) {
    return { current: DSH_PIN, latest: "", update: false, error: String(error.message || error) };
  }
}

async function checkAccio() {
  try {
    const res = await fetch("https://www.accio.com/work?src=f_web_direct", { headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) OpenAccio-UpstreamCheck", Accept: "text/html" } });
    if (!res.ok) throw new Error(`accio page HTTP ${res.status}`);
    const html = await res.text();
    const match = /window\.__BIZ_DATA__\s*=\s*(\{.*?\});/s.exec(html);
    let downloads = [];
    if (match) {
      try {
        const biz = JSON.parse(match[1]);
        downloads = Object.values(biz).filter((v) => typeof v === "string" && /^https?:\/\//.test(v));
      } catch { /* ignore */ }
    }
    const versions = [];
    for (const url of downloads) {
      const m = /\/package\/v([^/]+)\//.exec(url);
      if (m) versions.push(m[1]);
    }
    const latest = versions.sort((a, b) => compareVersions(a, b)).pop() || "";
    return {
      current: ACCIO_BASELINE,
      latest,
      update: latest !== "" && compareVersions(latest, ACCIO_BASELINE) > 0,
      downloadCount: downloads.length,
      note: downloads.length === 0 ? "页面未解析到下载地址（可能需登录/被风控），请人工访问官网核对" : "",
    };
  } catch (error) {
    return { current: ACCIO_BASELINE, latest: "", update: false, error: String(error.message || error) };
  }
}

const result = {
  checkedAt: new Date().toISOString(),
  dsh: await checkDsh(),
  accio: await checkAccio(),
  currentPackageVersion: JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8")).version,
};
console.log(JSON.stringify(result, null, 2));
if (process.argv.includes("--fail-on-update") && (result.dsh.update || result.accio.update)) process.exit(1);
