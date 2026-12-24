"""The add-ons kept as source in addons/ build into packages the catalog accepts."""
import importlib.util
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'scripts'))
import addon_rules  # noqa: E402


class AddonSources(unittest.TestCase):
    def test_each_builds_and_passes(self):
        for script in sorted(ROOT.glob('addons/*/build.py')):
            item_id = script.parent.name
            with self.subTest(item_id):
                spec = importlib.util.spec_from_file_location('build', script)
                mod = importlib.util.module_from_spec(spec)
                spec.loader.exec_module(mod)
                name, ipk = mod.build()
                got = addon_rules.inspect_ipk(ipk, item_id)
                self.assertEqual(got['errors'] + got['warnings'], [])
                self.assertEqual(name, f"{addon_rules.app_id(item_id)}_{got['appinfo']['version']}_all.ipk")
                self.assertEqual(mod.build()[1], ipk, 'the same source gives the same file')


if __name__ == '__main__':
    unittest.main()
