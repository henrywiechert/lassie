# AGENTS.md

Lassie ist eine Handy-App für Menschen mit Beschwerden, aber ohne Diagnose. Sie zeichnen Mahlzeiten, Befinden, Stuhlgang und weitere Einflüsse auf. Ausgewertet wird außerhalb der App.

[PLAN.md](PLAN.md) ist maßgeblich für Umfang, Felder, Exportformat und Etappen. Vor Änderungen lesen. Ändert sich eine Entscheidung, dort nachziehen.

## Sprache

- Die App ist **deutsch** und unterstützt zusätzlich **Italienisch** und **Englisch**.
- Projektdokumente und Antworten an den Nutzer sind auf Deutsch. Eine Anweisung auf Englisch ist **keine** Bitte, auf Englisch umzustellen.
- Ausnahme README: `README.md` (deutsch) ist die Vorlage, `README.it.md` und `README.en.md` sind Übersetzungen. Änderungen in allen drei nachziehen.
- Kein sichtbarer Text steht fest im Code. Jeder neue Text kommt gleichzeitig auf Deutsch, Italienisch und Englisch in die Sprachdateien.
- Gespeicherte Werte (Typen, Auswahllisten) sind sprachneutrale Schlüssel, nie übersetzte Texte.

## Stand

Etappen 1 bis 5 sind umgesetzt: Datenmodell, Tagesansicht, Formulare für alle Eintragstypen, Bearbeiten, Nachtragen, Löschen, Fotos aus Kamera und Galerie, Export und Import unter „Einstellungen“, Zutaten, Vorlagen und Barcode mit Offline-Fall. Außerdem lokale Erinnerungen, ausblendbare Kategorien und laufende Symptome („läuft noch“) mit Stärke im Verlauf und die Bestätigung „Tag vollständig“. Die App ist seit 2026-12-28 auf dem moto g85 im Einsatz: Dort liegen echte Daten, Tests laufen nur im Emulator (`adb -s emulator-…`, nie `-d`). Als Nächstes Etappe 6 („Alltagstest“). Noch offen: eigene Symptome umbenennen und löschen.

## Befehle

```bash
npm test                  # Tests (node:test, ohne Emulator)
npm run typecheck
npm run lint              # ESLint mit der Expo-Konfiguration; auch Warnungen gelten als Fehler
npm run beispiel-export   # Export mit erfundenen Daten nach dist/
npm run apk               # signierte APK nach dist/lassie.apk; setzt JDK und SDK selbst
node scripts/pruefe-apk.ts dist/lassie.apk   # Datenschutz-Prüfung, läuft beim Bauen mit
```

Tests, Typprüfung, Linter und ein Android-Bundle laufen auch auf GitHub, bei jedem Pull Request und jedem Push auf `master` (`.github/workflows/pruefung.yml`). Ändern sich Pakete, `app.json`, `plugins/` oder die Bauskripte, baut GitHub zusätzlich die Android-App mit einem Wegwerf-Schlüssel (`.github/workflows/android.yml`) und prüft sie mit `scripts/pruefe-apk.ts`: nur die dort begründeten Berechtigungen, Cloud-Backup aus, kein Push, keine Statistik, nichts Neues für andere Apps offen. Schlägt das nach einem Paket-Update an, zuerst die Ursache entfernen; die Liste nur erweitern, wenn die App es wirklich braucht. Die signierte APK entsteht nur lokal: Das Repository ist öffentlich, der Schlüssel gehört nicht zu GitHub.

`android/` wird beim Bauen der APK erzeugt und nicht von Hand bearbeitet. Schlüssel und Passwort liegen außerhalb des Projekts in `~/.lassie/`. Nie ins Repository übernehmen, nie ausgeben und nie neu erzeugen: Mit einem anderen Schlüssel lässt sich die App nur nach Deinstallation (Datenverlust) installieren. Aus demselben Grund bleibt die Kennung `app.lassie.privat`.

## Aufbau

