import { useEffect, useState } from 'react';
import { Alert, AppState, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { CustomSymptom, Entry } from '../domain/model.ts';
import { currentSeverity, quickEnds } from '../domain/ongoing.ts';
import { spanText, symptomName } from '../domain/summary.ts';
import type { Texts } from '../i18n/index.ts';
import { Button, Chip, Chips, colors, sinceText } from './parts.tsx';

type Props = {
  entries: Entry[]; today: string; custom: CustomSymptom[]; t: Texts;
  onOpen: (entry: Entry) => void; onSeverity: (entry: Entry, severity: number) => void;
  onEnd: (entry: Entry, endedAt: string) => void; onEndOther: (entry: Entry) => void; onDelete: (entry: Entry) => void;
};

/** Laufende Symptome, an jedem Tag oben sichtbar: eine Zeile pro Symptom, die Stärke und „Beenden“ klappen je eine Auswahl auf. */
export function OngoingList({ entries, today, custom, t, onOpen, onSeverity, onEnd, onEndOther, onDelete }: Props) {
  const [now, setNow] = useState(() => new Date());
  const [open, setOpen] = useState<{ id: string; panel: 'severity' | 'end' } | null>(null);
  const isOpen = (entry: Entry, panel: 'severity' | 'end') => open?.id === entry.id && open.panel === panel;
  const toggle = (entry: Entry, panel: 'severity' | 'end') => {
    setNow(new Date());
    setOpen(isOpen(entry, panel) ? null : { id: entry.id, panel });
  };

  // Die bisherige Dauer läuft mit.
  useEffect(() => {
    const tick = () => setNow(new Date());
    const listener = AppState.addEventListener('change', (state) => state === 'active' && tick());
    const timer = setInterval(tick, 60_000);
    return () => {
      listener.remove();
      clearInterval(timer);
    };
  }, []);

  const askDelete = (entry: Entry) => Alert.alert(t.deleteQuestion, symptomName(String(entry.data.symptom), t, custom), [
    { text: t.cancel, style: 'cancel' }, { text: t.delete, style: 'destructive', onPress: () => onDelete(entry) },
  ]);

  if (!entries.length) return null;
  return (
    <ScrollView style={styles.list} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {entries.map((entry) => (
        <View key={entry.id} style={styles.entry}>
          <View style={styles.row}>
            <Pressable accessibilityRole="button" style={({ pressed }) => [styles.body, pressed && { opacity: 0.6 }]} onPress={() => onOpen(entry)}>
              <Text style={styles.name} numberOfLines={1}>
                {symptomName(String(entry.data.symptom), t, custom)}
              </Text>
              <Text style={styles.since} numberOfLines={1}>{`${sinceText(entry, today, t)} · ${spanText(entry.occurredAt, now.toISOString(), t)}`}</Text>
            </Pressable>
            <Chip
              label={currentSeverity(entry) === null ? t.labels.fields['symptom.severity']! : `${currentSeverity(entry)}/10`}
              spoken={`${t.labels.fields['symptom.severity']} ${currentSeverity(entry) ?? ''}`.trim()}
              selected={isOpen(entry, 'severity')} onPress={() => toggle(entry, 'severity')}
            />
            <Button label={isOpen(entry, 'end') ? t.cancel : t.end} onPress={() => toggle(entry, 'end')} />
          </View>
          {isOpen(entry, 'severity') ? (
            <View style={styles.panel}>
              <Text style={styles.since}>{t.severityNow}</Text>
              <Chips>
                {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                  <Chip
                    key={n} label={String(n)} selected={false}
                    onPress={() => {
                      onSeverity(entry, n);
                      setOpen(null);
                    }}
                  />
                ))}
              </Chips>
            </View>
          ) : null}
          {isOpen(entry, 'end') ? (
            <View style={styles.panel}>
              <Text style={styles.since}>{t.endHelp}</Text>
              <Chips>
                <Chip label={t.endShort} selected={false} onPress={() => onEnd(entry, new Date().toISOString())} />
                {quickEnds(entry, now).map(({ hours, endedAt }) => (
                  <Chip key={hours} label={`${hours} h`} selected={false} disabled={!endedAt} onPress={() => endedAt && onEnd(entry, endedAt)} />
                ))}
                <Chip label={t.endOther} selected={false} onPress={() => onEndOther(entry)} />
                <Button label={t.delete} kind="danger" onPress={() => askDelete(entry)} />
              </Chips>
            </View>
          ) : null}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  // Bei vielen laufenden Symptomen scrollt die Liste, statt den Tag zu verdrängen.
  list: { flexGrow: 0, flexShrink: 0, maxHeight: 250 },
  content: { paddingHorizontal: 16, paddingBottom: 8, gap: 6 },
  entry: { borderRadius: 12, borderWidth: 1.5, borderColor: colors.accent, backgroundColor: colors.soft },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 },
  body: { flex: 1, minHeight: 48, justifyContent: 'center', paddingLeft: 14 },
  name: { fontSize: 16, fontWeight: '700', color: colors.text },
  since: { fontSize: 14, color: colors.muted },
  panel: { gap: 8, paddingHorizontal: 14, paddingBottom: 12 },
});
