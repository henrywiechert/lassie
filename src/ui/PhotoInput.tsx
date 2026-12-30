import { useState } from 'react';
import { ActivityIndicator, Image, Modal, Pressable, StyleSheet, View } from 'react-native';
import type { Texts } from '../i18n/index.ts';
import { photoUri, type PhotoSource } from '../media/photos.ts';
import { styles as field } from './FieldInput.tsx';
import { colors } from './colors.ts';
import { Button } from './parts.tsx';
import { Text } from './text.tsx';

type Props = { ids: string[]; busy: boolean; t: Texts; onAdd: (source: PhotoSource) => void; onRemove: (id: string) => void; onScan?: () => void };

export function PhotoInput({ ids, busy, t, onAdd, onRemove, onScan }: Props) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <View style={field.field}>
      <Text style={field.label}>{onScan ? t.photosAndBarcode : t.photos}</Text>
      <View style={field.row}>
        {ids.map((id) => (
          <Pressable key={id} accessibilityRole="imagebutton" accessibilityLabel={t.showPhoto} onPress={() => setOpen(id)}>
            <Image source={{ uri: photoUri(id) }} style={styles.thumb} />
          </Pressable>
        ))}
        {busy ? <ActivityIndicator color={colors.accent} size="large" /> : null}
        <Button kind="soft" icon="camera" label={t.camera} disabled={busy} onPress={() => onAdd('camera')} />
        <Button kind="soft" icon="gallery" label={t.gallery} disabled={busy} onPress={() => onAdd('gallery')} />
        {onScan ? <Button kind="soft" icon="barcode" label="Barcode" disabled={busy} onPress={onScan} /> : null}
      </View>
      <Modal visible={open !== null} animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={() => setOpen(null)}>
        <View style={styles.viewer}>
          {open ? <Image source={{ uri: photoUri(open) }} style={styles.full} resizeMode="contain" /> : null}
          <View style={styles.bar}>
            <Button kind="soft" label={t.back} onPress={() => setOpen(null)} />
            <Button
              kind="soft" danger label={t.removePhoto}
              onPress={() => {
                if (open) onRemove(open);
                setOpen(null);
              }}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  thumb: { width: 84, height: 84, borderRadius: 20, backgroundColor: colors.line },
  viewer: { flex: 1, backgroundColor: '#000' },
  full: { flex: 1 },
  bar: { flexDirection: 'row', justifyContent: 'space-between', padding: 16, paddingBottom: 48 },
});
