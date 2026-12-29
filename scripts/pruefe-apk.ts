// Prüft an der fertigen APK, was Bibliotheken beim Bauen hineinbringen können: Berechtigungen, Cloud-Backup,
// Push und Statistik, Zugriff durch andere Apps. Aufruf: node scripts/pruefe-apk.ts <datei.apk>
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const APP = 'app.lassie.privat';

/** Genau diese Berechtigungen, mit Grund. Eine neue gehört nur hierher, wenn die App sie wirklich braucht. */
const PERMISSIONS: Record<string, string> = {
  'android.permission.CAMERA': 'Fotos und Barcodes',
  'android.permission.INTERNET': 'Open Food Facts',
  'android.permission.ACCESS_NETWORK_STATE': 'kommt mit Bibliotheken, liest nur, ob Netz da ist',
  'android.permission.POST_NOTIFICATIONS': 'Erinnerungen',
  'android.permission.USE_EXACT_ALARM': 'pünktliche Erinnerungen',
  'android.permission.RECEIVE_BOOT_COMPLETED': 'Erinnerungen nach einem Neustart',
  'android.permission.VIBRATE': 'Erinnerungen',
  'android.permission.WAKE_LOCK': 'Erinnerungen',
  [`${APP}.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`]: 'von AndroidX, schützt interne Nachrichten der App',
};

/** Nur diese Bestandteile dürfen andere Apps oder das System von außen ansprechen. */
const EXPORTED = new Set([`${APP}.MainActivity`, 'androidx.profileinstaller.ProfileInstallReceiver']);

const COMPONENTS = new Set(['activity', 'activity-alias', 'service', 'receiver', 'provider']);

/** Push, Nutzungsstatistik und Werbung. Ohne FirebaseInitProvider startet Firebase nicht; ComponentDiscoveryService allein tut nichts. */
const FORBIDDEN = [
  /^com\.google\.firebase\.(?!components\.ComponentDiscoveryService$)/,
  /FirebaseMessaging/,
  /datatransport\.runtime\.backends\.TransportBackendDiscovery$/,
  /analytics|crashlytics|appmeasurement|sentry|gms\.ads/i,
];

type Element = { tag: string; attributes: Record<string, string> };

/** Liest die Ausgabe von „aapt2 dump xmltree“. */
export function parseManifest(tree: string): Element[] {
  const elements: Element[] = [];
  for (const line of tree.split('\n')) {
    const tag = /^\s*E: (\S+)/.exec(line);
    if (tag) elements.push({ tag: tag[1]!, attributes: {} });
    const attribute = /^\s*A: (?:http:\/\/schemas\.android\.com\/apk\/res\/)?([\w:]+)(?:\(0x[0-9a-f]+\))?=(?:"([^"]*)"|(\S+))/.exec(line);
    if (attribute) elements.at(-1)!.attributes[attribute[1]!] = attribute[2] ?? attribute[3]!;
  }
  return elements;
}

/** Verstöße als lesbare Sätze; leer, wenn alles in Ordnung ist. */
export function problemsOf(elements: Element[]): string[] {
  const problems: string[] = [];
  const one = (tag: string) => elements.find((e) => e.tag === tag)?.attributes ?? {};
  const name = (e: Element) => e.attributes['android:name'] ?? '(ohne Namen)';

  if (one('manifest').package !== APP) problems.push(`Kennung ist ${one('manifest').package} statt ${APP}`);

  const permissions = new Set(elements.filter((e) => e.tag.startsWith('uses-permission')).map(name));
  for (const p of permissions) if (!Object.hasOwn(PERMISSIONS, p)) problems.push(`Neue Berechtigung: ${p}`);
  for (const p of Object.keys(PERMISSIONS)) if (!permissions.has(p)) problems.push(`Berechtigung fehlt: ${p} (${PERMISSIONS[p]})`);

  const app = one('application');
  if (app['android:allowBackup'] !== 'false') problems.push('Das Android-Cloud-Backup ist nicht ausgeschaltet');
  if ((app['android:debuggable'] ?? 'false') !== 'false') problems.push('Die App ist debuggable, ihre Daten wären per USB lesbar');
  if ((app['android:usesCleartextTraffic'] ?? 'false') !== 'false') problems.push('Unverschlüsselte Verbindungen sind erlaubt');

  for (const e of elements.filter((x) => COMPONENTS.has(x.tag))) {
    if (FORBIDDEN.some((f) => f.test(name(e)))) problems.push(`Push, Statistik oder Werbung (${e.tag}): ${name(e)}`);
    if ((e.attributes['android:exported'] ?? 'false') !== 'false' && !EXPORTED.has(name(e))) problems.push(`Für andere Apps offen (${e.tag}): ${name(e)}`);
  }
  return problems;
}

/** Wirft, wenn die APK gegen eine Regel verstößt. */
export function checkApk(apk: string, androidHome = process.env.ANDROID_HOME ?? join(homedir(), 'Library/Android/sdk')): void {
  const tools = join(androidHome, 'build-tools');
  const newest = readdirSync(tools).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).at(-1)!;
  const tree = execFileSync(join(tools, newest, 'aapt2'), ['dump', 'xmltree', apk, '--file', 'AndroidManifest.xml'], { encoding: 'utf8' });
  const problems = problemsOf(parseManifest(tree));
  if (problems.length) throw new Error(`Datenschutz-Prüfung fehlgeschlagen:\n${problems.map((p) => `- ${p}`).join('\n')}`);
  console.log('Datenschutz-Prüfung bestanden: Berechtigungen, Cloud-Backup, Push und Statistik, Zugriff von außen.');
}

if (import.meta.main) {
  const apk = process.argv[2];
  if (!apk) throw new Error('Aufruf: node scripts/pruefe-apk.ts <datei.apk>');
  try {
    checkApk(apk);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
