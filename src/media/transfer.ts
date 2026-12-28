import { Directory, File, FileMode, Paths, type FileHandle } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';
import type { Driver } from '../db/driver.ts';
import { load, merge, type MergeResult } from '../db/repository.ts';
import { exportFileName, openArchive, writeArchive } from '../export/archive.ts';
import { photoFiles, writePhoto } from './photos.ts';

const CHUNK = 1 << 20;
const temp = new Directory(Paths.cache, 'transfer');

/** Entfernt liegengebliebene Export- und Importdateien. Beim Start aufrufen. */
export function clearTransfer(): void {
  if (temp.exists) temp.delete();
}

function freshTemp(): void {
  clearTransfer();
  temp.create({ intermediates: true });
}

function using<T>(file: File, mode: FileMode, work: (handle: FileHandle) => T): T {
  const handle = file.open(mode);
  try {
    return work(handle);
  } finally {
    handle.close();
  }
}

async function build(db: Driver): Promise<{ file: File; missingPhotos: number }> {
  freshTemp();
  const file = new File(temp, exportFileName(new Date()));
  file.create();
  const handle = file.open(FileMode.Truncate);
  try {
    return { file, ...(await writeArchive(load(db), photoFiles, (chunk) => handle.writeBytesSync(chunk))) };
  } finally {
    handle.close();
  }
}

export type ExportResult = { missingPhotos: number } | null; // null = abgebrochen

export async function shareExport(db: Driver): Promise<ExportResult> {
  const { file, missingPhotos } = await build(db);
  await shareAsync(file.uri, { mimeType: 'application/zip', UTI: 'public.zip-archive' });
  return { missingPhotos }; // Datei bleibt liegen, die Ziel-App liest sie vielleicht noch
}

export async function saveExport(db: Driver): Promise<ExportResult> {
  const target = await Directory.pickDirectoryAsync().catch(() => null);
  if (!target) return null;
  const { file, missingPhotos } = await build(db);
  const copy = target.createFile(file.name, 'application/zip');
  using(file, FileMode.ReadOnly, (from) => using(copy, FileMode.Truncate, (to) => {
    for (let left = file.size; left > 0; left -= CHUNK) to.writeBytesSync(from.readBytesSync(Math.min(CHUNK, left)));
  }));
  const complete = copy.size === file.size;
  clearTransfer();
  if (!complete) throw new Error('Export unvollständig geschrieben');
  return { missingPhotos };
}

export async function importArchive(db: Driver): Promise<MergeResult | null> {
  const picked = await File.pickFileAsync({ mimeTypes: ['application/zip', 'application/x-zip-compressed', 'application/octet-stream'] });
  if (picked.canceled) return null;
  freshTemp();
  try {
    const file = new File(temp, 'import.zip');
    await picked.result.copy(file);
    return using(file, FileMode.ReadOnly, (handle) => {
      const { set, photos } = openArchive({
        size: file.size,
        read: (offset, length) => {
          handle.offset = offset;
          return handle.readBytesSync(length);
        },
      });
      // Erst die Dateien, dann die Datenbank: Bricht es ab, bleiben nur unbenutzte Dateien, die später gelöscht werden.
      for (const p of set.photos) if (!photoFiles.has(p.id)) writePhoto(p.id, photos.read(p.id));
      return merge(db, set);
    });
  } finally {
    clearTransfer();
  }
}
