// Entfernt Google-Bestandteile, die über Bibliotheken hereinkommen, aber Daten senden könnten oder ungenutzt sind.
const { withAndroidManifest } = require('expo/config-plugins');

const UNUSED = {
  // ML Kit (Barcode-Erkennung) schickt Nutzungsstatistik über „datatransport“ ab. Ohne diese Registrierung
  // findet es kein Ziel und sendet nichts.
  service: [
    'com.google.android.datatransport.runtime.backends.TransportBackendDiscovery',
    // Push-Nachrichten von einem Server gibt es nicht, nur lokale Erinnerungen.
    'expo.modules.notifications.service.ExpoFirebaseMessagingService',
    'com.google.firebase.messaging.FirebaseMessagingService',
  ],
  receiver: ['com.google.firebase.iid.FirebaseInstanceIdReceiver'],
  provider: ['com.google.firebase.provider.FirebaseInitProvider'],
  // Lädt sonst über die Play-Dienste eine Scan-Oberfläche nach, die Lassie nicht benutzt.
  'meta-data': ['com.google.mlkit.vision.DEPENDENCIES'],
};

module.exports = (config) =>
  withAndroidManifest(config, (c) => {
    const { manifest } = c.modResults;
    manifest.$['xmlns:tools'] = 'http://schemas.android.com/tools';
    const app = manifest.application[0];
    for (const [tag, names] of Object.entries(UNUSED)) {
      app[tag] = (app[tag] ?? []).filter((x) => !names.includes(x.$['android:name']));
      app[tag].push(...names.map((name) => ({
        $: { 'android:name': name, 'tools:node': 'remove', ...(tag === 'provider' && { 'android:authorities': '${applicationId}.firebaseinitprovider' }) },
      })));
    }
    return c;
  });
