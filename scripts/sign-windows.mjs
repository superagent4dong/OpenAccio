#!/usr/bin/env node
/**
 * Windows 代码签名：对 OpenAccio.exe 与安装器调用 signtool。
 * 证书只从环境变量读取，不写入仓库：
 *   WINDOWS_CERT_PFX（.pfx 路径） + WINDOWS_CERT_PASSWORD
 *   或 WINDOWS_CERT_SHA1（证书存储中的 SHA-1 指纹，推荐）
 * 可选：WINDOWS_TIMESTAMP_URL、SIGNTOOL。
 * 用法：node scripts/sign-windows.mjs release/OpenAccio-Setup-0.5.0-x64.exe [更多文件]
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
const targets = process.argv.slice(2);
if (targets.length === 0) { console.error("用法：node scripts/sign-windows.mjs <文件...>"); process.exit(2); }
for (const t of targets) if (!fs.existsSync(t)) { console.error("文件不存在：" + t); process.exit(2); }
const pfx = process.env.WINDOWS_CERT_PFX || "";
const sha1 = process.env.WINDOWS_CERT_SHA1 || "";
if (!pfx && !sha1) {
  console.error("未配置代码签名证书。最小补充：证书存储里的 SHA-1（WINDOWS_CERT_SHA1），或 .pfx 路径与密码（WINDOWS_CERT_PFX / WINDOWS_CERT_PASSWORD）。");
  console.error("没有证书时仍可分发未签名安装器，但 Windows SmartScreen 可能提示未知发布者。");
  process.exit(2);
}
const signtool = process.env.SIGNTOOL || "signtool.exe";
const timestamp = process.env.WINDOWS_TIMESTAMP_URL || "http://timestamp.digicert.com";
for (const target of targets) {
  const args = ["sign", "/fd", "sha256", "/td", "sha256", "/tr", timestamp];
  if (pfx) { args.push("/f", pfx); if (process.env.WINDOWS_CERT_PASSWORD) args.push("/p", process.env.WINDOWS_CERT_PASSWORD); }
  else args.push("/sha1", sha1);
  args.push(path.resolve(target));
  console.log("签名：" + target);
  const res = spawnSync(signtool, args, { stdio: "inherit" });
  if (res.error || res.status !== 0) { console.error("签名失败：" + (res.error ? res.error.message : "signtool 退出码 " + res.status)); process.exit(res.status || 1); }
}
console.log("签名完成。建议再运行 signtool verify /pa /all 校验。");
