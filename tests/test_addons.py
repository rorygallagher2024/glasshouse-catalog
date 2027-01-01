"""Tests for the "addon" kind: registry fields, .ipk rules, and the PR inspection.

Run with: python3 -m unittest discover -s tests
"""

from __future__ import annotations

import contextlib
import hashlib
import http.server
import importlib.util
import io
import json
import sys
import tarfile
import tempfile
import threading
import time
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'scripts'))

import addon_rules  # noqa: E402


def load_script(name: str):
    spec = importlib.util.spec_from_file_location(name.replace('-', '_'), ROOT / 'scripts' / f'{name}.py')
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


inspect_pr = load_script('inspect-pr')
build_catalog = load_script('build-catalog')

ELF = b'\x7fELF\x01\x01\x01' + b'\x00' * 9 + b'\x02\x00\x28\x00' + b'\x00' * 40


def tgz(files: dict[str, bytes], links: dict[str, str] | None = None, mtime: int = 1420070400) -> bytes:
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode='w:gz') as tf:
        for name, data in files.items():
            info = tarfile.TarInfo(name)
            info.size, info.mtime = len(data), mtime
            tf.addfile(info, io.BytesIO(data))
        for name, target in (links or {}).items():
            info = tarfile.TarInfo(name)
            info.type, info.mtime = tarfile.SYMTYPE, mtime
            info.linkname = target
            tf.addfile(info)
    return buf.getvalue()


def ar(members: list[tuple[str, bytes]]) -> bytes:
    out = bytearray(b'!<arch>\n')
    for name, data in members:
        hdr = f'{name + "/":<16}{0:<12}{0:<6}{0:<6}{"100644":<8}{len(data):<10}'.encode('ascii') + b'`\n'
        out += hdr + data
        if len(data) % 2:
            out += b'\n'
    return bytes(out)


def make_ipk(item_id: str = 'glance', package: str | None = None, appinfo: dict | None = None,
             addon_json: object = None, extra: dict[str, bytes] | None = None,
             apps: list[str] | None = None, links: dict[str, str] | None = None,
             drop: tuple[str, ...] = (), control_date: int = 1420070400, data_date: int = 1420070400) -> bytes:
    app = addon_rules.app_id(item_id)
    package = package or app
    ai = appinfo if appinfo is not None else {
        'id': app, 'title': 'TV at a Glance', 'version': '1.0.0', 'type': 'web',
        'main': 'index.html', 'icon': 'icon.png',
    }
    manifest = addon_json if addon_json is not None else {'api': 1, 'settings': [], 'actions': [{'id': 'compact', 'label': 'Open compact'}]}
    base = f'usr/palm/applications/{app}'
    files = {
        f'{base}/appinfo.json': json.dumps(ai).encode(),
        f'{base}/index.html': b'<!doctype html><script>var x = new XMLHttpRequest();</script>',
        f'{base}/icon.png': b'\x89PNG\r\n\x1a\n' + b'\x00' * 16,
        f'{base}/addon.json': (manifest if isinstance(manifest, bytes) else json.dumps(manifest).encode()),
        f'usr/palm/packages/{app}/packageinfo.json': json.dumps({'id': app, 'version': '1.0.0', 'app': app}).encode(),
    }
    for other in apps or []:
        files[f'usr/palm/applications/{other}/appinfo.json'] = json.dumps({'id': other, 'icon': 'icon.png'}).encode()
    files.update(extra or {})
    for name in drop:
        files.pop(name.replace('{base}', base), None)
    control = f'Package: {package}\nVersion: 1.0.0\nArchitecture: all\n'.encode()
    return ar([
        ('debian-binary', b'2.0\n'),
        ('control.tar.gz', tgz({'./control': control}, mtime=control_date)),
        ('data.tar.gz', tgz(files, links, data_date)),
    ])


def good_entry(**over) -> dict:
    e = {
        'kind': 'addon',
        'id': 'glance',
        'repo': 'someone/glasshouse-glance',
        'tag': 'v1.0.0',
        'downloadUrl': 'https://github.com/someone/glasshouse-glance/releases/download/v1.0.0/com.tvweb.addon.glance_1.0.0_all.ipk',
        'sha256': '0' * 64,
        'sourceUrl': 'https://github.com/someone/glasshouse-glance/tree/v1.0.0',
        'author': 'Someone',
        'license': 'MIT',
        'version': '1.0.0',
        'name': {'en': 'TV at a Glance'},
        'description': {'en': 'The TV\'s name, input, volume and uptime at a glance.'},
        'requires': {'glasshouse': '0.182.0', 'api': 1, 'webos': 4},
    }
    e.update(over)
    return e


