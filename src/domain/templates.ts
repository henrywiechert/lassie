import type { Entry } from './model.ts';
import { medicationName } from './summary.ts';

export type Template = { label: string; entry: Entry };

function labelOf(e: Entry, decimal: string): string {
  if (e.type === 'medication') return medicationName(e, decimal);
  if (e.type === 'activity') return typeof e.data.kind === 'string' ? e.data.kind : '';
  if (typeof e.data.text === 'string') return e.data.text.replace(/\s+/g, ' ').trim();
  return e.products.flatMap((p) => p.name ?? []).join(', ')
    || e.ingredients.filter((i) => i.productId === null).map((i) => i.name).join(', ');
}

/** Die drei letzten Einträge, danach die häufigsten. Gleiche zählen einmal, in der neuesten Fassung. */
export function templatesOf(entries: Entry[], decimal = ',', limit = 8): Template[] {
  const groups = new Map<string, Template & { count: number }>();
  for (const entry of [...entries].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))) {
    const label = labelOf(entry, decimal);
    if (!label) continue;
    const known = groups.get(label.toLowerCase());
    if (known) known.count++;
    else groups.set(label.toLowerCase(), { label, entry, count: 1 });
  }
  const all = [...groups.values()];
  const frequent = all.slice(3).filter((g) => g.count > 1).sort((a, b) => b.count - a.count);
  return [...all.slice(0, 3), ...frequent].slice(0, limit).map(({ label, entry }) => ({ label, entry }));
}

/** Übernimmt den Inhalt, aber weder Zeit noch Notiz noch Fotos. Dauer und Intensität sind jedes Mal andere. */
export const fromTemplate = (draft: Entry, { entry }: Template): Entry => ({
  ...draft, data: { ...entry.data, ...(entry.type === 'activity' && { duration_minutes: null, intensity: null }) }, ingredients: entry.ingredients, products: entry.products,
});
