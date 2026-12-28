import { DatabaseSync } from 'node:sqlite';
import type { Driver } from '../src/db/driver.ts';
import { migrate } from '../src/db/migrations.ts';

export function memoryDb(): Driver {
  const db = new DatabaseSync(':memory:');
  const driver: Driver = {
    exec: (sql) => db.exec(sql),
    run: (sql, params) => void db.prepare(sql).run(...params),
    all: (sql, params = []) => db.prepare(sql).all(...params).map((row) => ({ ...row })) as ReturnType<Driver['all']>,
  };
  migrate(driver);
  return driver;
}
