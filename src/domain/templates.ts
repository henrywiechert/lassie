import type { Entry } from './model.ts';

export type Template = { label: string; entry: Entry };

function labelOf(e: Entry): string {
  if (typeof e.data.text === 'string') return e.data.text.replace(/\s+/g, ' ').trim();
  return e.products.flatMap((p) => p.name ?? []).join(', ')
    || e.ingredients.filter((i) => i.productId === null).map((i) => i.name).join(', ');
}

/** Die drei letzten Mahlzeiten, danach die häufigsten. Gleiche zählen einmal, in der neuesten Fassung. */
export function templatesOf(meals: Entry[], limit = 8): Template[] {
  const groups = new Map<string, Template & { count: number }>();
  for (const entry of [...meals].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))) {
    const label = labelOf(entry);
    if (!label) continue;
    const known = groups.get(label.toLowerCase());
    if (known) known.count++;
    else groups.set(label.toLowerCase(), { label, entry, count: 1 });
  }
  const all = [...groups.values()];
  const frequent = all.slice(3).filter((g) => g.count > 1).sort((a, b) => b.count - a.count);
  return [...all.slice(0, 3), ...frequent].slice(0, limit).map(({ label, entry }) => ({ label, entry }));
}

/** Übernimmt den Inhalt, aber weder Zeit noch Notiz noch Fotos. */
export const fromTemplate = (draft: Entry, { entry }: Template): Entry => ({
  ...draft, data: { ...entry.data }, ingredients: entry.ingredients, products: entry.products,
});
