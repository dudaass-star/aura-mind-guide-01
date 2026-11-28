"""Regras de versão, identidade e distribuição local."""
import json
from pathlib import Path
import tempfile
import unittest
from scripts.android_release import prepare, version_values


class AndroidReleaseTest(unittest.TestCase):
    def test_code(self):
        self.assertEqual(version_values('1', '1.0.0'), (1, '1.0.0'))
        for value in ('0', '-1', '1;echo', '2100000001'):
            with self.assertRaises(ValueError):
                version_values(value, '1.0.0')

    def test_name_injection_rejected(self):
        with self.assertRaises(ValueError):
            version_values('1', '1.0"; exec()')

    def test_preview_rejected(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            assets = root / 'android/app/src/main/assets'
            assets.mkdir(parents=True)
            (assets / 'capacitor.config.json').write_text(json.dumps({
                'appId': 'br.com.olaaura.app', 'server': {'url': 'https://preview.invalid'}
            }))
            with self.assertRaisesRegex(ValueError, 'nunca a prévia'):
                prepare(root, '1', '1.0.0')

    def test_wrong_identity_rejected(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            assets = root / 'android/app/src/main/assets'
            assets.mkdir(parents=True)
            (assets / 'capacitor.config.json').write_text('{"appId":"app.wrong"}')
            with self.assertRaises(ValueError):
                prepare(root, '1', '1.0.0')
