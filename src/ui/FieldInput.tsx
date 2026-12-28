import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import type { CustomSymptom, Entry, Value } from '../domain/model.ts';
import { SYMPTOM_GROUPS, type Field } from '../domain/schema.ts';
import { symptomName } from '../domain/summary.ts';
import { localTime } from '../domain/time.ts';
import type { Texts } from '../i18n/index.ts';
import { Button, Chip, Chips, WallPicker, colors } from './parts.tsx';

type Props = {
  field: Field; entry: Entry; t: Texts; custom: CustomSymptom[]; now: () => Date;
  onChange: (value: Value) => void; onAddSymptom: (name: string) => string;
};

/** Eingabe zu einem Feld der Felddefinition. Nochmaliges Antippen leert die Auswahl wieder. */
export function FieldInput(props: Props) {
  const { field, entry, t, onChange, now } = props;
  const key = `${entry.type}.${field.name}`;
  const value = entry.data[field.name]!;
  const label = t.labels.fields[key]!;
  const toggle = (v: Value) => onChange(value === v ? null : v);
  const named = (v: string | number) => t.labels.values[`${key}.${v}`];

  const input = () => {
    switch (field.kind) {
      case 'text':
        return (
          <TextInput
            style={styles.text} accessibilityLabel={label} value={typeof value === 'string' ? value : ''} multiline
            autoFocus={key === 'meal.text' && value === null} onChangeText={(v) => onChange(v === '' ? null : v)}
          />
        );
      case 'bool':
        return (
          <Chips>
            <Chip label={t.yes} selected={value === true} onPress={() => toggle(true)} />
            <Chip label={t.no} selected={value === false} onPress={() => toggle(false)} />
          </Chips>
        );
      case 'enum':
        return <Chips>{Object.keys(field.values).map((v) => <Chip key={v} label={named(v)!} selected={value === v} onPress={() => toggle(v)} />)}</Chips>;
      case 'multi': {
        const chosen = Array.isArray(value) ? value : [];
        const flip = (v: string) => {
          const next = chosen.includes(v) ? chosen.filter((x) => x !== v) : [...chosen, v];
          onChange(next.length ? next : null);
        };
        return (
          <Chips>
            <Chip label={t.none} selected={Array.isArray(value) && !value.length} onPress={() => onChange(Array.isArray(value) && !value.length ? null : [])} />
            {Object.keys(field.values).map((v) => <Chip key={v} label={named(v)!} selected={chosen.includes(v)} onPress={() => flip(v)} />)}
          </Chips>
        );
      }
      case 'symptom':
        return <SymptomInput {...props} />;
      case 'instant': {
        const offset = entry.utcOffsetMinutes;
        const today = localTime(now().toISOString(), offset);
        if (typeof value !== 'string') return <Chips><Chip label={t.endNow} selected={false} onPress={() => onChange(now().toISOString())} /></Chips>;
        return (
          <View style={styles.row}>
            <WallPicker wall={localTime(value, offset)} locale={t.locale} today={today} onPick={(w) => onChange(new Date(w.getTime() - offset * 60_000).toISOString())} />
            <Button label={t.clear} onPress={() => onChange(null)} />
          </View>
        );
      }
      default: {
        const { min, max } = field;
        if (field.kind === 'number' || max === undefined || max > 10) return <NumberInput label={label} value={value as number | null} onChange={onChange} />;
        return (
          <Chips>
            {Array.from({ length: max - min + 1 }, (_, i) => min + i).map((n) => (
              <Chip key={n} label={named(n) ? `${n}  ${named(n)}` : String(n)} wide={key === 'stool.bristol'} selected={value === n} onPress={() => toggle(n)} />
            ))}
          </Chips>
        );
      }
    }
  };

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      {t.labels.helps[key] ? <Text style={styles.help}>{t.labels.helps[key]}</Text> : null}
      {input()}
    </View>
  );
}

/** Bei diesen Symptomen steht der Hinweis auf den Notruf im Formular. */
const EMERGENCY = new Set(['shortness_of_breath', 'swelling']);

function SymptomInput({ entry, field, t, custom, onChange, onAddSymptom }: Props) {
  const [name, setName] = useState('');
  const value = entry.data[field.name];
  const add = () => {
    onChange(onAddSymptom(name.trim()));
    setName('');
  };
  // Nach der Wahl bleibt nur das gewählte Symptom stehen; Antippen öffnet die Liste wieder.
  if (typeof value === 'string') {
    return (
      <View style={styles.group}>
        <Chips><Chip label={symptomName(value, t, custom)} selected onPress={() => onChange(null)} /></Chips>
        {EMERGENCY.has(value) ? <Text style={styles.emergency} accessibilityRole="alert">{t.emergency}</Text> : null}
      </View>
    );
  }
  return (
    <View style={styles.groups}>
      {Object.entries(SYMPTOM_GROUPS).map(([group, { symptoms }]) => (
        <View key={group} style={styles.group}>
          <Text style={styles.help}>{t.labels.groups[group]}</Text>
          <Chips>{symptoms.map((s) => <Chip key={s} label={t.labels.symptoms[s]!} selected={false} onPress={() => onChange(s)} />)}</Chips>
        </View>
      ))}
      <View style={styles.group}>
        <Text style={styles.help}>{t.ownSymptoms}</Text>
        <Chips>{custom.map((s) => <Chip key={s.id} label={s.name} selected={false} onPress={() => onChange(s.id)} />)}</Chips>
        <View style={styles.row}>
          <TextInput style={[styles.text, styles.grow]} placeholder={t.newSymptom} placeholderTextColor={colors.muted} value={name} onChangeText={setName} />
          <Button label={t.add} disabled={!name.trim()} onPress={add} />
        </View>
      </View>
    </View>
  );
}

function NumberInput({ label, value, onChange }: { label: string; value: number | null; onChange: (v: Value) => void }) {
  const [text, setText] = useState(value === null ? '' : String(value));
  const change = (next: string) => {
    if (!/^\d*[.,]?\d*$/.test(next)) return;
    setText(next);
    onChange(/\d/.test(next) ? Number(next.replace(',', '.')) : null);
  };
  return <TextInput style={styles.text} accessibilityLabel={label} keyboardType="decimal-pad" value={text} onChangeText={change} />;
}

export const styles = StyleSheet.create({
  field: { gap: 8 },
  label: { fontSize: 17, fontWeight: '700', color: colors.text },
  help: { fontSize: 15, color: colors.muted },
  text: {
    minHeight: 48, borderWidth: 1, borderColor: colors.line, borderRadius: 12, backgroundColor: colors.card,
    paddingHorizontal: 14, paddingVertical: 10, fontSize: 17, color: colors.text,
  },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  grow: { flexGrow: 1, flexBasis: 180 },
  emergency: { fontSize: 16, lineHeight: 23, fontWeight: '600', color: colors.danger },
  groups: { gap: 16 },
  group: { gap: 8 },
});
