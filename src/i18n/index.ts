import { useLocales } from 'expo-localization';
import { de, type Texts } from './de.ts';
import { it } from './it.ts';

export type { Texts };

/** Folgt der Handysprache: Italienisch, sonst Deutsch. */
export const useTexts = (): Texts => (useLocales()[0]?.languageCode === 'it' ? it : de);
