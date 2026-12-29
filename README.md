<img src="assets/icon.png" alt="App-Symbol: Hund mit schrägem Kopf" width="112">

# Lassie

**Deutsch** · [Italiano](README.it.md) · [English](README.en.md)

Eine Android-App für Menschen mit Beschwerden, aber ohne Diagnose. Sie hält Mahlzeiten, Befinden, Symptome, Stuhlgang und weitere Einflüsse fest, damit sich später Zusammenhänge finden lassen. Die Auswertung passiert außerhalb der App, mit Excel, Python, R oder einem KI-Modell.

**Leitidee:** Ein Eintrag dauert höchstens 10 Sekunden. Eine einzige Angabe genügt, Details lassen sich später ergänzen.

> Lassie ist ein privates Projekt und kein Medizinprodukt. Die App stellt keine Diagnosen und ersetzt keinen Arztbesuch. Im Notfall die 112 wählen.

| Startseite | Mahlzeit | Symptom | Export |
|---|---|---|---|
| <img src="docs/screenshots/startseite.png" alt="Startseite mit einem laufenden Symptom, großen Knöpfen und den Einträgen des Tages" width="200"> | <img src="docs/screenshots/mahlzeit.png" alt="Formular für eine Mahlzeit mit Foto, Produkt, Portion und Zutaten" width="200"> | <img src="docs/screenshots/symptom.png" alt="Formular für ein Symptom mit Stärke von 1 bis 10 und der Auswahl „Läuft noch“" width="200"> | <img src="docs/screenshots/export.png" alt="Einstellungen mit Export und Import" width="200"> |

Alle Daten auf den Bildern sind erfunden, die Gerichte sind gezeichnet.

## Funktionen

- **Eintragen:** Essen, Befinden, Symptome, Stuhlgang (Bristol-Skala), Medikamente, Schlaf, Stress, Zyklus, Sport, Umwelt und Notizen, jeweils mit Fotos
- **Schneller werden:** letzte und häufige Mahlzeiten oder Medikamente mit einem Tipp übernehmen, eigene Symptome anlegen
- **Laufende Symptome:** bleiben hervorgehoben oben stehen, bis man sie mit einem Tipp beendet
- **Produkte scannen:** Barcode lesen, Name und Zutaten von Open Food Facts übernehmen; ohne Netz wird später nachgeschlagen
- **Verlauf:** Tage durchblättern, Einträge nachtragen, bearbeiten und löschen
- **Erinnerungen:** abends und einige Stunden nach dem Essen
- **Anpassen:** Deutsch, Italienisch oder Englisch, Startseite nach eigenen Kategorien
- **Export und Import:** alle Daten samt Fotos in einer ZIP-Datei, die auch als Sicherung dient

## Datenschutz

- Kein Konto, kein Server, kein Tracking. Alle Einträge bleiben auf dem Handy, das Android-Cloud-Backup ist ausgeschaltet.
- Die einzige Netzabfrage geht an Open Food Facts und enthält nur die Produktnummer.
- Fotos werden verkleinert und ohne Metadaten gespeichert, also auch ohne Standort.
- Die Export-ZIP ist **nicht verschlüsselt** und enthält Gesundheitsdaten.

## Export

| Datei | Zweck |
|---|---|
| `lassie.xlsx` | Excel, ein Blatt pro Eintragstyp |
| `csv/*.csv` | Python und R, Tabellen über `entry_id` verknüpft |
| `timeline.md` | chronologischer Text, zum Beispiel für ein KI-Modell |
| `lassie.json` | vollständige Daten für den Wiederimport |
| `photos/` | Bilder |
| `SCHEMA.md` | Bedeutung, Einheiten und Skalen aller Felder |

Leere Felder bedeuten „nicht erfasst“, nie 0 und nie „keine Beschwerden“.

Ein Beispiel mit erfundenen Daten erzeugt `npm run beispiel-export` im Ordner `dist/`.

## Installieren

Eine fertige APK gibt es hier nicht, die App muss selbst gebaut werden. Das Build-Skript ist für einen Mac mit Apple-Chip eingerichtet und baut für 64-Bit-ARM-Handys. Getestet ist die App auf einem Motorola moto g85 mit Android 16 und im Emulator mit Android 15. Eine iOS-Version ist geplant, aber noch nicht getestet.

**Voraussetzungen**

- Node.js (entwickelt mit Version 26)
- JDK 17: `brew install openjdk@17`
- Android SDK unter `~/Library/Android/sdk`, zum Beispiel über Android Studio

**Einmalig: eigenen Signaturschlüssel anlegen**

```bash
mkdir -m 700 ~/.lassie
(umask 077; openssl rand -hex 24 > ~/.lassie/password.txt)
/opt/homebrew/opt/openjdk@17/bin/keytool -genkeypair -alias lassie -dname "CN=Lassie" \
  -keyalg RSA -keysize 4096 -validity 18250 \
  -keystore ~/.lassie/lassie.keystore -storepass:file ~/.lassie/password.txt
```

Den Ordner `~/.lassie` gut sichern und nie ins Repository legen. Ohne diesen Schlüssel lässt sich eine installierte App nicht mehr aktualisieren, sondern nur nach dem Deinstallieren neu einrichten, und dabei gehen die Einträge verloren.

**Bauen und installieren**

```bash
npm install
npm run apk     # erzeugt dist/lassie.apk
~/Library/Android/sdk/platform-tools/adb install -r dist/lassie.apk
```

Für `adb` muss auf dem Handy das USB-Debugging eingeschaltet sein. Alternativ die APK aufs Handy kopieren und dort öffnen.

## Entwickeln

```bash
npm test            # Tests, ohne Emulator
npm run typecheck
```

Die App ist mit React Native, Expo, TypeScript und SQLite gebaut.

- [PLAN.md](PLAN.md): Ziele, Entscheidungen, Datenfelder und Etappen
- [AGENTS.md](AGENTS.md): Aufbau des Codes, Regeln und Hinweise zum Emulator

## Hinweise

- Produktdaten stammen von [Open Food Facts](https://world.openfoodfacts.org) und stehen unter der [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/). Sie werden von Freiwilligen gepflegt und können unvollständig oder falsch sein.
- Der Name ist ein privater Arbeitstitel. Das Projekt steht in keiner Verbindung zur Film- und Fernsehfigur Lassie oder deren Rechteinhabern.
- Eine Lizenz für den Code ist noch nicht festgelegt.
