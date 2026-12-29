import { ENTRY_TYPES, SYMPTOMS, fieldsOf, type EntryType, type Field } from './schema.ts';

export type Value = string | number | boolean | string[] | null;

export type Ingredient = { name: string; source: 'manual' | 'product'; productId: string | null };

/** Kopie der Produktdaten zum Zeitpunkt des Scans. */
export type Product = {
  id: string; barcode: string; name: string | null; brand: string | null; ingredientsText: string | null;
  status: 'pending' | 'found' | 'unknown'; scannedAt: string;
};

/** Stärke eines Symptoms zu einem späteren Zeitpunkt; die erste Angabe steht im Feld „severity“. */
export type Reading = { at: string; severity: number };

export type Entry = {
  id: string; type: EntryType;
  occurredAt: string; recordedAt: string; updatedAt: string; // UTC, ISO 8601
  timeZone: string; utcOffsetMinutes: number; // Zone und Versatz zur Ereigniszeit
  note: string | null;
  data: Record<string, Value>;
  ingredients: Ingredient[];
  products: Product[];
  readings: Reading[]; // nur bei Symptomen, nach Zeit sortiert
};

export type Photo = { id: string; entryId: string; takenAt: string | null };
export type CustomSymptom = { id: string; name: string };
/** Bestätigung, dass an einem Tag nichts fehlt. Sie gilt für die genannten Kategorien und bis zum Zeitpunkt der Bestätigung. */
export type CompleteDay = {
  day: string; // Ortsdatum, JJJJ-MM-TT
  confirmedAt: string; timeZone: string; utcOffsetMinutes: number; types: EntryType[];
};
export type Dataset = { entries: Entry[]; photos: Photo[]; customSymptoms: CustomSymptom[]; completeDays: CompleteDay[] };

function check(ok: boolean, message: string): void {
  if (!ok) throw new Error(message);
}

// IDs landen in Dateinamen, darum nur ein enger Zeichenvorrat.
const isId = (v: unknown) => typeof v === 'string' && /^[A-Za-z0-9-]{1,64}$/.test(v);
const isText = (v: unknown) => typeof v === 'string' && v.length > 0;
const isInstant = (v: unknown) =>
  typeof v === 'string' && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString() === v;
const isDay = (v: unknown) => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && isInstant(`${v}T00:00:00.000Z`);
const isZone = (zone: unknown, offset: unknown) => isText(zone) && Number.isInteger(offset) && Math.abs(offset as number) <= 1080;
const orNull = (v: unknown, test: (v: unknown) => boolean) => v === null || test(v);

function fits(field: Field, v: Value, custom: Set<string>): boolean {
  switch (field.kind) {
    case 'text': return isText(v);
    case 'bool': return typeof v === 'boolean';
    case 'instant': return isInstant(v);
    case 'symptom': return typeof v === 'string' && (Object.hasOwn(SYMPTOMS, v) || custom.has(v));
    case 'enum': return typeof v === 'string' && Object.hasOwn(field.values, v);
    case 'multi': return Array.isArray(v) && v.every((x) => Object.hasOwn(field.values, x)) && new Set(v).size === v.length;
    default:
      return typeof v === 'number' && Number.isFinite(v) && (field.kind !== 'int' || Number.isInteger(v))
        && v >= field.min && (field.max === undefined || v <= field.max);
  }
}

/** Wirft bei ungültigen Daten. Fehlende Werte sind null, nie 0 oder ''. */
export function validate(set: Dataset, knownSymptoms: Iterable<string> = []): void {
  const custom = new Set(knownSymptoms);
  for (const s of set.customSymptoms) {
    check(isId(s.id) && isText(s.name), `Eigenes Symptom ungültig: ${s.id}`);
    custom.add(s.id);
  }
  const entryIds = new Set<string>();
  const seen = new Set<string>();
  for (const e of set.entries) {
    const at = `Eintrag ${e.id}`;
    check(isId(e.id) && !seen.has(e.id), `${at}: ID ungültig oder doppelt`);
    seen.add(e.id);
    entryIds.add(e.id);
    check(ENTRY_TYPES.includes(e.type), `${at}: unbekannter Typ ${e.type}`);
    check([e.occurredAt, e.recordedAt, e.updatedAt].every(isInstant), `${at}: Zeit ungültig`);
    check(isZone(e.timeZone, e.utcOffsetMinutes), `${at}: Zeitzone ungültig`);
    check(orNull(e.note, isText), `${at}: Notiz ungültig`);
    const fields = fieldsOf(e.type);
    check(Object.keys(e.data).every((k) => fields.some((f) => f.name === k)), `${at}: unbekanntes Feld`);
    for (const f of fields) {
      const v = e.data[f.name];
      check(v === null || (v !== undefined && fits(f, v, custom)), `${at}: Feld ${f.name} ungültig`);
    }
    check(e.data.ongoing !== true || e.data.ended_at === null, `${at}: läuft noch, hat aber ein Ende`);
    check(e.type === 'meal' || (e.ingredients.length === 0 && e.products.length === 0), `${at}: Zutaten nur bei Mahlzeiten`);
    check(Array.isArray(e.readings) && (e.type === 'symptom' || e.readings.length === 0), `${at}: Verlauf nur bei Symptomen`);
    check(e.readings.every((r, i) => isInstant(r.at) && Number.isInteger(r.severity) && r.severity >= 1 && r.severity <= 10
      && (i === 0 || e.readings[i - 1]!.at < r.at)), `${at}: Verlauf ungültig`);
    const productIds = new Set(e.products.map((p) => p.id));
    check(productIds.size === e.products.length, `${at}: Produkt doppelt`);
    for (const p of e.products) {
      check(isId(p.id) && isText(p.barcode) && ['pending', 'found', 'unknown'].includes(p.status) && isInstant(p.scannedAt)
        && [p.name, p.brand, p.ingredientsText].every((v) => orNull(v, isText)), `${at}: Produkt ungültig`);
    }
    for (const i of e.ingredients) {
      check(isText(i.name) && ['manual', 'product'].includes(i.source)
        && (i.productId === null || productIds.has(i.productId)), `${at}: Zutat ungültig`);
    }
  }
  const photoIds = new Set<string>();
  for (const p of set.photos) {
    check(isId(p.id) && !photoIds.has(p.id) && entryIds.has(p.entryId) && orNull(p.takenAt, isInstant), `Foto ungültig: ${p.id}`);
    photoIds.add(p.id);
  }
  const days = new Set<string>();
  for (const d of set.completeDays) {
    check(isDay(d.day) && !days.has(d.day) && isInstant(d.confirmedAt) && isZone(d.timeZone, d.utcOffsetMinutes)
      && Array.isArray(d.types) && d.types.every((x) => ENTRY_TYPES.includes(x)) && new Set(d.types).size === d.types.length, `Bestätigter Tag ungültig: ${d.day}`);
    days.add(d.day);
  }
}
