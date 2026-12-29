import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadOngoing, merge, saveEntry } from '../src/db/repository.ts';
import { newEntry, problemOf } from '../src/domain/draft.ts';
import { validate, type Entry } from '../src/domain/model.ts';
import { currentSeverity, endAfter, isOngoing, quickEnds, sameOngoing, withEnd, withOngoing, withReading } from '../src/domain/ongoing.ts';
import { spanText, summaryOf } from '../src/domain/summary.ts';
import { sample } from '../src/fixtures/sample.ts';
import { de } from '../src/i18n/de.ts';
import { memoryDb } from './nodeDriver.ts';

const start = new Date('2026-12-28T12:00:00.000Z');
const pain = (id = 'neu-1') => {
  const e = newEntry(id, 'symptom', '2026-12-28', start, 'Europe/Berlin');
  return { ...e, data: { ...e.data, symptom: 'abdominal_pain' } };
};

test('ohne Angabe ist ein Symptom ein einzelnes Ereignis', () => {
  assert.equal(isOngoing(pain()), false);
  assert.equal(problemOf(pain(), 0, start), null);
  assert.deepEqual(withOngoing(withOngoing(pain(), true), false), pain()); // abgewählt ist leer, nicht „nein“
});

test('laufend und beendet schließen sich aus', () => {
  const running = withOngoing(pain(), true);
  assert.equal(problemOf(running, 0, start), null);
  const ended = withEnd(running, '2026-12-28T13:00:00.000Z');
  assert.deepEqual([ended.data.ongoing, ended.data.ended_at], [null, '2026-12-28T13:00:00.000Z']);
  assert.equal(withOngoing(ended, true).data.ended_at, null);
  const both = { ...ended, data: { ...ended.data, ongoing: true } };
  assert.throws(() => validate({ entries: [both], photos: [], customSymptoms: [], completeDays: [] }));
});

test('Schnellauswahl zählt ab Beginn und endet nie in der Zukunft', () => {
  const at = (now: string) => quickEnds(pain(), new Date(now)).map((q) => q.endedAt);
  assert.deepEqual(at('2026-12-28T12:59:59.000Z'), [null, null, null, null]);
  assert.deepEqual(at('2026-12-28T14:00:00.000Z'), ['2026-12-28T13:00:00.000Z', '2026-12-28T14:00:00.000Z', null, null]);
  assert.equal(endAfter(pain(), 90), '2026-12-28T13:30:00.000Z');
});

test('laufende Symptome erscheinen unabhängig vom Tag, samt Fotos', () => {
  const db = memoryDb();
  merge(db, sample);
  saveEntry(db, withOngoing(pain(), true), [{ id: 'foto-2', entryId: 'neu-1', takenAt: null }]);
  const { entries, photos } = loadOngoing(db);
  assert.deepEqual(entries.map((e) => e.id), ['beispiel-4', 'neu-1']);
  assert.deepEqual(photos.map((p) => p.id), ['foto-2']);
  assert.equal(sameOngoing(pain('neu-2'), entries)?.id, 'neu-1');
  assert.equal(sameOngoing(pain('neu-1'), entries), undefined);
  saveEntry(db, withEnd(entries[1]!, '2026-12-28T13:00:00.000Z'), photos);
  assert.deepEqual(loadOngoing(db).entries.map((e) => e.id), ['beispiel-4']);
});

test('lange Dauer in Tagen', () => {
  const after = (minutes: number) => spanText(start.toISOString(), endAfter(pain(), minutes), de);
  assert.deepEqual([0, 130, 1500, 2880, 5000].map(after), ['0 min', '2 h 10 min', '25 h', '2 Tage', '3 Tage']);
});

test('Stärke im Verlauf: sortiert, ein Wert pro Minute, die erste Angabe bleibt', () => {
  let e = withOngoing(pain(), true);
  assert.equal(currentSeverity(e), null);
  e = { ...e, data: { ...e.data, severity: 4 } };
  assert.equal(currentSeverity(e), 4);
  e = withReading(e, 7, '2026-12-28T13:00:10.000Z');
  e = withReading(e, 6, '2026-12-28T13:00:50.000Z'); // vertippt und gleich berichtigt
  e = withReading(e, 3, '2026-12-28T15:00:00.000Z');
  assert.deepEqual(e.readings.map((r) => r.severity), [6, 3]);
  assert.deepEqual([e.data.severity, currentSeverity(e)], [4, 3]);
  assert.equal(summaryOf(withEnd(e, '2026-12-28T16:00:00.000Z'), de, []), 'Bauchschmerzen · Stärke 4 → 6 → 3 · Ende 17:00 (4 h)');
  const db = memoryDb();
  saveEntry(db, e, []);
  assert.deepEqual(loadOngoing(db).entries, [e]);
});

test('Stärke im Verlauf: Werte liegen zwischen Beginn und Ende', () => {
  const now = new Date('2026-12-28T18:00:00.000Z');
  const e = withReading(withOngoing(pain(), true), 5, '2026-12-28T14:30:40.000Z');
  assert.equal(problemOf(e, 0, now), null);
  assert.equal(problemOf(withEnd(e, '2026-12-28T14:30:00.000Z'), 0, now), null); // gewählte Zeiten haben keine Sekunden
  assert.equal(problemOf(withEnd(e, '2026-12-28T14:00:00.000Z'), 0, now), 'readingOutside');
  assert.equal(problemOf({ ...e, occurredAt: '2026-12-28T15:00:00.000Z' }, 0, now), 'readingOutside');
  assert.deepEqual(quickEnds(e, now).map((q) => q.endedAt !== null), [false, false, true, true]); // 1 h und 2 h lägen vor dem Wert
});

test('Stärke im Verlauf: ungültige Werte werden abgelehnt', () => {
  const at = '2026-12-28T13:00:00.000Z';
  const bad = [[{ at, severity: 0 }], [{ at, severity: 11 }], [{ at, severity: 1.5 }], [{ at: 'x', severity: 3 }], [{ at, severity: 3 }, { at, severity: 4 }]];
  for (const readings of bad) assert.throws(() => validate({ entries: [{ ...pain(), readings }], photos: [], customSymptoms: [], completeDays: [] }));
  const note = { ...newEntry('n', 'note', '2026-12-28', start, 'Europe/Berlin'), readings: [{ at, severity: 3 }] };
  assert.throws(() => validate({ entries: [note], photos: [], customSymptoms: [], completeDays: [] }));
});

test('Kurzfassung kürzt einen langen Verlauf', () => {
  let e: Entry = { ...pain(), data: { ...pain().data, severity: 1 } };
  for (let i = 2; i <= 8; i++) e = withReading(e, i, endAfter(pain(), i * 10));
  assert.equal(summaryOf(e, de, []), 'Bauchschmerzen · Stärke 1 → … → 5 → 6 → 7 → 8');
});
