import { ScrollView, StyleSheet, View } from 'react-native';
import type { Entry, Product } from '../domain/model.ts';
import { withIngredients, withProduct, withoutProduct } from '../domain/products.ts';
import type { Template } from '../domain/templates.ts';
import type { Texts } from '../i18n/index.ts';
import { styles as field } from './FieldInput.tsx';
import { colors } from './colors.ts';
import { Button, Chip, Chips } from './parts.tsx';
import { Text, TextInput } from './text.tsx';

type Change = (change: (entry: Entry) => Entry) => void;

export function TemplateInput({ templates, t, onPick }: { templates: Template[]; t: Texts; onPick: (template: Template) => void }) {
  return (
    <View style={field.field}>
      <Text style={field.label}>{t.templates}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.templates}>
        {templates.map((x) => (
          <Chip key={x.entry.id} label={x.label.length > 32 ? `${x.label.slice(0, 31)}…` : x.label} selected={false} onPress={() => onPick(x)} />
        ))}
      </ScrollView>
    </View>
  );
}

type IngredientProps = { entry: Entry; known: string[]; typed: string; t: Texts; onTyped: (text: string) => void; onChange: Change };

export function IngredientInput({ entry, known, typed, t, onTyped, onChange }: IngredientProps) {
  const own = entry.ingredients.filter((i) => i.productId === null);
  const chosen = new Set(own.map((i) => i.name.toLowerCase()));
  const search = typed.split(',').at(-1)!.trim().toLowerCase();
  const suggestions = known.filter((n) => !chosen.has(n.toLowerCase()) && n.toLowerCase().includes(search)).slice(0, 10);
  const add = (text: string) => {
    onChange((e) => withIngredients(e, text));
    onTyped('');
  };
  return (
    <View style={field.field}>
      <Text style={field.label}>{t.ingredients}</Text>
      {own.length ? (
        <Chips>
          {own.map((i) => (
            <Chip key={i.name} label={`${i.name}  ×`} selected onPress={() => onChange((e) => ({ ...e, ingredients: e.ingredients.filter((x) => x.productId !== null || x.name !== i.name) }))} />
          ))}
        </Chips>
      ) : null}
      <View style={field.row}>
        <TextInput
          style={[field.text, field.grow]} placeholder={t.addIngredient} placeholderTextColor={colors.muted} accessibilityLabel={t.addIngredient}
          value={typed} onChangeText={onTyped} submitBehavior="submit" returnKeyType="done" onSubmitEditing={() => add(typed)}
        />
        <Button label={t.add} disabled={!typed.trim()} onPress={() => add(typed)} />
      </View>
      {suggestions.length ? (
        <Chips>
          {suggestions.map((n) => {
            const before = typed.includes(',') ? typed.slice(0, typed.lastIndexOf(',') + 1) : '';
            return <Chip key={n} label={`+ ${n}`} selected={false} onPress={() => add(before + n)} />;
          })}
        </Chips>
      ) : null}
    </View>
  );
}

export function ProductInput({ entry, t, onChange }: { entry: Entry; t: Texts; onChange: Change }) {
  return (
    <View style={field.field}>
      <Text style={field.label}>{t.products}</Text>
      {entry.products.map((p) => <ProductCard key={p.id} product={p} entry={entry} t={t} onChange={onChange} />)}
    </View>
  );
}

function ProductCard({ product: p, entry, t, onChange }: { product: Product; entry: Entry; t: Texts; onChange: Change }) {
  // Selbst ergänzen lässt sich, was die Datenbank nicht geliefert hat.
  const fromDatabase = p.status === 'found' && entry.ingredients.some((i) => i.productId === p.id && i.source === 'product');
  const own = p.status === 'unknown' || (p.status === 'found' && !fromDatabase);
  const edit = (part: Partial<Product>) => onChange((e) => withProduct(e, { ...p, ...part }, 'manual'));
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <View style={styles.names}>
          <Text style={styles.name}>{p.name ?? `Barcode ${p.barcode}`}</Text>
          {p.brand ? <Text style={field.help}>{p.brand}</Text> : null}
        </View>
        <Button danger label={t.remove} onPress={() => onChange((e) => withoutProduct(e, p.id))} />
      </View>
      {p.status === 'pending' ? <Text style={field.help}>{t.productPending}</Text> : null}
      {fromDatabase ? <Text style={field.help}>{p.ingredientsText}</Text> : null}
      {own ? <Text style={field.help}>{p.status === 'unknown' ? t.productUnknown : t.productNoIngredients}</Text> : null}
      {p.status === 'unknown' ? (
        <TextInput
          style={field.text} placeholder={t.productName} placeholderTextColor={colors.muted} accessibilityLabel={t.productName}
          value={p.name ?? ''} onChangeText={(v) => edit({ name: v || null })}
        />
      ) : null}
      {own ? (
        <TextInput
          style={field.text} multiline placeholder={t.productIngredients} placeholderTextColor={colors.muted} accessibilityLabel={t.productIngredients}
          value={p.ingredientsText ?? ''} onChangeText={(v) => edit({ ingredientsText: v || null })}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  templates: { gap: 8 },
  card: { gap: 8, padding: 14, borderRadius: 24, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card },
  head: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  names: { flex: 1, gap: 2 },
  name: { fontSize: 17, fontWeight: '800', color: colors.text },
});
