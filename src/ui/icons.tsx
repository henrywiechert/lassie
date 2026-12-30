import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import type { EntryType } from '../domain/schema.ts';
import { colors } from './colors.ts';

/** Strichsymbole auf einem Raster von 24 × 24; Farbe und Strichstärke kommen von `Icon`. */
const ICONS = {
  meal: <><Path d="M3 11.5h18a9 8.5 0 0 1-18 0Z" /><Path d="M9 8c-1-1.3 1-2.2 0-3.8M14 8c-1-1.3 1-2.2 0-3.8" /></>,
  wellbeing: <><Circle cx="12" cy="12" r="9" /><Path d="M8.5 14.2c1.8 2.2 5.2 2.2 7 0M9 9.6v.2M15 9.6v.2" /></>,
  symptom: <><Rect x="1.8" y="7.6" width="20.4" height="8.8" rx="4.4" transform="rotate(-45 12 12)" /><Path d="M12 10.4v.1M12 13.5v.1M10.4 12h.1M13.5 12h.1" /></>,
  stool: <Path d="M12.3 3c.6 2.2 3.7 2.4 3.7 5.1 1.9.3 2.9 1.7 2.5 3.4 1.9.5 2.9 2.1 2.5 4-.4 2-2 3.5-4.4 3.5H7.4C5 19 3.4 17.5 3 15.5c-.4-1.9.6-3.5 2.5-4-.4-1.8.7-3.2 2.7-3.4C8.2 5.5 11.7 5.6 12.3 3Z" />,
  medication: <><Rect x="7.5" y="3" width="9" height="4.5" rx="1.4" /><Rect x="5.5" y="7.5" width="13" height="13.5" rx="3" /><Path d="M12 11.5v5.4M9.3 14.2h5.4" /></>,
  sleep: <Path d="M20 14.6A8.6 8.6 0 1 1 9.4 4a6.9 6.9 0 0 0 10.6 10.6Z" />,
  stress: <Path d="M13.2 3L5 13.6h6L10.4 21 19 10.4h-6.3Z" />,
  cycle: <Path d="M12 3.2c3.7 4.3 6.2 7.4 6.2 11a6.2 6.2 0 0 1-12.4 0c0-3.6 2.5-6.7 6.2-11Z" />,
  activity: <Path d="M5 19c0-9 5-14 14-14 0 9-5 14-14 14Zm0 0c2-4 5-7 8.5-8.5" />,
  note: <><Path d="M6 3.5h8l4.5 4.5V20.5H6Z" /><Path d="M9.3 12h5.6M9.3 16h5.6" /></>,
  left: <Path d="M14.5 6l-6 6 6 6" />,
  right: <Path d="M9.5 6l6 6-6 6" />,
  settings: <><Path d="M4 8h9M19 8h1M4 16h1M11 16h9" /><Circle cx="16" cy="8" r="2.6" /><Circle cx="8" cy="16" r="2.6" /></>,
  camera: <><Path d="M4 8.5h3.5L9 6h6l1.5 2.5H20V18.5H4Z" /><Circle cx="12" cy="13" r="3" /></>,
  gallery: <><Rect x="4" y="5" width="16" height="14" rx="3" /><Path d="M5 16l4.5-4.5 4 4 2-2 3.5 3.5" /></>,
  barcode: <Path d="M4 6v12M8 6v12M11 6v12M15 6v12M17.5 6v12M20.5 6v12" />,
} satisfies Record<EntryType | 'left' | 'right' | 'settings' | 'camera' | 'gallery' | 'barcode', React.ReactNode>;

export type IconName = keyof typeof ICONS;

/** Schmuck neben einem Text, darum für Vorleseprogramme unsichtbar. */
export const Icon = ({ name, size = 24, color = colors.accent }: { name: IconName; size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" accessible={false} importantForAccessibility="no-hide-descendants">
    {ICONS[name]}
  </Svg>
);

export const TypeBadge = ({ type }: { type: EntryType }) => <View style={[styles.badge, styles.soft]}><Icon name={type} /></View>;

/** Der Hund aus `assets/symbol.svg`, klein und ohne eigene Funktion. */
export const Dog = () => (
  <View style={[styles.badge, styles.dark]}>
    <Svg width={38} height={38} viewBox="18 24 72 60" accessible={false} importantForAccessibility="no-hide-descendants">
      <G transform="rotate(-12 54 56)">
        <Ellipse cx="54" cy="55" rx="20" ry="24" fill={colors.onAccent} />
        <G fill={colors.pink} stroke={colors.accent} strokeWidth={3} strokeLinejoin="round">
          <Path d="M42 33C29 30 22 42 23 58C24 70 34 70 37 60C39 52 40 44 46 38Z" />
          <Path d="M66 33C79 30 86 42 85 58C84 70 74 70 71 60C69 52 68 44 62 38Z" />
        </G>
        <G fill={colors.accent}>
          <Circle cx="47" cy="51" r="3" /><Circle cx="61" cy="51" r="3" /><Ellipse cx="54" cy="62" rx="6.5" ry="4.8" />
        </G>
        <Path d="M54 66V69M54 69C52 73 47 73 46 69M54 69C56 73 61 73 62 69" fill="none" stroke={colors.accent} strokeWidth={2.4} strokeLinecap="round" />
      </G>
    </Svg>
  </View>
);

const styles = StyleSheet.create({
  badge: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  soft: { backgroundColor: colors.soft },
  dark: { backgroundColor: colors.accent },
});
