import type { Driver } from '../db/driver.ts';
import { pendingBarcodes, resolveBarcode } from '../db/repository.ts';
import type { Lookup } from '../domain/products.ts';

let running = false;

/** Schlägt offline gescannte Produkte nach. Hört beim ersten Fehlschlag auf. Gibt zurück, ob sich etwas geändert hat. */
export async function resolvePending(db: Driver, look: (barcode: string) => Promise<Lookup>, mayWrite: () => boolean): Promise<boolean> {
  if (running) return false;
  running = true;
  let changed = false;
  try {
    for (const barcode of pendingBarcodes(db)) {
      const result = await look(barcode);
      if (result.status === 'pending' || !mayWrite()) break;
      resolveBarcode(db, barcode, result, new Date());
      changed = true;
    }
  } finally {
    running = false;
  }
  return changed;
}