class EntryFields(unittest.TestCase):
    def test_good_entry(self):
        self.assertEqual(addon_rules.check_entry(good_entry()), ([], []))

    def test_source_url_required(self):
        e = good_entry()
        del e['sourceUrl']
        errors, _ = addon_rules.check_entry(e)
        self.assertTrue(any('sourceUrl is required' in x for x in errors))
        errors, _ = addon_rules.check_entry(good_entry(sourceUrl='http://example.com/x'))
        self.assertTrue(any('sourceUrl is required' in x for x in errors))

    def test_no_in_repo_path(self):
        errors, _ = addon_rules.check_entry(good_entry(path='packages/addons/glance'))
        self.assertTrue(any('cannot be kept in this repository' in x for x in errors))

    def test_download_must_be_ipk(self):
        errors, _ = addon_rules.check_entry(good_entry(downloadUrl='https://example.com/glance.zip'))
        self.assertTrue(any('.ipk' in x for x in errors))

    def test_permissions(self):
        newer = {'glasshouse': '0.182.0', 'api': 1}
        self.assertEqual(addon_rules.check_entry(good_entry(permissions=['screen'], requires=newer)), ([], []))
        errors, _ = addon_rules.check_entry(good_entry(permissions=['screen'], requires={'glasshouse': '0.181.0'}))
        self.assertTrue(any('0.182.0' in e for e in errors), errors)
        errors, _ = addon_rules.check_entry(good_entry(permissions=['screen'], requires={'api': 1}))
        self.assertTrue(any('0.182.0' in e for e in errors), errors)
        errors, _ = addon_rules.check_entry(good_entry(permissions=['files'], requires=newer))
        self.assertTrue(any("'files' is not one Glasshouse knows" in e for e in errors), errors)
        self.assertEqual(addon_rules.check_entry(good_entry(permissions=[])), ([], []))
        errors, _ = addon_rules.check_entry(good_entry(permissions=[['screen']], requires=newer))
        self.assertTrue(errors)
        # Messages came later than the others, with API level 3.
        messages = {'glasshouse': '0.189.0', 'api': 3}
        self.assertEqual(addon_rules.check_entry(good_entry(permissions=['messages'], requires=messages)), ([], []))
        errors, _ = addon_rules.check_entry(good_entry(permissions=['screen', 'messages'], requires={'glasshouse': '0.188.2', 'api': 3}))
        self.assertTrue(any('0.189.0' in e for e in errors), errors)
        self.assertEqual(addon_rules.check_entry(good_entry(permissions=['screen', 'screenImage'], requires=newer)), ([], []))

    def test_source_changes(self):
        for api, version, valid in [(4, '0.192.0', True), (3, '0.192.0', False), (4, '0.191.0', False)]:
            entry = good_entry(permissions=['sourceChanges'], requires={'glasshouse': version, 'api': api})
            errors, _ = addon_rules.check_entry(entry)
            self.assertEqual(not errors, valid, errors)

    def test_requires(self):
        bad = [
            {'api': 5}, {'api': 0}, {'api': True}, {'api': '1'}, {'api': 1.5},
            {'glasshouse': 2}, {'glasshouse': 'latest'},
            {'webos': '4'}, {'webos': 0},
        ]
        for req in bad:
            with self.subTest(req=req):
                errors, _ = addon_rules.check_entry(good_entry(requires=req))
                self.assertTrue(errors)
        errors, _ = addon_rules.check_entry(good_entry(requires=[1]))
        self.assertEqual(errors, ['requires must be an object'])
        errors, warnings = addon_rules.check_entry(good_entry(requires={'audio': True}))
        self.assertEqual(errors, [])
        self.assertTrue(warnings)
        e = good_entry()
        del e['requires']
        self.assertEqual(addon_rules.check_entry(e), ([], []))


