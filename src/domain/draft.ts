import type { Entry } from './model.ts';
import { fieldsOf, type EntryType } from './schema.ts';
import { dayOf, instantOf, localTime, offsetAt } from './time.ts';

/** Leerer Eintrag: heute zur aktuellen Uhrzeit, an einem früheren Tag zur gleichen Uhrzeit. */
export function newEntry(id: string, type: EntryType, day: string, now: Date, timeZone: string): Entry {
  const nowIso = now.toISOString();
  const offset = offsetAt(now.getTime(), timeZone);
  const occurredAt = dayOf(nowIso, offset) === day
    ? nowIso
    : instantOf(new Date(day + localTime(nowIso, offset).toISOString().slice(10)), timeZone);
  return {
    id, type, occurredAt, recordedAt: nowIso, updatedAt: nowIso,
    timeZone, utcOffsetMinutes: offsetAt(Date.parse(occurredAt), timeZone), note: null,
    data: Object.fromEntries(fieldsOf(type).map((f) => [f.name, null])),
    ingredients: [], products: [], readings: [],
  };
}

export function withLocalTime(entry: Entry, wall: Date): Entry {
  const occurredAt = instantOf(wall, entry.timeZone);
  return { ...entry, occurredAt, utcOffsetMinutes: offsetAt(Date.parse(occurredAt), entry.timeZone) };
}

export type Problem = 'empty' | 'symptomMissing' | 'future' | 'endBeforeStart' | 'readingOutside' | 'outOfRange';

/** Was das Speichern verhindert, oder null. Eine einzige Angabe genügt. */
export function problemOf(e: Entry, photoCount: number, now: Date): Problem | null {
  if (e.type === 'symptom' && e.data.symptom === null) return 'symptomMissing';
  if (!photoCount && !e.note && Object.values(e.data).every((v) => v === null) && !e.ingredients.length && !e.products.length) return 'empty';
  const tooBig = fieldsOf(e.type).some((f) => {
    const v = e.data[f.name];
    return (f.kind === 'int' || f.kind === 'number') && typeof v === 'number' && (v < f.min || (f.max !== undefined && v > f.max));
  });
  if (tooBig) return 'outOfRange';
  const end = e.data.ended_at;
  if (e.occurredAt > now.toISOString() || (typeof end === 'string' && end > now.toISOString())) return 'future';
  if (typeof end === 'string' && end < e.occurredAt) return 'endBeforeStart';
  // Auf die Minute genau, weil gewählte Uhrzeiten keine Sekunden haben.
  const minute = (at: string) => at.slice(0, 16);
  if (e.readings.some((r) => minute(r.at) < minute(e.occurredAt) || (typeof end === 'string' && minute(r.at) > minute(end)))) return 'readingOutside';
  return null;
}
