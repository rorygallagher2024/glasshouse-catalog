"""Rules for catalog entries with "kind": "addon", shared by build-catalog.py and inspect-pr.py.

An add-on is one webOS web app, com.tvweb.addon.<id>, in an .ipk released from
its author's repository. Glasshouse checks the same rules on the TV before it
installs one (server/lib/addons.js in the Glasshouse repository); these checks
catch a package that would fail there before it is listed.
"""

from __future__ import annotations

import io
import json
import re
import tarfile
import time
from pathlib import PurePosixPath
from urllib.parse import urlparse

# The add-on API level the current Glasshouse serves.
API_LEVEL = 4
APP_PREFIX = 'com.tvweb.addon.'
MAX_IPK_BYTES = 30 * 1024 * 1024
MAX_FILES = 5000
MAX_UNPACKED_BYTES = 100 * 1024 * 1024
MAX_JSON_BYTES = 256 * 1024

ID_RE = re.compile(r'^[a-z0-9][a-z0-9-]{0,31}$')
VERSION_RE = re.compile(r'^[0-9]+(\.[0-9]+)*$')
REQUIRES_KEYS = ('glasshouse', 'api', 'webos')
# What an add-on can ask for beyond the open API, as Glasshouse knows them
# (PERMISSIONS in server/lib/addons.js), each with the first Glasshouse that
# has it, shows it to the owner and asks before installing.
PERMISSIONS = {'screen': '0.182.0', 'screenImage': '0.182.0', 'messages': '0.189.0', 'sourceChanges': '0.192.0'}
IPK_MEMBERS = ('debian-binary', 'control.tar.gz', 'data.tar.gz')


def app_id(item_id: str) -> str:
    return APP_PREFIX + item_id


def _is_https(value: object, allow_http_localhost: bool = False) -> bool:
    if not isinstance(value, str) or '\\' in value or not value.strip():
        return False
    p = urlparse(value.strip())
    if p.scheme == 'https' and p.netloc:
        return True
    return allow_http_localhost and p.scheme == 'http' and p.hostname in ('127.0.0.1', 'localhost')


def _is_int(value: object) -> bool:
    return isinstance(value, int) and not isinstance(value, bool)


def check_requires(req: object) -> tuple[list[str], list[str]]:
    """Errors and warnings for an add-on entry's optional "requires"."""
    errors: list[str] = []
    warnings: list[str] = []
    if req is None:
        return errors, warnings
    if not isinstance(req, dict):
        return ['requires must be an object'], warnings
    for key in req:
        if key not in REQUIRES_KEYS:
            warnings.append(f'requires.{key} is not used for add-ons and is ignored')
    if 'glasshouse' in req:
        gv = req['glasshouse']
        if not isinstance(gv, str) or not VERSION_RE.match(gv.strip()):
            errors.append('requires.glasshouse must be a version such as "1.2.0"')
    if 'api' in req:
        api = req['api']
        if not _is_int(api) or api < 1:
            errors.append('requires.api must be a whole number, 1 or more')
        elif api > API_LEVEL:
            errors.append(f'requires.api is {api}, but Glasshouse serves add-on API level {API_LEVEL} at most')
    if 'webos' in req:
        wv = req['webos']
        if not _is_int(wv) or wv < 1:
            errors.append('requires.webos must be a whole webOS version, such as 4')
    return errors, warnings


def _ver(text: str) -> tuple[int, ...]:
    return tuple(int(p) for p in text.strip().split('.'))


def check_permissions(perms: object, where: str) -> list[str]:
    """Errors for a permissions list, in the entry or in addon.json."""
    if perms is None:
        return []
    if not isinstance(perms, list):
        return [f'{where} "permissions" must be a list']
    errors = []
    for p in perms:
        if not isinstance(p, str) or p not in PERMISSIONS:
            errors.append(f'{where} permission {p!r} is not one Glasshouse knows ({", ".join(PERMISSIONS)})')
    return errors


