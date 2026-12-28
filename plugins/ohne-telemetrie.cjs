// ML Kit (Barcode-Erkennung) schickt Nutzungsstatistik über Googles „datatransport“ ab.
// Ohne die Registrierung des Übertragungswegs im Manifest findet es kein Ziel und sendet nichts.
const { withAndroidManifest } = require('expo/config-plugins');

module.exports = (config) =>
  withAndroidManifest(config, (c) => {
    const { manifest } = c.modResults;
    manifest.$['xmlns:tools'] = 'http://schemas.android.com/tools';
    const app = manifest.application[0];
    const remove = (tag, name) => {
      app[tag] = (app[tag] ?? []).filter((x) => x.$['android:name'] !== name);
      app[tag].push({ $: { 'android:name': name, 'tools:node': 'remove' } });
    };
    remove('service', 'com.google.android.datatransport.runtime.backends.TransportBackendDiscovery');
    // Lädt sonst über die Play-Dienste eine Scan-Oberfläche nach, die Lassie nicht benutzt.
    remove('meta-data', 'com.google.mlkit.vision.DEPENDENCIES');
    return c;
  });
