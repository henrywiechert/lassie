import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

export const colors = {
  background: '#F5F7F6', card: '#FFFFFF', text: '#1B2724', muted: '#566661', line: '#D5DEDA',
  accent: '#1F6B5C', onAccent: '#FFFFFF', danger: '#A3281E',
};

type ButtonProps = {
  label: string; onPress: () => void; kind?: 'primary' | 'plain' | 'danger'; disabled?: boolean; outlined?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Button({ label, onPress, kind = 'plain', disabled = false, outlined = false, style }: ButtonProps) {
  const primary = kind === 'primary';
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }}
      disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.button, primary && styles.primary, outlined && styles.outlined, (pressed || disabled) && styles.faded, style]}
    >
      <Text style={[styles.buttonText, { color: primary ? colors.onAccent : kind === 'danger' ? colors.danger : colors.accent }]}>{label}</Text>
    </Pressable>
  );
}

type ChipProps = { label: string; selected: boolean; onPress: () => void; wide?: boolean };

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

export function Chip({ label, selected, onPress, wide = false }: ChipProps) {
  return (
    <Pressable
      accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress}
      style={[styles.chip, wide && styles.wide, selected && styles.selected]}
    >
      <Text style={[styles.chipText, selected && { color: colors.onAccent }]}>{label}</Text>
    </Pressable>
  );
}

export const Chips = ({ children }: { children: ReactNode }) => <View style={styles.chips}>{children}</View>;

/** Datum und Uhrzeit wählen. `wall` ist Ortszeit in UTC-Feldern, darum läuft der Dialog in UTC. */
export function pickWall(mode: 'date' | 'time', wall: Date, onPick: (wall: Date) => void, maximumDate?: Date): void {
  DateTimePickerAndroid.open({
    value: wall, mode, is24Hour: true, timeZoneName: 'UTC', maximumDate,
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

export function WallPicker({ wall, locale, today, onPick }: { wall: Date; locale: string; today: Date; onPick: (wall: Date) => void }) {
  return (
    <View style={styles.chips}>
      <Button outlined label={formatDay(wall, locale)} onPress={() => pickWall('date', wall, onPick, today)} />
      <Button outlined label={wall.toISOString().slice(11, 16)} onPress={() => pickWall('time', wall, onPick)} />
    </View>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 48, minWidth: 48, paddingHorizontal: 16, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  primary: { backgroundColor: colors.accent },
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