class Package(unittest.TestCase):
    def errors_of(self, raw: bytes, item_id: str = 'glance') -> list[str]:
        return addon_rules.inspect_ipk(raw, item_id)['errors']

    def assertError(self, raw: bytes, needle: str, item_id: str = 'glance'):
        errors = self.errors_of(raw, item_id)
        self.assertTrue(any(needle in e for e in errors), errors)

    def test_good_package(self):
        res = addon_rules.inspect_ipk(make_ipk(), 'glance')
        self.assertEqual(res['errors'], [])
        self.assertEqual(res['warnings'], [])
        self.assertEqual(res['manifest']['api'], 1)
        self.assertIn('addon.json: API level 1, 0 setting(s), 1 action(s)', res['notes'])

    def test_package_name(self):
        self.assertError(make_ipk(package='com.example.glance'), 'package must be com.tvweb.addon.glance')
        self.assertError(make_ipk(), 'single web app named com.tvweb.addon.other', item_id='other')

    def test_one_app_only(self):
        self.assertError(make_ipk(apps=['com.tvweb.addon.second']), 'single web app')

    def test_appinfo_id(self):
        self.assertError(make_ipk(appinfo={'id': 'com.example', 'icon': 'icon.png'}), 'appinfo.json must have "id"')

    def test_icon_required(self):
        self.assertError(make_ipk(appinfo={'id': 'com.tvweb.addon.glance', 'main': 'index.html'}), 'must name an icon')
        res = addon_rules.inspect_ipk(make_ipk(appinfo={'id': 'com.tvweb.addon.glance', 'icon': 'missing.png'}), 'glance')
        self.assertEqual(res['errors'], [])
        self.assertTrue(any('not in the package' in w for w in res['warnings']))

    def test_no_services(self):
        raw = make_ipk(extra={'usr/palm/services/com.tvweb.addon.glance.service/services.json': b'{}'})
        self.assertError(raw, 'background service')

    def test_no_elf_anywhere(self):
        for where in ('usr/palm/applications/com.tvweb.addon.glance/lib/x.so', 'usr/lib/helper', 'opt/whatever.bin'):
            with self.subTest(where=where):
                self.assertError(make_ipk(extra={where: ELF}), f'native ELF binary not allowed: {where}')

    def test_addon_json(self):
        self.assertError(make_ipk(drop=('{base}/addon.json',)), 'addon.json is missing')
        self.assertError(make_ipk(addon_json=b'{not json'), 'addon.json could not be read')
        self.assertError(make_ipk(addon_json=[1]), 'must be a JSON object')
        for api in ('1', 1.5, True, 0):
            with self.subTest(api=api):
                self.assertError(make_ipk(addon_json={'api': api}), '"api" must be a whole number')
        self.assertError(make_ipk(addon_json={'api': 3, 'permissions': ['sourceChanges']}), 'sourceChanges requires')
        self.assertError(make_ipk(addon_json={'api': 5}), 'API level 5')
        self.assertError(make_ipk(addon_json={}), '"api" must be a whole number')

    def test_links_and_unsafe_paths(self):
        self.assertError(make_ipk(links={'usr/palm/applications/com.tvweb.addon.glance/x': '/etc/passwd'}), 'links are not allowed')
        self.assertError(make_ipk(extra={'../evil': b'x'}), 'unsafe path')

    def test_dates_webos_5_refuses(self):
        self.assertError(make_ipk(control_date=0), 'control in control.tar.gz is dated 1 January 1970')
        self.assertError(make_ipk(data_date=0), 'in data.tar.gz is dated 1 January 1970')
        self.assertError(make_ipk(control_date=int(time.time()) + 7 * 86400), 'is dated in the future')
        self.assertEqual(self.errors_of(make_ipk(control_date=int(time.time()))), [])

    def test_not_an_ipk(self):
        self.assertError(b'PK\x03\x04', 'not an .ipk')
        raw = make_ipk()
        self.assertError(raw + ar([('extra', b'x')])[8:], 'unexpected part')

    def test_cross_check(self):
        res = addon_rules.inspect_ipk(make_ipk(), 'glance')
        self.assertEqual(addon_rules.cross_check(good_entry(), res), ([], []))
        errors, _ = addon_rules.cross_check(good_entry(requires={'api': 1}), {'manifest': {'api': 2}})
        self.assertEqual(errors, ['requires.api is 1 but addon.json says 2: they must match'])
        errors, warnings = addon_rules.cross_check(good_entry(version='1.0.1'), res)
        self.assertEqual(errors, [])
        self.assertTrue(any('differs' in w for w in warnings))


    def test_permissions(self):
        res = addon_rules.inspect_ipk(make_ipk(addon_json={'api': 1, 'permissions': ['screen']}), 'glance')
        self.assertEqual(res['errors'], [])
        self.assertIn('addon.json: permissions screen', res['notes'])
        self.assertError(make_ipk(addon_json={'api': 1, 'permissions': ['microphone']}), "permission 'microphone' is not one Glasshouse knows")
        self.assertError(make_ipk(addon_json={'api': 1, 'permissions': 'screen'}), '"permissions" must be a list')
        # The entry lists the same as the package.
        newer = {'glasshouse': '0.182.0', 'api': 1}
        self.assertEqual(addon_rules.cross_check(good_entry(permissions=['screen'], requires=newer), res), ([], []))
        errors, _ = addon_rules.cross_check(good_entry(), res)
        self.assertTrue(any('list the same ones' in e for e in errors), errors)
        plain = addon_rules.inspect_ipk(make_ipk(), 'glance')
        errors, _ = addon_rules.cross_check(good_entry(permissions=['screen'], requires=newer), plain)
        self.assertTrue(any('list the same ones' in e for e in errors), errors)


