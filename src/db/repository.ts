import { validate, type CompleteDay, type CustomSymptom, type Dataset, type Entry, type Photo, type Value } from '../domain/model.ts';
import { withLookup, type Lookup } from '../domain/products.ts';
import { fieldsOf, type EntryType, type Field } from '../domain/schema.ts';
import { shiftDay } from '../domain/time.ts';
import { transaction, type Driver, type Param } from './driver.ts';

function toDb(value: Value): Param {
  if (Array.isArray(value)) return JSON.stringify(value);
  if (typeof value === 'boolean') return value ? 1 : 0;
  return value;
}

function fromDb(field: Field, value: Param): Value {
  if (value === null) return null;
  if (field.kind === 'bool') return value === 1;
  if (field.kind === 'multi') return JSON.parse(String(value)) as string[];
  return value;
}

function insert(db: Driver, table: string, row: Record<string, Param>): void {
  const columns = Object.keys(row);
  db.run(`INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`, Object.values(row));
}

function insertEntry(db: Driver, e: Entry): void {
  insert(db, 'entries', {
    id: e.id, type: e.type, occurred_at: e.occurredAt, recorded_at: e.recordedAt, updated_at: e.updatedAt,
    time_zone: e.timeZone, utc_offset_minutes: e.utcOffsetMinutes, note: e.note,
  });
  const fields = fieldsOf(e.type);
  if (fields.length) {
    insert(db, `detail_${e.type}`, { entry_id: e.id, ...Object.fromEntries(fields.map((f) => [f.name, toDb(e.data[f.name]!)])) });
  }
  e.products.forEach((p, position) => insert(db, 'products', {
    id: p.id, entry_id: e.id, position, barcode: p.barcode, name: p.name, brand: p.brand,
    ingredients_text: p.ingredientsText, status: p.status, scanned_at: p.scannedAt,
  }));
  e.ingredients.forEach((i, position) => insert(db, 'ingredients', {
    entry_id: e.id, position, name: i.name, source: i.source, product_id: i.productId,
  }));
  for (const r of e.readings) insert(db, 'severity_readings', { entry_id: e.id, at: r.at, severity: r.severity });
}

type Row = Record<string, Param>;

/** Liest Einträge mit einer Abfrage pro Tabelle, nicht pro Eintrag. */
function readEntries(db: Driver, where = '', params: Param[] = []): Entry[] {
  const children = (table: string, order: string) => {
    const byEntry = new Map<string, Row[]>();
    for (const row of db.all(`SELECT * FROM ${table} WHERE entry_id IN (SELECT id FROM entries ${where}) ORDER BY ${order}`, params)) {
      const id = String(row.entry_id);
      const rows = byEntry.get(id);
      if (rows) rows.push(row);
      else byEntry.set(id, [row]);
    }
    return byEntry;
  };
  const rows = db.all(`SELECT * FROM entries ${where} ORDER BY occurred_at, id`, params);
  const types = new Set(rows.map((r) => r.type as EntryType));
  const details = new Map([...types].filter((t) => fieldsOf(t).length).map((t) => [t, children(`detail_${t}`, 'entry_id')]));
  const ingredients = children('ingredients', 'entry_id, position');
  const products = children('products', 'entry_id, position');
  const readings = types.has('symptom') ? children('severity_readings', 'entry_id, at') : new Map<string, Row[]>();
  return rows.map((row): Entry => {
    const id = String(row.id);
    const type = row.type as EntryType;
    const detail = details.get(type)?.get(id)?.[0];
    return {
      id, type,
      occurredAt: String(row.occurred_at), recordedAt: String(row.recorded_at), updatedAt: String(row.updated_at),
      timeZone: String(row.time_zone), utcOffsetMinutes: Number(row.utc_offset_minutes),
      note: row.note as string | null,
      data: Object.fromEntries(fieldsOf(type).map((f) => [f.name, fromDb(f, detail?.[f.name] ?? null)])),
      ingredients: (ingredients.get(id) ?? []).map((i) => ({
        name: String(i.name), source: i.source as 'manual' | 'product', productId: i.product_id as string | null,
      })),
      products: (products.get(id) ?? []).map((p) => ({
        id: String(p.id), barcode: String(p.barcode), name: p.name as string | null, brand: p.brand as string | null,
        ingredientsText: p.ingredients_text as string | null, status: p.status as 'pending' | 'found' | 'unknown',
        scannedAt: String(p.scanned_at),
      })),
      readings: (readings.get(id) ?? []).map((r) => ({ at: String(r.at), severity: Number(r.severity) })),
    };
  });
}

