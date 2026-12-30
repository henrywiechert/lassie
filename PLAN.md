# Lassie – Projektplan

Stand: 2026-12-30 · Status: Entwurf nach dem ersten Interview

## Ziel

Handy-App für Menschen mit Beschwerden, aber ohne Diagnose. Sie zeichnet Mahlzeiten, Befinden, Stuhlgang und weitere Einflüsse möglichst lückenlos auf. Ausgewertet wird außerhalb der App, am Computer mit leistungsfähigen Werkzeugen. Auswertungen, Korrelationen und KI-Funktionen in der App sind auch später nicht geplant; neue Funktionen sollen mehr, genauere oder schneller erfasste Daten bringen.

**Leitidee:** Ein Eintrag dauert höchstens 10 Sekunden. Details lassen sich später ergänzen.

## Entscheidungen aus dem Interview

| Thema | Entscheidung |
|---|---|
| Name | Lassie (private Nutzung; vor einer Veröffentlichung Markenlage klären) |
| Zielgruppe | privat / Familie, kein Store |
| Nutzung | eine Person pro Handy, keine Profile, kein Konto |
| Plattform | Android zuerst, iOS später mit derselben Codebasis |
| Sprachen | Deutsch, zusätzlich Italienisch und Englisch; folgt dem Handy oder in den Einstellungen wählbar |
| Erstes Zielgerät | Motorola moto g85, Android 16 |
| Daten | nur lokal, Export per Knopfdruck |
| Auswertung | Excel, Python / R, KI-Modell |
| Mahlzeiten | Foto, Freitext, Zutaten-Tags, Barcode-Scan |
| Kontext | Medikamente, Schlaf und Stress, Zyklus, Sport und Umwelt |
| Symptome | Magen-Darm, Haut und Schleimhäute, Kopf und Energie, Atemwege und Kreislauf, eigene |
| Erinnerungen | abends und nach Mahlzeiten, einzeln schaltbar; nach Mahlzeiten nicht zwischen 22 und 7 Uhr |
| Backup | Export-ZIP ist wieder einlesbar |
| Exportsprache | Spaltennamen und Schlüssel englisch, Zeitachse und `SCHEMA.md` deutsch, unabhängig von der App-Sprache |
| Aussehen | rund und freundlich in den Farben des Symbols, Schrift Nunito; schmaler dunkler Kopf, in den die Karte laufender Symptome hineinragt; der Hund nur klein neben dem Datum, kein Platz für Schmuck |
| App-Sperre | keine |
| Notruf | fester Hinweis auf die 112 im Formular bei Atemnot und Schwellung |

## Was geloggt wird

Alle Einträge haben: ID, Ereigniszeit, Eingabezeit, Zeitzone, Notiz, optional Fotos.

| Typ | Felder |
|---|---|
| Mahlzeit / Snack / Getränk | Text, Zutaten, Portion (klein / normal / groß), gescannte Produkte |
| Befinden | Skala 0–10 (0 = sehr schlecht, 10 = sehr gut), Schalter „beschwerdefrei“ |
| Symptom | Art, Stärke 1–10 am Anfang, weitere Werte mit Uhrzeit im Verlauf, Beginn, optional Ende oder „läuft noch“ |
| Stuhlgang | Bristol-Typ 1–7, Drang, Schmerz, Auffälligkeiten (z. B. Blut, Schleim) |
| Medikament | Name, Dosis, Einheit |
| Schlaf | Dauer, Qualität |
| Stress | Stufe 1–5 |
| Zyklus | Blutungsstärke, Zyklusbeginn; standardmäßig ausgeblendet |
| Sport / Umwelt | Art, Dauer oder Intensität |
| Notiz | Freitext |

### Regeln für gute Daten

- „Nicht erfasst“ und „keine Beschwerden“ sind unterscheidbar. Leere Felder bleiben leer und werden nie zu 0.
- Ein Symptom ist ohne weitere Angabe ein einzelnes Ereignis, das Ende ist dann nicht erfasst. „Läuft noch“ wird ausdrücklich gewählt und nie automatisch beendet, damit keine erfundenen Dauern entstehen.
- Ein Tag lässt sich als vollständig bestätigen. Nur dann bedeutet ein fehlender Eintrag „nicht vorgekommen“; ein unbestätigter Tag gilt als unbekannt, nicht als unvollständig. Gespeichert werden Zeitpunkt und die eingeschalteten Kategorien, denn für ausgeblendete sagt die Bestätigung nichts aus.
- Nachträge sind an der Differenz zwischen Ereignis- und Eingabezeit erkennbar.
- Bei Galeriefotos wird die Aufnahmezeit als Ereigniszeit vorgeschlagen. Danach werden die Metadaten samt GPS entfernt.
- Zutatenlisten gescannter Produkte werden als Kopie zum Zeitpunkt des Scans gespeichert, da sich Rezepturen ändern.
- Ob eine Zutat selbst eingegeben oder aus der Produktdatenbank übernommen wurde, wird gespeichert.

## Bedienung

