import { strFromU8, strToU8 } from 'fflate';
import { validate, type Dataset } from '../domain/model.ts';
import type { EntryType } from '../domain/schema.ts';
import { localTime } from '../domain/time.ts';
import { schemaDoc, timeline } from './documents.ts';
import { csvTables, photoPaths, sheetTables, toCsv } from './tables.ts';
import { toXlsx } from './xlsx.ts';
import { zipReader, zipWriter, type Sink, type Source } from './zip.ts';

/** Version des Formats von lassie.json. */
export const FORMAT_VERSION = 4;

/** Felder, die mit einer Formatversion dazukamen. In älteren Dateien fehlen sie und gelten als nicht erfasst. */
const ADDED_FIELDS: { version: number; type: EntryType; field: string }[] = [
  { version: 2, type: 'symptom', field: 'ongoing' },
];

function upgrade(entries: Dataset['entries'], from: number): Dataset['entries'] {
  const added = ADDED_FIELDS.filter((a) => a.version > from);
  return entries.map((e) => ({
    ...(from < 3 && { readings: [] }), // Verlauf der Stärke kam mit Version 3
    ...e, data: { ...Object.fromEntries(added.filter((a) => a.type === e.type).map((a) => [a.field, null])), ...e.data },
  }));
}

export type PhotoReader = { has(id: string): boolean; read(id: string): Uint8Array };

/** Der Name enthält das Datum vor Ort. */
export function exportFileName(now: Date): string {
  return `lassie-export-${localTime(now.toISOString(), -now.getTimezoneOffset()).toISOString().slice(0, 10)}.zip`;
}

/** Lässt der Oberfläche zwischendurch Zeit zum Zeichnen. */
const pause = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/** Schreibt den Export. Fotos ohne Datei werden ausgelassen und gezählt, damit sie den Rest nicht blockieren. */
export async function writeArchive(data: Dataset, photos: PhotoReader, sink: Sink): Promise<{ missingPhotos: number }> {
  validate(data);
  const set: Dataset = {
    ...data,
    entries: [...data.entries].sort((a, b) => a.occurredAt.localeCompare(b.occurredAt) || a.id.localeCompare(b.id)),
    photos: data.photos.filter((p) => photos.has(p.id)),
  };
  const zip = zipWriter(sink);
  const text = (name: string, content: string) => zip.add(name, strToU8(content), true);
  text('lassie.json', JSON.stringify({ app: 'lassie', formatVersion: FORMAT_VERSION, ...set }, null, 2));
  await pause();
  zip.add('lassie.xlsx', toXlsx(sheetTables(set)), false);
  await pause();
  text('timeline.md', timeline(set));
  text('SCHEMA.md', schemaDoc());
  for (const table of csvTables(set)) text(`csv/${table.name}.csv`, toCsv(table));
  for (const [id, path] of photoPaths(set)) {
    await pause();
    zip.add(path, photos.read(id), false); // JPEG ist schon komprimiert
  }
  zip.end();
  return { missingPhotos: data.photos.length - set.photos.length };
}

export class ArchiveError extends Error {
  readonly reason: 'notLassie' | 'newerFormat';
  constructor(reason: 'notLassie' | 'newerFormat') {
    super(reason);
    this.reason = reason;
  }
}

export function openArchive(source: Source): { set: Dataset; photos: PhotoReader } {
  const zip = zipReader(source);
  if (!zip.has('lassie.json')) throw new ArchiveError('notLassie');
  const { app, formatVersion, entries, photos, customSymptoms, completeDays } = JSON.parse(strFromU8(zip.read('lassie.json')));
  if (app !== 'lassie') throw new ArchiveError('notLassie');
  if (!Number.isInteger(formatVersion) || formatVersion < 1) throw new ArchiveError('notLassie');
  if (formatVersion > FORMAT_VERSION) throw new ArchiveError('newerFormat');
  const set: Dataset = { entries: upgrade(entries, formatVersion), photos, customSymptoms, completeDays: formatVersion < 4 ? [] : completeDays };
  validate(set);
  const paths = photoPaths(set);
  const path = (id: string) => paths.get(id) ?? '';
  return { set, photos: { has: (id) => zip.has(path(id)), read: (id) => zip.read(path(id)) } };
}
