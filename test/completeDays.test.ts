import assert from 'node:assert/strict';
import { test } from 'node:test';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { deleteCompleteDay, isComplete, load, merge, saveCompleteDay } from '../src/db/repository.ts';
import { validate, type CompleteDay, type Dataset } from '../src/domain/model.ts';
import { openArchive, writeArchive } from '../src/export/archive.ts';
import { sample, samplePhotos } from '../src/fixtures/sample.ts';
import { memoryDb } from './nodeDriver.ts';

const day = (part: Partial<CompleteDay> = {}): CompleteDay => ({
  day: '2026-12-28', confirmedAt: '2026-12-28T20:30:00.000Z', timeZone: 'Europe/Berlin', utcOffsetMinutes: 60, types: ['meal', 'symptom'], ...part,
});
const only = (...completeDays: CompleteDay[]): Dataset => ({ entries: [], photos: [], customSymptoms: [], completeDays });

async function files() {
  const chunks: Uint8Array[] = [];
  await writeArchive(sample, samplePhotos, (c) => chunks.push(c));
  return unzipSync(new Uint8Array(Buffer.concat(chunks)));
}

test('ein Tag lässt sich bestätigen, neu bestätigen und wieder aufheben', () => {
  const db = memoryDb();
  assert.equal(isComplete(db, '2026-12-28'), false);
  saveCompleteDay(db, day());
  saveCompleteDay(db, day({ types: ['meal'] }));
  assert.equal(isComplete(db, '2026-12-28'), true);
  assert.deepEqual(load(db).completeDays, [day({ types: ['meal'] })]);
  deleteCompleteDay(db, '2026-12-28');
  assert.deepEqual(load(db).completeDays, []);
});

test('beim Import zählt die spätere Bestätigung', () => {
  const db = memoryDb();
  const later = day({ confirmedAt: '2026-12-28T22:00:00.000Z', types: ['meal'] });
  merge(db, only(day()));
  merge(db, only(later));
  merge(db, only(day()));
  assert.deepEqual(load(db).completeDays, [later]);
});

test('ungültige Bestätigungen werden abgelehnt', () => {
  for (const bad of [day({ day: '2026-02-30' }), day({ day: '28.12.2026' }), day({ confirmedAt: 'x' }), day({ timeZone: '' }),
    day({ types: ['meal', 'meal'] }), day({ types: ['quatsch' as 'meal'] })]) assert.throws(() => validate(only(bad)), JSON.stringify(bad));
  assert.throws(() => validate(only(day(), day())));
});

test('bestätigte Tage stehen in Tabelle, Zeitachse und Beschreibung, auch ohne Einträge', async () => {
  const f = await files();
  assert.match(strFromU8(f['csv/complete_days.csv']!), /^2026-12-26,2026-12-27T07:00:00\.000Z,Europe\/Berlin,60,meal;symptom$/m);
  const timeline = strFromU8(f['timeline.md']!);
  assert.match(timeline, /## 2026-12-26\n\n\*\*Tag vollständig\*\*, bestätigt 2026-12-27 08:00 Uhr, für: Mahlzeit, Symptom\. Keine Einträge\.\n\n## 2026-12-27\n/);
  assert.match(timeline, /bestätigt 2026-12-27 22:15 Uhr, für: Mahlzeit, Befinden, Symptom, Stuhlgang\.\n\n- 06:30/);
  assert.match(timeline, /## 2026-12-28\n\n- 00:30/); // nicht bestätigt
  assert.match(strFromU8(f['SCHEMA.md']!), /## complete_days/);
});

test('ein Export der Formatversion 3 hat keine bestätigten Tage', async () => {
  const f = await files();
  const json = JSON.parse(strFromU8(f['lassie.json']!));
  delete json.completeDays;
  const read = (formatVersion: number) => {
    const zip = zipSync({ ...f, 'lassie.json': strToU8(JSON.stringify({ ...json, formatVersion })) });
    return openArchive({ size: zip.length, read: (at, n) => zip.slice(at, at + n) }).set;
  };
  assert.deepEqual(read(3), { ...sample, entries: read(3).entries, completeDays: [] });
  assert.throws(() => read(4));
});
