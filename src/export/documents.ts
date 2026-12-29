import type { Dataset, Entry, Value } from '../domain/model.ts';
import { ENTRY_TYPES, SYMPTOMS, TYPES, fieldsOf, type Field } from '../domain/schema.ts';
import { localTime } from '../domain/time.ts';
import { photoPaths } from './tables.ts';

function describe(field: Field, v: Value, set: Dataset, offset: number): string {
  if (field.kind === 'bool') return v ? 'ja' : 'nein';
  if (field.kind === 'enum') return field.values[String(v)]!;
  if (field.kind === 'multi') return (v as string[]).map((x) => field.values[x]).join(', ') || 'keine';
  if (field.kind === 'symptom') return SYMPTOMS[String(v)] ?? set.customSymptoms.find((s) => s.id === v)?.name ?? String(v);
  if (field.kind === 'instant') return localTime(String(v), offset).toISOString().slice(0, 16).replace('T', ' ');
  if (field.kind === 'int' && field.duration) return `${v} Min.`;
  if (field.kind === 'int' && field.max !== undefined && field.max <= 10) return `${v} (Skala ${field.min}–${field.max})`;
  return String(v);
}

const oneLine = (s: string) => s.replace(/\s+/g, ' ');

function line(e: Entry, set: Dataset, photos: string[]): string {
  const parts = fieldsOf(e.type)
    .filter((f) => e.data[f.name] !== null)
    .map((f) => `${f.label}: ${describe(f, e.data[f.name]!, set, e.utcOffsetMinutes)}`);
  if (e.readings.length) {
    const start = localTime(e.occurredAt, e.utcOffsetMinutes).toISOString().slice(0, 10);
    const values = e.readings.map((r) => {
      const wall = localTime(r.at, e.utcOffsetMinutes).toISOString().slice(0, 16).replace('T', ' ');
      return `${wall.startsWith(start) ? wall.slice(11) : wall} Uhr ${r.severity}`;
    });
    parts.push(`Stärke im Verlauf: ${values.join(', ')} (Skala 1–10)`);
  }
  if (e.ingredients.length) parts.push(`Zutaten: ${e.ingredients.map((i) => i.name).join(', ')}`);
  for (const p of e.products) parts.push(`Produkt: ${p.name ?? `Barcode ${p.barcode}`}`);
  if (e.note) parts.push(`Notiz: ${e.note}`);
  for (const path of photos) parts.push(`Foto: ${path}`);
  const late = Date.parse(e.recordedAt) - Date.parse(e.occurredAt) > 60 * 60_000 ? ' (nachgetragen)' : '';
  const time = localTime(e.occurredAt, e.utcOffsetMinutes).toISOString().slice(11, 16);
  return oneLine(`- ${time} **${TYPES[e.type].label}**${late} [${e.id}] ${parts.join('; ')}`);
}

export function timeline(set: Dataset): string {
  const out = ['# Lassie – Zeitachse', '', 'Uhrzeiten sind Ortszeit. Nicht genannte Angaben wurden nicht erfasst; das bedeutet nicht „keine Beschwerden“.',
    'Steht bei einem Tag „Tag vollständig“, fehlt für die genannten Kategorien bis zur Uhrzeit der Bestätigung nichts.'];
  const paths = photoPaths(set);
  const photos = new Map<string, string[]>();
  for (const p of set.photos) photos.set(p.entryId, [...(photos.get(p.entryId) ?? []), paths.get(p.id)!]);
  const complete = new Map(set.completeDays.map((d) => [d.day, d]));
  const days = new Map<string, Entry[]>(set.completeDays.map((d) => [d.day, []])); // auch bestätigte Tage ohne Einträge
  for (const e of set.entries) {
    const day = localTime(e.occurredAt, e.utcOffsetMinutes).toISOString().slice(0, 10);
    days.set(day, [...(days.get(day) ?? []), e]);
  }
  for (const [day, entries] of [...days].sort(([a], [b]) => a.localeCompare(b))) {
    out.push('', `## ${day}`, '');
    const d = complete.get(day);
    if (d) {
      const at = localTime(d.confirmedAt, d.utcOffsetMinutes).toISOString().slice(0, 16).replace('T', ' ');
      out.push(`**Tag vollständig**, bestätigt ${at} Uhr, für: ${d.types.map((x) => TYPES[x].label).join(', ')}.${entries.length ? '' : ' Keine Einträge.'}`, ...(entries.length ? [''] : []));
    }
    out.push(...entries.map((e) => line(e, set, photos.get(e.id) ?? [])));
  }
  return out.join('\n') + '\n';
}

