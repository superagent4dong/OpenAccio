/**
 * 创建/修复 DSH profile `openaccio`：
 *   $DSH_HOME/profiles/openaccio/{package.json,cordis.patch.yml}
 * 并把本仓库软链到 profile 的 node_modules/openaccio（零网络、零 install）。
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
export const repoDir = path.resolve(here, "..");
export const profileName = "openaccio";

export function dshHome() {
  const configured = process.env.DSH_HOME ?? "";
  return configured.trim() !== "" ? path.resolve(configured.trim()) : path.join(os.homedir(), ".dsh");
}

export function ensureProfile() {
  const profileDir = path.join(dshHome(), "profiles", profileName);
  const modulesDir = path.join(profileDir, "node_modules");
  fs.mkdirSync(modulesDir, { recursive: true });

  const pkgPath = path.join(profileDir, "package.json");
  let pkg = { name: "dsh-profile-openaccio", private: true, dependencies: {}, dsh: { profile: { bundles: [] } } };
  if (fs.existsSync(pkgPath)) {
    try {
      pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
    } catch (error) {
      throw new Error(`profile package.json 无法解析：${pkgPath}（${error.message}）`);
    }
  }
  pkg.name = pkg.name || "dsh-profile-openaccio";
  pkg.private = true;
  pkg.dependencies = { ...(pkg.dependencies ?? {}), openaccio: pathToFileURL(repoDir).href };
  pkg.dsh = pkg.dsh ?? {};
  pkg.dsh.profile = pkg.dsh.profile ?? {};
  const bundles = Array.isArray(pkg.dsh.profile.bundles) ? pkg.dsh.profile.bundles : [];
  for (const name of ["@deepseek-ai/dsh-base", "@deepseek-ai/dsh-headless", "openaccio"]) {
    if (!bundles.includes(name)) bundles.push(name);
  }
  pkg.dsh.profile.bundles = bundles;
  fs.writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`, "utf8");

  const patchPath = path.join(profileDir, "cordis.patch.yml");
  if (!fs.existsSync(patchPath)) fs.writeFileSync(patchPath, "[]\n", "utf8");

  // Windows 用 junction：无需管理员 / 开发者模式；其它平台用目录软链。
  const linkType = process.platform === "win32" ? "junction" : "dir";
  const real = (value) => {
    try { return fs.realpathSync(value); } catch { return path.resolve(value); }
  };
  const same = (a, b) => (process.platform === "win32" ? a.toLowerCase() === b.toLowerCase() : a === b);
  const target = real(repoDir);
  const link = path.join(modulesDir, "openaccio");
  let linked = false;
  try {
    const stat = fs.lstatSync(link);
    if (stat.isSymbolicLink()) {
      if (!same(real(link), target)) {
        fs.unlinkSync(link);
        fs.symlinkSync(repoDir, link, linkType);
      }
      linked = true;
    } else {
      linked = stat.isDirectory();
    }
  } catch {
    fs.symlinkSync(repoDir, link, linkType);
    linked = true;
  }
  if (!linked) fs.symlinkSync(repoDir, link, linkType);
  return profileDir;
}

if (process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = ensureProfile();
  console.log(`OpenAccio profile 已就绪：${dir}`);
  console.log(`运行：dsh --profile ${profileName} "你的任务"`);
}