const toPhoto = (p: Row): Photo => ({ id: String(p.id), entryId: String(p.entry_id), takenAt: p.taken_at as string | null });

const toCompleteDay = (d: Row): CompleteDay => ({
  day: String(d.day), confirmedAt: String(d.confirmed_at), timeZone: String(d.time_zone), utcOffsetMinutes: Number(d.utc_offset_minutes),
  types: JSON.parse(String(d.types)) as EntryType[],
});

export const isComplete = (db: Driver, day: string): boolean => db.all('SELECT day FROM complete_days WHERE day = ?', [day]).length > 0;

/** Bestätigt einen Tag oder ersetzt seine Bestätigung. */
export function saveCompleteDay(db: Driver, d: CompleteDay): void {
  validate({ entries: [], photos: [], customSymptoms: [], completeDays: [d] });
  db.run('INSERT OR REPLACE INTO complete_days (day, confirmed_at, time_zone, utc_offset_minutes, types) VALUES (?, ?, ?, ?, ?)',
    [d.day, d.confirmedAt, d.timeZone, d.utcOffsetMinutes, JSON.stringify(d.types)]);
}

export const deleteCompleteDay = (db: Driver, day: string): void => db.run('DELETE FROM complete_days WHERE day = ?', [day]);

export function load(db: Driver): Dataset {
  return {
    entries: readEntries(db),
    photos: db.all('SELECT * FROM photos ORDER BY id').map(toPhoto),
    customSymptoms: loadCustomSymptoms(db),
    completeDays: db.all('SELECT * FROM complete_days ORDER BY day').map(toCompleteDay),
  };
}

export function loadCustomSymptoms(db: Driver): CustomSymptom[] {
  return db.all('SELECT * FROM custom_symptoms ORDER BY id').map((s) => ({ id: String(s.id), name: String(s.name) }));
}

/** Einträge eines Tages nach Ortszeit des Ereignisses, mit ihren Fotos. */
export function loadDay(db: Driver, day: string): { entries: Entry[]; photos: Photo[] } {
  const where = `WHERE occurred_at >= ? AND occurred_at < ? AND date(occurred_at, utc_offset_minutes || ' minutes') = ?`;
  const params = [shiftDay(day, -1), shiftDay(day, 2), day];
  return {
    entries: readEntries(db, where, params),
    photos: db.all(`SELECT * FROM photos WHERE entry_id IN (SELECT id FROM entries ${where}) ORDER BY rowid`, params).map(toPhoto),
  };
}

/** Laufende Symptome aller Tage, ältestes zuerst, mit ihren Fotos. */
export function loadOngoing(db: Driver): { entries: Entry[]; photos: Photo[] } {
  const ids = 'SELECT entry_id FROM detail_symptom WHERE ongoing = 1';
  return {
    entries: readEntries(db, `WHERE id IN (${ids})`),
    photos: db.all(`SELECT * FROM photos WHERE entry_id IN (${ids}) ORDER BY rowid`).map(toPhoto),
  };
}

/** Die letzten Einträge eines Typs als Grundlage für Vorlagen. */
export const recentOf = (db: Driver, type: EntryType, limit = 300): Entry[] =>
  readEntries(db, `WHERE id IN (SELECT id FROM entries WHERE type = ? ORDER BY occurred_at DESC LIMIT ?)`, [type, limit]);

/** Selbst eingegebene Zutaten, häufigste zuerst. */
export const usedIngredients = (db: Driver, limit = 200): string[] =>
  db.all(
    `SELECT name FROM ingredients WHERE product_id IS NULL GROUP BY name COLLATE NOCASE ORDER BY COUNT(*) DESC, name LIMIT ?`, [limit],
  ).map((r) => String(r.name));

