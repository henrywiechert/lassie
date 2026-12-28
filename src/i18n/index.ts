import { useLocales } from 'expo-localization';
import { de, type Texts } from './de.ts';
import { en } from './en.ts';
import { it } from './it.ts';

export type { Texts };

const ALL = { de, it, en };
export type Language = keyof typeof ALL;

/** Gewählte Sprache; bei 'auto' die Handysprache, wenn es sie gibt, sonst Deutsch. */
export function useTexts(choice: 'auto' | Language = 'auto'): Texts {
  const phone = useLocales()[0]?.languageCode;
  return ALL[(choice === 'auto' ? phone : choice) as Language] ?? de;
}
