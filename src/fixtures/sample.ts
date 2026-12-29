// Frei erfundene Beispieldaten.
import type { Dataset, Entry, Value } from '../domain/model.ts';
import { fieldsOf, type EntryType } from '../domain/schema.ts';

function entry(n: number, type: EntryType, occurredAt: string, data: Record<string, Value>, extra: Partial<Entry> = {}): Entry {
  return {
    id: `beispiel-${n}`, type, occurredAt, recordedAt: occurredAt, updatedAt: occurredAt,
    timeZone: 'Europe/Berlin', utcOffsetMinutes: 60, note: null,
    data: { ...Object.fromEntries(fieldsOf(type).map((f) => [f.name, null])), ...data },
    ingredients: [], products: [], readings: [], ...extra,
  };
}

const files = new Map([['foto-1', new Uint8Array([0xff, 0xd8, 0xff, 0xd9])]]);
export const samplePhotos = { has: (id: string) => files.has(id), read: (id: string) => files.get(id)! };

export const sample: Dataset = {
  customSymptoms: [{ id: 'eigen-1', name: 'Kribbeln, "links"' }],
  completeDays: [
    { day: '2026-12-26', confirmedAt: '2026-12-27T07:00:00.000Z', timeZone: 'Europe/Berlin', utcOffsetMinutes: 60, types: ['meal', 'symptom'] },
    { day: '2026-12-27', confirmedAt: '2026-12-27T21:15:00.000Z', timeZone: 'Europe/Berlin', utcOffsetMinutes: 60, types: ['meal', 'wellbeing', 'symptom', 'stool'] },
  ],
  photos: [{ id: 'foto-1', entryId: 'beispiel-1', takenAt: '2026-12-27T07:10:00.000Z' }],
  entries: [
    entry(1, 'meal', '2026-12-27T07:10:00.000Z', { category: 'meal', text: 'Müsli mit <Obst> & Joghurt', portion: 'normal' }, {
      products: [{ id: 'produkt-1', barcode: '0000000000000', name: 'Beispieljoghurt', brand: null, ingredientsText: 'Milch, Kulturen', status: 'found', scannedAt: '2026-12-27T07:11:00.000Z' }],
      ingredients: [
        { name: 'Haferflocken', source: 'manual', productId: null },
        { name: 'Milch', source: 'product', productId: 'produkt-1' },
      ],
    }),
    entry(2, 'wellbeing', '2026-12-27T08:00:00.000Z', { score: 0, symptom_free: false }),
    entry(3, 'symptom', '2026-12-27T09:30:00.000Z', { symptom: 'bloating', severity: 4, ended_at: '2026-12-27T11:00:00.000Z' }),
    entry(4, 'symptom', '2026-12-27T10:00:00.000Z', { symptom: 'eigen-1', ongoing: true }, {
      note: 'erste Zeile\nzweite Zeile', readings: [{ at: '2026-12-27T11:20:00.000Z', severity: 6 }, { at: '2026-12-28T06:00:00.000Z', severity: 3 }],
    }),
    entry(5, 'stool', '2026-12-27T11:00:00.000Z', { bristol: 6, pain: 0, findings: [] }),
    entry(6, 'medication', '2026-12-27T12:00:00.000Z', { name: 'Beispielpräparat', dose: 0.5, unit: 'mg' }),
    entry(7, 'sleep', '2026-12-27T05:30:00.000Z', { duration_minutes: 430, quality: 3 }, { recordedAt: '2026-12-27T19:00:00.000Z', updatedAt: '2026-12-27T19:00:00.000Z' }),
    entry(8, 'stress', '2026-12-27T15:00:00.000Z', { level: 2 }),
    entry(9, 'cycle', '2026-12-27T16:00:00.000Z', { flow: 'light', cycle_start: true }),
    entry(10, 'activity', '2026-12-27T17:00:00.000Z', { category: 'sport', kind: 'Radfahren', duration_minutes: 30 }),
    entry(11, 'note', '2026-12-27T23:30:00.000Z', {}, { note: 'Nach Mitternacht Ortszeit' }),
  ],
};