/** Früher von Hand ergänzte Angaben zu einem Produkt, das die Datenbank nicht kennt. */
export function ownProduct(db: Driver, barcode: string): { name: string | null; ingredientsText: string | null } | null {
  const row = db.all(
    `SELECT p.name, p.ingredients_text FROM products p JOIN entries e ON e.id = p.entry_id
     WHERE p.barcode = ? AND p.status = 'unknown' AND (p.name IS NOT NULL OR p.ingredients_text IS NOT NULL)
     ORDER BY e.updated_at DESC LIMIT 1`, [barcode],
  )[0];
  return row ? { name: row.name as string | null, ingredientsText: row.ingredients_text as string | null } : null;
}

export const pendingBarcodes = (db: Driver): string[] =>
  db.all(`SELECT DISTINCT barcode FROM products WHERE status = 'pending'`).map((r) => String(r.barcode));

export function resolveBarcode(db: Driver, barcode: string, result: Lookup, now: Date): void {
  const where = `WHERE id IN (SELECT entry_id FROM products WHERE barcode = ? AND status = 'pending')`;
  for (const e of readEntries(db, where, [barcode])) {
    const photos = db.all('SELECT * FROM photos WHERE entry_id = ? ORDER BY rowid', [e.id]).map(toPhoto);
    saveEntry(db, { ...withLookup(e, barcode, result), updatedAt: now.toISOString() }, photos);
  }
}

export const photoIds = (db: Driver): Set<string> => new Set(db.all('SELECT id FROM photos').map((p) => String(p.id)));

/** Legt einen Eintrag samt Fotos an oder ersetzt ihn. */
export function saveEntry(db: Driver, e: Entry, photos: Photo[]): void {
  validate({ entries: [e], photos, customSymptoms: [], completeDays: [] }, loadCustomSymptoms(db).map((s) => s.id));
  transaction(db, () => replaceEntry(db, e, photos));
}

export function deleteEntry(db: Driver, id: string): void {
  db.run('DELETE FROM entries WHERE id = ?', [id]);
}

/** Gibt die ID zurück; ein schon vorhandener Name wird nicht doppelt angelegt. */
export function addCustomSymptom(db: Driver, id: string, name: string): string {
  const known = loadCustomSymptoms(db).find((s) => s.name.toLowerCase() === name.toLowerCase());
  if (known) return known.id;
  validate({ entries: [], photos: [], customSymptoms: [{ id, name }], completeDays: [] });
  db.run('INSERT INTO custom_symptoms (id, name) VALUES (?, ?)', [id, name]);
  return id;
}

function replaceEntry(db: Driver, e: Entry, photos: Photo[]): void {
  deleteEntry(db, e.id);
  insertEntry(db, e);
  for (const p of photos) insert(db, 'photos', { id: p.id, entry_id: e.id, taken_at: p.takenAt });
}

export type MergeResult = { added: number; updated: number; unchanged: number };

/**
 * Führt einen Datensatz mit dem Bestand zusammen: neue IDs werden angelegt, vorhandene nur ersetzt,
 * wenn die eingehende Fassung neuer ist. Fotos gehören zur Fassung ihres Eintrags.
 * Bei bestätigten Tagen zählt die spätere Bestätigung.
 */
export function merge(db: Driver, set: Dataset): MergeResult {
  validate(set, loadCustomSymptoms(db).map((s) => s.id));
  const existing = new Map(db.all('SELECT id, updated_at FROM entries').map((r) => [String(r.id), String(r.updated_at)]));
  const photos = new Map<string, Photo[]>();
  for (const p of set.photos) photos.set(p.entryId, [...(photos.get(p.entryId) ?? []), p]);
  const result = { added: 0, updated: 0, unchanged: 0 };
  transaction(db, () => {
    for (const s of set.customSymptoms) db.run('INSERT OR IGNORE INTO custom_symptoms (id, name) VALUES (?, ?)', [s.id, s.name]);
    const confirmed = new Map(db.all('SELECT day, confirmed_at FROM complete_days').map((r) => [String(r.day), String(r.confirmed_at)]));
    for (const d of set.completeDays) if (d.confirmedAt > (confirmed.get(d.day) ?? '')) saveCompleteDay(db, d);
    for (const e of set.entries) {
      const before = existing.get(e.id);
      if (before !== undefined && e.updatedAt <= before) {
        result.unchanged++;
        continue;
      }
      replaceEntry(db, e, photos.get(e.id) ?? []);
      if (before === undefined) result.added++;
      else result.updated++;
    }
  });
  return result;
}
