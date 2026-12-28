# AGENTS.md

Lassie ist eine Handy-App für Menschen mit Beschwerden, aber ohne Diagnose. Sie zeichnen Mahlzeiten, Befinden, Stuhlgang und weitere Einflüsse auf. Ausgewertet wird außerhalb der App.

[PLAN.md](PLAN.md) ist maßgeblich für Umfang, Felder, Exportformat und Etappen. Vor Änderungen lesen. Ändert sich eine Entscheidung, dort nachziehen.

## Sprache

- Die App ist **deutsch** und unterstützt zusätzlich **Italienisch**.
- Projektdokumente und Antworten an den Nutzer sind auf Deutsch. Eine Anweisung auf Englisch ist **keine** Bitte, auf Englisch umzustellen.
- Kein sichtbarer Text steht fest im Code. Jeder neue Text kommt gleichzeitig auf Deutsch und Italienisch in die Sprachdateien.
- Gespeicherte Werte (Typen, Auswahllisten) sind sprachneutrale Schlüssel, nie übersetzte Texte.

## Stand

Stand 2026-12-28: nur Planung. Noch kein Code und kein Git-Repository. Begonnen wird mit Etappe 1 („Fundament“) aus PLAN.md. Befehle zum Bauen, Starten und Testen hier ergänzen, sobald es sie gibt.

## Technik

React Native mit Expo und TypeScript, SQLite mit versionierten Migrationen. Android zuerst, iOS später mit derselben Codebasis. Installation als direkt gebaute APK, kein Store. Erstes Zielgerät: Motorola moto g85.

## Regeln, die gelten müssen

- **Schnelles Erfassen:** Ein Eintrag dauert höchstens 10 Sekunden und lässt sich mit einer einzigen Angabe speichern. Details kommen später.
- **Fehlend ist nicht null:** „Nicht erfasst“ und „keine Beschwerden“ bleiben unterscheidbar. Leere Felder bleiben leer, nie 0.
- **Zeiten:** Ereigniszeit, Eingabezeit und Zeitzone getrennt speichern.
- **Nur lokal:** kein Server, Konto oder Tracking. Android-Cloud-Backup bleibt aus. Einzige Netzabfrage ist Open Food Facts; über den Nutzer wird nichts außer der Produktnummer übertragen.
- **Fotos:** alle Metadaten samt GPS entfernen, nachdem die Aufnahmezeit als Ereigniszeit vorgeschlagen wurde.
- **Gescannte Produkte:** Zutatenliste als Kopie zum Zeitpunkt des Scans speichern und festhalten, ob eine Zutat eingegeben oder aus der Datenbank übernommen wurde.
- **Export und Import:** Export und Wiederimport ergeben dieselben Daten; doppelter Import erzeugt keine Duplikate. Ein neues oder geändertes Feld gehört in Migration, alle Exportformate, `SCHEMA.md` und Import.
- **Keine medizinische Deutung:** in Version 1 keine Auswertung, Diagnosehinweise oder Kalorien.

## Entwicklungsumgebung (Mac)

Zum Bauen JDK 17 verwenden, nicht das Standard-Java (27). `adb` und `emulator` liegen nicht im `PATH`:

```bash
export JAVA_HOME=/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home
export ANDROID_HOME="$HOME/Library/Android/sdk"
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
```

Emulator: `emulator -avd Pixel_3a_API_33_arm64-v8a` (Android 13).

## Testdaten

Testdaten sind erfunden. Echte Gesundheitsdaten gehören nicht ins Projekt.
