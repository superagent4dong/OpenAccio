#!/usr/bin/env python3
"""从 release/OpenAccio-<version>-windows-x64.zip 生成 Windows NSIS 安装器。
在 Linux 上可用 makensis 交叉编译；在 Windows 上需安装 NSIS 并把 makensis 加入 PATH。
"""
import argparse, hashlib, json, shutil, subprocess, sys, tempfile, zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

def sha256(path):
    h = hashlib.sha256()
    with open(path, 'rb') as fh:
        for chunk in iter(lambda: fh.read(1024 * 1024), b''): h.update(chunk)
    return h.hexdigest()

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--zip', default='')
    parser.add_argument('--out', default='')
    parser.add_argument('--makensis', default='makensis')
    args = parser.parse_args()
    version = json.load(open(ROOT / 'package.json', encoding='utf-8'))['version']
    zip_path = Path(args.zip) if args.zip else ROOT / 'release' / f'OpenAccio-{version}-windows-x64.zip'
    if not zip_path.exists():
        print(f'缺少便携包：{zip_path}，请先运行 python3 scripts/build-windows-gui.py', file=sys.stderr)
        return 2
    out_file = Path(args.out) if args.out else ROOT / 'release' / f'OpenAccio-Setup-{version}-x64.exe'
    out_file.parent.mkdir(parents=True, exist_ok=True)
    tmp = Path(tempfile.mkdtemp(prefix='openaccio-installer-'))
    try:
        with zipfile.ZipFile(zip_path) as zf:
            zf.extractall(tmp)
        candidates = [p for p in tmp.iterdir() if p.is_dir() and (p / 'OpenAccio.exe').exists()]
        if not candidates:
            print('便携包中未找到 OpenAccio.exe', file=sys.stderr)
            return 3
        source = candidates[0]
        cmd = [args.makensis, f'-DVERSION={version}', f'-DSOURCE_DIR={source}', f'-DOUT_FILE={out_file}', str(ROOT / 'installer' / 'OpenAccio.nsi')]
        print('运行：', ' '.join(cmd))
        result = subprocess.run(cmd)
        if result.returncode != 0:
            print('makensis 失败，请确认已安装 NSIS 3.x', file=sys.stderr)
            return result.returncode
        digest = sha256(out_file)
        (out_file.with_suffix(out_file.suffix + '.sha256')).write_text(f'{digest}  {out_file.name}\n', encoding='utf-8')
        print(f'完成：{out_file}（{out_file.stat().st_size / 1024 / 1024:.1f} MB）')
        print('SHA-256:', digest)
        return 0
    finally:
        shutil.rmtree(tmp, ignore_errors=True)

if __name__ == '__main__':
    raise SystemExit(main())
