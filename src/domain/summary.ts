import type { Texts } from '../i18n/de.ts';
import type { CustomSymptom, Entry } from './model.ts';
import { fieldsOf, type EntryType } from './schema.ts';
import { clockOf } from './time.ts';

export const symptomName = (key: string, t: Texts, custom: CustomSymptom[]) =>
  t.labels.symptoms[key] ?? custom.find((s) => s.id === key)?.name ?? key;

const number = (v: number, decimal: string) => String(v).replace('.', decimal);

/** „Ibuprofen 400 mg“; leer, wenn nichts angegeben ist. */
export const medicationName = ({ data }: Entry, decimal: string): string =>
  [data.name, typeof data.dose === 'number' ? number(data.dose, decimal) : null, data.unit].filter((x) => x !== null).join(' ');

export const durationText = (minutes: number): string =>
  [minutes >= 60 ? `${Math.floor(minutes / 60)} h` : '', minutes % 60 || minutes < 60 ? `${minutes % 60} min` : ''].filter(Boolean).join(' ');

/** Dauer eines Symptoms; ab zwei Tagen genügen ganze Tage. */
export const spanText = (from: string, to: string, t: Texts): string => {
  const minutes = Math.max(0, Math.floor((Date.parse(to) - Date.parse(from)) / 60_000));
  return minutes < 2880 ? durationText(minutes) : `${Math.floor(minutes / 1440)} ${t.days}`;
};

/** „4 → 6 → 3“; bei vielen Werten der erste und die letzten vier. */
export function courseText(e: Entry): string {
  const values = [e.data.severity as number | null, ...e.readings.map((r) => r.severity)].filter((v) => v !== null);
  return (values.length > 6 ? [values[0], '…', ...values.slice(-4)] : values).join(' → ');
}

/** Felder, die einen Eintrag besser benennen als sein Typ. */
const TITLE: Partial<Record<EntryType, string>> = { meal: 'text', symptom: 'symptom', activity: 'kind', medication: 'name' };

/** Überschrift und Rest für die Tagesansicht: „Linsensuppe“ und „groß · Linsen“. Ohne passende Angabe steht der Typ als Überschrift. */
export function headlineOf(e: Entry, t: Texts, custom: CustomSymptom[]): { title: string; detail: string } {
  const field = TITLE[e.type];
  const value = field ? e.data[field] : null;
  if (typeof value !== 'string') return { title: t.labels.types[e.type], detail: summaryOf(e, t, custom) };
  const title = e.type === 'medication' ? medicationName(e, t.decimal) : e.type === 'symptom' ? symptomName(value, t, custom) : value;
  const data = e.type === 'medication' ? { name: null, dose: null, unit: null } : { ...e.data, [field!]: null };
  return { title, detail: summaryOf({ ...e, data }, t, custom) };
}

/** Kurzfassung eines Eintrags in einer Zeile. */
export function summaryOf(e: Entry, t: Texts, custom: CustomSymptom[]): string {
  const parts = e.type === 'medication' ? [medicationName(e, t.decimal)].filter(Boolean) : fieldsOf(e.type).flatMap((f) => {
    const v = e.data[f.name]!;
    const key = `${e.type}.${f.name}`;
    const label = t.labels.fields[key]!;
    if (key === 'symptom.severity' && e.readings.length) return [`${label} ${courseText(e)}`];
    if (v === null) return [];
    switch (f.kind) {
      case 'text': return [String(v)];
      case 'enum': return [t.labels.values[`${key}.${v}`]!];
      case 'symptom': return [symptomName(String(v), t, custom)];
      case 'multi': return [`${label}: ${(v as string[]).map((x) => t.labels.values[`${key}.${x}`]).join(', ') || t.none.toLowerCase()}`];
      case 'bool': return [v ? label : `${label}: ${t.no.toLowerCase()}`];
      case 'instant': return [`${label} ${clockOf(String(v), e.utcOffsetMinutes)} (${spanText(e.occurredAt, String(v), t)})`];
      default: {
        if (f.kind === 'int' && f.duration) return [durationText(Number(v))];
        const step = t.labels.values[`${key}.${v}`];
        if (step) return [`${label} ${v} (${step})`];
        const value = f.max !== undefined && f.max <= 10 ? `${v}/${f.max}` : number(Number(v), t.decimal);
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
