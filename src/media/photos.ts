import { randomUUID } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { exifInstant } from '../domain/time.ts';
import type { PhotoReader } from '../export/archive.ts';

const MAX_SIDE = 1600;

const folder = new Directory(Paths.document, 'photos');
const fileOf = (id: string) => new File(folder, `${id}.jpg`);

export const photoUri = (id: string) => fileOf(id).uri;
export const photoFiles: PhotoReader = { has: (id) => fileOf(id).exists, read: (id) => fileOf(id).bytesSync() };

export function writePhoto(id: string, bytes: Uint8Array): void {
  folder.create({ intermediates: true, idempotent: true });
  fileOf(id).writeSync(bytes);
}

/** Löscht alle Fotodateien, die zu keinem gespeicherten Eintrag gehören. Nicht aufrufen, solange ein Formular offen ist. */
export function removeUnusedPhotos(used: Set<string>): void {
  if (!folder.exists) return;
  for (const file of folder.list()) {
    if (file instanceof File && !used.has(file.name.replace(/\.jpg$/, ''))) file.delete();
  }
}

/** Neu kodieren verkleinert das Bild und entfernt alle Metadaten samt GPS. */
async function store(asset: ImagePicker.ImagePickerAsset): Promise<string> {
  const context = ImageManipulator.manipulate(asset.uri);
  if (Math.max(asset.width, asset.height) > MAX_SIDE) {
    context.resize(asset.width >= asset.height ? { width: MAX_SIDE } : { height: MAX_SIDE });
  }
  const image = await context.renderAsync();
  const saved = new File((await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.75 })).uri);
  const id = randomUUID();
  folder.create({ intermediates: true, idempotent: true });
  await saved.move(fileOf(id));
  const original = new File(asset.uri); // Kopie im Zwischenspeicher, noch mit Metadaten
  if (asset.uri.startsWith(Paths.cache.uri) && original.exists) original.delete();
  return id;
}

export type NewPhoto = { id: string; takenAt: string | null };
export type PhotoSource = 'camera' | 'gallery';

/** Holt Fotos. Ohne Kamerafreigabe 'denied', bei Abbruch eine leere Liste. */
export async function pickPhotos(source: PhotoSource, timeZone: string): Promise<NewPhoto[] | 'denied'> {
  if (source === 'camera' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) return 'denied';
  const result = source === 'camera'
    ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 })
    : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1, exif: true, allowsMultipleSelection: true });
  if (result.canceled) return [];
  const photos: NewPhoto[] = [];
  for (const asset of result.assets) {
    const now = new Date();
    photos.push({ id: await store(asset), takenAt: source === 'camera' ? now.toISOString() : exifInstant(asset.exif, timeZone, now) });
  }
  return photos;
}
