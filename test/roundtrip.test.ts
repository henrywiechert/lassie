import assert from 'node:assert/strict';
import { test } from 'node:test';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { migrate } from '../src/db/migrations.ts';
import { load, loadOngoing, merge, saveEntry } from '../src/db/repository.ts';
import { validate, type Dataset } from '../src/domain/model.ts';
import { withEnd } from '../src/domain/ongoing.ts';
import { ENTRY_TYPES, fieldsOf } from '../src/domain/schema.ts';
import { FORMAT_VERSION, openArchive, writeArchive, type PhotoReader } from '../src/export/archive.ts';
import { sample, samplePhotos } from '../src/fixtures/sample.ts';
import { memoryDb } from './nodeDriver.ts';

async function exportZip(set: Dataset, photos: PhotoReader): Promise<Uint8Array> {
  const chunks: Uint8Array[] = [];
  await writeArchive(set, photos, (c) => chunks.push(c));
  return new Uint8Array(Buffer.concat(chunks));
}
const readZip = (zip: Uint8Array) => openArchive({ size: zip.length, read: (at, n) => zip.slice(at, at + n) });

const copy = (): Dataset => structuredClone(sample);

function filled() {
  const db = memoryDb();
  merge(db, sample);
  return db;
}

test('jede Spalte der Detailtabellen entspricht der Felddefinition', () => {
  const db = memoryDb();
  for (const type of ENTRY_TYPES.filter((t) => fieldsOf(t).length)) {
    const columns = db.all(`PRAGMA table_info(detail_${type})`).map((c) => c.name);
    assert.deepEqual(columns, ['entry_id', ...fieldsOf(type).map((f) => f.name)], type);
  }
});

test('Migrationen laufen nur einmal', () => {
  const db = filled();
  migrate(db);
  assert.equal(load(db).entries.length, sample.entries.length);
});

test('Export und Wiederimport ergeben dieselben Daten', async () => {
  const before = load(filled());
  const { set, photos } = readZip(await exportZip(before, samplePhotos));
  const target = memoryDb();
  merge(target, set);
  assert.deepEqual(load(target), before);
  assert.deepEqual(photos.read('foto-1'), samplePhotos.read('foto-1'));
  assert.deepEqual(before.entries.map((e) => e.id).sort(), sample.entries.map((e) => e.id).sort());
});

test('ein Export der Formatversion 1 lässt sich weiter einlesen', async () => {
  const files = unzipSync(await exportZip(sample, samplePhotos));
  const json = JSON.parse(strFromU8(files['lassie.json']!));
  json.formatVersion = 1;
  delete json.completeDays;
  for (const e of json.entries) { // beides gab es noch nicht
    delete e.data.ongoing;
    delete e.readings;
  }
  const zip = (content: object) => zipSync({ ...files, 'lassie.json': strToU8(JSON.stringify(content)) });
  const { set, photos } = readZip(zip(json));
  const expected = copy();
  expected.completeDays = [];
  for (const e of expected.entries) {
    e.readings = [];
    if (e.type === 'symptom') e.data.ongoing = null;
  }
  const [db, target] = [memoryDb(), memoryDb()];
  merge(db, expected);
  merge(target, set);
  assert.deepEqual(load(target), load(db));
  assert.ok(photos.has('foto-1'));
  assert.throws(() => readZip(zip({ ...json, formatVersion: FORMAT_VERSION }))); // in einer aktuellen Datei darf nichts fehlen
});

test('ein Export der Formatversion 2 behält „läuft noch“ und hat keinen Verlauf', async () => {
  const files = unzipSync(await exportZip(sample, samplePhotos));
  const json = JSON.parse(strFromU8(files['lassie.json']!));
  json.formatVersion = 2;
  delete json.completeDays;
  for (const e of json.entries) delete e.readings;
  const { set } = readZip(zipSync({ ...files, 'lassie.json': strToU8(JSON.stringify(json)) }));
  const e = set.entries.find((x) => x.id === 'beispiel-4')!;
  assert.deepEqual([e.data.ongoing, e.readings], [true, []]);
});