def check_entry(raw: dict, allow_http_localhost: bool = False) -> tuple[list[str], list[str]]:
    """Errors and warnings for the registry fields of an add-on entry.

    The fields every remote entry needs (name, description, author, licence,
    version, sha256) are checked by the callers as for other kinds; this adds
    what is particular to add-ons.
    """
    errors: list[str] = []
    warnings: list[str] = []
    item_id = raw.get('id')
    if not isinstance(item_id, str) or not ID_RE.match(item_id):
        errors.append(f'invalid id {item_id!r}')
    if 'path' in raw:
        errors.append('add-ons cannot be kept in this repository: give the downloadUrl of a tagged release')
    if not _is_https(raw.get('sourceUrl'), allow_http_localhost):
        errors.append('sourceUrl is required for add-ons: an https:// link to the tagged source that was reviewed')
    dl = raw.get('downloadUrl')
    if isinstance(dl, str) and not urlparse(dl.strip()).path.lower().endswith('.ipk'):
        errors.append('downloadUrl must point at the add-on\'s .ipk')
    r_err, r_warn = check_requires(raw.get('requires'))
    errors.extend(r_err)
    warnings.extend(r_warn)
    perms = raw.get('permissions')
    errors.extend(check_permissions(perms, 'the entry\'s'))
    if isinstance(perms, list) and perms:
        req = raw.get('requires') if isinstance(raw.get('requires'), dict) else {}
        if 'sourceChanges' in perms and req.get('api') != 4:
            errors.append('sourceChanges requires API level 4 in the entry')
        gv = req.get('glasshouse')
        known = [p for p in perms if isinstance(p, str) and p in PERMISSIONS]
        since = max((PERMISSIONS[p] for p in known), key=_ver, default=min(PERMISSIONS.values(), key=_ver))
        if not isinstance(gv, str) or not VERSION_RE.match(gv.strip()) or _ver(gv) < _ver(since):
            errors.append(f'an add-on with permissions {", ".join(known)} needs "requires": {{ "glasshouse": "{since}" }} or later, '
                          'the first Glasshouse that has them and asks the owner before installing it')
    return errors, warnings


def _safe_parts(name: str) -> tuple[str, ...] | None:
    if name.startswith('/') or '\\' in name:
        return None
    parts = [p for p in PurePosixPath(name).parts if p not in ('', '.')]
    if not parts or any(p == '..' for p in parts):
        return None
    return tuple(parts)


def _ar_members(raw: bytes) -> dict[str, bytes]:
    if not raw.startswith(b'!<arch>\n'):
        raise ValueError('not an .ipk (ar) archive')
    members: dict[str, bytes] = {}
    pos = 8
    while pos < len(raw):
        if pos + 60 > len(raw):
            raise ValueError('the .ipk is truncated')
        hdr = raw[pos:pos + 60]
        if hdr[58:60] != b'`\n':
            raise ValueError('corrupt ar header in .ipk')
        name = hdr[0:16].decode('ascii', errors='replace').rstrip(' ').rstrip('/')
        size_text = hdr[48:58].decode('ascii', errors='replace').strip()
        if not size_text.isdigit():
            raise ValueError('corrupt ar header in .ipk')
        size = int(size_text)
        if name not in IPK_MEMBERS or name in members:
            raise ValueError(f'the .ipk holds an unexpected part: {name[:40]}')
        body = pos + 60
        if body + size > len(raw):
            raise ValueError('the .ipk is truncated')
        members[name] = raw[body:body + size]
        pos = body + size + (size % 2)
    missing = [m for m in IPK_MEMBERS if m not in members]
    if missing:
        raise ValueError('the .ipk is missing ' + ', '.join(missing))
    return members


def _control_package(control_tgz: bytes) -> dict[str, str]:
    with tarfile.open(fileobj=io.BytesIO(control_tgz), mode='r:gz') as tf:
        for member in tf.getmembers():
            parts = _safe_parts(member.name)
            if parts == ('control',) and member.isreg():
                if member.size > MAX_JSON_BYTES:
                    raise ValueError('the .ipk control file is too large')
                fobj = tf.extractfile(member)
                text = fobj.read().decode('utf-8', errors='replace') if fobj else ''
                out: dict[str, str] = {}
                for line in text.splitlines():
                    m = re.match(r'^([A-Za-z][A-Za-z0-9-]*):\s*(.*?)\s*$', line)
                    if m and m.group(1) not in out:
                        out[m.group(1)] = m.group(2)
                return out
    raise ValueError('the .ipk has no control file')


