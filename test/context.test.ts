import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import type { Driver } from '../src/db/driver.ts';
import { MIGRATIONS, migrate } from '../src/db/migrations.ts';
import { load, merge, recentOf } from '../src/db/repository.ts';
import { DEFAULTS, loadSettings, placeOf, saveSettings, withPlace } from '../src/db/settings.ts';
import { newEntry, problemOf } from '../src/domain/draft.ts';
import type { Entry, Value } from '../src/domain/model.ts';
import { ENTRY_TYPES, type EntryType } from '../src/domain/schema.ts';
import { durationText, summaryOf } from '../src/domain/summary.ts';
import { fromTemplate, templatesOf } from '../src/domain/templates.ts';
import { sample } from '../src/fixtures/sample.ts';
import { de } from '../src/i18n/de.ts';
import { mealReminderAt } from '../src/reminders/meal.ts';
import { memoryDb } from './nodeDriver.ts';

const now = new Date('2026-12-28T12:00:00.000Z'); // 13:00 Ortszeit
const make = (type: EntryType, data: Record<string, Value>, at = now): Entry => {
  const e = newEntry(`${type}-1`, type, '2026-12-28', at, 'Europe/Berlin');
  return { ...e, data: { ...e.data, ...data } };
};

test('Update von Version 1 behält alle Daten', () => {
  const raw = new DatabaseSync(':memory:');
  const db: Driver = {
    exec: (sql) => raw.exec(sql),
    run: (sql, params) => void raw.prepare(sql).run(...params),
    all: (sql, params = []) => raw.prepare(sql).all(...params).map((r) => ({ ...r })) as ReturnType<Driver['all']>,
  };
  migrate(db, 1);
  // Stand von Version 1: dieselben Daten, aber nur die damaligen Tabellen und Spalten.
  const full = memoryDb();
  merge(full, sample);
  for (const { name } of db.all(`SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name = 'entries' DESC`)) {
    const columns = db.all(`PRAGMA table_info(${name})`).map((c) => String(c.name));
    for (const row of full.all(`SELECT ${columns.join(', ')} FROM ${name}`)) {
      db.run(`INSERT INTO ${name} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`, columns.map((c) => row[c]!));
    }
  }
  const before = { ...load(full), completeDays: [] };
  for (const e of before.entries) {
    e.readings = [];
    if (e.type === 'symptom') e.data.ongoing = null; // bisherige Symptome laufen nicht plötzlich
  }
  migrate(db);
  assert.equal(db.all('PRAGMA user_version')[0]!.user_version, MIGRATIONS.length);
  assert.deepEqual(load(db), before);
  assert.deepEqual(loadSettings(db), DEFAULTS);
});

test('Einstellungen speichern, Unlesbares ignorieren', () => {
  const db = memoryDb();
  saveSettings(db, { language: 'it', hidden: [], evening: { on: true, time: '21:15' } });
  saveSettings(db, { evening: { on: false, time: '21:15' } });
  assert.deepEqual(loadSettings(db), { ...DEFAULTS, language: 'it', hidden: [], evening: { on: false, time: '21:15' } });
  db.run(`UPDATE settings SET value = '{"on":true,"time":"99:99"}' WHERE key = 'evening'`, []);
  db.run(`UPDATE settings SET value = '"fr"' WHERE key = 'language'`, []);
  db.run(`UPDATE settings SET value = 'kaputt' WHERE key = 'hidden'`, []);
  assert.deepEqual(loadSettings(db), DEFAULTS);
});

test('Erinnerung nach dem Essen: nicht bei Getränken, Nachträgen und nachts', () => {
  const at = (e: Entry, minutes = 120) => mealReminderAt(e, minutes, now)?.toISOString() ?? null;
  assert.equal(at(make('meal', { text: 'x' })), '2026-12-28T14:00:00.000Z');
  assert.equal(at(make('meal', { category: 'drink' })), null);
  assert.equal(at(make('stress', { level: 1 })), null);
  assert.equal(at({ ...make('meal', {}), occurredAt: '2026-12-28T09:00:00.000Z' }), null);
  assert.equal(at({ ...make('meal', {}), occurredAt: '2026-12-28T19:00:00.000Z' }), null); // 22:00 Ortszeit
  assert.equal(at({ ...make('meal', {}), occurredAt: '2026-12-28T18:59:00.000Z' }), '2026-12-28T20:59:00.000Z');
});

test('Kurzfassungen und Dauer', () => {
  assert.equal(summaryOf(make('medication', { name: 'Mittel', dose: 0.5, unit: 'mg' }), de, []), 'Mittel 0,5 mg');
  assert.equal(summaryOf(make('sleep', { duration_minutes: 430, quality: 3 }), de, []), '7 h 10 min · Qualität 3/5');
  assert.deepEqual([0, 45, 60, 61].map(durationText), ['0 min', '45 min', '1 h', '1 h 1 min']);
});

test('zu große Werte werden vor dem Speichern gemeldet', () => {
  assert.equal(problemOf(make('sleep', { duration_minutes: 1441 }), 0, now), 'outOfRange');
  assert.equal(problemOf(make('sleep', { duration_minutes: 1440 }), 0, now), null);
});

test('Vorlagen für Medikamente und Sport', () => {
  const db = memoryDb();
  merge(db, sample);
  const [medication] = templatesOf(recentOf(db, 'medication'));
  assert.equal(medication!.label, 'Beispielpräparat 0,5 mg');
  assert.deepEqual(fromTemplate(make('medication', {}), medication!).data, { name: 'Beispielpräparat', dose: 0.5, unit: 'mg' });
  const [sport] = templatesOf(recentOf(db, 'activity'));
  assert.deepEqual(fromTemplate(make('activity', {}), sport!).data, { category: 'sport', kind: 'Radfahren', duration_minutes: null, intensity: null });
});

test('Kategorien auf der Startseite verschieben', () => {
  const start = { ...DEFAULTS };
  assert.equal(placeOf('cycle', start), 'off');
  assert.equal(placeOf('sleep', start), 'more');
  let s = { ...start, ...withPlace('sleep', 'big', start) };
  assert.deepEqual(s.big, ENTRY_TYPES.filter((t) => ['meal', 'wellbeing', 'symptom', 'stool', 'sleep'].includes(t)));
  s = { ...s, ...withPlace('cycle', 'big', s) };
  assert.equal(placeOf('cycle', s), 'big');
  s = { ...s, ...withPlace('meal', 'off', s) };
  assert.equal(placeOf('meal', s), 'off');
  assert.ok(!s.big.includes('meal'));
  // Bisherige Einstellung vom Handy: nur „hidden“ gespeichert
  assert.equal(placeOf('stool', { ...DEFAULTS, hidden: ['stool'] }), 'off');
});