- `src/domain/schema.ts`: Felddefinition; Prüfung, Speicherung, Export und `SCHEMA.md` leiten sich daraus ab
- `src/domain/`: außerdem Zeitzonen, Entwürfe mit Speicherregeln, Kurzfassung; ohne React, mit Tests
- `src/ui/`: Tagesansicht und Formular; `FieldInput.tsx` zeigt jedes Feld der Felddefinition ohne eigenes Formular pro Typ
- `src/db/`: Migrationen (veröffentlichte nie ändern), Lesen, Zusammenführen
- `src/export/`: ZIP, CSV, Excel, Zeitachse; die ZIP wird stückweise geschrieben und gelesen, nie alle Fotos auf einmal laden
- `src/media/`: Fotos (verkleinert, ohne Metadaten) unter `photos/<id>.jpg` im App-Speicher; Export- und Importdateien. Unbenutzte Fotodateien werden gelöscht, sobald kein Formular und keine Einstellungen offen sind
- `src/net/`: Abfrage bei Open Food Facts; ohne Netz bleibt ein Produkt `pending` und wird nachgeschlagen, sobald kein Formular offen ist
- `src/reminders/`: lokale Erinnerungen; der Text nennt nichts Gesundheitliches, weil er auf dem Sperrbildschirm steht. `USE_EXACT_ALARM` sorgt für Pünktlichkeit (sonst bis zu einer Stunde Verspätung); der Play Store erlaubt sie nur Wecker- und Kalender-Apps
- `src/db/settings.ts`: Einstellungen des Handys, nicht Teil des Exports
- `plugins/ohne-telemetrie.cjs`: schaltet die Nutzungsstatistik von ML Kit (Barcode-Erkennung) ab und entfernt Firebase Push. Nicht entfernen; nach Updates von `expo-camera` prüfen, ob logcat beim Scannen weiter „empty list of transport backends“ meldet
- `src/i18n/`: Texte; `it.ts` und `en.ts` müssen alle Schlüssel aus `de.ts` haben (Test); deutsche Feldnamen kommen aus der Felddefinition
- Farben: Palette des Symbols in `src/ui/colors.ts`, Android-Dialoge in `plugins/farben.cjs`; nur heller Modus
- Schrift: `Text` und `TextInput` immer aus `src/ui/text.tsx`, nicht aus `react-native`. Nunito ist nur in den Stärken 600 und 800 eingebaut (`app.json`)
- Symbole: `src/ui/icons.tsx`; jeder Eintragstyp braucht eines
- `assets/symbol.svg`: Vorlage des App-Symbols; die PNG-Dateien daneben sind daraus erzeugt
- Relative Importe mit Endung `.ts`, damit `node --test` sie ohne Build findet

Vor Arbeiten mit Expo-APIs die Dokumentation zur installierten SDK-Version prüfen (`expo` in `package.json`). Pakete mit `npx expo install` hinzufügen.

## Technik

React Native mit Expo und TypeScript, SQLite mit versionierten Migrationen. Android zuerst, iOS später mit derselben Codebasis. Installation als direkt gebaute APK, kein Store. Erstes Zielgerät: Motorola moto g85.

## Regeln, die gelten müssen

- **Schnelles Erfassen:** Ein Eintrag dauert höchstens 10 Sekunden und lässt sich mit einer einzigen Angabe speichern. Details kommen später.
- **Fehlend ist nicht null:** „Nicht erfasst“ und „keine Beschwerden“ bleiben unterscheidbar. Leere Felder bleiben leer, nie 0.
- **Zeiten:** Ereigniszeit, Eingabezeit und Zeitzone getrennt speichern.
- **Nur lokal:** kein Server, Konto oder Tracking. Android-Cloud-Backup bleibt aus. Einzige Netzabfrage ist Open Food Facts; über den Nutzer wird nichts außer der Produktnummer übertragen.
- **Fotos:** alle Metadaten samt GPS entfernen, nachdem die Aufnahmezeit als Ereigniszeit vorgeschlagen wurde.
- **Gescannte Produkte:** Zutatenliste als Kopie zum Zeitpunkt des Scans speichern und festhalten, ob eine Zutat eingegeben oder aus der Datenbank übernommen wurde.
- **Export und Import:** Export und Wiederimport ergeben dieselben Daten; doppelter Import erzeugt keine Duplikate. Ein neues oder geändertes Feld gehört in Migration, alle Exportformate, `SCHEMA.md` und Import. Alte Exporte bleiben einlesbar: `FORMAT_VERSION` erhöhen und das Feld in `ADDED_FIELDS` (`src/export/archive.ts`) eintragen.
- **Keine medizinische Deutung:** in Version 1 keine Auswertung, Diagnosehinweise oder Kalorien.

## Entwicklungsumgebung (Mac)

Zum Bauen JDK 17 verwenden, nicht das Standard-Java (27). `adb` und `emulator` liegen nicht im `PATH`:

```bash
export JAVA_HOME=/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home
export ANDROID_HOME="$HOME/Library/Android/sdk"
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
```

Das moto g85 läuft inzwischen mit Android 16. Emulator mit gleichem Bildschirm: `emulator -avd moto_g85_API_35` (Android 15, 1080 × 2400, 400 dpi).

Scannen im Emulator testen: mit `-camera-back virtualscene` starten, dann `adb emu virtualscene-image wall <bild.png>` und bei offenem Scanner `adb emu automation play $ANDROID_HOME/emulator/resources/macros/Walk_to_image_room`.

## Testdaten

Testdaten sind erfunden. Echte Gesundheitsdaten gehören nicht ins Projekt.
