// node banao.mjs www      -> ../play/index.html se www/index.html (mic wala shim daal kar)
// node banao.mjs android  -> "cap add android" ke baad: apna plugin, ijazatein, icon
import fs from 'fs'; import { execFileSync } from 'child_process';
const rep = (s, a, b) => { if (s.split(a).length !== 2) throw Error('match: ' + a); return s.replace(a, () => b); };
if (process.argv[2] == 'www') {
  let s = fs.readFileSync('../play/index.html', 'utf8');
  s = rep(s, '<body>', '<body>\n<script>' + fs.readFileSync('shim.js', 'utf8') + '</script>');
  fs.mkdirSync('www', { recursive: true }); fs.writeFileSync('www/index.html', s);
} else {
  const M = 'android/app/src/main/', J = M + 'java/io/github/hamz4arif/littleworld/', RES = M + 'res/';
  for (const f of fs.readdirSync('java')) fs.copyFileSync('java/' + f, J + f);
  let m = fs.readFileSync(M + 'AndroidManifest.xml', 'utf8');
  m = rep(m, 'android:allowBackup="true"', 'android:allowBackup="false"');
  m = rep(m, '    <uses-permission android:name="android.permission.INTERNET" />', `    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.RECORD_AUDIO" />
    <uses-feature android:name="android.hardware.microphone" android:required="false" />
    <queries>
        <intent><action android:name="android.speech.RecognitionService" /></intent>
        <intent><action android:name="android.intent.action.TTS_SERVICE" /></intent>
    </queries>`);
  fs.writeFileSync(M + 'AndroidManifest.xml', m);
  const g = 'android/app/build.gradle'; fs.writeFileSync(g, rep(fs.readFileSync(g, 'utf8'), 'versionCode 1\n', 'versionCode ' + (process.env.BUILD_NO || 1) + '\n'));
  const ff = (...a) => execFileSync('convert', a);
  for (const [d, k] of [['mdpi', 1], ['hdpi', 1.5], ['xhdpi', 2], ['xxhdpi', 3], ['xxxhdpi', 4]]) {
    const o = RES + 'mipmap-' + d + '/', z = 48 * k, F = 'icon/foreground.png';
    ff(F, '-resize', 108 * k + 'x', o + 'ic_launcher_foreground.png');
    ff('-size', '1024x1024', 'xc:#8fd0f7', F, '-composite', '-gravity', 'center', '-crop', '700x700+0-18', '+repage', '-resize', z + 'x', o + 'ic_launcher.png');
    ff(o + 'ic_launcher.png', '(', '+clone', '-alpha', 'transparent', '-fill', 'white', '-draw', `circle ${z / 2},${z / 2} ${z / 2},0`, ')', '-compose', 'DstIn', '-composite', o + 'ic_launcher_round.png');
  }
  fs.writeFileSync(RES + 'values/ic_launcher_background.xml', '<?xml version="1.0" encoding="utf-8"?>\n<resources><color name="ic_launcher_background">#8fd0f7</color></resources>\n');
  for (const d of fs.readdirSync(RES)) fs.rmSync(RES + d + '/splash.png', { force: true });
  fs.writeFileSync(RES + 'drawable/splash.xml', '<?xml version="1.0" encoding="utf-8"?>\n<shape xmlns:android="http://schemas.android.com/apk/res/android"><solid android:color="#7fd0f5" /></shape>\n');
}
