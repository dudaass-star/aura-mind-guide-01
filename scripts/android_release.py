"""Prepara o projeto Android temporário sem alterar o site."""
import json
import os
from pathlib import Path
import re
import shutil


def prepare_firebase(root: Path):
    """Copia só a configuração pública; o modelo Capacitor já aplica o plugin Google."""
    source = root / 'native/android/google-services.json'
    data = json.loads(source.read_text())
    if 'private_key' in data or data.get('configuration_version') != '1':
        raise ValueError('Configuração pública Firebase inválida.')
    packages = [c.get('client_info', {}).get('android_client_info', {}).get('package_name')
                for c in data.get('client', [])]
    if 'br.com.olaaura.app' not in packages:
        raise ValueError('Pacote Firebase diferente da identidade aprovada.')
    app = root / 'android/app'
    if "com.google.gms.google-services" not in (app / 'build.gradle').read_text():
        raise ValueError('Modelo Android sem plugin Google Services.')
    if "com.google.gms:google-services:" not in (root / 'android/build.gradle').read_text():
        raise ValueError('Modelo Android sem dependência Google Services.')
    shutil.copyfile(source, app / 'google-services.json')


def version_values(code: str, name: str):
    if not re.fullmatch(r'[1-9][0-9]*', code) or int(code) > 2100000000:
        raise ValueError('Código da versão inválido.')
    if not re.fullmatch(r'[0-9]+\.[0-9]+\.[0-9]+', name):
        raise ValueError('Use uma versão como 1.0.0.')
    return int(code), name


def prepare(root: Path, code: str, name: str):
    code, name = version_values(code, name)
    app = root / 'android/app'
    assets = app / 'src/main/assets'
    config = json.loads((assets / 'capacitor.config.json').read_text())
    if config.get('appId') != 'br.com.olaaura.app' or config.get('server', {}).get('url'):
        raise ValueError('Identidade aprovada e arquivos locais obrigatórios; nunca a prévia.')
    prepare_firebase(root)
    gradle = app / 'build.gradle'
    text, matches = re.subn(r'versionCode \d+', f'versionCode {code}', gradle.read_text())
    if matches != 1:
        raise ValueError('Modelo inesperado: versionCode.')
    text, matches = re.subn(r'versionName "[^"]+"', f'versionName "{name}"', text)
    if matches != 1:
        raise ValueError('Modelo inesperado: versionName.')
    gradle.write_text(text + "\napply from: 'release-signing.gradle'\n")
    (app / 'release-signing.gradle').write_text('''
android {
    signingConfigs {
        release {
            storeFile file(System.getenv('ANDROID_KEYSTORE_PATH'))
            storePassword System.getenv('ANDROID_KEYSTORE_PASSWORD')
            keyAlias System.getenv('ANDROID_KEY_ALIAS')
            keyPassword System.getenv('ANDROID_KEY_PASSWORD')
        }
    }
    buildTypes { release { signingConfig signingConfigs.release } }
}
''')
    manifest = app / 'src/main/AndroidManifest.xml'
    text = manifest.read_text().replace('android:allowBackup="true"', 'android:allowBackup="false"')
    text = text.replace('<application', '<application android:usesCleartextTraffic="false"', 1)
    text = text.replace('</application>', '<meta-data android:name="com.google.firebase.messaging.default_notification_channel_id" android:value="aura" />\n</application>')
    text = text.replace('</manifest>', '<uses-permission android:name="android.permission.RECORD_AUDIO" />\n</manifest>')
    manifest.write_text(text)
    index = assets / 'public/index.html'
    text = index.read_text().replace('<head>', '<head><script>if(location.pathname === "/") location.replace("/meu-espaco" + location.search + location.hash);</script>', 1)
    index.write_text(text)
    from PIL import Image
    image = Image.open(root / 'public/aura-icon-512.png').convert('RGBA')
    res = app / 'src/main/res'
    for density, size in {'mdpi':48, 'hdpi':72, 'xhdpi':96, 'xxhdpi':144, 'xxxhdpi':192}.items():
        folder = res / f'mipmap-{density}'
        folder.mkdir(exist_ok=True)
        for filename in ('ic_launcher.png', 'ic_launcher_round.png'):
            image.resize((size, size), Image.Resampling.LANCZOS).save(folder / filename)
        canvas = Image.new('RGBA', (size * 9 // 4, size * 9 // 4))
        foreground = image.resize((size * 3 // 2, size * 3 // 2), Image.Resampling.LANCZOS)
        offset = (canvas.width - foreground.width) // 2
        canvas.paste(foreground, (offset, offset))
        canvas.save(folder / 'ic_launcher_foreground.png')
    for splash in res.glob('*/splash.png'):
        with Image.open(splash) as original:
            width, height = original.size
        canvas = Image.new('RGBA', (width, height), 'white')
        icon_size = min(width, height) // 3
        icon = image.resize((icon_size, icon_size), Image.Resampling.LANCZOS)
        canvas.paste(icon, ((width - icon_size) // 2, (height - icon_size) // 2), icon)
        canvas.save(splash)
    styles = res / 'values/styles.xml'
    text = styles.read_text().replace(
        '<style name="AppTheme.NoActionBarLaunch" parent="Theme.SplashScreen">',
        '<style name="AppTheme.NoActionBarLaunch" parent="Theme.SplashScreen">'
        '\n<item name="windowSplashScreenAnimatedIcon">@mipmap/ic_launcher</item>'
        '\n<item name="windowSplashScreenBackground">@android:color/white</item>'
        '\n<item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>'
    )
    styles.write_text(text)
    print(f'Pacote local preparado: versão {name}, código {code}.')


if __name__ == '__main__':
    prepare(Path.cwd(), os.environ['ANDROID_VERSION_CODE'], os.environ['ANDROID_VERSION_NAME'])
