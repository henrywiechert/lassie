import { mkdirSync, writeFileSync } from 'node:fs';
import { exportFileName, writeArchive } from '../src/export/archive.ts';
import { sample, samplePhotos } from '../src/fixtures/sample.ts';

mkdirSync('dist', { recursive: true });
const path = `dist/${exportFileName(new Date())}`;
const chunks: Uint8Array[] = [];
await writeArchive(sample, samplePhotos, (c) => chunks.push(c));
writeFileSync(path, Buffer.concat(chunks));
console.log(path);
