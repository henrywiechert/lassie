import { randomUUID } from 'expo-crypto';
import { clearLastNotificationResponse, useLastNotificationResponse } from 'expo-notifications';
import { getCalendars } from 'expo-localization';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Alert, AppState, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { Driver } from './src/db/driver.ts';
import { openLassieDb } from './src/db/expo.ts';
import {
  addCustomSymptom, deleteCompleteDay, deleteEntry, isComplete, loadCustomSymptoms, loadDay, loadOngoing, ownProduct, photoIds, recentOf,
  saveCompleteDay, saveEntry, usedIngredients,
} from './src/db/repository.ts';
import { loadSettings, placeOf, saveSettings, type Settings } from './src/db/settings.ts';
import { newEntry } from './src/domain/draft.ts';
import type { Entry, Photo } from './src/domain/model.ts';
import { ENTRY_TYPES } from './src/domain/schema.ts';
import { withEnd, withReading } from './src/domain/ongoing.ts';
import { dayOf, offsetAt } from './src/domain/time.ts';
import { templatesOf } from './src/domain/templates.ts';
import { useTexts } from './src/i18n/index.ts';
import { removeUnusedPhotos } from './src/media/photos.ts';
import { clearTransfer } from './src/media/transfer.ts';
import { lookUp } from './src/net/openFoodFacts.ts';
import { resolvePending } from './src/net/pending.ts';
import { cancelAfterMeal, cancelAllAfterMeal, planAfterMeal, planEvening } from './src/reminders/notifications.ts';
import { DayScreen } from './src/ui/DayScreen.tsx';
import { EntryForm, type History } from './src/ui/EntryForm.tsx';
import { OngoingList } from './src/ui/OngoingList.tsx';
import { SettingsScreen } from './src/ui/SettingsScreen.tsx';
import { Text } from './src/ui/text.tsx';

function openDb(): Driver | null {
  try {
    return openLassieDb();
  } catch (error) {
    console.error(error);
    return null;
  }
}

const zone = () => getCalendars()[0]?.timeZone ?? 'Europe/Berlin';
const currentDay = () => dayOf(new Date().toISOString(), offsetAt(Date.now(), zone()));

export default function App() {
  const [db] = useState(openDb);
  const t = useTexts();
  return (
    <SafeAreaProvider>
      {db ? <Main db={db} /> : <View style={styles.error}><StatusBar style="dark" /><Text style={styles.errorText}>{t.databaseError}</Text></View>}
    </SafeAreaProvider>
  );
}

