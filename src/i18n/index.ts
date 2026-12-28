import { useLocales } from 'expo-localization';
import { de, type Texts } from './de.ts';
import { it } from './it.ts';

export type { Texts };

/** Gewählte Sprache; bei 'auto' die Handysprache, wenn sie Italienisch ist, sonst Deutsch. */
export function useTexts(choice: 'auto' | 'de' | 'it' = 'auto'): Texts {
  const phone = useLocales()[0]?.languageCode;
  return (choice === 'auto' ? phone : choice) === 'it' ? it : de;
}
