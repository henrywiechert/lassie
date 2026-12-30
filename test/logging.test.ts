import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addCustomSymptom, deleteEntry, load, loadCustomSymptoms, loadDay, merge, saveEntry } from '../src/db/repository.ts';
import { newEntry, problemOf, withLocalTime } from '../src/domain/draft.ts';
import { SYMPTOMS, SYMPTOM_GROUPS } from '../src/domain/schema.ts';
import { headlineOf, summaryOf } from '../src/domain/summary.ts';
import { clockOf, dayOf, exifInstant, instantOf, offsetAt } from '../src/domain/time.ts';
import { sample } from '../src/fixtures/sample.ts';
import { de } from '../src/i18n/de.ts';
import { en } from '../src/i18n/en.ts';
import { it as italian } from '../src/i18n/it.ts';
import { memoryDb } from './nodeDriver.ts';

const now = new Date('2026-12-28T19:00:30.500Z');
const draft = (type: Parameters<typeof newEntry>[1] = 'meal', day = '2026-12-28') => newEntry('neu-1', type, day, now, 'Europe/Rome');

test('Zeitzonen und Sommerzeit', () => {
  assert.equal(offsetAt(Date.parse('2026-07-01T10:00:59.999Z'), 'Europe/Rome'), 120);
  assert.equal(offsetAt(Date.parse('2026-01-01T00:00:00.000Z'), 'America/St_Johns'), -210);
  assert.equal(instantOf(new Date('2026-03-29T01:30:00.000Z'), 'Europe/Rome'), '2026-03-29T00:30:00.000Z');
  assert.equal(instantOf(new Date('2026-03-29T03:30:00.000Z'), 'Europe/Rome'), '2026-03-29T01:30:00.000Z');
});

test('neuer Eintrag steht auf jetzt, an früheren Tagen auf derselben Uhrzeit', () => {
  assert.equal(draft().occurredAt, now.toISOString());
  const summer = draft('meal', '2026-07-01');
  assert.equal(dayOf(summer.occurredAt, summer.utcOffsetMinutes), '2026-07-01');
  assert.equal(clockOf(summer.occurredAt, summer.utcOffsetMinutes), '20:00');
  assert.equal(summer.utcOffsetMinutes, 120);
  assert.ok(Object.values(draft().data).every((v) => v === null));
});

test('eine Angabe genügt, 0 und „nichts davon“ zählen als Angabe', () => {
  assert.equal(problemOf(draft(), 0, now), 'empty');
  assert.equal(problemOf({ ...draft(), note: 'x' }, 0, now), null);
  const score = draft('wellbeing');
  score.data.score = 0;
  assert.equal(problemOf(score, 0, now), null);
  const stool = draft('stool');
  stool.data.findings = [];
  assert.equal(problemOf(stool, 0, now), null);
  assert.equal(problemOf(draft(), 1, now), null);
  assert.equal(problemOf({ ...draft('symptom'), note: 'x' }, 0, now), 'symptomMissing');
});

test('Zukunft und Ende vor Beginn werden abgelehnt', () => {
  const e = draft('symptom');
  e.data.symptom = 'nausea';
  assert.equal(problemOf(withLocalTime(e, new Date('2026-12-28T20:01:00.000Z')), 0, now), 'future');
  e.data.ended_at = '2026-12-28T18:00:00.000Z';
  assert.equal(problemOf(e, 0, now), 'endBeforeStart');
  assert.equal(problemOf(withLocalTime(e, new Date('2026-12-28T18:00:00.000Z')), 0, now), null);
});

test('Tagesansicht richtet sich nach der Ortszeit', () => {
  const db = memoryDb();
  merge(db, sample);
  assert.equal(loadDay(db, '2026-12-27').entries.length, 10);
  assert.deepEqual(loadDay(db, '2026-12-28').entries.map((e) => e.id), ['beispiel-11']);
  const west = { ...draft(), note: 'x', occurredAt: '2026-12-29T03:00:00.000Z', timeZone: 'America/New_York', utcOffsetMinutes: -300 };
  saveEntry(db, west, []);
  assert.deepEqual(loadDay(db, '2026-12-28').entries.map((e) => e.id), ['beispiel-11', 'neu-1']);
});

