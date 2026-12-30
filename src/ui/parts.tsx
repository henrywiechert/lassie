import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Entry } from '../domain/model.ts';
import { localTime } from '../domain/time.ts';
import type { Texts } from '../i18n/index.ts';
import { colors } from './colors.ts';
import { Icon, type IconName } from './icons.tsx';
import { Text } from './text.tsx';

type ButtonProps = {
  label: string; onPress: () => void; disabled?: boolean; icon?: IconName; style?: StyleProp<ViewStyle>;
  /** primary: der wichtigste Knopf, dark: Handlung auf farbigem Grund, soft: Auswahl daneben, plain: nur Text. */
  kind?: 'primary' | 'dark' | 'soft' | 'plain';
  danger?: boolean;
};

export function Button({ label, onPress, kind = 'plain', danger = false, disabled = false, icon, style }: ButtonProps) {
  const color = danger ? colors.danger : kind === 'dark' ? colors.onAccent : kind === 'primary' ? colors.text : colors.accent;
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }}
      disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.button, styles[kind], (pressed || disabled) && styles.faded, style]}
    >
      {icon ? <Icon name={icon} size={22} color={color} /> : null}
      <Text style={[styles.buttonText, { color }]}>{label}</Text>
    </Pressable>
  );
}

type ChipProps = { label: string; selected: boolean; onPress: () => void; wide?: boolean; spoken?: string; disabled?: boolean };

/** So weit ragt die Karte eines laufenden Symptoms in den Kopf. */
export const OVERLAP = 34;

/** Dunkler Kopf jeder Ansicht, bis unter die Statusleiste. */
export function Header({ children, overlapped = false }: { children: ReactNode; overlapped?: boolean }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.header, { paddingTop: insets.top + 4, paddingBottom: overlapped ? OVERLAP + 10 : 12 }]}>
      <StatusBar style="light" />
      {children}
    </View>
  );
}

/** Symbolknopf im dunklen Kopf. */
export function IconButton({ icon, spoken, onPress, disabled = false }: { icon: IconName; spoken: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={spoken} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.icon, (pressed || disabled) && styles.faded]}
    >
      <Icon name={icon} size={28} color={colors.onAccent} />
    </Pressable>
  );
}

export function Chip({ label, selected, onPress, wide = false, spoken, disabled = false }: ChipProps) {
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={spoken ?? label} accessibilityState={{ selected, disabled }} disabled={disabled} onPress={onPress}
      style={[styles.chip, wide && styles.wide, selected && styles.selected, disabled && styles.faded]}
    >
      <Text style={[styles.chipText, selected && { color: colors.onAccent }]}>{label}</Text>
    </Pressable>
  );
}

export const Chips = ({ children }: { children: ReactNode }) => <View style={styles.chips}>{children}</View>;

type ScaleProps = { min: number; max: number; value: number | null; onPick: (n: number) => void; spoken?: string };

/** Zahlen einer Skala in gleich breiten Feldern. Bis zum gewählten Wert sind sie eingefärbt; das wertet nicht, es zeigt nur die Höhe. */
export function Scale({ min, max, value, onPick, spoken = '' }: ScaleProps) {
  const count = max - min + 1;
  const columns = count > 10 ? 6 : 5;
  const rows = Array.from({ length: Math.ceil(count / columns) }, (_, r) => Array.from({ length: columns }, (_, c) => min + r * columns + c));
  return (
    <View style={styles.scale}>
      {rows.map((row) => (
        <View key={row[0]} style={styles.scaleRow}>
          {row.map((n) => (n > max ? <View key={n} style={styles.step} /> : (
            <Pressable
              key={n} accessibilityRole="button" accessibilityLabel={`${spoken} ${n}`.trim()} accessibilityState={{ selected: value === n }} onPress={() => onPick(n)}
              style={({ pressed }) => [styles.step, styles.soft, value !== null && n < value && styles.below, value === n && styles.selected, pressed && styles.faded]}
            >
              <Text style={[styles.stepText, value === n && { color: colors.onAccent }]}>{n}</Text>
            </Pressable>
          )))}
        </View>
      ))}
    </View>
  );
}

/** Datum und Uhrzeit wählen. `wall` ist Ortszeit in UTC-Feldern, darum läuft der Dialog in UTC. */
export function pickWall(t: Texts, mode: 'date' | 'time', wall: Date, onPick: (wall: Date) => void, maximumDate?: Date): void {
  DateTimePickerAndroid.open({
    value: wall, mode, is24Hour: true, timeZoneName: 'UTC', maximumDate,
    positiveButton: { label: 'OK' }, negativeButton: { label: t.cancel },
    onValueChange: (_event, picked) => {
      const from = mode === 'date' ? picked : wall;
      const clock = mode === 'date' ? wall : picked;
      onPick(new Date(Date.UTC(
        from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate(), clock.getUTCHours(), clock.getUTCMinutes(),
      )));
    },
  });
}

export const formatDay = (wall: Date, locale: string) =>
  new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(wall);

export const shortDay = (wall: Date, locale: string) =>
  new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'numeric', timeZone: 'UTC' }).format(wall);

/** „seit 14:30“, an anderen Tagen „seit 27.12., 14:30“. */
export function sinceText(entry: Entry, today: string, t: Texts): string {
  const wall = localTime(entry.occurredAt, entry.utcOffsetMinutes);
  const clock = wall.toISOString().slice(11, 16);
  if (wall.toISOString().slice(0, 10) === today) return `${t.since} ${clock}`;
  return `${t.sinceDay} ${shortDay(wall, t.locale)}, ${clock}`;
}

export function WallPicker({ wall, t, today, onPick }: { wall: Date; t: Texts; today: Date; onPick: (wall: Date) => void }) {
  return (
    <View style={styles.chips}>
      <Button kind="soft" label={formatDay(wall, t.locale)} onPress={() => pickWall(t, 'date', wall, onPick, today)} />
      <Button kind="soft" label={wall.toISOString().slice(11, 16)} onPress={() => pickWall(t, 'time', wall, onPick)} />
    </View>
  );
}

const styles = StyleSheet.create({
  button: { flexDirection: 'row', gap: 8, minHeight: 48, minWidth: 48, paddingHorizontal: 18, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  primary: { minHeight: 56, borderRadius: 28, backgroundColor: colors.pink },
  dark: { backgroundColor: colors.accent },
  soft: { backgroundColor: colors.fill },
  plain: {},
  faded: { opacity: 0.45 },
  buttonText: { flexShrink: 1, fontSize: 17, fontWeight: '800', textAlign: 'center' },
  header: {
    flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, backgroundColor: colors.accent,
    borderBottomLeftRadius: 32, borderBottomRightRadius: 32,
  },
  icon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 48, minWidth: 48, paddingHorizontal: 18, paddingVertical: 8, borderRadius: 24,
    backgroundColor: colors.fill, alignItems: 'center', justifyContent: 'center',
  },
  wide: { width: '100%', alignItems: 'flex-start' },
  selected: { backgroundColor: colors.accent },
  chipText: { fontSize: 16, fontWeight: '800', color: colors.text },
  scale: { gap: 8 },
  scaleRow: { flexDirection: 'row', gap: 8 },
  step: { flex: 1, minHeight: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  below: { backgroundColor: colors.pink },
  stepText: { fontSize: 17, fontWeight: '800', color: colors.text },
});
