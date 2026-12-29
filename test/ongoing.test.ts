import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadOngoing, merge, saveEntry } from '../src/db/repository.ts';
import { newEntry, problemOf } from '../src/domain/draft.ts';
import { validate } from '../src/domain/model.ts';
import { endAfter, isOngoing, quickEnds, sameOngoing, withEnd, withOngoing } from '../src/domain/ongoing.ts';
import { spanText } from '../src/domain/summary.ts';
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
  assert.throws(() => validate({ entries: [both], photos: [], customSymptoms: [] }));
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
