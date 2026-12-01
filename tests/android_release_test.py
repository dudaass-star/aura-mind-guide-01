"""Regras de versão, identidade e distribuição local."""
import json
from pathlib import Path
import tempfile
import unittest
from scripts.android_release import prepare, prepare_firebase, version_values


class AndroidReleaseTest(unittest.TestCase):
    def firebase_root(self, directory, package='br.com.olaaura.app'):
        root = Path(directory)
        (root / 'native/android').mkdir(parents=True)
        (root / 'android/app').mkdir(parents=True)
        (root / 'native/android/google-services.json').write_text(json.dumps({
            'configuration_version': '1',
            'client': [{'client_info': {'android_client_info': {'package_name': package}}}]
        }))
        (root / 'android/build.gradle').write_text("classpath 'com.google.gms:google-services:4.4.4'")
        (root / 'android/app/build.gradle').write_text("apply plugin: 'com.google.gms.google-services'")
        return root

    def test_firebase_config_copied(self):
        with tempfile.TemporaryDirectory() as directory:
            root = self.firebase_root(directory)
            prepare_firebase(root)
            self.assertEqual((root / 'android/app/google-services.json').read_bytes(),
                             (root / 'native/android/google-services.json').read_bytes())

    def test_firebase_wrong_package_rejected(self):
        with tempfile.TemporaryDirectory() as directory:
            root = self.firebase_root(directory, 'app.wrong')
            with self.assertRaisesRegex(ValueError, 'Pacote Firebase'):
                prepare_firebase(root)

    def test_missing_google_plugin_rejected(self):
        with tempfile.TemporaryDirectory() as directory:
            root = self.firebase_root(directory)
            (root / 'android/app/build.gradle').write_text('')
            with self.assertRaisesRegex(ValueError, 'plugin Google'):
                prepare_firebase(root)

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
