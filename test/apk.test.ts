import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import { parseManifest, problemsOf } from '../scripts/pruefe-apk.ts';

const A = 'http://schemas.android.com/apk/res/android:';
const named = (tag: string, name: string, exported = false) =>
  `      E: ${tag} (line=9)\n        A: ${A}name(0x01010003)="${name}" (Raw: "${name}")\n        A: ${A}exported(0x01010010)=${exported}\n`;
const permissions = [
  'android.permission.CAMERA', 'android.permission.INTERNET', 'android.permission.ACCESS_NETWORK_STATE', 'android.permission.POST_NOTIFICATIONS',
  'android.permission.USE_EXACT_ALARM', 'android.permission.RECEIVE_BOOT_COMPLETED', 'android.permission.VIBRATE', 'android.permission.WAKE_LOCK',
  'app.lassie.privat.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION',
].map((p) => named('uses-permission', p)).join('');
const application = `      E: application (line=20)\n        A: ${A}allowBackup(0x01010280)=false\n`;
const good = `  E: manifest (line=2)\n    A: package="app.lassie.privat" (Raw: "app.lassie.privat")\n${permissions}${application}`
  + named('activity', 'app.lassie.privat.MainActivity', true)
  + named('service', 'com.google.firebase.components.ComponentDiscoveryService')
  + named('meta-data', 'com.google.firebase.components:com.google.firebase.messaging.FirebaseMessagingRegistrar');
const check = (tree: string) => problemsOf(parseManifest(tree));

test('APK-Prüfung: der heutige Stand ist in Ordnung', () => {
  assert.deepEqual(check(good), []);
});

test('APK-Prüfung: neue und fehlende Berechtigungen fallen auf', () => {
  assert.deepEqual(check(good + named('uses-permission', 'android.permission.ACCESS_FINE_LOCATION')), ['Neue Berechtigung: android.permission.ACCESS_FINE_LOCATION']);
  assert.match(check(good.replaceAll('USE_EXACT_ALARM', 'CAMERA')).join(), /^Berechtigung fehlt: android\.permission\.USE_EXACT_ALARM/);
});

test('APK-Prüfung: Cloud-Backup muss ausdrücklich aus sein', () => {
  const backup = `        A: ${A}allowBackup(0x01010280)=false\n`;
  for (const tree of [good.replace(backup, ''), good.replace(backup, backup.replace('false', 'true'))]) {
    assert.deepEqual(check(tree), ['Das Android-Cloud-Backup ist nicht ausgeschaltet']);
  }
});

test('APK-Prüfung: Push, Statistik und offene Bestandteile fallen auf', () => {
  for (const [tag, name] of [
    ['service', 'com.google.firebase.messaging.FirebaseMessagingService'],
    ['service', 'expo.modules.notifications.service.ExpoFirebaseMessagingService'],
    ['provider', 'com.google.firebase.provider.FirebaseInitProvider'],
    ['service', 'com.google.android.datatransport.runtime.backends.TransportBackendDiscovery'],
  ] as const) assert.deepEqual(check(good + named(tag, name)), [`Push, Statistik oder Werbung (${tag}): ${name}`]);
  assert.deepEqual(check(good + named('provider', 'beispiel.Daten', true)), ['Für andere Apps offen (provider): beispiel.Daten']);
});

test('APK-Prüfung: eine unlesbare Ausgabe gilt nicht als bestanden', () => {
  assert.ok(check('').length > 0);
  assert.throws(() => execFileSync(process.execPath, ['scripts/pruefe-apk.ts', 'gibt-es-nicht.apk'], { stdio: 'pipe' }));
});
