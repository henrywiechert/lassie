import { ENTRY_TYPES, type EntryType } from '../domain/schema.ts';
import type { Driver } from './driver.ts';

/** Einstellungen dieses Handys; sie sind nicht Teil des Exports. */
export type Settings = {
  language: 'auto' | 'de' | 'it'; // auto = Handysprache
  hidden: EntryType[];
  evening: { on: boolean; time: string }; // 'HH:MM'
  afterMeal: { on: boolean; minutes: number };
};

export const DEFAULTS: Settings = {
  language: 'auto',
  hidden: ['cycle'],
  evening: { on: false, time: '20:30' },
  afterMeal: { on: false, minutes: 120 },
};

const VALID: { [K in keyof Settings]: (v: any) => boolean } = {
  language: (v) => ['auto', 'de', 'it'].includes(v),
  hidden: (v) => Array.isArray(v) && v.every((t) => ENTRY_TYPES.includes(t)),
  evening: (v) => typeof v?.on === 'boolean' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v.time),
  afterMeal: (v) => typeof v?.on === 'boolean' && Number.isInteger(v.minutes) && v.minutes > 0,
};

/** Unlesbare Werte fallen auf die Vorgabe zurück. */
export function loadSettings(db: Driver): Settings {
  const stored: Record<string, unknown> = {};
  for (const row of db.all('SELECT key, value FROM settings')) {
    try {
      const value = JSON.parse(String(row.value));
      if (VALID[row.key as keyof Settings]?.(value)) stored[String(row.key)] = value;
    } catch {
      // Vorgabe gilt
    }
  }
  return { ...DEFAULTS, ...stored };
}

export function saveSettings(db: Driver, part: Partial<Settings>): void {
  for (const [key, value] of Object.entries(part)) {
    db.run('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', [key, JSON.stringify(value)]);
  }
}
