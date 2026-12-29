import { transaction, type Driver } from './driver.ts';

const detail = (type: string, columns: string) =>
  `CREATE TABLE detail_${type} (entry_id TEXT PRIMARY KEY REFERENCES entries(id) ON DELETE CASCADE, ${columns});`;

/** Veröffentlichte Migrationen nie ändern, nur neue anhängen. */
export const MIGRATIONS: string[] = [
  [
    `CREATE TABLE entries (id TEXT PRIMARY KEY, type TEXT NOT NULL, occurred_at TEXT NOT NULL, recorded_at TEXT NOT NULL,
       updated_at TEXT NOT NULL, time_zone TEXT NOT NULL, utc_offset_minutes INTEGER NOT NULL, note TEXT);`,
    `CREATE INDEX entries_occurred_at ON entries(occurred_at);`,
    detail('meal', 'category TEXT, text TEXT, portion TEXT'),
    detail('wellbeing', 'score INTEGER, symptom_free INTEGER'),
    detail('symptom', 'symptom TEXT, severity INTEGER, ended_at TEXT'),
    detail('stool', 'bristol INTEGER, urgency INTEGER, pain INTEGER, findings TEXT'),
    detail('medication', 'name TEXT, dose REAL, unit TEXT'),
    detail('sleep', 'duration_minutes INTEGER, quality INTEGER'),
    detail('stress', 'level INTEGER'),
    detail('cycle', 'flow TEXT, cycle_start INTEGER'),
    detail('activity', 'category TEXT, kind TEXT, duration_minutes INTEGER, intensity INTEGER'),
    `CREATE TABLE products (id TEXT, entry_id TEXT REFERENCES entries(id) ON DELETE CASCADE, position INTEGER NOT NULL,
       barcode TEXT NOT NULL, name TEXT, brand TEXT, ingredients_text TEXT, status TEXT NOT NULL, scanned_at TEXT NOT NULL,
       PRIMARY KEY (entry_id, id));`,
    `CREATE TABLE ingredients (entry_id TEXT REFERENCES entries(id) ON DELETE CASCADE, position INTEGER NOT NULL,
       name TEXT NOT NULL, source TEXT NOT NULL, product_id TEXT, PRIMARY KEY (entry_id, position));`,
    `CREATE TABLE photos (id TEXT PRIMARY KEY, entry_id TEXT NOT NULL REFERENCES entries(id) ON DELETE CASCADE, taken_at TEXT);`,
    `CREATE TABLE custom_symptoms (id TEXT PRIMARY KEY, name TEXT NOT NULL);`,
  ].join('\n'),
  `CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);`,
  `ALTER TABLE detail_symptom ADD COLUMN ongoing INTEGER;`,
  `CREATE TABLE severity_readings (entry_id TEXT NOT NULL REFERENCES entries(id) ON DELETE CASCADE, at TEXT NOT NULL,
     severity INTEGER NOT NULL, PRIMARY KEY (entry_id, at));`,
  `CREATE TABLE complete_days (day TEXT PRIMARY KEY, confirmed_at TEXT NOT NULL, time_zone TEXT NOT NULL,
     utc_offset_minutes INTEGER NOT NULL, types TEXT NOT NULL);`,
];

export function migrate(db: Driver, target = MIGRATIONS.length): void {
  db.exec('PRAGMA foreign_keys = ON');
  const version = Number(db.all('PRAGMA user_version')[0]!.user_version);
  if (version > MIGRATIONS.length) throw new Error('Die Datenbank stammt von einer neueren App-Version.');
  for (let i = version; i < target; i++) {
    transaction(db, () => {
      db.exec(MIGRATIONS[i]!);
      db.exec(`PRAGMA user_version = ${i + 1}`);
    });
  }
}
