import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load, merge, ownProduct, pendingBarcodes, recentOf, saveEntry, usedIngredients } from '../src/db/repository.ts';
import { newEntry } from '../src/domain/draft.ts';
import type { Entry, Product } from '../src/domain/model.ts';
import { isBarcode, parseIngredients, withIngredients, withLookup, withProduct, withoutProduct, type Lookup } from '../src/domain/products.ts';
import { fromTemplate, templatesOf } from '../src/domain/templates.ts';
import { sample } from '../src/fixtures/sample.ts';
import { lookUp, readProduct } from '../src/net/openFoodFacts.ts';
import { resolvePending } from '../src/net/pending.ts';
import { memoryDb } from './nodeDriver.ts';

const CODE = '8076800195057';
const meal = (id: string, text: string | null = null, at = '2026-12-28T12:00:00.000Z'): Entry => {
  const e = newEntry(id, 'meal', at.slice(0, 10), new Date(at), 'Europe/Berlin');
  return { ...e, data: { ...e.data, text } };
};
const pending: Product = { id: 'p1', barcode: CODE, name: null, brand: null, ingredientsText: null, status: 'pending', scannedAt: '2026-12-28T12:00:00.000Z' };
const found: Lookup = { status: 'found', name: 'Spaghetti', brand: 'Marke', ingredientsText: 'Hartweizengrieß, Wasser' };

test('Prüfziffern', () => {
  for (const ok of [CODE, '96385074', '036000291452']) assert.ok(isBarcode(ok), ok);
  for (const bad of ['8076800195058', '123', '', '00000000', '80768001950570x']) assert.ok(!isBarcode(bad), bad);
});

test('Zutatenliste zerlegen', () => {
  assert.deepEqual(
    parseIngredients('Zutaten: _WEIZENMEHL_ 52,5 %, Schokolade 12% (Zucker, Kakaomasse*, Emulgator: Lecithine [_Soja_]), Salz, zucker. Kann Spuren von Nüssen, Milch enthalten.'),
    ['WEIZENMEHL', 'Schokolade', 'Zucker', 'Kakaomasse', 'Emulgator: Lecithine', 'Soja', 'Salz'],
  );
  assert.deepEqual(parseIngredients('Pasta di semola di _grano_ duro, acqua. Può contenere tracce di soia.'), ['Pasta di semola di grano duro', 'acqua']);
  assert.deepEqual(parseIngredients('Vitamin B1,B2; 1,5% Fett'), ['Vitamin B1', 'B2', 'Fett']);
  assert.deepEqual(parseIngredients(' 12 %, - '), []);
});

test('Antwort der Produktdatenbank lesen', () => {
  const json = { status: 1, product: { product_name: 'EN', product_name_it: 'IT', brands: 'Marke, Marke GmbH', ingredients_text: 'water', ingredients_text_de: '', ingredients_text_it: 'acqua' } };
  assert.deepEqual(readProduct(json, 'de'), { status: 'found', name: 'IT', brand: 'Marke', ingredientsText: 'acqua' });
  assert.deepEqual(readProduct({ status: 1, product: { product_name: 5 } }, 'de'), { status: 'found', name: null, brand: null, ingredientsText: null });
  assert.deepEqual(readProduct({ status: 0 }, 'de'), { status: 'unknown' });
  assert.deepEqual(readProduct(null, 'de'), { status: 'unknown' });
});

test('Abfrage überträgt nur die Nummer; Störungen heißen „später“', async () => {
  let url = '';
  const reply = (status: number, body = '{}') => (async (u: string) => {
    url = u;
    return new Response(body, { status });
  }) as typeof fetch;
  assert.equal((await lookUp(CODE, 'de', reply(200, '{"status":0}'))).status, 'unknown');
  assert.ok(url.startsWith(`https://world.openfoodfacts.org/api/v2/product/${CODE}?fields=`));
  assert.equal((await lookUp(CODE, 'de', reply(404))).status, 'unknown');
  for (const code of [429, 500]) assert.equal((await lookUp(CODE, 'de', reply(code))).status, 'pending');
  assert.equal((await lookUp(CODE, 'de', reply(200, '<html>'))).status, 'pending');
  assert.equal((await lookUp(CODE, 'de', async () => { throw new TypeError('offline'); })).status, 'pending');
});

