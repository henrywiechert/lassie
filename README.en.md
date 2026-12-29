<img src="assets/icon.png" alt="App icon: dog with its head tilted" width="112">

# Lassie

[Deutsch](README.md) · [Italiano](README.it.md) · **English**

An Android app for people who have symptoms but no diagnosis. It records meals, wellbeing, symptoms, bowel movements and other influences, so that patterns can be found later.

**Collect on the phone, analyse on the computer.** Lassie does not look for patterns itself. The app is there to collect as much good data as possible, so that powerful tools have something to work with.

**To make that work in daily life:** An entry takes 10 seconds at most. One detail is enough; the rest can be added later.

> Lassie is a private project and not a medical device. The app makes no diagnoses and does not replace seeing a doctor. In an emergency, call 112 or your local emergency number.

| Home screen | Meal | Symptom | Export |
|---|---|---|---|
| <img src="docs/screenshots/startseite.png" alt="Home screen with an ongoing symptom, large buttons and the day's entries" width="200"> | <img src="docs/screenshots/mahlzeit.png" alt="Form for a meal with photo, product, portion and ingredients" width="200"> | <img src="docs/screenshots/symptom.png" alt="Form for a symptom with severity from 1 to 10 and the “Ongoing” option" width="200"> | <img src="docs/screenshots/export.png" alt="Settings with export and import" width="200"> |

The screenshots show the app in German. All data in them is made up, and the dishes are drawn.

## Why the app does no analysis

Many diary apps show charts and suspected triggers. Lassie leaves this out on purpose:

- **A computer can do more.** A powerful AI model, Python or R can look at all entries, photos and notes together, and can answer questions nobody had in mind when making the entries.
- **Data stays, tools improve.** What is recorded today can be analysed again in a year with a better model. What was never recorded is gone for good.
- **The app stays simple.** Everything is about recording quickly, completely and accurately: with the real time, photos and ingredients, and with a clear difference between “not recorded” and “no symptoms”.

That is why the [export](#export) contains all entries and photos, along with a description of all fields and a text version for AI models. Where the data goes is up to you: uploading it to an online AI service means handing over health data. And whatever an analysis turns up is something to discuss with a doctor, not a finding.

## Features

- **Recording:** food, wellbeing, symptoms, bowel movements (Bristol scale), medication, sleep, stress, cycle, sport, environment and notes, all with photos
- **Getting faster:** reuse recent and frequent meals or medication with one tap, add your own symptoms
- **Ongoing symptoms:** stay highlighted at the top until you end them; if the severity changes, two taps are enough, and the new value is saved with its time
- **Scanning products:** read the barcode and take the name and ingredients from Open Food Facts; without a connection, the product is looked up later
- **History:** browse through the days; add entries for earlier times, edit and delete them
- **Day complete:** confirm with one tap that nothing is missing, so that “ate nothing” can later be told apart from “not recorded”
- **Reminders:** in the evening and a few hours after eating
- **Customising:** German, Italian or English, and a home screen with the categories you choose
- **Export and import:** all data including photos in one ZIP file, which also serves as a backup

## Privacy

- No account, no server, no tracking. All entries stay on the phone, and Android cloud backup is turned off.
- The only network request goes to Open Food Facts and contains nothing but the product number.
- Photos are stored at a reduced size and without metadata, so without location too.
- The export ZIP is **not encrypted** and contains health data.

## Export

| File | Purpose |
|---|---|
| `lassie.xlsx` | Excel, one sheet per entry type |
| `csv/*.csv` | Python and R, tables linked by `entry_id` |
| `timeline.md` | chronological text, for example for an AI model |
| `lassie.json` | complete data for importing again |
| `photos/` | pictures |
| `SCHEMA.md` | meaning, units and scales of all fields |

Empty fields mean “not recorded”, never 0 and never “no symptoms”.

Column names and keys are in English. `timeline.md` and `SCHEMA.md` are always in German, whatever language the app is set to.

`npm run beispiel-export` creates an example with made-up data in the `dist/` folder.

## Installing

There is no ready-made APK here; you have to build the app yourself. The build script is set up for a Mac with Apple silicon and builds for 64-bit ARM phones. The app has been tested on a Motorola moto g85 with Android 16 and in the emulator with Android 15. An iOS version is planned but has not been tested yet.

**Requirements**

- Node.js (developed with version 26)
- JDK 17: `brew install openjdk@17`
- Android SDK in `~/Library/Android/sdk`, for example via Android Studio

**Once only: create your own signing key**

```bash
mkdir -m 700 ~/.lassie
(umask 077; openssl rand -hex 24 > ~/.lassie/password.txt)
/opt/homebrew/opt/openjdk@17/bin/keytool -genkeypair -alias lassie -dname "CN=Lassie" \
  -keyalg RSA -keysize 4096 -validity 18250 \
  -keystore ~/.lassie/lassie.keystore -storepass:file ~/.lassie/password.txt
```

Back up the `~/.lassie` folder carefully and never put it in the repository. Without this key, an installed app can no longer be updated. It can only be uninstalled and set up again, and the entries are lost in the process.

**Build and install**

```bash
npm install
npm run apk     # creates dist/lassie.apk
~/Library/Android/sdk/platform-tools/adb install -r dist/lassie.apk
```

For `adb`, USB debugging must be turned on on the phone. Alternatively, copy the APK to the phone and open it there.

## Developing

```bash
npm test            # tests, no emulator needed
npm run typecheck
```

The app is built with React Native, Expo, TypeScript and SQLite.

These documents are in German:

- [PLAN.md](PLAN.md): goals, decisions, data fields and stages
- [AGENTS.md](AGENTS.md): code structure, rules and notes on the emulator

## Notes

- Product data comes from [Open Food Facts](https://world.openfoodfacts.org) and is available under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/). It is maintained by volunteers and may be incomplete or wrong.
- The name is a private working title. The project has no connection to the film and television character Lassie or its rights holders.
- No licence has been chosen for the code yet.