1. **Start / Heute:** große Schaltflächen mit Symbol, vier nebeneinander, für Essen, Befinden, Symptom, Stuhlgang und Mehr (in den Einstellungen pro Kategorie wählbar: Groß, Mehr oder Aus); darunter die Zeitachse des Tages. Dort zeigt das Symbol den Typ, die Überschrift nennt, was es war (z. B. „Linsensuppe“).
2. **Erfassen:** Zeit steht auf „jetzt“ und ist änderbar. Speichern geht schon mit einer einzigen Angabe.
3. **Wiederholen:** letzte und häufige Mahlzeiten mit einem Tipp übernehmen.
4. **Verlauf:** frühere Tage ansehen, bearbeiten, nachtragen, löschen. Unter den Einträgen eines Tages steht „Tag vollständig“; ein Tipp bestätigt, ein weiterer hebt es auf.
5. **Laufende Symptome:** stehen an jedem Tag hervorgehoben über der Liste, eine Zeile pro Symptom mit Beginn und bisheriger Dauer; in der Zeitachse des Tages erst nach dem Ende. Daneben steht die aktuelle Stärke; zweimal tippen hält einen neuen Wert mit der jetzigen Uhrzeit fest, die erste Angabe bleibt erhalten. „Beenden“ bietet jetzt, 1, 2, 3 oder 5 Stunden ab Beginn, eine andere Zeit oder Dauer und Löschen. Läuft dasselbe Symptom schon, weist das Formular darauf hin.
6. **Einstellungen:** Erinnerungen, sichtbare Kategorien, eigene Symptome, Export und Import.

## Technik

- React Native mit Expo und TypeScript
- SQLite mit versionierten Migrationen; Fotos als verkleinerte Dateien im privaten App-Speicher
- Lokale Benachrichtigungen, kein Server und kein Tracking
- Automatisches Android-Cloud-Backup ausgeschaltet, damit Daten das Gerät nur per Export verlassen
- Barcode: Abfrage bei Open Food Facts. Übertragen wird nur die Produktnummer. Ohne Netz wird der Code gespeichert und später nachgeschlagen; unbekannte Produkte lassen sich von Hand ergänzen.
- Installation als direkt gebaute APK

## Export

`lassie-export-JJJJ-MM-TT.zip`

| Inhalt | Zweck |
|---|---|
| `lassie.xlsx` | Excel, ein Blatt pro Typ |
| `csv/*.csv` | Python / R, normalisierte Tabellen, über Eintrags-ID verknüpft |
| `timeline.md` | KI-Modell, chronologische Textfassung mit Verweisen auf Fotodateien |
| `lassie.json` | vollständige Daten für den Wiederimport |
| `photos/` | Bilder, Dateiname enthält Datum und Eintrags-ID |
| `SCHEMA.md` | Bedeutung, Einheiten und Skalen aller Felder |

Ein wiederholter Import erzeugt keine Duplikate. Exporte älterer App-Versionen bleiben einlesbar: Kommt ein Feld dazu, steigt die Formatversion, und in älteren Dateien gilt das Feld als nicht erfasst. Die ZIP ist unverschlüsselt und enthält Gesundheitsdaten; die App weist beim Teilen darauf hin.

## Etappen

1. **Fundament:** Projekt, Datenmodell, Migrationen, Exportformat mit Beispieldaten.
   Fertig, wenn Export und Wiederimport dieselben Daten ergeben.
2. **Kern-Logging:** Mahlzeit als Text, Befinden, Symptom, Stuhlgang, Tagesansicht, Bearbeiten und Nachtragen.
   Fertig, wenn die App auf dem Android-Handy im Alltag nutzbar ist.
3. **Fotos und Export:** Kamera, Galerie, Export und Import in der App.
4. **Zutaten und Barcode:** Tags, Vorlagen, Produktsuche, Offline-Fall.
5. **Kontext und Erinnerungen:** Medikamente, Schlaf, Stress, Zyklus, Sport, Umwelt, Benachrichtigungen.
6. **Alltagstest:** zwei Wochen loggen, testweise auswerten, Felder und Bedienung anpassen.
7. **iOS:** testen und anpassen.

Der Export kommt bewusst früh, damit von Anfang an keine Daten in der App gefangen sind.

## Nicht in Version 1

Auswertung in der App, KI-Fotoerkennung, Kalorien, Diagnosehinweise, Cloud-Sync, mehrere Profile, PDF-Bericht.

## Offene Punkte

- Vorschlag: Hinweis beim ersten Start, vor einer ärztlichen Abklärung nicht auf eigene Faust Lebensmittel wegzulassen (glutenfreie Ernährung kann z. B. einen Zöliakie-Test verfälschen)

### Ideen für mehr und bessere Daten

Noch nicht entschieden, Reihenfolge nach Vorschlag. Jedes neue Feld braucht Migration, alle Exportformate, `SCHEMA.md` und Import.

1. **Körperstelle:** bei Symptomen angeben, wo es sitzt, z. B. Bauch links unten; am besten als kurze Auswahl.
2. **Was wurde dagegen getan?** Bei einem Symptom Maßnahmen festhalten (Medikament, Wärme, Ruhe) und ob es geholfen hat.
3. **Erinnerung an Medikamente:** zu festen Zeiten. Der Text auf dem Sperrbildschirm nennt weiterhin nichts Gesundheitliches.
4. **Widget auf dem Startbildschirm:** Essen oder Symptom eintragen, ohne die App zu suchen.
5. **Grober Ort pro Tag:** von Hand gewählt, z. B. die Stadt. Wetter und Luftdruck lassen sich dann am Computer ergänzen, ohne Netzabfrage und ohne Standortfreigabe in der App.
6. **Schlaf, Schritte und Puls über Health Connect:** automatisch übernehmen, vor allem mit Uhr oder Armband nützlich. Braucht neue Berechtigungen, die auch in `scripts/pruefe-apk.ts` begründet werden müssen. Vorher klären: welche Daten auf dem Handy ankommen und ob sie dort bleiben.
