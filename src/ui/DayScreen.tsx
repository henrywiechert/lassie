import { useState, type ReactNode } from 'react';
import { FlatList, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { placeOf, type Place, type Settings } from '../db/settings.ts';
import type { CustomSymptom, Entry, Photo } from '../domain/model.ts';
import { isOngoing } from '../domain/ongoing.ts';
import { ENTRY_TYPES, type EntryType } from '../domain/schema.ts';
import { summaryOf } from '../domain/summary.ts';
import { clockOf, shiftDay } from '../domain/time.ts';
import type { Texts } from '../i18n/index.ts';
import { photoUri } from '../media/photos.ts';
import { Button, IconButton, colors, formatDay, pickWall } from './parts.tsx';

type Props = {
  day: string; today: string; entries: Entry[]; photos: Photo[]; custom: CustomSymptom[]; settings: Settings; t: Texts;
  onDay: (day: string) => void; onNew: (type: EntryType) => void; onOpen: (entry: Entry) => void; onSettings: () => void;
  /** Laufende Symptome; stehen über der Liste und bleiben beim Scrollen sichtbar. */
  ongoing: ReactNode;
  complete: boolean; onComplete: (complete: boolean) => void;
};

export function DayScreen({ day, today, entries, photos, custom, settings, t, onDay, onNew, onOpen, onSettings, ongoing, complete, onComplete }: Props) {
  const [more, setMore] = useState(false);
  const insets = useSafeAreaInsets();
  const at = (place: Place) => ENTRY_TYPES.filter((type) => placeOf(type, settings) === place);
  const wall = new Date(day);
  const thumb = (id: string) => photos.find((p) => p.entryId === id)?.id;
  const name = day === today ? t.today : day === shiftDay(today, -1) ? t.yesterday : null;
  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <IconButton icon="‹" spoken={t.previousDay} onPress={() => onDay(shiftDay(day, -1))} />
        <Pressable
          style={styles.day} accessibilityRole="button" accessibilityHint={t.pickDay}
          onPress={() => pickWall(t, 'date', wall, (w) => onDay(w.toISOString().slice(0, 10)), new Date(today))}
        >
          {name ? <Text style={styles.dayName}>{name}</Text> : null}
          <Text style={name ? styles.date : styles.dayName}>{formatDay(wall, t.locale)}</Text>
        </Pressable>
        <IconButton icon="›" spoken={t.nextDay} disabled={day >= today} onPress={() => onDay(shiftDay(day, 1))} />
      </View>
      {ongoing}
      {/* Neueste oben, damit ein gerade gespeicherter Eintrag sichtbar ist. Mit dem Tag als Schlüssel beginnt jeder Tag oben. */}
      <FlatList
        key={day}
        data={entries.filter((e) => !isOngoing(e)).reverse()} keyExtractor={(e) => e.id} contentContainerStyle={[styles.list, { paddingBottom: 16 }]}
        ListHeaderComponent={(
          <>
          <View style={styles.actions}>
            {at('big').map((type) => (
              <Button key={type} style={styles.action} kind="primary" label={type === 'meal' ? t.addMeal : t.labels.types[type]} onPress={() => onNew(type)} />
            ))}
            {more ? at('more').map((type) => (
              <Button key={type} style={styles.small} kind="soft" label={t.labels.types[type]} onPress={() => onNew(type)} />
            )) : null}
            {at('more').length ? <Button style={styles.small} outlined label={more ? t.less : t.more} onPress={() => setMore(!more)} /> : null}
          </View>
            {day === today ? null : <Button label={`→ ${t.today}`} onPress={() => onDay(today)} />}
          </>
        )}
        ListEmptyComponent={entries.length ? undefined : <Text style={styles.empty}>{t.emptyDay}</Text>}
        ListFooterComponent={(
          <Pressable
            accessibilityRole="checkbox" accessibilityLabel={t.dayComplete} accessibilityHint={complete ? t.dayCompleteDone : t.dayCompleteHelp}
            accessibilityState={{ checked: complete }} onPress={() => onComplete(!complete)}
            style={({ pressed }) => [styles.complete, complete && styles.completeDone, pressed && { opacity: 0.6 }]}
          >
            <Text style={styles.type}>{complete ? `✓  ${t.dayComplete}` : t.dayComplete}</Text>
            <Text style={styles.completeHelp}>{complete ? t.dayCompleteDone : t.dayCompleteHelp}</Text>
          </Pressable>
        )}
        renderItem={({ item }) => (
          <Pressable accessibilityRole="button" style={({ pressed }) => [styles.entry, pressed && { opacity: 0.6 }]} onPress={() => onOpen(item)}>
            <Text style={styles.clock}>{clockOf(item.occurredAt, item.utcOffsetMinutes)}</Text>
            <View style={styles.body}>
              <Text style={styles.type}>{t.labels.types[item.type]}</Text>
              <Text style={styles.summary}>{summaryOf(item, t, custom)}</Text>
            </View>
            {thumb(item.id) ? <Image source={{ uri: photoUri(thumb(item.id)!) }} style={styles.thumb} /> : null}
          </Pressable>
        )}
      />
      <View style={[styles.footer, { paddingBottom: insets.bottom }]}>
        <Button label={t.settings} onPress={onSettings} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4, minHeight: 64 },
  day: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  dayName: { fontSize: 22, fontWeight: '700', color: colors.text },
  date: { fontSize: 15, color: colors.muted },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingVertical: 8 },
  action: { flexGrow: 1, flexBasis: '45%', minHeight: 72 },
  small: { flexGrow: 1, flexBasis: '45%' },
  list: { paddingHorizontal: 16, gap: 8 },
  empty: { textAlign: 'center', fontSize: 16, color: colors.muted, paddingTop: 24 },
  entry: { flexDirection: 'row', gap: 14, padding: 14, borderRadius: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  thumb: { width: 52, height: 52, borderRadius: 8, backgroundColor: colors.line },
  footer: { borderTopWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  complete: { alignItems: 'center', gap: 2, padding: 12, marginTop: 8, borderRadius: 12, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.muted },
  completeDone: { borderStyle: 'solid', borderColor: colors.soft, backgroundColor: colors.soft },
  completeHelp: { fontSize: 14, color: colors.muted, textAlign: 'center' },
  clock: { fontSize: 16, fontWeight: '600', color: colors.accent, fontVariant: ['tabular-nums'] },
  body: { flex: 1, gap: 2 },
  type: { fontSize: 16, fontWeight: '700', color: colors.text },
  summary: { fontSize: 16, color: colors.muted },
});
