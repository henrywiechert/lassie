import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { CustomSymptom, Entry, Value } from '../domain/model.ts';
import { endAfter, isOngoing, quickEnds, withEnd, withOngoing } from '../domain/ongoing.ts';
import { SYMPTOM_GROUPS, type Field } from '../domain/schema.ts';
import { symptomName } from '../domain/summary.ts';
import { localTime } from '../domain/time.ts';
import type { Texts } from '../i18n/index.ts';
import { colors } from './colors.ts';
import { Button, Chip, Chips, Scale, WallPicker } from './parts.tsx';
import { Text, TextInput } from './text.tsx';

type Props = {
  field: Field; entry: Entry; t: Texts; custom: CustomSymptom[]; now: () => Date;
  onChange: (value: Value) => void; onEntry: (entry: Entry) => void; onAddSymptom: (name: string) => string;
  label?: string; // statt der Beschriftung aus der Felddefinition
};

/** Eingabe zu einem Feld der Felddefinition. Nochmaliges Antippen leert die Auswahl wieder. */
export function FieldInput(props: Props) {
  const { field, entry, t, onChange } = props;
  if (field.name === 'ongoing') return null; // steht als Auswahl beim Ende
  const key = `${entry.type}.${field.name}`;
  const value = entry.data[field.name]!;
  const label = props.label ?? t.labels.fields[key]!;
  const toggle = (v: Value) => onChange(value === v ? null : v);
  const named = (v: string | number) => t.labels.values[`${key}.${v}`];

  const input = () => {
    switch (field.kind) {
      case 'text':
        return (
          <>
            <TextInput
              style={styles.text} accessibilityLabel={label} value={typeof value === 'string' ? value : ''} multiline
              placeholder={key === 'activity.kind' ? t.kindExample : undefined} placeholderTextColor={colors.muted}
              autoFocus={key === 'meal.text' && value === null} onChangeText={(v) => onChange(v === '' ? null : v)}
            />
            {key === 'medication.unit' ? <Chips>{t.units.map((u) => <Chip key={u} label={u} selected={value === u} onPress={() => toggle(u)} />)}</Chips> : null}
          </>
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
      case 'instant':
        return <EndInput {...props} />;
      default: {
        const { min, max } = field;
        if (field.kind === 'int' && field.duration) return <DurationInput label={label} value={value as number | null} t={t} onChange={onChange} />;
        if (field.kind === 'number' || max === undefined || max > 10) return <NumberInput label={label} decimal={t.decimal} value={value as number | null} onChange={onChange} />;
        if (named(min) === undefined) return <Scale min={min} max={max} value={value as number | null} spoken={label} onPick={toggle} />;
        return (
          <Chips>
            {Array.from({ length: max - min + 1 }, (_, i) => min + i).map((n) => (
              <Chip key={n} label={`${n}  ${named(n)}`} wide={key === 'stool.bristol'} selected={value === n} onPress={() => toggle(n)} />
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

/** Ende eines Symptoms: läuft noch, jetzt, nach einer Dauer ab Beginn oder zu einer Uhrzeit. Ohne Angabe bleibt es ein einzelnes Ereignis. */
function EndInput({ field, entry, t, now, onEntry }: Props) {
  const [picked, setPicked] = useState(0); // die Dauer neu anzeigen, wenn sich das Ende anders als durch Tippen ändert
  const value = entry.data[field.name];
  const offset = entry.utcOffsetMinutes;
  if (typeof value !== 'string') {
    const quick = quickEnds(entry, now());
    return (
      <Chips>
        <Chip label={t.labels.fields['symptom.ongoing']!} selected={isOngoing(entry)} onPress={() => onEntry(withOngoing(entry, !isOngoing(entry)))} />
        <Chip label={t.endNow} selected={false} onPress={() => onEntry(withEnd(entry, now().toISOString()))} />
        {quick.some((q) => q.endedAt) ? quick.map(({ hours, endedAt }) => (
          <Chip key={hours} label={`${hours} h`} selected={false} disabled={!endedAt} onPress={() => onEntry(withEnd(entry, endedAt))} />
        )) : null}
      </Chips>
    );
  }
  const minutes = Math.max(0, Math.round((Date.parse(value) - Date.parse(entry.occurredAt)) / 60_000));
  return (
    <View style={styles.group}>
      <View style={styles.row}>
        <WallPicker
          wall={localTime(value, offset)} t={t} today={localTime(now().toISOString(), offset)}
          onPick={(w) => {
            onEntry(withEnd(entry, new Date(w.getTime() - offset * 60_000).toISOString()));
            setPicked(picked + 1);
          }}
        />
        <Button label={t.clear} onPress={() => onEntry(withEnd(entry, null))} />
      </View>
      <Text style={styles.help}>{t.duration}</Text>
      <DurationInput
        key={`${entry.occurredAt} ${picked}`} label={t.duration} value={minutes} t={t}
        onChange={(m) => typeof m === 'number' && onEntry(withEnd(entry, endAfter(entry, m)))}
      />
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

function NumberInput({ label, decimal, value, onChange }: { label: string; decimal: string; value: number | null; onChange: (v: Value) => void }) {
  const [text, setText] = useState(value === null ? '' : String(value).replace('.', decimal));
  const change = (next: string) => {
    if (!/^\d*[.,]?\d*$/.test(next)) return;
    setText(next);
    onChange(/\d/.test(next) ? Number(next.replace(',', '.')) : null);
  };
  return <TextInput style={styles.text} accessibilityLabel={label} keyboardType="decimal-pad" value={text} onChangeText={change} />;
}

/** Stunden und Minuten; gespeichert werden Minuten. */
function DurationInput({ label, value, t, onChange }: { label: string; value: number | null; t: Texts; onChange: (v: Value) => void }) {
  const [parts, setParts] = useState(value === null ? ['', ''] : [String(Math.floor(value / 60)), String(value % 60)]);
  const change = (index: number, text: string) => {
    const next = parts.map((p, i) => (i === index ? text.replace(/\D/g, '') : p));
    setParts(next);
    onChange(next.every((p) => p === '') ? null : Number(next[0]) * 60 + Number(next[1]));
  };
  return (
    <View style={styles.row}>
      {[t.hours, t.minutes].map((unit, i) => (
        <View key={unit} style={styles.row}>
          <TextInput
            style={[styles.text, styles.short]} accessibilityLabel={`${label} ${unit}`} keyboardType="number-pad" maxLength={i ? 3 : 2}
            value={parts[i]} onChangeText={(text) => change(i, text)}
          />
          <Text style={styles.help}>{unit}</Text>
        </View>
      ))}
    </View>
  );
}

export const styles = StyleSheet.create({
  field: { gap: 8 },
  label: { fontSize: 17, fontWeight: '800', color: colors.text },
  help: { fontSize: 15, color: colors.muted },
  text: {
    minHeight: 48, borderRadius: 24, backgroundColor: colors.fill,
    paddingHorizontal: 18, paddingVertical: 10, fontSize: 17, color: colors.text,
  },
  short: { width: 76, textAlign: 'center' },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  grow: { flexGrow: 1, flexBasis: 180 },
  emergency: { fontSize: 16, lineHeight: 23, fontWeight: '800', color: colors.danger },
  groups: { gap: 16 },
  group: { gap: 8 },
});
