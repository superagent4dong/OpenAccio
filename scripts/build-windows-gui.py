#!/usr/bin/env python3
"""构建 OpenAccio Windows 桌面版便携包（Electron + Node 运行时 + OpenAccio bundle）。

用法：python3 scripts/build-windows-gui.py [--version 0.2.0] [--electron 45.8.3] [--node 22.23.2]
"""
import argparse, hashlib, json, os, shutil, subprocess, sys, tempfile, zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def run(cmd):
    subprocess.run(cmd, check=True)


def download(url, dest):
    if dest.exists() and dest.stat().st_size > 1_000_000:
        return
    print(f"下载 {url}")
    dest.parent.mkdir(parents=True, exist_ok=True)
    run(["curl", "-sSL", "--retry", "3", "--retry-delay", "2", "-o", str(dest), url])


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--electron", default="45.8.3")
    ap.add_argument("--node", default="22.23.2")
    ap.add_argument("--version", default=None)
    ap.add_argument("--out", default=str(ROOT / "release"))
    args = ap.parse_args()

    version = args.version or json.loads((ROOT / "package.json").read_text(encoding="utf-8"))["version"]
    cache = ROOT / ".cache" / "gui-build"
    electron_zip = cache / f"electron-v{args.electron}-win32-x64.zip"
    node_zip = cache / f"node-v{args.node}-win-x64.zip"
    download(f"https://github.com/electron/electron/releases/download/v{args.electron}/electron-v{args.electron}-win32-x64.zip", electron_zip)
    download(f"https://nodejs.org/dist/v{args.node}/node-v{args.node}-win-x64.zip", node_zip)

    stage = Path(tempfile.mkdtemp(prefix="openaccio-gui-build-"))
    try:
        app_dir = stage / "resources" / "app"
        shutil.copytree(ROOT / "gui", app_dir, ignore=shutil.ignore_patterns("node_modules", ".DS_Store", "*.log"))
        shutil.copy2(ROOT / "lib" / "alibaba.cjs", app_dir / "lib" / "alibaba.cjs")
        (app_dir / "lib" / "alibaba.js").write_text('module.exports = require("./alibaba.cjs");\n', encoding="utf-8")
        shutil.copy2(ROOT / "lib" / "schema.cjs", app_dir / "lib" / "schema.cjs")
        (app_dir / "lib" / "schema.js").write_text('module.exports = require("./schema.cjs");\n', encoding="utf-8")
        shutil.copy2(ROOT / "lib" / "accio-work.cjs", app_dir / "lib" / "accio-work.cjs")
        (app_dir / "lib" / "accio-work.js").write_text('module.exports = require("./accio-work.cjs");\n', encoding="utf-8")
        for name in ("shopify", "woocommerce"):
            shutil.copy2(ROOT / "lib" / f"{name}.cjs", app_dir / "lib" / f"{name}.cjs")
            (app_dir / "lib" / f"{name}.js").write_text(f'module.exports = require("./{name}.cjs");\n', encoding="utf-8")
        bundle_dir = stage / "resources" / "openaccio-bundle"
        bundle_dir.mkdir(parents=True, exist_ok=True)
        shutil.copy2(ROOT / "package.json", bundle_dir / "package.json")
        shutil.copy2(ROOT / "cordis.patch.yml", bundle_dir / "cordis.patch.yml")
        shutil.copytree(ROOT / "lib", bundle_dir / "lib")
        shutil.copy2(node_zip, stage / "resources" / "node-win-x64.zip")

        out_dir = Path(args.out)
        out_dir.mkdir(parents=True, exist_ok=True)
        out_zip = out_dir / f"OpenAccio-{version}-windows-x64.zip"
        prefix = f"OpenAccio-{version}"
        print(f"打包 {out_zip} ...")
        with zipfile.ZipFile(electron_zip) as src, zipfile.ZipFile(out_zip, "w", zipfile.ZIP_DEFLATED, compresslevel=6) as dst:
            for info in src.infolist():
                name = info.filename
                if name in ("resources/default_app.asar",):
                    continue
                target_name = "OpenAccio.exe" if name == "electron.exe" else name
                target = f"{prefix}/{target_name}"
                zi = zipfile.ZipInfo(target, date_time=info.date_time)
                zi.compress_type = zipfile.ZIP_STORED if info.is_dir() else zipfile.ZIP_DEFLATED
                zi.external_attr = info.external_attr
                if info.is_dir():
                    dst.writestr(zi, b"")
                else:
                    with src.open(info) as fsrc, dst.open(zi, "w") as fdst:
                        shutil.copyfileobj(fsrc, fdst, 1024 * 1024)
            for rel in ("resources/app", "resources/openaccio-bundle", "resources/node-win-x64.zip"):
                p = stage / rel
                if p.is_file():
                    dst.write(p, f"{prefix}/{rel}")
                    continue
                for f in sorted(p.rglob("*")):
                    if f.is_dir():
                        continue
                    dst.write(f, f"{prefix}/{rel}/{f.relative_to(p).as_posix()}")
        digest = sha256_file(out_zip)
        checksum = out_zip.with_suffix(out_zip.suffix + ".sha256")
        checksum.write_text(f"{digest}  {out_zip.name}\n", encoding="utf-8")
        print(f"完成：{out_zip}（{out_zip.stat().st_size / 1024 / 1024:.1f} MB）")
        print(f"SHA-256: {digest}")
    finally:
        shutil.rmtree(stage, ignore_errors=True)


if __name__ == "__main__":
    main()
