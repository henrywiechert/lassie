export type Param = string | number | null;

/** Die wenigen SQLite-Funktionen, die die App braucht. In der App expo-sqlite, in Tests node:sqlite. */
export interface Driver {
  exec(sql: string): void;
  run(sql: string, params: Param[]): void;
  all(sql: string, params?: Param[]): Record<string, Param>[];
}

export function transaction(db: Driver, work: () => void): void {
  db.exec('BEGIN');
  try {
    work();
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
