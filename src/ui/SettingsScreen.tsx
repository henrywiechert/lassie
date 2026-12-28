import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, AppState, BackHandler, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Driver } from '../db/driver.ts';
import { placeOf, withPlace, type Place, type Settings } from '../db/settings.ts';
import { ENTRY_TYPES } from '../domain/schema.ts';
import { ArchiveError } from '../export/archive.ts';
import { ZipError } from '../export/zip.ts';
import type { Texts } from '../i18n/index.ts';
import { importArchive, saveExport, shareExport, type ExportResult } from '../media/transfer.ts';
import { allowReminders, remindersAllowed } from '../reminders/notifications.ts';
import { Button, Chip, Chips, IconButton, colors, pickWall } from './parts.tsx';

/** Kurz warten, damit die Fortschrittsanzeige sichtbar wird, bevor die Arbeit beginnt. */
const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 60));

const PLACES: Place[] = ['big', 'more', 'off'];

/** Sprachen stehen in ihrer eigenen Sprache da, damit man sie immer wiederfindet. */
const LANGUAGES: [Settings['language'], string | null][] = [['auto', null], ['de', 'Deutsch'], ['it', 'Italiano'], ['en', 'English']];

type Props = { db: Driver; t: Texts; settings: Settings; onChange: (part: Partial<Settings>) => void; onClose: () => void };

export function SettingsScreen({ db, t, settings, onChange, onClose }: Props) {
  const { language, evening, afterMeal } = settings;
  const [allowed, setAllowed] = useState(true);
  const [refused, setRefused] = useState(false); // gerade eben abgelehnt
  const [busy, setBusy] = useState(false);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!busy) onClose();
      return true;
    });
    return () => listener.remove();
  });

  // Die Erlaubnis kann in den Android-Einstellungen entzogen oder erteilt worden sein.
  useEffect(() => {
    const check = () => void remindersAllowed().then(setAllowed, console.error);
    check();
    const listener = AppState.addEventListener('change', (state) => state === 'active' && check());
    return () => listener.remove();
  }, []);

  const switchReminder = async (on: boolean, part: Partial<Settings>) => {
    const ok = !on || (await allowReminders(t).catch(() => false));
    if (on) setRefused(!ok);
    if (ok) onChange(part);
  };

  const run = async (work: () => Promise<string | null>, failure: string) => {
    setBusy(true);
    try {
      await settle();
      const message = await work();
      if (message) Alert.alert(message);
    } catch (error) {
      console.error(error);
      const reason = error instanceof ArchiveError ? error.reason : error instanceof ZipError ? 'notLassie' : null;
      Alert.alert(failure, reason ? t.importProblems[reason] : undefined);
    } finally {
      setBusy(false);
    }
  };
  const exported = (result: ExportResult, done: string | null) =>
    result?.missingPhotos ? t.missingPhotos.replace('{count}', String(result.missingPhotos)) : result && done;

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <IconButton icon="‹" spoken={t.back} disabled={busy} onPress={onClose} />
        <Text style={styles.title} accessibilityRole="header">{t.settings}</Text>
        {busy ? <ActivityIndicator color={colors.accent} style={styles.busy} /> : null}
      </View>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}>
        <Section title={t.language} help={t.languageHelp}>
          <Chips>
            {LANGUAGES.map(([value, label]) => (
              <Chip key={value} label={label ?? t.languageAuto} selected={language === value} onPress={() => onChange({ language: value })} />
            ))}
          </Chips>
        </Section>
        <Section title={t.reminders} help={t.remindersHelp}>
          <SwitchRow label={t.evening} on={evening.on} onChange={(on) => switchReminder(on, { evening: { ...evening, on } })} />
          {evening.on ? (
            <Chips>
              <Button
                outlined label={evening.time}
                onPress={() => pickWall(t, 'time', new Date(`2000-01-01T${evening.time}:00.000Z`), (w) => onChange({ evening: { on: true, time: w.toISOString().slice(11, 16) } }))}
              />
            </Chips>
          ) : null}
          <SwitchRow label={t.afterMeal} on={afterMeal.on} onChange={(on) => switchReminder(on, { afterMeal: { ...afterMeal, on } })} />
          {afterMeal.on ? (
            <Chips>
              {[1, 2, 3].map((h) => (
                <Chip key={h} label={`${h} ${t.hours}`} selected={afterMeal.minutes === h * 60} onPress={() => onChange({ afterMeal: { on: true, minutes: h * 60 } })} />
              ))}
            </Chips>
          ) : null}
          {(allowed || !(evening.on || afterMeal.on)) && !refused ? null : <Text style={styles.warning}>{t.remindersDenied}</Text>}
        </Section>
        <Section title={t.categories} help={t.categoriesHelp}>
          {ENTRY_TYPES.map((type) => (
            <View key={type} style={styles.placeRow}>
              <Text style={styles.placeLabel}>{t.labels.types[type]}</Text>
              {PLACES.map((place) => (
                <Chip
                  key={place} label={t.places[place]} spoken={`${t.labels.types[type]}: ${t.places[place]}`}
                  selected={placeOf(type, settings) === place} onPress={() => onChange(withPlace(type, place, settings))}
                />
              ))}
            </View>
          ))}
        </Section>
        <Section title={t.export} help={t.exportHelp}>
          <Text style={styles.warning}>{t.exportWarning}</Text>
          <Button kind="primary" label={t.exportSave} disabled={busy} onPress={() => run(async () => exported(await saveExport(db), t.exportSaved), t.exportError)} />
          <Button outlined label={t.exportShare} disabled={busy} onPress={() => run(async () => exported(await shareExport(db), null), t.exportError)} />
        </Section>
        <Section title={t.import} help={t.importHelp}>
          <Button
            outlined label={t.importPick} disabled={busy}
            onPress={() => run(async () => {
              const r = await importArchive(db);
              return r && t.importDone.replace('{added}', String(r.added)).replace('{updated}', String(r.updated)).replace('{unchanged}', String(r.unchanged));
            }, t.importError)}
          />
        </Section>
      </ScrollView>
    </View>
  );
}

const SwitchRow = ({ label, on, onChange }: { label: string; on: boolean; onChange: (on: boolean) => void }) => (
  <View style={styles.switchRow}>
    <Text style={styles.switchLabel}>{label}</Text>
    <Switch accessibilityLabel={label} value={on} onValueChange={onChange} trackColor={{ true: colors.accent, false: colors.line }} thumbColor={colors.card} />
  </View>
);

const Section = ({ title, help, children }: { title: string; help: string; children: ReactNode }) => (
  <View style={styles.section}>
    <Text style={styles.sectionTitle} accessibilityRole="header">{title}</Text>
    <Text style={styles.help}>{help}</Text>
    {children}
  </View>
);

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4 },
  title: { flex: 1, fontSize: 24, fontWeight: '700', color: colors.text },
  busy: { paddingHorizontal: 16 },
  content: { padding: 16, gap: 32 },
  section: { gap: 12 },
  sectionTitle: { fontSize: 19, fontWeight: '700', color: colors.text },
  placeRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  placeLabel: { flex: 1, fontSize: 17, color: colors.text },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 },
  switchLabel: { fontSize: 17, color: colors.text },
  help: { fontSize: 16, lineHeight: 23, color: colors.muted },
  warning: { fontSize: 16, lineHeight: 23, fontWeight: '600', color: colors.text },
});