function Main({ db }: { db: Driver }) {
  const [prefs, setPrefs] = useState(() => loadSettings(db));
  const t = useTexts(prefs.language);
  const [today, setToday] = useState(currentDay);
  const [day, setDay] = useState(today);
  const [form, setForm] = useState<{ entry: Entry; photos: Photo[]; isNew: boolean } | null>(null);
  const [settings, setSettings] = useState(false);
  const [custom, setCustom] = useState(() => loadCustomSymptoms(db));

  useEffect(() => clearTransfer(), []);

  // Verwaiste Fotos (gelöscht, verworfen, abgebrochener Import) aufräumen, sobald nichts mehr in Arbeit ist.
  const idle = !form && !settings;
  useEffect(() => {
    if (!idle) return;
    try {
      removeUnusedPhotos(photoIds(db));
    } catch (error) {
      console.error(error);
    }
  }, [db, idle]);

  // Offline gescannte Produkte nachschlagen: beim Start, bei Rückkehr in die App, nach jedem Formular und jede Minute.
  const idleNow = useRef(idle);
  useLayoutEffect(() => {
    idleNow.current = idle;
  }, [idle]);
  const [, redraw] = useState(0);
  const language = t.locale.slice(0, 2);
  useEffect(() => {
    if (!idle) return;
    const check = () => {
      resolvePending(db, (code) => lookUp(code, language), () => idleNow.current)
        .then((changed) => changed && redraw((n) => n + 1))
        .catch(console.error);
    };
    check();
    const listener = AppState.addEventListener('change', (state) => state === 'active' && check());
    const timer = setInterval(check, 60_000);
    return () => {
      listener.remove();
      clearInterval(timer);
    };
  }, [db, idle, language]);

  const history = useMemo<History>(() => ({
    templates: form?.isNew ? templatesOf(recentOf(db, form.entry.type), t.decimal) : [],
    ingredients: form?.entry.type === 'meal' ? usedIngredients(db) : [],
    ownProduct: (barcode) => ownProduct(db, barcode),
  }), [db, form, t]);

  const change = (part: Partial<Settings>) => {
    try {
      saveSettings(db, part);
    } catch (error) {
      console.error(error);
      Alert.alert(t.saveError);
      return;
    }
    setPrefs((p) => ({ ...p, ...part }));
    if (part.afterMeal && !part.afterMeal.on) cancelAllAfterMeal().catch(console.error);
  };
  // Beim Start neu planen, damit Uhrzeit und Sprache stimmen.
  useEffect(() => {
    planEvening(prefs.evening, t).catch((error) => {
      console.error(error);
      Alert.alert(t.reminderError);
    });
  }, [prefs.evening, t]);

  // Antippen einer Erinnerung öffnet das Befinden, außer es ist gerade etwas in Arbeit.
  const tapped = useLastNotificationResponse();
  useEffect(() => {
    if (!tapped) return;
    clearLastNotificationResponse();
    if (!idleNow.current) return;
    setForm({ entry: newEntry(randomUUID(), 'wellbeing', currentDay(), new Date(), zone()), photos: [], isNew: true });
  }, [tapped]);

  // Nach Mitternacht springt die Ansicht mit, wenn sie auf „Heute“ stand.
  useEffect(() => {
    const refresh = () => {
      const next = currentDay();
      if (next === today) return;
      setToday(next);
      setDay((d) => (d === today ? next : d));
    };
    const listener = AppState.addEventListener('change', refresh);
    const timer = setInterval(refresh, 60_000);
    return () => {
      listener.remove();
      clearInterval(timer);
    };
  }, [today]);

  const attempt = (work: () => void) => {
    try {
      work();
      setForm(null);
    } catch (error) {
      console.error(error);
      Alert.alert(t.saveError);
    }
  };
  const save = (entry: Entry, photos: Photo[]) => attempt(() => {
    const at = new Date().toISOString();
    saveEntry(db, { ...entry, recordedAt: form?.isNew ? at : entry.recordedAt, updatedAt: at }, photos);
    setDay(dayOf(entry.occurredAt, entry.utcOffsetMinutes)); // den Eintrag dort zeigen, wo er gelandet ist
    if (entry.type === 'meal') planAfterMeal(entry, prefs.afterMeal, t).catch(console.error);
  });

  const addSymptom = (name: string) => {
    const id = addCustomSymptom(db, randomUUID(), name);
    setCustom(loadCustomSymptoms(db));
    return id;
  };

  const ongoing = loadOngoing(db);
  if (form) {
    return (
      <EntryForm
        initial={form.entry} initialPhotos={form.photos} isNew={form.isNew} t={t} custom={custom} history={history} onSave={save} onClose={() => setForm(null)}
        onDelete={() => attempt(() => {
          deleteEntry(db, form.entry.id);
          cancelAfterMeal(form.entry.id).catch(console.error);
        })} onAddSymptom={addSymptom} ongoing={ongoing.entries}
      />
    );
  }
  if (settings) {
    const close = () => {
      setCustom(loadCustomSymptoms(db)); // ein Import kann eigene Symptome mitbringen
      setSettings(false);
    };
    return <SettingsScreen db={db} t={t} settings={prefs} onChange={change} onClose={close} />;
  }
  const { entries, photos } = loadDay(db, day);
  // Laufende Symptome können an einem anderen Tag begonnen haben, darum kommen ihre Fotos nicht aus der Tagesansicht.
  const ongoingPhotos = (entry: Entry) => ongoing.photos.filter((p) => p.entryId === entry.id);
  const update = (work: () => void) => {
    attempt(work);
    redraw((n) => n + 1);
  };
  const updateOngoing = (entry: Entry) => update(() => saveEntry(db, { ...entry, updatedAt: new Date().toISOString() }, ongoingPhotos(entry)));
  // Gilt nur für Kategorien, die auf der Startseite stehen: Für ausgeblendete sagt „vollständig“ nichts aus.
  const setComplete = (complete: boolean) => update(() => {
    if (!complete) return deleteCompleteDay(db, day);
    const at = new Date();
    saveCompleteDay(db, {
      day, confirmedAt: at.toISOString(), timeZone: zone(), utcOffsetMinutes: offsetAt(at.getTime(), zone()),
      types: ENTRY_TYPES.filter((type) => placeOf(type, prefs) !== 'off'),
    });
  });
  return (
    <DayScreen
      day={day} today={today} entries={entries} photos={photos} custom={custom} settings={prefs} t={t} onDay={setDay}
      onNew={(type) => setForm({ entry: newEntry(randomUUID(), type, day, new Date(), zone()), photos: [], isNew: true })}
      onOpen={(entry) => setForm({ entry, photos: photos.filter((p) => p.entryId === entry.id), isNew: false })}
      onSettings={() => setSettings(true)} complete={isComplete(db, day)} onComplete={setComplete}
      ongoing={ongoing.entries.length ? (
        <OngoingList
          entries={ongoing.entries} today={today} custom={custom} t={t}
          onOpen={(entry) => setForm({ entry, photos: ongoingPhotos(entry), isNew: false })}
          onSeverity={(entry, severity) => updateOngoing(withReading(entry, severity, new Date().toISOString()))}
          onEnd={(entry, endedAt) => updateOngoing(withEnd(entry, endedAt))}
          onEndOther={(entry) => setForm({ entry: withEnd(entry, new Date().toISOString()), photos: ongoingPhotos(entry), isNew: false })}
          onDelete={(entry) => update(() => deleteEntry(db, entry.id))}
        />
      ) : null}
    />
  );
}

const styles = StyleSheet.create({
  error: { flex: 1, justifyContent: 'center', padding: 24 },
  errorText: { fontSize: 18, textAlign: 'center' },
});
