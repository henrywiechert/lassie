import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, BackHandler, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Driver } from '../db/driver.ts';
import { ArchiveError } from '../export/archive.ts';
import { ZipError } from '../export/zip.ts';
import type { Texts } from '../i18n/index.ts';
import { importArchive, saveExport, shareExport, type ExportResult } from '../media/transfer.ts';
import { Button, IconButton, colors } from './parts.tsx';

/** Kurz warten, damit die Fortschrittsanzeige sichtbar wird, bevor die Arbeit beginnt. */
const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 60));

export function SettingsScreen({ db, t, onClose }: { db: Driver; t: Texts; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!busy) onClose();
      return true;
    });
    return () => listener.remove();
  });

  const run = async (work: () => Promise<string | null>, failure: string) => {
    setBusy(true);
    try {
      await settle();
      const message = await work();
      if (message) Alert.alert(message);
    } catch (error) {
      console.error(error);
      const reason = error instanceof ArchiveError ? error.reason : error instanceof ZipError ? 'notLassie' : null;
      Alert.alert(failure, reason ? t.importProblems[reason] : undefined);
    } finally {
      setBusy(false);
    }
  };
  const exported = (result: ExportResult, done: string | null) =>
    result?.missingPhotos ? t.missingPhotos.replace('{count}', String(result.missingPhotos)) : result && done;

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <IconButton icon="‹" spoken={t.back} disabled={busy} onPress={onClose} />
        <Text style={styles.title} accessibilityRole="header">{t.settings}</Text>
        {busy ? <ActivityIndicator color={colors.accent} style={styles.busy} /> : null}
      </View>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}>
        <Section title={t.export} help={t.exportHelp}>
          <Text style={styles.warning}>{t.exportWarning}</Text>
          <Button kind="primary" label={t.exportSave} disabled={busy} onPress={() => run(async () => exported(await saveExport(db), t.exportSaved), t.exportError)} />
          <Button outlined label={t.exportShare} disabled={busy} onPress={() => run(async () => exported(await shareExport(db), null), t.exportError)} />
        </Section>
        <Section title={t.import} help={t.importHelp}>
          <Button
            outlined label={t.importPick} disabled={busy}
            onPress={() => run(async () => {
              const r = await importArchive(db);
              return r && t.importDone.replace('{added}', String(r.added)).replace('{updated}', String(r.updated)).replace('{unchanged}', String(r.unchanged));
            }, t.importError)}
          />
        </Section>
      </ScrollView>
    </View>
  );
}

const Section = ({ title, help, children }: { title: string; help: string; children: ReactNode }) => (
  <View style={styles.section}>
    <Text style={styles.sectionTitle} accessibilityRole="header">{title}</Text>
    <Text style={styles.help}>{help}</Text>
    {children}
  </View>
);

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4 },
  title: { flex: 1, fontSize: 24, fontWeight: '700', color: colors.text },
  busy: { paddingHorizontal: 16 },
  content: { padding: 16, gap: 32 },
  section: { gap: 12 },
  sectionTitle: { fontSize: 19, fontWeight: '700', color: colors.text },
  help: { fontSize: 16, lineHeight: 23, color: colors.muted },
  warning: { fontSize: 16, lineHeight: 23, fontWeight: '600', color: colors.text },
});