export function schemaDoc(): string {
  const range = (f: Field) => {
    if (f.kind === 'int' || f.kind === 'number') {
      const steps = Object.entries(f.steps ?? {}).map(([k, v]) => `${k} = ${v}`).join(', ');
      return `${f.kind === 'int' && f.duration ? 'Minuten' : 'Zahl'} ${f.min}${f.max === undefined ? ' oder größer' : `–${f.max}`}${steps && `: ${steps}`}`;
    }
    if (f.kind === 'enum' || f.kind === 'multi') {
      const values = Object.entries(f.values).map(([k, v]) => `\`${k}\` = ${v}`).join(', ');
      return f.kind === 'multi' ? `Mehrfachwahl, mit \`;\` getrennt; \`none\` = geprüft und nichts davon: ${values}` : values;
    }
    return { text: 'Text', bool: '`true` / `false`', instant: 'Zeitpunkt (UTC, ISO 8601)', symptom: 'Symptomschlüssel' }[f.kind];
  };
  return [
    '# Lassie – Datenschema',
    '',
    'Eine leere Zelle heißt „nicht erfasst“, nie 0 und nie „keine Beschwerden“.',
    '',
    '## Alle Einträge',
    '',
    '- `entry_id`: eindeutige ID, verknüpft die Tabellen',
    '- `type`: Art des Eintrags',
    '- `occurred_at`: Ereigniszeit (UTC)',
    '- Beim Schlaf ist `occurred_at` die Aufwachzeit, bei Symptomen der Beginn',
    '- `recorded_at`: Eingabezeit (UTC); ein großer Abstand zur Ereigniszeit heißt Nachtrag',
    '- `updated_at`: letzte Änderung (UTC)',
    '- `time_zone`, `utc_offset_minutes`: Zeitzone und Versatz zur Ereigniszeit',
    '- `local_time` (nur Excel): Ereigniszeit als Ortszeit',
    '- `note`: freie Notiz',
    ...ENTRY_TYPES.flatMap((t) => [
      '', `## ${t}: ${TYPES[t].label}`, '',
      ...(fieldsOf(t).length
        ? fieldsOf(t).map((f) => `- \`${f.name}\` (${f.label}): ${range(f)}${f.help ? `. ${f.help}` : ''}`)
        : ['Keine eigenen Felder.']),
    ]),
    '',
    '## severity_readings',
    '',
    'Stärke eines Symptoms im Verlauf. Der erste Wert steht als `severity` beim Symptom und gilt für den Beginn, jeder weitere hier mit seiner Uhrzeit.',
    '',
    '- `at`: Zeitpunkt (UTC, ISO 8601)',
    '- `severity`: Zahl 1–10, gleiche Skala wie beim Symptom',
    '',
    '## complete_days',
    '',
    'Tage, für die bestätigt wurde, dass nichts fehlt. Nur dort bedeutet ein fehlender Eintrag „nicht vorgekommen“, zum Beispiel nichts gegessen. Ein Tag ohne Zeile ist nicht bestätigt; ob etwas fehlt, ist dann unbekannt.',
    '',
    '- `day`: Datum vor Ort',
    '- `confirmed_at`: Zeitpunkt der Bestätigung (UTC). Was am selben Tag danach geschah, ist nicht abgedeckt',
    '- `time_zone`, `utc_offset_minutes`: Zeitzone und Versatz bei der Bestätigung',
    '- `types`: Kategorien, für die die Bestätigung gilt, mit `;` getrennt. In der App ausgeblendete Kategorien fehlen hier',
    '',
    '## ingredients, products, photos, custom_symptoms',
    '',
    '- `source`: `manual` = selbst eingegeben, `product` = aus der Produktdatenbank (Open Food Facts) übernommen',
    '- `product_id`: Produkt, zu dessen Zutatenliste die Zutat gehört; leer = einzeln eingegeben. Die Namen sind maschinell aus `ingredients_text` zerlegt, maßgeblich ist der Originaltext',
    '- `products`: Stand zum Zeitpunkt des Scans; `status`: `pending` = noch nicht nachgeschlagen, `found` = aus der Datenbank, `unknown` = dort nicht vorhanden; Name und Zutaten sind dann selbst eingegeben oder leer',
    '- `file`: Pfad des Fotos in dieser ZIP',
    '',
    '## Symptomschlüssel',
    '',
    ...Object.entries(SYMPTOMS).map(([k, v]) => `- \`${k}\`: ${v}`),
    '',
  ].join('\n');
}
