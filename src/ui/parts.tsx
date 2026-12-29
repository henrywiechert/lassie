import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import type { Entry } from '../domain/model.ts';
import { localTime } from '../domain/time.ts';
import type { Texts } from '../i18n/index.ts';

export const colors = {
  // Palette des App-Symbols: Aubergine, Rosa, Creme
  background: '#FDF8F1', card: '#FFFFFF', text: '#2A1B30', muted: '#65566B', line: '#E8DCDD',
  accent: '#4B2A55', onAccent: '#FFF4E6', soft: '#FBE0E5', danger: '#A3281E',
};

type ButtonProps = {
  label: string; onPress: () => void; kind?: 'primary' | 'soft' | 'plain' | 'danger'; disabled?: boolean; outlined?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Button({ label, onPress, kind = 'plain', disabled = false, outlined = false, style }: ButtonProps) {
  const primary = kind === 'primary';
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }}
      disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.button, primary && styles.primary, kind === 'soft' && styles.soft, outlined && styles.outlined, (pressed || disabled) && styles.faded, style]}
    >
      <Text style={[styles.buttonText, { color: primary ? colors.onAccent : kind === 'danger' ? colors.danger : colors.accent }]}>{label}</Text>
    </Pressable>
  );
}

type ChipProps = { label: string; selected: boolean; onPress: () => void; wide?: boolean; spoken?: string; disabled?: boolean };

export function IconButton({ icon, spoken, onPress, disabled = false }: { icon: string; spoken: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={spoken} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.icon, (pressed || disabled) && styles.faded]}
    >
      <Text style={styles.iconText}>{icon}</Text>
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
      <Button outlined label={formatDay(wall, t.locale)} onPress={() => pickWall(t, 'date', wall, onPick, today)} />
      <Button outlined label={wall.toISOString().slice(11, 16)} onPress={() => pickWall(t, 'time', wall, onPick)} />
    </View>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 48, minWidth: 48, paddingHorizontal: 16, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  primary: { backgroundColor: colors.accent },
  soft: { backgroundColor: colors.soft },
  outlined: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  faded: { opacity: 0.45 },
  buttonText: { fontSize: 17, fontWeight: '600' },
  icon: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center' },
  iconText: { fontSize: 38, lineHeight: 44, color: colors.accent },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 48, minWidth: 48, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12, borderWidth: 1,
    borderColor: colors.line, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center',
  },
  wide: { width: '100%', alignItems: 'flex-start' },
  selected: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { fontSize: 16, color: colors.text },
});
