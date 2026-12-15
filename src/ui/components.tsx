import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { play } from '../audio/sounds';
import { useTheme } from './theme';

export function Screen({ children }: { children: ReactNode }) {
  const c = useTheme();
  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
}

export function Title({ children }: { children: ReactNode }) {
  const c = useTheme();
  return <Text style={[styles.title, { color: c.accent }]}>{children}</Text>;
}

export function Label({ children, muted, bold }: { children: ReactNode; muted?: boolean; bold?: boolean }) {
  const c = useTheme();
  return <Text style={[{ color: muted ? c.muted : c.text }, bold && styles.bold]}>{children}</Text>;
}

export function Card({ children }: { children: ReactNode }) {
  const c = useTheme();
  return <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]}>{children}</View>;
}

interface ButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  selected?: boolean;
  small?: boolean;
  /** Satırdaki boşluğu eşit paylaşır. */
  grow?: boolean;
}

export function Button({ label, onPress, disabled, selected, small, grow }: ButtonProps) {
  const c = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => { play('tap'); onPress(); }}
      disabled={disabled}
      style={[
        small ? styles.small : styles.button,
        grow && styles.grow,
        { backgroundColor: c.card, borderColor: selected ? c.accent : c.border, opacity: disabled ? 0.4 : 1 },
      ]}
    >
      <Text style={[styles.label, { color: c.text }, !small && styles.bold]}>{label}</Text>
    </Pressable>
  );
}

export function Field(props: TextInputProps) {
  const c = useTheme();
  return (
    <TextInput
      placeholderTextColor={c.muted}
      autoCorrect={false}
      // Yatayda Android klavyesi ekranı tamamen kaplamasın.
      disableFullscreenUI
      {...props}
      style={[styles.field, { color: c.text, borderColor: c.border, backgroundColor: c.card }]}
    />
  );
}

export function Row({ children }: { children: ReactNode }) {
  return <View style={styles.row}>{children}</View>;
}

const styles = StyleSheet.create({
  page: { width: '100%', maxWidth: 600, alignSelf: 'center', padding: 20, paddingTop: 24, paddingBottom: 48, gap: 12 },
  title: { fontSize: 32, fontWeight: '800' },
  bold: { fontWeight: '700', fontSize: 16 },
  card: { borderWidth: 1, borderRadius: 12, padding: 14, gap: 8 },
  button: { borderWidth: 2, borderRadius: 12, padding: 16, alignItems: 'center' },
  small: { borderWidth: 2, borderRadius: 8, paddingHorizontal: 14, paddingVertical: 8 },
  field: { borderWidth: 1, borderRadius: 10, padding: 12, fontSize: 16 },
  grow: { flex: 1, paddingHorizontal: 8, paddingVertical: 12, justifyContent: 'center' },
  label: { textAlign: 'center' },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
});