def _check_dates(members: dict[str, bytes]) -> list[str]:
    """webOS 5 treats any warning from tar as a failed check ("ipk verified
    failed"), and its tar warns of a file dated 1970 or in the future."""
    for part in ('control.tar.gz', 'data.tar.gz'):
        with tarfile.open(fileobj=io.BytesIO(members[part]), mode='r:gz') as tf:
            for member in tf.getmembers():
                if member.mtime <= 0 or member.mtime > time.time() + 86400:
                    when = 'in the future' if member.mtime > 0 else '1 January 1970'
                    return [f'{member.name[:80]} in {part} is dated {when}, and webOS 5 refuses to install such a package: '
                            'build the .ipk with a real date on every file']
    return []


def inspect_ipk(raw: bytes, item_id: str) -> dict:
    """Checks an add-on .ipk against the add-on package rules.

    Returns { errors, warnings, notes, files, contents, manifest, appinfo }:
    files lists (path, size) of every regular file in data.tar.gz, and
    contents maps those paths to their bytes, for the capability scan.
    """
    errors: list[str] = []
    warnings: list[str] = []
    notes: list[str] = []
    files: list[tuple[str, int]] = []
    contents: dict[str, bytes] = {}
    want = app_id(item_id)
    result = {'errors': errors, 'warnings': warnings, 'notes': notes, 'files': files,
              'contents': contents, 'manifest': None, 'appinfo': None}

    try:
        members = _ar_members(raw)
        control = _control_package(members['control.tar.gz'])
        errors.extend(_check_dates(members))
    except (ValueError, tarfile.TarError, EOFError, OSError) as exc:
        errors.append(str(exc))
        return result

    package = control.get('Package', '')
    if package != want:
        errors.append(f'the package is named {package or "(none)"!r}; an add-on\'s package must be {want}')

    apps: list[str] = []
    services: list[str] = []
    total = 0
    try:
        with tarfile.open(fileobj=io.BytesIO(members['data.tar.gz']), mode='r:gz') as tf:
            for member in tf.getmembers():
                parts = _safe_parts(member.name)
                if parts is None:
                    errors.append(f'unsafe path in the .ipk: {member.name[:80]}')
                    continue
                rel = '/'.join(parts)
                if member.issym() or member.islnk():
                    errors.append(f'links are not allowed in an add-on: {rel}')
                    continue
                if not (member.isdir() or member.isreg()):
                    errors.append(f'unsupported file type in the .ipk: {rel}')
                    continue
                if len(parts) >= 4 and parts[:2] == ('usr', 'palm'):
                    if parts[2] == 'services' and parts[3] not in services:
                        services.append(parts[3])
                    elif parts[2] == 'applications' and parts[3] not in apps:
                        apps.append(parts[3])
                if member.isdir():
                    continue
                total += member.size
                if len(files) + 1 > MAX_FILES or total > MAX_UNPACKED_BYTES:
                    errors.append(f'the .ipk unpacks to more than {MAX_FILES} files or {MAX_UNPACKED_BYTES} bytes')
                    return result
                fobj = tf.extractfile(member)
                data = fobj.read() if fobj else b''
                files.append((rel, len(data)))
                contents[rel] = data
                if data.startswith(b'\x7fELF'):
                    errors.append(f'native ELF binary not allowed: {rel}')
    except (tarfile.TarError, EOFError, OSError) as exc:
        errors.append(f'the .ipk data archive could not be read: {exc}')
        return result

    if services:
        errors.append('an add-on may not include a background service: ' + ', '.join(services))
    if apps != [want]:
        found = ', '.join(apps) if apps else 'none'
        errors.append(f'an add-on must be a single web app named {want} (found: {found})')

    app_dir = f'usr/palm/applications/{want}'
    appinfo_raw = contents.get(f'{app_dir}/appinfo.json')
    if appinfo_raw is None:
        if want in apps:
            errors.append(f'{app_dir}/appinfo.json is missing')
    else:
        try:
            ai = json.loads(appinfo_raw.decode('utf-8'))
        except (ValueError, UnicodeDecodeError) as exc:
            ai = None
            errors.append(f'appinfo.json could not be read: {exc}')
        if ai is not None:
            if not isinstance(ai, dict) or ai.get('id') != want:
                errors.append(f'appinfo.json must have "id": "{want}"')
            else:
                result['appinfo'] = ai
                icon = ai.get('icon')
                if not isinstance(icon, str) or not icon.strip():
                    errors.append('appinfo.json must name an icon: webOS installs an app without one but never lists or opens it')
                elif _safe_parts(icon.strip()) is None or f'{app_dir}/{icon.strip()}' not in contents:
                    warnings.append(f'appinfo.json names the icon {icon.strip()!r}, which is not in the package')
                if ai.get('type', 'web') != 'web':
                    errors.append(f'appinfo.json "type" must be "web" (found {ai.get("type")!r})')

    manifest_raw = contents.get(f'{app_dir}/addon.json')
    if manifest_raw is None:
        if want in apps:
            errors.append(f'{app_dir}/addon.json is missing: an add-on declares its API level there')
    else:
        try:
            m = json.loads(manifest_raw.decode('utf-8'))
        except (ValueError, UnicodeDecodeError) as exc:
            m = None
            errors.append(f'addon.json could not be read: {exc}')
        if m is not None:
            api = m.get('api') if isinstance(m, dict) else None
            if not isinstance(m, dict):
                errors.append('addon.json must be a JSON object')
            elif not _is_int(api) or api < 1:
                errors.append('addon.json "api" must be a whole number, 1 or more')
            elif api > API_LEVEL:
                errors.append(f'addon.json asks for add-on API level {api}; Glasshouse serves level {API_LEVEL} at most')
            else:
                p_err = check_permissions(m.get('permissions'), 'addon.json')
                errors.extend(p_err)
                result['manifest'] = m
                perms = m.get('permissions') if isinstance(m.get('permissions'), list) else []
                if 'sourceChanges' in perms and api < 4:
                    errors.append('sourceChanges requires API level 4 in addon.json')
                if perms and not p_err:
                    notes.append('addon.json: permissions ' + ', '.join(sorted(set(perms))))
                settings = m.get('settings') if isinstance(m.get('settings'), list) else []
                actions = m.get('actions') if isinstance(m.get('actions'), list) else []
                notes.append(f'addon.json: API level {api}, {len(settings)} setting(s), {len(actions)} action(s)')

    return result


def cross_check(raw: dict, inspected: dict) -> tuple[list[str], list[str]]:
    """Compares the registry entry with what the package says of itself."""
    errors: list[str] = []
    warnings: list[str] = []
    m = inspected.get('manifest')
    req = raw.get('requires') if isinstance(raw.get('requires'), dict) else {}
    if m and _is_int(req.get('api')) and req['api'] != m.get('api'):
        errors.append(f'requires.api is {req["api"]} but addon.json says {m.get("api")}: they must match')
    if m:
        listed = raw.get('permissions') if isinstance(raw.get('permissions'), list) else []
        declared = m.get('permissions') if isinstance(m.get('permissions'), list) else []
        if sorted(set(listed)) != sorted(set(declared)):
            errors.append(f'the entry lists permissions {sorted(set(listed))} but addon.json declares {sorted(set(declared))}: '
                          'list the same ones, so the catalog shows what the add-on gets')
    ai = inspected.get('appinfo')
    version = str(raw.get('version', '')).strip()
    if ai and isinstance(ai.get('version'), str) and version and ai['version'].strip() != version:
        warnings.append(f'appinfo.json version {ai["version"]!r} differs from the entry\'s version {version!r}')
    return errors, warnings
