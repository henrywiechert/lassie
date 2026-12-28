import { openDatabaseSync } from 'expo-sqlite';
import type { Driver } from './driver.ts';
import { migrate } from './migrations.ts';

export function openLassieDb(): Driver {
  const db = openDatabaseSync('lassie.db');
  const driver: Driver = {
    exec: (sql) => db.execSync(sql),
    run: (sql, params) => void db.runSync(sql, params),
    all: (sql, params = []) => db.getAllSync(sql, params),
  };
  migrate(driver);
  return driver;
}
