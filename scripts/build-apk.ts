// Baut die signierte APK. Schlüssel und Passwort liegen außerhalb des Projekts in ~/.lassie/.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { checkApk } from './pruefe-apk.ts';

const keys = join(homedir(), '.lassie');
const password = readFileSync(join(keys, 'password.txt'), 'utf8').trim();
const JAVA_HOME = '/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home';
const ANDROID_HOME = join(homedir(), 'Library/Android/sdk');
const signing = 'ORG_GRADLE_PROJECT_android.injected.signing.';
const env = {
  ...process.env, JAVA_HOME, ANDROID_HOME,
  [`${signing}store.file`]: join(keys, 'lassie.keystore'),
  [`${signing}store.password`]: password,
  [`${signing}key.alias`]: 'lassie',
  [`${signing}key.password`]: password,
};

execFileSync('npx', ['expo', 'prebuild', '--platform', 'android', '--no-install'], { env, stdio: 'inherit' });
execFileSync('./gradlew', ['assembleRelease', '-PreactNativeArchitectures=arm64-v8a', '-q'], { cwd: 'android', env, stdio: 'inherit' });

const apk = 'android/app/build/outputs/apk/release/app-release.apk';
const tools = join(ANDROID_HOME, 'build-tools');
const newest = readdirSync(tools).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).at(-1)!;
const certs = execFileSync(join(tools, newest, 'apksigner'), ['verify', '--print-certs', apk], { env, encoding: 'utf8' });
if (!certs.includes('CN=Lassie')) throw new Error('Die APK ist nicht mit dem Lassie-Schlüssel signiert.');
checkApk(apk, ANDROID_HOME); // eine beanstandete APK landet nicht in dist/
mkdirSync('dist', { recursive: true });
copyFileSync(apk, 'dist/lassie.apk');
console.log('dist/lassie.apk');