@contextlib.contextmanager
def serve(files: dict[str, bytes]):
    class Handler(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            body = files.get(self.path)
            if body is None:
                self.send_response(404)
                self.end_headers()
                return
            self.send_response(200)
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def log_message(self, *args):
            pass

    httpd = http.server.HTTPServer(('127.0.0.1', 0), Handler)
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    try:
        yield f'http://127.0.0.1:{httpd.server_address[1]}'
    finally:
        httpd.shutdown()
        httpd.server_close()


class Inspection(unittest.TestCase):
    def inspect(self, ipk: bytes, **over) -> dict:
        with serve({'/glance.ipk': ipk}) as base:
            entry = good_entry(downloadUrl=f'{base}/glance.ipk', sha256=hashlib.sha256(ipk).hexdigest())
            entry.update(over)
            return inspect_pr.inspect_entry(None, entry, True)

    def test_good_addon_passes(self):
        r = self.inspect(make_ipk())
        self.assertEqual(r['errors'], [])
        self.assertTrue(r['sha_status'].startswith('verified'))
        self.assertIn('usr/palm/applications/com.tvweb.addon.glance/addon.json', [f for f, _ in r['files']])
        self.assertTrue(any('Network access' in w for w in r['warnings']))
        md = inspect_pr.render_markdown([r])
        self.assertIn('**Status:** PASS', md)
        self.assertIn('| `glance` | addon |', md)

    def test_checksum_mismatch(self):
        r = self.inspect(make_ipk(), sha256='f' * 64)
        self.assertEqual(r['sha_status'], 'MISMATCH')
        self.assertTrue(any('SHA-256 mismatch' in e for e in r['errors']))

    def test_bad_package_fails(self):
        r = self.inspect(make_ipk(extra={'usr/lib/x': ELF}))
        self.assertEqual([e for e in r['errors'] if 'ELF' in e], ['native ELF binary not allowed: usr/lib/x'])
        self.assertIn('**Status:** FAIL', inspect_pr.render_markdown([r]))

    def test_requires_api_must_match_manifest(self):
        r = self.inspect(make_ipk(), requires={'api': 1})
        self.assertEqual(r['errors'], [])

    def test_missing_source_url_skips_download(self):
        r = inspect_pr.inspect_entry(None, {k: v for k, v in good_entry().items() if k != 'sourceUrl'}, False)
        self.assertTrue(any('sourceUrl is required' in e for e in r['errors']))
        self.assertEqual(r['sha_status'], 'in-repo')


class BuildCatalog(unittest.TestCase):
    def build(self, items: list[dict], revoked: list[dict] | None = None) -> dict:
        with tempfile.TemporaryDirectory() as tmp:
            reg = {
                'version': 1,
                'baseUrl': 'https://example.github.io/catalog',
                'repoUrl': 'https://github.com/example/catalog',
                'items': items,
            }
            if revoked is not None:
                reg['revoked'] = revoked
            reg_path = Path(tmp) / 'registry.json'
            reg_path.write_text(json.dumps(reg), encoding='utf-8')
            old = build_catalog.REGISTRY_PATH, build_catalog.SITE_DIR
            build_catalog.REGISTRY_PATH, build_catalog.SITE_DIR = reg_path, Path(tmp) / 'site'
            try:
                with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
                    build_catalog.main()
                return json.loads((Path(tmp) / 'site' / 'catalog.json').read_text(encoding='utf-8'))
            finally:
                build_catalog.REGISTRY_PATH, build_catalog.SITE_DIR = old

    def test_addon_listed(self):
        cat = self.build([good_entry()], [{'kind': 'addon', 'id': 'old-one', 'reason': 'Sent data elsewhere.'}])
        item = cat['items'][0]
        self.assertEqual((item['kind'], item['id']), ('addon', 'glance'))
        self.assertEqual(item['sourceUrl'], good_entry()['sourceUrl'])
        self.assertEqual(item['requires'], {'glasshouse': '0.182.0', 'api': 1, 'webos': 4})
        self.assertEqual(cat['revoked'], [{'kind': 'addon', 'id': 'old-one', 'reason': 'Sent data elsewhere.'}])

    def test_addon_permissions_listed(self):
        entry = good_entry(permissions=['screen', 'screen'], requires={'glasshouse': '0.182.0', 'api': 1})
        self.assertEqual(self.build([entry])['items'][0]['permissions'], ['screen'])
        self.assertNotIn('permissions', self.build([good_entry()])['items'][0])

    def test_addon_rules_fail_the_build(self):
        no_src = good_entry()
        del no_src['sourceUrl']
        for entry in (no_src, good_entry(requires={'api': 5}), good_entry(id='Bad_Id')):
            with self.subTest(entry=entry.get('id')), self.assertRaises(SystemExit):
                self.build([entry])


if __name__ == '__main__':
    unittest.main()
