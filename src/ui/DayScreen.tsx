import { useState, type ReactNode } from 'react';
import { FlatList, Image, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { placeOf, type Place, type Settings } from '../db/settings.ts';
import type { CustomSymptom, Entry, Photo } from '../domain/model.ts';
import { isOngoing } from '../domain/ongoing.ts';
import { ENTRY_TYPES, type EntryType } from '../domain/schema.ts';
import { headlineOf, summaryOf } from '../domain/summary.ts';
import { clockOf, shiftDay } from '../domain/time.ts';
import type { Texts } from '../i18n/index.ts';
import { photoUri } from '../media/photos.ts';
import { colors } from './colors.ts';
import { Dog, Icon, TypeBadge } from './icons.tsx';
import { Button, Header, IconButton, OVERLAP, formatDay, pickWall } from './parts.tsx';
import { Text } from './text.tsx';

type Props = {
  day: string; today: string; entries: Entry[]; photos: Photo[]; custom: CustomSymptom[]; settings: Settings; t: Texts;
  onDay: (day: string) => void; onNew: (type: EntryType) => void; onOpen: (entry: Entry) => void; onSettings: () => void;
  /** Laufende Symptome oder null; stehen über der Liste und bleiben beim Scrollen sichtbar. */
  ongoing: ReactNode;
  complete: boolean; onComplete: (complete: boolean) => void;
};

export function DayScreen({ day, today, entries, photos, custom, settings, t, onDay, onNew, onOpen, onSettings, ongoing, complete, onComplete }: Props) {
  const [more, setMore] = useState(false);
  const insets = useSafeAreaInsets();
  const listed = entries.filter((e) => !isOngoing(e)).reverse(); // neueste oben, damit ein gerade gespeicherter Eintrag sichtbar ist
  const at = (place: Place) => ENTRY_TYPES.filter((type) => placeOf(type, settings) === place);
  const wall = new Date(day);
  const thumb = (id: string) => photos.find((p) => p.entryId === id)?.id;
  const name = day === today ? t.today : day === shiftDay(today, -1) ? t.yesterday : null;
  return (
    <View style={styles.screen}>
      <Header overlapped={ongoing !== null}>
        <IconButton icon="left" spoken={t.previousDay} onPress={() => onDay(shiftDay(day, -1))} />
        <Pressable
          style={styles.day} accessibilityRole="button" accessibilityHint={t.pickDay}
          onPress={() => pickWall(t, 'date', wall, (w) => onDay(w.toISOString().slice(0, 10)), new Date(today))}
        >
          <Dog />
          <View style={styles.dayText}>
            {name ? <Text style={styles.dayName}>{name}</Text> : null}
            <Text style={name ? styles.date : styles.dayName}>{formatDay(wall, t.locale)}</Text>
          </View>
        </Pressable>
        <IconButton icon="right" spoken={t.nextDay} disabled={day >= today} onPress={() => onDay(shiftDay(day, 1))} />
      </Header>
      {ongoing ? <View style={styles.ongoing}>{ongoing}</View> : null}
      <FlatList
        key={day}
        data={listed} keyExtractor={(e) => e.id} contentContainerStyle={styles.list}
        ListHeaderComponentStyle={styles.top}
        ListHeaderComponent={(
          <>
            <View style={[styles.tiles, at('big').length < 4 && !more && styles.few]}>
              {at('big').map((type) => <Tile key={type} type={type} label={type === 'meal' ? t.addMeal : t.labels.types[type]} onPress={() => onNew(type)} />)}
              {more ? at('more').map((type) => <Tile key={type} type={type} label={t.labels.types[type]} light onPress={() => onNew(type)} />) : null}
            </View>
            {at('more').length ? <Button kind="soft" style={styles.more} label={more ? t.less : t.more} onPress={() => setMore(!more)} /> : null}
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
        renderItem={({ item, index }) => {
          const { title, detail } = headlineOf(item, t, custom);
          const clock = clockOf(item.occurredAt, item.utcOffsetMinutes);
          return (
            <Pressable
              accessibilityRole="button" accessibilityLabel={`${clock}, ${t.labels.types[item.type]}: ${summaryOf(item, t, custom)}`}
              style={({ pressed }) => [styles.entry, pressed && { opacity: 0.6 }]} onPress={() => onOpen(item)}
            >
              {index < listed.length - 1 ? <View style={styles.line} /> : null}
              <TypeBadge type={item.type} />
              <View style={styles.body}>
                <Text style={styles.type}>{title}</Text>
                {detail ? <Text style={styles.summary}>{detail}</Text> : null}
              </View>
              {thumb(item.id) ? <Image source={{ uri: photoUri(thumb(item.id)!) }} style={styles.thumb} /> : null}
              <Text style={styles.clock}>{clock}</Text>
            </Pressable>
          );
        }}
      />
      <View style={[styles.footer, { paddingBottom: insets.bottom }]}>
        <Button icon="settings" label={t.settings} onPress={onSettings} />
      </View>
    </View>
  );
}

/** Knopf einer Kategorie: Symbol mit Text darunter, vier nebeneinander. */
const Tile = ({ type, label, light = false, onPress }: { type: EntryType; label: string; light?: boolean; onPress: () => void }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [styles.tile, pressed && { opacity: 0.6 }]} onPress={onPress}>
    <View style={[styles.tileIcon, light && styles.tileLight]}><Icon name={type} size={36} color={light ? colors.accent : colors.onAccent} /></View>
    <Text style={styles.tileText}>{label}</Text>
  </Pressable>
);

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  ongoing: { marginTop: -OVERLAP },
  day: { flex: 1, minHeight: 48, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center' },
  dayText: { flexShrink: 1 },
  dayName: { fontSize: 22, lineHeight: 27, fontWeight: '800', color: colors.onAccent },
  date: { fontSize: 14, lineHeight: 19, color: colors.onAccentMuted },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12, marginHorizontal: -4, paddingTop: 14 },
  few: { justifyContent: 'center' },
  tile: { width: '25%', alignItems: 'center', gap: 6 },
  tileIcon: { width: 72, height: 72, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accent },
  tileLight: { backgroundColor: colors.soft },
  tileText: { fontSize: 15, lineHeight: 19, fontWeight: '800', color: colors.text, textAlign: 'center' },
  more: { marginTop: 12 },
  top: { paddingBottom: 20 },
  list: { paddingHorizontal: 16, paddingBottom: 16 },
  empty: { textAlign: 'center', fontSize: 16, color: colors.muted, paddingTop: 32, paddingBottom: 16 },
  entry: { flexDirection: 'row', gap: 14, paddingBottom: 14, paddingHorizontal: 4 },
  line: { position: 'absolute', left: 25, top: 44, bottom: 0, width: 2, backgroundColor: colors.line },
  thumb: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.line },
  footer: { alignItems: 'center' },
  complete: { alignItems: 'center', gap: 2, paddingVertical: 12, paddingHorizontal: 18, marginTop: 8, borderRadius: 24, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.muted },
  completeDone: { borderStyle: 'solid', borderColor: colors.soft, backgroundColor: colors.soft },
  completeHelp: { fontSize: 14, color: colors.muted, textAlign: 'center' },
  clock: { fontSize: 14, lineHeight: 44, color: colors.muted, fontVariant: ['tabular-nums'] },
  body: { flex: 1, minHeight: 44, justifyContent: 'center' },
  type: { fontSize: 16, lineHeight: 21, fontWeight: '800', color: colors.text },
  summary: { fontSize: 14, lineHeight: 19, color: colors.muted },
});
