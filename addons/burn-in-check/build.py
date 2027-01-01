#!/usr/bin/env python3
"""Builds the add-on's .ipk from app/ into dist/ and prints its SHA-256.

The same source always gives the same file, so the checksum in registry.json
can be checked by anyone.
"""
import gzip
import hashlib
import io
import json
import tarfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
# The date on every file: a fixed one, 1 January 2015. webOS 5 refuses a
# package dated 1970, tarfile's default, or later than the TV's own clock.
MTIME = 1420070400


def tgz(files):
    raw = io.BytesIO()
    with tarfile.open(fileobj=raw, mode='w', format=tarfile.USTAR_FORMAT) as tf:
        dirs = sorted({str(p) for name in files for p in Path(name).parents if str(p) != '.'})
        for d in dirs:
            ti = tarfile.TarInfo('./' + d)
            ti.type, ti.mode, ti.mtime = tarfile.DIRTYPE, 0o755, MTIME
            tf.addfile(ti)
        for name in sorted(files):
            ti = tarfile.TarInfo('./' + name)
            ti.size, ti.mode, ti.mtime = len(files[name]), 0o644, MTIME
            tf.addfile(ti, io.BytesIO(files[name]))
    return gzip.compress(raw.getvalue(), 9, mtime=0)


def ar(members):
    out = b'!<arch>\n'
    for name, data in members:
        out += b'%-16s%-12d%-6d%-6d%-8s%-10d`\n' % (name.encode(), MTIME, 0, 0, b'100644', len(data))
        out += data + (b'\n' if len(data) % 2 else b'')
    return out


def build():
    info = json.loads((HERE / 'app/appinfo.json').read_text())
    app, version = info['id'], info['version']
    files = {f'usr/palm/applications/{app}/{p.name}': p.read_bytes() for p in sorted((HERE / 'app').iterdir()) if not p.name.startswith('.')}
    pkg = {'app': app, 'id': app, 'loc_name': info['title'], 'vendor': info['vendor'], 'version': version}
    files[f'usr/palm/packages/{app}/packageinfo.json'] = (json.dumps(pkg, indent=2) + '\n').encode()
    size = sum(len(d) for d in files.values())
    control = (f'Package: {app}\nVersion: {version}\nSection: misc\nPriority: optional\nArchitecture: all\n'
               f'Installed-Size: {size}\nMaintainer: {info["vendor"]}\nDescription: {info["title"]}\n'
               'webOS-Package-Format-Version: 2\n')
    ipk = ar([('debian-binary', b'2.0\n'), ('control.tar.gz', tgz({'control': control.encode()})), ('data.tar.gz', tgz(files))])
    return f'{app}_{version}_all.ipk', ipk


if __name__ == '__main__':
    name, ipk = build()
    out = HERE / 'dist' / name
    out.parent.mkdir(exist_ok=True)
    out.write_bytes(ipk)
    print(f'{out.relative_to(HERE)}  {len(ipk)} bytes\nsha256 {hashlib.sha256(ipk).hexdigest()}')
