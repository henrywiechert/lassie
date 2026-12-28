import { ENTRY_TYPES, type EntryType } from '../domain/schema.ts';
import type { Driver } from './driver.ts';

/** Einstellungen dieses Handys; sie sind nicht Teil des Exports. */
export type Settings = {
  language: 'auto' | 'de' | 'it' | 'en'; // auto = Handysprache
  big: EntryType[]; // große Knöpfe auf der Startseite; der Rest steht unter „Mehr“
  hidden: EntryType[]; // gar nicht auf der Startseite; hat Vorrang vor big
  evening: { on: boolean; time: string }; // 'HH:MM'
  afterMeal: { on: boolean; minutes: number };
};

export const DEFAULTS: Settings = {
  language: 'auto',
  big: ['meal', 'wellbeing', 'symptom', 'stool'],
  hidden: ['cycle'],
  evening: { on: false, time: '20:30' },
  afterMeal: { on: false, minutes: 120 },
};

const types = (v: any) => Array.isArray(v) && v.every((t) => ENTRY_TYPES.includes(t));

const VALID: { [K in keyof Settings]: (v: any) => boolean } = {
  language: (v) => ['auto', 'de', 'it', 'en'].includes(v),
  big: types,
  hidden: types,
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

export type Place = 'big' | 'more' | 'off';

export const placeOf = (type: EntryType, { big, hidden }: Settings): Place =>
  hidden.includes(type) ? 'off' : big.includes(type) ? 'big' : 'more';

/** Verschiebt eine Kategorie; die Reihenfolge auf der Startseite bleibt immer dieselbe. */
export function withPlace(type: EntryType, place: Place, { big, hidden }: Settings): Pick<Settings, 'big' | 'hidden'> {
  const put = (list: EntryType[], on: boolean) => ENTRY_TYPES.filter((t) => (t === type ? on : list.includes(t)));
  return { big: put(big, place === 'big'), hidden: put(hidden, place === 'off') };
}
