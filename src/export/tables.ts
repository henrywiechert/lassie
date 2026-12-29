import type { Dataset, Entry, Value } from '../domain/model.ts';
import { ENTRY_TYPES, fieldsOf } from '../domain/schema.ts';
import { dayOf, localTime } from '../domain/time.ts';

export type Cell = string | number | boolean | Date | null;
export type Table = { name: string; columns: string[]; rows: Cell[][] };

const cell = (v: Value): Cell => (Array.isArray(v) ? v.join(';') || 'none' : v);

const META = ['entry_id', 'type', 'occurred_at', 'recorded_at', 'updated_at', 'time_zone', 'utc_offset_minutes', 'note'];
const meta = (e: Entry): Cell[] => [e.id, e.type, e.occurredAt, e.recordedAt, e.updatedAt, e.timeZone, e.utcOffsetMinutes, e.note];

function childTables(set: Dataset): Table[] {
  const paths = photoPaths(set);
  return [
    {
      name: 'ingredients', columns: ['entry_id', 'position', 'name', 'source', 'product_id'],
      rows: set.entries.flatMap((e) => e.ingredients.map((i, n) => [e.id, n + 1, i.name, i.source, i.productId])),
    },
    {
      name: 'products', columns: ['entry_id', 'product_id', 'barcode', 'name', 'brand', 'ingredients_text', 'status', 'scanned_at'],
      rows: set.entries.flatMap((e) => e.products.map((p) => [e.id, p.id, p.barcode, p.name, p.brand, p.ingredientsText, p.status, p.scannedAt])),
    },
    {
      name: 'severity_readings', columns: ['entry_id', 'at', 'severity'],
      rows: set.entries.flatMap((e) => e.readings.map((r) => [e.id, r.at, r.severity])),
    },
    {
      name: 'photos', columns: ['photo_id', 'entry_id', 'taken_at', 'file'],
      rows: set.photos.map((p) => [p.id, p.entryId, p.takenAt, paths.get(p.id)!]),
    },
    {
      name: 'complete_days', columns: ['day', 'confirmed_at', 'time_zone', 'utc_offset_minutes', 'types'],
      rows: set.completeDays.map((d) => [d.day, d.confirmedAt, d.timeZone, d.utcOffsetMinutes, cell(d.types)]),
    },
    { name: 'custom_symptoms', columns: ['id', 'name'], rows: set.customSymptoms.map((s) => [s.id, s.name]) },
  ];
}

/** Foto-ID -> Pfad in der ZIP. */
export function photoPaths(set: Dataset): Map<string, string> {
  const days = new Map(set.entries.map((e) => [e.id, dayOf(e.occurredAt, e.utcOffsetMinutes)]));
  return new Map(set.photos.map((p) => [p.id, `photos/${days.get(p.entryId)}_${p.entryId}_${p.id}.jpg`]));
}

/** Normalisierte Tabellen, über entry_id verknüpft. */
export function csvTables(set: Dataset): Table[] {
  return [
    { name: 'entries', columns: META, rows: set.entries.map(meta) },
    ...ENTRY_TYPES.filter((t) => fieldsOf(t).length).map((t) => ({
      name: t,
      columns: ['entry_id', ...fieldsOf(t).map((f) => f.name)],
      rows: set.entries.filter((e) => e.type === t).map((e) => [e.id, ...fieldsOf(t).map((f) => cell(e.data[f.name]!))]),
    })),
    ...childTables(set),
  ];
}

/** Excel: ein Blatt pro Typ, mit Ortszeit und allen Angaben in einer Zeile. */
export function sheetTables(set: Dataset): Table[] {
  return [
    ...ENTRY_TYPES.map((t) => ({
      name: t,
      columns: ['local_time', ...fieldsOf(t).map((f) => f.name), ...META],
      rows: set.entries.filter((e) => e.type === t).map((e) => [
        localTime(e.occurredAt, e.utcOffsetMinutes), ...fieldsOf(t).map((f) => cell(e.data[f.name]!)), ...meta(e),
      ]),
    })),
    ...childTables(set),
  ];
}

export function toCsv({ columns, rows }: Table): string {
  const quote = (v: Cell) => {
    if (v === null) return '';
    const s = v instanceof Date ? v.toISOString() : String(v);
    return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };
  return [columns, ...rows].map((r) => r.map(quote).join(',')).join('\n') + '\n';
}
