import { randomUUID } from 'expo-crypto';
import { Fragment, useEffect, useState } from 'react';
import { Alert, BackHandler, KeyboardAvoidingView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { problemOf, withLocalTime } from '../domain/draft.ts';
import type { CustomSymptom, Entry, Photo } from '../domain/model.ts';
import { withIngredients, withLookup, withProduct } from '../domain/products.ts';
import { isOngoing, sameOngoing } from '../domain/ongoing.ts';
import { fieldsOf } from '../domain/schema.ts';
import { fromTemplate, type Template } from '../domain/templates.ts';
import { clockOf, dayOf, localTime, offsetAt } from '../domain/time.ts';
import type { Texts } from '../i18n/index.ts';
import { lookUp } from '../net/openFoodFacts.ts';
import { pickPhotos, type PhotoSource } from '../media/photos.ts';
import { FieldInput, styles as field } from './FieldInput.tsx';
import { IngredientInput, ProductInput, TemplateInput } from './MealInput.tsx';
import { PhotoInput } from './PhotoInput.tsx';
import { Button, Chip, Chips, IconButton, WallPicker, colors, formatDay, shortDay, sinceText } from './parts.tsx';
import { Scanner } from './Scanner.tsx';

type Props = {
  initial: Entry; initialPhotos: Photo[]; isNew: boolean; t: Texts; custom: CustomSymptom[];
  onSave: (entry: Entry, photos: Photo[]) => void; onDelete: () => void; onClose: () => void; onAddSymptom: (name: string) => string;
  history: History;
  /** Laufende Symptome, um auf doppelte hinzuweisen. */
  ongoing: Entry[];
};

/** Was das Formular aus früheren Einträgen weiß. */
export type History = {
  templates: Template[]; ingredients: string[];
  ownProduct: (barcode: string) => { name: string | null; ingredientsText: string | null } | null;
};

const now = () => new Date();

export function EntryForm({ initial, initialPhotos, isNew, t, custom, onSave, onDelete, onClose, onAddSymptom, history, ongoing }: Props) {
  const [entry, setEntry] = useState(initial);
  const [photos, setPhotos] = useState(initialPhotos);
  const [busy, setBusy] = useState(false);
  const [suggested, setSuggested] = useState<string | null>(null); // Aufnahmezeit eines Galeriefotos
  const [typed, setTyped] = useState(''); // noch nicht hinzugefügte Zutat; zählt beim Speichern mit
  const [scanning, setScanning] = useState(false);
  const insets = useSafeAreaInsets();
  const result = withIngredients(entry, typed);
  // Mit Datum, wenn der Wert nicht vom Tag des Beginns ist.
  const readingTime = (at: string) => {
    const clock = clockOf(at, entry.utcOffsetMinutes);
    return dayOf(at, entry.utcOffsetMinutes) === dayOf(entry.occurredAt, entry.utcOffsetMinutes) ? clock
      : `${shortDay(localTime(at, entry.utcOffsetMinutes), t.locale)}, ${clock}`;
  };
  const same = isNew && entry.data.symptom ? sameOngoing(entry, ongoing) : undefined;
  const problem = problemOf(result, photos.length, now());

  const addProduct = async (barcode: string) => {
    setScanning(false);
    const product = {
      id: randomUUID(), barcode, name: null, brand: null, ingredientsText: null, status: 'pending' as const, scannedAt: now().toISOString(),
    };
    setEntry((e) => withProduct(e, product, 'product'));
    const found = await lookUp(barcode, t.locale.slice(0, 2));
    const own = found.status === 'unknown' ? history.ownProduct(barcode) : null;
    setEntry((e) => {
      const next = withLookup(e, barcode, found);
      const added = next.products.find((p) => p.id === product.id);
      return own && added ? withProduct(next, { ...added, ...own }, 'manual') : next;
    });
  };

  const addPhotos = async (source: PhotoSource) => {
    setBusy(true);
    try {
      const picked = await pickPhotos(source, entry.timeZone);
      if (picked === 'denied') {
        Alert.alert(t.cameraDenied);
        return;
      }
      setPhotos((p) => [...p, ...picked.map((n) => ({ ...n, entryId: entry.id }))]);
      const times = picked.flatMap((n) => n.takenAt ?? []).sort();
      if (source === 'gallery' && times[0]) setSuggested(times[0]);
    } catch (error) {
      console.error(error);
      Alert.alert(t.photoError);
    } finally {
      setBusy(false);
    }
  };
  const suggestedWall = suggested ? localTime(suggested, offsetAt(Date.parse(suggested), entry.timeZone)) : null;
  const differs = suggested !== null && Math.abs(Date.parse(suggested) - Date.parse(entry.occurredAt)) >= 60_000;

  const ask = (question: string, action: string, run: () => void) =>
    Alert.alert(question, undefined, [{ text: t.cancel, style: 'cancel' }, { text: action, style: 'destructive', onPress: run }]);
  const close = () => (result === initial && photos === initialPhotos ? onClose() : ask(t.discardQuestion, t.discard, onClose));

  useEffect(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!busy) close();
      return true;
    });
    return () => listener.remove();
  });

  const photoInput = (
    <PhotoInput
      ids={photos.map((p) => p.id)} busy={busy} t={t} onAdd={addPhotos} onRemove={(id) => setPhotos((p) => p.filter((x) => x.id !== id))}
      onScan={entry.type === 'meal' ? () => setScanning(true) : undefined}
    />
  );

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <IconButton icon="‹" spoken={t.back} disabled={busy} onPress={close} />
        <Text style={styles.title} accessibilityRole="header">{t.labels.types[entry.type]}</Text>
        {isNew ? null : <Button label={t.delete} kind="danger" onPress={() => ask(t.deleteQuestion, t.delete, onDelete)} />}
      </View>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={field.field}>
          <Text style={field.label}>{entry.type === 'symptom' ? t.start : entry.type === 'sleep' ? t.wokeUp : t.time}</Text>
          <WallPicker
            wall={localTime(entry.occurredAt, entry.utcOffsetMinutes)} t={t}
            today={localTime(now().toISOString(), entry.utcOffsetMinutes)} onPick={(wall) => setEntry((e) => withLocalTime(e, wall))}
          />
          {suggestedWall && differs ? (
            <Button
              outlined label={`${t.useTakenAt}: ${formatDay(suggestedWall, t.locale)}, ${suggestedWall.toISOString().slice(11, 16)}`}
              onPress={() => setEntry((e) => withLocalTime(e, suggestedWall))}
            />
          ) : null}
        </View>
        {isNew && history.templates.length && entry.data === initial.data && result.ingredients === initial.ingredients && !entry.products.length ? (
          <TemplateInput templates={history.templates} t={t} onPick={(x) => setEntry((e) => fromTemplate(e, x))} />
        ) : null}
        {entry.type === 'meal' ? photoInput : null}
        {entry.products.length ? <ProductInput entry={entry} t={t} onChange={setEntry} /> : null}
        {fieldsOf(entry.type).map((f) => (
          <Fragment key={f.name}>
            <FieldInput
              field={f} entry={entry} t={t} custom={custom} now={now} onAddSymptom={onAddSymptom}
              onChange={(value) => setEntry((e) => ({ ...e, data: { ...e.data, [f.name]: value } }))} onEntry={setEntry}
              label={f.name === 'severity' && (entry.readings.length || (!isNew && isOngoing(initial))) ? t.severityStart : undefined}
            />
            {f.name === 'severity' && entry.readings.length ? (
              <View style={field.field}>
                <Text style={field.label}>{t.course}</Text>
                <Text style={field.help}>{t.courseHelp}</Text>
                <Chips>
                  {entry.readings.map((r) => (
                    <Chip
                      key={r.at} label={`${readingTime(r.at)}  ${r.severity}/10`} selected={false}
                      onPress={() => setEntry((e) => ({ ...e, readings: e.readings.filter((x) => x.at !== r.at) }))}
                    />
                  ))}
                </Chips>
              </View>
            ) : null}
            {f.kind === 'symptom' && same ? (
              <Text style={styles.same} accessibilityRole="alert">
                {t.alreadyOngoing.replace('{since}', sinceText(same, dayOf(now().toISOString(), same.utcOffsetMinutes), t))}
              </Text>
            ) : null}
          </Fragment>
        ))}
        {entry.type === 'meal' ? (
          <IngredientInput entry={entry} known={history.ingredients} typed={typed} t={t} onTyped={setTyped} onChange={setEntry} />
        ) : photoInput}
        <View style={field.field}>
          <Text style={field.label}>{t.note}</Text>
          <TextInput style={field.text} accessibilityLabel={t.note} multiline autoFocus={isNew && entry.type === 'note'} value={entry.note ?? ''} onChangeText={(v) => setEntry((e) => ({ ...e, note: v || null }))} />
        </View>
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        {problem ? <Text style={styles.problem}>{t.problems[problem]}</Text> : null}
        <Button label={t.save} kind="primary" disabled={problem !== null || busy} onPress={() => onSave(result, photos)} />
      </View>
      {scanning ? <Scanner t={t} onCode={addProduct} onClose={() => setScanning(false)} /> : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4 },
  title: { flex: 1, fontSize: 24, fontWeight: '700', color: colors.text },
  content: { padding: 16, paddingBottom: 32, gap: 24 },
  footer: { paddingHorizontal: 16, paddingTop: 12, gap: 8, borderTopWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  same: { fontSize: 16, lineHeight: 23, fontWeight: '600', color: colors.accent, marginTop: -14 },
  problem: { fontSize: 15, color: colors.muted, textAlign: 'center' },
});
