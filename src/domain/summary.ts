import type { Texts } from '../i18n/de.ts';
import type { CustomSymptom, Entry } from './model.ts';
import { fieldsOf } from './schema.ts';
import { clockOf } from './time.ts';

export const symptomName = (key: string, t: Texts, custom: CustomSymptom[]) =>
  t.labels.symptoms[key] ?? custom.find((s) => s.id === key)?.name ?? key;

/** Kurzfassung eines Eintrags für die Tagesansicht. */
export function summaryOf(e: Entry, t: Texts, custom: CustomSymptom[]): string {
  const parts = fieldsOf(e.type).flatMap((f) => {
    const v = e.data[f.name]!;
    if (v === null) return [];
    const key = `${e.type}.${f.name}`;
    const label = t.labels.fields[key]!;
    switch (f.kind) {
      case 'text': return [String(v)];
      case 'enum': return [t.labels.values[`${key}.${v}`]!];
      case 'symptom': return [symptomName(String(v), t, custom)];
      case 'multi': return [`${label}: ${(v as string[]).map((x) => t.labels.values[`${key}.${x}`]).join(', ') || t.none.toLowerCase()}`];
      case 'bool': return [v ? label : `${label}: ${t.no.toLowerCase()}`];
      case 'instant': return [`${label} ${clockOf(String(v), e.utcOffsetMinutes)}`];
      default: {
        const step = t.labels.values[`${key}.${v}`];
        if (step) return [`${label} ${v} (${step})`];
        const value = f.max !== undefined && f.max <= 10 ? `${v}/${f.max}` : String(v);
        return [label === t.labels.types[e.type] ? value : `${label} ${value}`];
      }
    }
  });
  parts.push(...e.products.map((p) => p.name ?? `Barcode ${p.barcode}`));
  const own = e.ingredients.filter((i) => i.productId === null).map((i) => i.name).join(', ');
  if (own) parts.push(own);
  if (e.note) parts.push(e.note);
  return parts.join(' · ');
}
