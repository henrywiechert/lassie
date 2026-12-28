import { SYMPTOMS, SYMPTOM_GROUPS, TYPES, type EntryType } from '../domain/schema.ts';

export type Labels = {
  types: Record<EntryType, string>;
  groups: Record<string, string>;
  symptoms: Record<string, string>;
  fields: Record<string, string>; // 'typ.feld'
  helps: Record<string, string>; // 'typ.feld', nur bei Skalen
  values: Record<string, string>; // 'typ.feld.wert', auch benannte Stufen
};

/** Deutsche Beschriftungen aus der Felddefinition. */
export function germanLabels(): Labels {
  const labels: Labels = {
    types: Object.fromEntries(Object.entries(TYPES).map(([k, t]) => [k, t.label])) as Labels['types'],
    groups: Object.fromEntries(Object.entries(SYMPTOM_GROUPS).map(([k, g]) => [k, g.label])),
    symptoms: SYMPTOMS,
    fields: {}, helps: {}, values: {},
  };
  for (const [type, { fields }] of Object.entries(TYPES)) {
    for (const f of fields) {
      const key = `${type}.${f.name}`;
      labels.fields[key] = f.label;
      if (f.kind === 'int' && f.help) labels.helps[key] = f.help;
      const values = f.kind === 'enum' || f.kind === 'multi' ? f.values : f.kind === 'int' ? f.steps ?? {} : {};
      for (const [value, label] of Object.entries(values)) labels.values[`${key}.${value}`] = label;
    }
  }
  return labels;
}