test('der Verlauf der Stärke steht in Tabelle, Zeitachse und Beschreibung', async () => {
  const files = unzipSync(await exportZip(sample, samplePhotos));
  assert.equal(strFromU8(files['csv/severity_readings.csv']!),
    'entry_id,at,severity\nbeispiel-4,2026-12-27T11:20:00.000Z,6\nbeispiel-4,2026-12-28T06:00:00.000Z,3\n');
  assert.match(strFromU8(files['timeline.md']!), /Stärke im Verlauf: 12:20 Uhr 6, 2026-12-28 07:00 Uhr 3 \(Skala 1–10\)/);
  assert.match(strFromU8(files['SCHEMA.md']!), /## severity_readings/);
});

test('ein alter Export macht ein beendetes Symptom nicht wieder laufend', () => {
  const db = filled();
  const e = load(db).entries.find((x) => x.id === 'beispiel-4')!;
  saveEntry(db, { ...withEnd(e, '2026-12-28T12:00:00.000Z'), updatedAt: '2026-12-28T12:00:00.000Z' }, []);
  assert.equal(merge(db, sample).updated, 0);
  assert.equal(loadOngoing(db).entries.length, 0);
});

test('doppelter Import erzeugt keine Duplikate', () => {
  const db = filled();
  const before = load(db);
  assert.deepEqual(merge(db, sample), { added: 0, updated: 0, unchanged: sample.entries.length });
  assert.deepEqual(load(db), before);
});

test('nur die neuere Fassung ersetzt den Bestand, samt Fotos', () => {
  const db = filled();
  const changed = copy();
  changed.photos = [];
  changed.entries[0]!.note = 'geändert';
  changed.entries[0]!.updatedAt = '2026-12-28T10:00:00.000Z';
  assert.equal(merge(db, changed).updated, 1);
  assert.equal(merge(db, sample).updated, 0);
  const after = load(db);
  assert.equal(after.entries.find((e) => e.id === 'beispiel-1')!.note, 'geändert');
  assert.equal(after.photos.length, 0); // gelöschtes Foto kommt durch einen alten Export nicht zurück
});

test('fehlende Werte bleiben leer, 0 bleibt 0', async () => {
  const files = unzipSync(await exportZip(sample, samplePhotos));
  assert.match(strFromU8(files['csv/stool.csv']!), /^beispiel-5,6,,0,none$/m);
  assert.match(strFromU8(files['csv/wellbeing.csv']!), /^beispiel-2,0,false$/m);
});

test('ungültige Werte werden abgelehnt und nichts wird gespeichert', () => {
  const db = memoryDb();
  const bad = copy();
  bad.entries[1]!.data.score = 11;
  assert.throws(() => merge(db, bad), /score/);
  assert.equal(load(db).entries.length, 0);
  const path = copy();
  path.entries[0]!.id = '../böse';
  assert.throws(() => validate(path), /ID/);
});

test('fremde oder neuere Exporte werden abgelehnt', () => {
  assert.throws(() => readZip(zipSync({ 'a.txt': strToU8('x') })), { reason: 'notLassie' });
  const newer = zipSync({ 'lassie.json': strToU8(JSON.stringify({ app: 'lassie', formatVersion: FORMAT_VERSION + 1 })) });
  assert.throws(() => readZip(newer), { reason: 'newerFormat' });
});

test('die Zeitachse ist nach Ereigniszeit sortiert', async () => {
  const md = strFromU8(unzipSync(await exportZip(sample, samplePhotos))['timeline.md']!);
  const times = [...md.matchAll(/^- (\d\d:\d\d) .*beispiel/gm)].map((m) => m[1]!).slice(0, -1);
  assert.deepEqual(times, [...times].sort());
});

test('ein fehlendes Foto blockiert den Export nicht', async () => {
  const chunks: Uint8Array[] = [];
  const result = await writeArchive(sample, { has: () => false, read: () => assert.fail() }, (c) => chunks.push(c));
  assert.equal(result.missingPhotos, 1);
  assert.equal(readZip(new Uint8Array(Buffer.concat(chunks))).set.photos.length, 0);
});

test('unvollständige oder fremde Dateien werden abgelehnt', async () => {
  const zip = await exportZip(sample, samplePhotos);
  for (const bad of [new Uint8Array(0), new Uint8Array(500), zip.slice(0, zip.length / 2), zip.slice(200)]) assert.throws(() => readZip(bad));
});

test('mit einem anderen Programm neu gepackte Exporte sind lesbar', async () => {
  const repacked = zipSync(unzipSync(await exportZip(sample, samplePhotos)), { level: 9 });
  const { set, photos } = readZip(repacked);
  assert.equal(set.entries.length, sample.entries.length);
  assert.deepEqual(photos.read('foto-1'), samplePhotos.read('foto-1'));
});
