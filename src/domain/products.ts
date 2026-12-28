import type { Entry, Ingredient, Product } from './model.ts';

/** Ergebnis einer Abfrage; 'pending' heißt: später noch einmal versuchen. */
export type Lookup =
  | { status: 'found'; name: string | null; brand: string | null; ingredientsText: string | null }
  | { status: 'unknown' | 'pending' };

/** Prüfziffer von EAN-8, UPC-A, EAN-13 und GTIN-14; fängt Lese- und Tippfehler ab. */
export function isBarcode(code: string): boolean {
  if (!/^(\d{8}|\d{12,14})$/.test(code)) return false;
  const sum = [...code].reverse().reduce((s, digit, i) => s + Number(digit) * (i % 2 ? 3 : 1), 0);
  return sum % 10 === 0 && Number(code) > 0;
}

/**
 * Zerlegt eine Zutatenliste in einzelne Namen, auch die in Klammern.
 * Der Originaltext bleibt beim Produkt gespeichert. Spurenhinweise sind keine Zutaten.
 */
export function parseIngredients(text: string): string[] {
  const plain = text
    .replace(/[_*•]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/^\s*(zutaten|ingredienti|ingredients)\s*:/i, '')
    .replace(/(?<!\p{L})(kann|können|può|puo|may)(?=\s)[^.]*(spuren|enthalten|tracce|contenere|contain|traces).*$/iu, '')
    .replace(/\d+(?:[.,]\d+)?\s*%/g, '');
  const seen = new Set<string>();
  return plain
    .split(/[;()[\]{}]|,(?!\d)|\.(?=\s|$)/)
    .map((name) => name.replace(/^[\s:.,–-]+|[\s:.,–-]+$/g, ''))
    .filter((name) => {
      const key = name.toLowerCase();
      if (!/\p{L}/u.test(name) || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

/** Neues Produkt anhängen oder vorhandenes ersetzen; seine Zutaten werden neu abgeleitet. */
export function withProduct(e: Entry, p: Product, source: Ingredient['source']): Entry {
  const known = e.products.some((x) => x.id === p.id);
  return {
    ...e,
    products: known ? e.products.map((x) => (x.id === p.id ? p : x)) : [...e.products, p],
    ingredients: [
      ...e.ingredients.filter((i) => i.productId !== p.id),
      ...parseIngredients(p.ingredientsText ?? '').map((name) => ({ name, source, productId: p.id })),
    ],
  };
}

export const withoutProduct = (e: Entry, id: string): Entry => ({
  ...e, products: e.products.filter((p) => p.id !== id), ingredients: e.ingredients.filter((i) => i.productId !== id),
});

/** Trägt ein Abfrageergebnis bei allen noch offenen Produkten mit dieser Nummer ein. */
export function withLookup(e: Entry, barcode: string, result: Lookup): Entry {
  if (result.status === 'pending') return e;
  return e.products
    .filter((p) => p.barcode === barcode && p.status === 'pending')
    .reduce((entry, p) => withProduct(entry, { ...p, ...result }, 'product'), e);
}

/** Selbst eingegebene Zutaten; mehrere durch Komma getrennt. Schon vorhandene werden übergangen. */
export function withIngredients(e: Entry, input: string): Entry {
  const own = new Set(e.ingredients.filter((i) => i.productId === null).map((i) => i.name.toLowerCase()));
  const added = input.split(',').map((x) => x.trim()).filter((name) => {
    const isNew = name !== '' && !own.has(name.toLowerCase());
    if (isNew) own.add(name.toLowerCase());
    return isNew;
  });
  return added.length ? { ...e, ingredients: [...e.ingredients, ...added.map((name) => ({ name, source: 'manual' as const, productId: null }))] } : e;
}
