import type { Lookup } from '../domain/products.ts';

const FIELDS = ['product_name', 'brands', 'ingredients_text'];
const LANGUAGES = ['de', 'it', 'en'];

/** Wählt Name und Zutaten in der App-Sprache, sonst in einer der anderen, sonst in der Sprache des Produkts. */
export function readProduct(json: unknown, language: string): Lookup {
  const { status, product } = (json ?? {}) as { status?: unknown; product?: Record<string, unknown> };
  if (status !== 1 || !product) return { status: 'unknown' };
  const text = (key: string) => {
    const value = product[key];
    return typeof value === 'string' && value.trim() ? value.trim() : null;
  };
  const localized = (key: string) =>
    [language, ...LANGUAGES].map((l) => text(`${key}_${l}`)).find((v) => v !== null) ?? text(key);
  return { status: 'found', name: localized('product_name'), brand: text('brands')?.split(',')[0]!.trim() || null, ingredientsText: localized('ingredients_text') };
}

/** Fragt Open Food Facts. Übertragen wird nur die Produktnummer. Ohne Netz oder bei Störung: 'pending'. */
export async function lookUp(barcode: string, language: string, request: typeof fetch = fetch): Promise<Lookup> {
  const fields = [...FIELDS, ...LANGUAGES.flatMap((l) => [`product_name_${l}`, `ingredients_text_${l}`])].join(',');
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 10_000);
  try {
    const response = await request(`https://world.openfoodfacts.org/api/v2/product/${barcode}?fields=${fields}`, {
      headers: { 'User-Agent': 'Lassie/1.0', Accept: 'application/json' }, credentials: 'omit', signal: abort.signal,
    });
    if (response.status === 404) return { status: 'unknown' };
    if (!response.ok) return { status: 'pending' };
    return readProduct(await response.json(), language);
  } catch {
    return { status: 'pending' };
  } finally {
    clearTimeout(timer);
  }
}