test('Produktzutaten folgen dem Produkt, eigene bleiben', () => {
  let e = withIngredients(meal('m1'), ' Tomate, Öl,tomate, ');
  assert.deepEqual(e.ingredients.map((i) => i.name), ['Tomate', 'Öl']);
  assert.equal(withIngredients(e, 'ÖL'), e);
  e = withLookup(withProduct(e, pending, 'product'), CODE, found);
  assert.deepEqual(e.ingredients.filter((i) => i.productId === 'p1').map((i) => [i.name, i.source]), [['Hartweizengrieß', 'product'], ['Wasser', 'product']]);
  e = withProduct(e, { ...e.products[0]!, status: 'unknown', ingredientsText: 'Reis' }, 'manual');
  assert.deepEqual(e.ingredients.map((i) => `${i.name}:${i.source}`), ['Tomate:manual', 'Öl:manual', 'Reis:manual']);
  assert.deepEqual(withoutProduct(e, 'p1').ingredients.map((i) => i.name), ['Tomate', 'Öl']);
});

test('offline gescannt, später nachgeschlagen', async () => {
  const db = memoryDb();
  saveEntry(db, withProduct(meal('m1'), pending, 'product'), [{ id: 'f1', entryId: 'm1', takenAt: null }]);
  assert.equal(await resolvePending(db, async () => ({ status: 'pending' }), () => true), false);
  assert.equal(await resolvePending(db, async () => found, () => false), false);
  assert.deepEqual(pendingBarcodes(db), [CODE]);
  assert.equal(await resolvePending(db, async () => found, () => true), true);
  const { entries: [e], photos } = load(db);
  assert.equal(e!.products[0]!.name, 'Spaghetti');
  assert.equal(e!.products[0]!.scannedAt, pending.scannedAt);
  assert.equal(e!.ingredients.length, 2);
  assert.equal(photos.length, 1);
  assert.deepEqual(pendingBarcodes(db), []);
});

test('selbst ergänzte Produkte werden wiedererkannt', () => {
  const db = memoryDb();
  assert.equal(ownProduct(db, CODE), null);
  saveEntry(db, withProduct(meal('m1'), { ...pending, status: 'unknown', name: 'Omas Brot', ingredientsText: 'Mehl' }, 'manual'), []);
  assert.deepEqual(ownProduct(db, CODE), { name: 'Omas Brot', ingredientsText: 'Mehl' });
});

test('Vorlagen: letzte zuerst, dann häufige, ohne Doppelte', () => {
  const at = (day: number) => `2026-12-${String(day).padStart(2, '0')}T12:00:00.000Z`;
  const meals = [['Brot', 1], ['brot', 2], ['Brot', 3], ['Suppe', 4], ['Reis', 5], ['Reis', 6], ['Ei', 7], ['Tee', 8], ['Apfel', 9]]
    .map(([text, day], i) => meal(`m${i}`, text as string, at(day as number)));
  assert.deepEqual(templatesOf([...meals, meal('leer')]).map((t) => t.label), ['Apfel', 'Tee', 'Ei', 'Brot', 'Reis']);
  const source = { ...withIngredients(meals[0]!, 'Butter'), note: 'alt' };
  const copy = fromTemplate(meal('neu', null, at(28)), { label: 'Brot', entry: source });
  assert.equal(copy.id, 'neu');
  assert.equal(copy.note, null);
  assert.equal(copy.data.text, 'Brot');
  assert.equal(copy.ingredients.length, 1);
});

test('Vorschläge und Vorlagen aus der Datenbank', () => {
  const db = memoryDb();
  merge(db, sample);
  saveEntry(db, withIngredients(meal('m1', 'a'), 'Ei, haferflocken'), []);
  assert.deepEqual(usedIngredients(db).map((x) => x.toLowerCase()), ['haferflocken', 'ei']);
  assert.equal(recentOf(db, 'meal').length, 2);
});
