// Zentrale Felddefinition: Prüfung, Speicherung, Export und SCHEMA.md leiten sich hieraus ab.
// Ein neues Feld braucht zusätzlich eine neue Migration in src/db/migrations.ts.

export type Field = { name: string; label: string; help?: string } & (
  | { kind: 'text' | 'bool' | 'instant' | 'symptom' }
  /** steps: Beschriftung einzelner Stufen; duration: Dauer in Minuten */
  | { kind: 'int' | 'number'; min: number; max?: number; steps?: Record<number, string>; duration?: true }
  | { kind: 'enum' | 'multi'; values: Record<string, string> }
);

export const SYMPTOMS: Record<string, string> = {
  bloating: 'Blähbauch', abdominal_pain: 'Bauchschmerzen', nausea: 'Übelkeit', vomiting: 'Erbrechen',
  diarrhea: 'Durchfall', constipation: 'Verstopfung', heartburn: 'Sodbrennen', flatulence: 'Blähungen',
  rash: 'Ausschlag', itching: 'Juckreiz', hives: 'Quaddeln', swelling: 'Schwellung', mouth_sores: 'Wunde Stellen im Mund',
  headache: 'Kopfschmerzen', fatigue: 'Müdigkeit', brain_fog: 'Benommenheit', dizziness: 'Schwindel',
  shortness_of_breath: 'Atemnot', cough: 'Husten', runny_nose: 'Laufende Nase', palpitations: 'Herzklopfen',
};

export const SYMPTOM_GROUPS: Record<string, { label: string; symptoms: string[] }> = {
  gut: { label: 'Magen und Darm', symptoms: ['bloating', 'abdominal_pain', 'nausea', 'vomiting', 'diarrhea', 'constipation', 'heartburn', 'flatulence'] },
  skin: { label: 'Haut und Schleimhäute', symptoms: ['rash', 'itching', 'hives', 'swelling', 'mouth_sores'] },
  head: { label: 'Kopf und Energie', symptoms: ['headache', 'fatigue', 'brain_fog', 'dizziness'] },
  breathing: { label: 'Atemwege und Kreislauf', symptoms: ['shortness_of_breath', 'cough', 'runny_nose', 'palpitations'] },
};

export type EntryType =
  | 'meal' | 'wellbeing' | 'symptom' | 'stool' | 'medication' | 'sleep' | 'stress' | 'cycle' | 'activity' | 'note';

export const TYPES: Record<EntryType, { label: string; fields: Field[] }> = {
  meal: {
    label: 'Mahlzeit',
    fields: [
      { name: 'category', label: 'Art', kind: 'enum', values: { meal: 'Mahlzeit', snack: 'Snack', drink: 'Getränk' } },
      { name: 'text', label: 'Beschreibung', kind: 'text' },
      { name: 'portion', label: 'Portion', kind: 'enum', values: { small: 'klein', normal: 'normal', large: 'groß' } },
    ],
  },
  wellbeing: {
    label: 'Befinden',
    fields: [
      { name: 'score', label: 'Befinden', kind: 'int', min: 0, max: 10, help: '0 = sehr schlecht, 10 = sehr gut' },
      { name: 'symptom_free', label: 'Beschwerdefrei', kind: 'bool' },
    ],
  },
  symptom: {
    label: 'Symptom',
    fields: [
      { name: 'symptom', label: 'Art', kind: 'symptom', help: 'Schlüssel oder ID eines eigenen Symptoms' },
      { name: 'severity', label: 'Stärke', kind: 'int', min: 1, max: 10, help: '1 = kaum spürbar, 10 = unerträglich' },
      { name: 'ended_at', label: 'Ende', kind: 'instant', help: 'Beginn ist die Ereigniszeit' },
      { name: 'ongoing', label: 'Läuft noch', kind: 'bool', help: 'Beim Export noch nicht beendet. Leer = beendet oder Ende nicht erfasst' },
    ],
  },
  stool: {
    label: 'Stuhlgang',
    fields: [
      {
        name: 'bristol', label: 'Bristol-Typ', kind: 'int', min: 1, max: 7,
        steps: {
          1: 'einzelne harte Klümpchen', 2: 'wurstförmig, klumpig', 3: 'wurstförmig mit Rissen', 4: 'glatt und weich',
          5: 'weiche Klümpchen mit klaren Rändern', 6: 'breiig, ausgefranste Ränder', 7: 'flüssig, ohne feste Teile',
        },
      },
      { name: 'urgency', label: 'Drang', kind: 'int', min: 0, max: 3, steps: { 0: 'keiner', 1: 'leicht', 2: 'stark', 3: 'sehr stark' } },
      { name: 'pain', label: 'Schmerz', kind: 'int', min: 0, max: 10, help: '0 = kein Schmerz' },
      { name: 'findings', label: 'Auffälligkeiten', kind: 'multi', values: { blood: 'Blut', mucus: 'Schleim', undigested: 'Unverdautes', unusual_color: 'ungewöhnliche Farbe' } },
    ],
  },
  medication: {
    label: 'Medikament',
    fields: [
      { name: 'name', label: 'Name', kind: 'text' },
      { name: 'dose', label: 'Dosis', kind: 'number', min: 0 },
      { name: 'unit', label: 'Einheit', kind: 'text' },
    ],
  },
  sleep: {
    label: 'Schlaf',
    fields: [
      { name: 'duration_minutes', label: 'Dauer', kind: 'int', min: 0, max: 1440, duration: true },
      { name: 'quality', label: 'Qualität', kind: 'int', min: 1, max: 5, help: '1 = sehr schlecht, 5 = sehr gut' },
    ],
  },
  stress: {
    label: 'Stress',
    fields: [{ name: 'level', label: 'Stufe', kind: 'int', min: 1, max: 5, help: '1 = kaum, 5 = sehr stark' }],
  },
  cycle: {
    label: 'Zyklus',
    fields: [
      { name: 'flow', label: 'Blutungsstärke', kind: 'enum', values: { none: 'keine', spotting: 'Schmierblutung', light: 'leicht', medium: 'mittel', heavy: 'stark' } },
      { name: 'cycle_start', label: 'Zyklusbeginn', kind: 'bool' },
    ],
  },
  activity: {
    label: 'Sport / Umwelt',
    fields: [
      { name: 'category', label: 'Bereich', kind: 'enum', values: { sport: 'Sport', environment: 'Umwelt' } },
      { name: 'kind', label: 'Art', kind: 'text' },
      { name: 'duration_minutes', label: 'Dauer', kind: 'int', min: 0, max: 1440, duration: true },
      { name: 'intensity', label: 'Intensität', kind: 'int', min: 1, max: 5, help: '1 = sehr leicht, 5 = sehr stark' },
    ],
  },
  note: { label: 'Notiz', fields: [] },
};

export const ENTRY_TYPES = Object.keys(TYPES) as EntryType[];
export const fieldsOf = (type: EntryType): Field[] => TYPES[type].fields;
