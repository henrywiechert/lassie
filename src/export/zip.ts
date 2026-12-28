import { Zip, ZipDeflate, ZipPassThrough, inflateSync, strFromU8 } from 'fflate';

export type Sink = (chunk: Uint8Array) => void;

/** Schreibt eine ZIP Datei für Datei, damit nie alle Fotos gleichzeitig im Speicher liegen. */
export function zipWriter(sink: Sink) {
  const zip = new Zip((error, chunk) => {
    if (error) throw error;
    sink(chunk);
  });
  return {
    add(name: string, bytes: Uint8Array, compress: boolean) {
      const file = compress ? new ZipDeflate(name, { level: 6 }) : new ZipPassThrough(name);
      zip.add(file);
      file.push(bytes, true);
    },
    end: () => zip.end(),
  };
}

/** Datei mit wahlfreiem Zugriff. */
export type Source = { size: number; read(offset: number, length: number): Uint8Array };

export class ZipError extends Error {}

/** Liest das Inhaltsverzeichnis einer ZIP; Dateien werden erst bei Bedarf geladen. */
export function zipReader(source: Source): { has(name: string): boolean; read(name: string): Uint8Array } {
  const view = (offset: number, length: number) => {
    if (offset < 0 || offset + length > source.size) throw new ZipError('ZIP unvollständig');
    const bytes = source.read(offset, length);
    if (bytes.length !== length) throw new ZipError('ZIP unvollständig');
    return { bytes, data: new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength) };
  };
  const tailSize = Math.min(source.size, 65_557); // Endeintrag und längstmöglicher Kommentar
  if (tailSize < 22) throw new ZipError('Keine ZIP');
  const tail = view(source.size - tailSize, tailSize).data;
  let end = tailSize - 22;
  while (end >= 0 && tail.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new ZipError('Keine ZIP');

  const count = tail.getUint16(end + 10, true);
  const { bytes, data } = view(tail.getUint32(end + 16, true), tail.getUint32(end + 12, true));
  const files = new Map<string, { method: number; packed: number; size: number; offset: number }>();
  for (let i = 0, at = 0; i < count; i++) {
    if (at + 46 > bytes.length || data.getUint32(at, true) !== 0x02014b50) throw new ZipError('ZIP beschädigt');
    const nameLength = data.getUint16(at + 28, true);
    files.set(strFromU8(bytes.subarray(at + 46, at + 46 + nameLength)), {
      method: data.getUint16(at + 10, true), packed: data.getUint32(at + 20, true),
      size: data.getUint32(at + 24, true), offset: data.getUint32(at + 42, true),
    });
    at += 46 + nameLength + data.getUint16(at + 30, true) + data.getUint16(at + 32, true);
  }
  return {
    has: (name) => files.has(name),
    read(name) {
      const file = files.get(name);
      if (!file) throw new ZipError(`Fehlt in der ZIP: ${name}`);
      const head = view(file.offset, 30).data;
      const start = file.offset + 30 + head.getUint16(26, true) + head.getUint16(28, true);
      const packed = view(start, file.packed).bytes;
      const out = file.method === 0 ? packed : file.method === 8 ? inflateSync(packed) : null;
      if (out?.length !== file.size) throw new ZipError(`Beschädigt: ${name}`);
      return out;
    },
  };
}