test('bearbeiten behält Fotos und Eingabezeit, löschen entfernt alles', () => {
  const db = memoryDb();
  merge(db, sample);
  const day = loadDay(db, '2026-12-27');
  assert.equal(day.photos.length, 1);
  const e = day.entries.find((x) => x.id === 'beispiel-1')!;
  saveEntry(db, { ...e, note: 'neu' }, day.photos);
  const after = load(db);
  assert.deepEqual(after.entries.find((x) => x.id === e.id), { ...e, note: 'neu' });
  assert.equal(after.photos.length, 1);
  deleteEntry(db, e.id);
  assert.equal(load(db).photos.length, 0);
  for (const table of ['detail_meal', 'ingredients', 'products']) assert.equal(db.all(`SELECT * FROM ${table}`).length, 0, table);
});

test('eigene Symptome werden nicht doppelt angelegt', () => {
  const db = memoryDb();
  assert.equal(addCustomSymptom(db, 'a', 'Kribbeln'), 'a');
  assert.equal(addCustomSymptom(db, 'b', 'kribbeln'), 'a');
  assert.equal(loadCustomSymptoms(db).length, 1);
  const e = draft('symptom');
  e.data.symptom = 'a';
  saveEntry(db, e, []);
  assert.equal(summaryOf(e, de, loadCustomSymptoms(db)), 'Kribbeln');
});

test('Italienisch und Englisch decken alle Beschriftungen ab', () => {
  const keys = (o: object): string[] => Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? keys(v).map((x) => `${k}/${x}`) : [k])).sort();
  assert.deepEqual(keys(italian), keys(de));
  assert.deepEqual(keys(en), keys(de));
  assert.deepEqual(Object.values(SYMPTOM_GROUPS).flatMap((g) => g.symptoms).sort(), Object.keys(SYMPTOMS).sort());
});

test('Kurzfassung in allen Sprachen', () => {
  const byId = (id: string) => sample.entries.find((e) => e.id === id)!;
  assert.equal(summaryOf(byId('beispiel-3'), de, []), 'Blähbauch · Stärke 4/10 · Ende 12:00 (1 h 30 min)');
  assert.equal(summaryOf(byId('beispiel-3'), italian, []), 'Pancia gonfia · Intensità 4/10 · Fine 12:00 (1 h 30 min)');
  assert.equal(summaryOf(byId('beispiel-3'), en, []), 'Bloating · Severity 4/10 · End 12:00 (1 h 30 min)');
  assert.equal(summaryOf(byId('beispiel-6'), en, []), 'Beispielpräparat 0.5 mg');
  assert.equal(summaryOf(byId('beispiel-2'), de, []), '0/10 · Beschwerdefrei: nein');
});

test('Überschrift in der Tagesansicht', () => {
  const byId = (id: string) => sample.entries.find((e) => e.id === id)!;
  assert.deepEqual(headlineOf(byId('beispiel-3'), de, []), { title: 'Blähbauch', detail: 'Stärke 4/10 · Ende 12:00 (1 h 30 min)' });
  assert.deepEqual(headlineOf(byId('beispiel-6'), de, []), { title: 'Beispielpräparat 0,5 mg', detail: '' });
  assert.deepEqual(headlineOf(byId('beispiel-2'), de, []), { title: 'Befinden', detail: '0/10 · Beschwerdefrei: nein' });
  // Ohne Namen steht der Typ da, die übrigen Angaben gehen nicht verloren.
  const dose = draft('medication');
  dose.data.dose = 5;
  assert.deepEqual(headlineOf(dose, de, []), { title: 'Medikament', detail: '5' });
});

test('Aufnahmezeit aus den Fotodaten', () => {
  const at = (DateTimeOriginal: unknown) => exifInstant({ DateTimeOriginal }, 'Europe/Rome', now);
  assert.equal(at('2026:07:01 12:30:15'), '2026-07-01T10:30:15.000Z');
  for (const bad of ['0000:00:00 00:00:00', '2026:13:01 12:00:00', '2027:01:01 12:00:00', '', undefined]) assert.equal(at(bad), null, String(bad));
  assert.equal(exifInstant(null, 'Europe/Rome', now), null);
});
