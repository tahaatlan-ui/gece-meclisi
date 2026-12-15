import { StyleSheet, Text, TextInput, View } from 'react-native';
import { useI18n } from '../i18n';
import { useTheme } from './theme';
import { NOTE_LIMIT } from '../game/notes';

interface Props {
  value: string;
  onChange: (text: string) => void;
  alive: boolean;
}

export function Notebook({ value, onChange, alive }: Props) {
  const { t } = useI18n();
  const c = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]}>
      <Text style={[styles.title, { color: c.text }]}>{t.note.title}</Text>
      <Text style={{ color: c.muted }}>{t.note.hint}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        editable={alive}
        multiline
        maxLength={NOTE_LIMIT}
        placeholder={t.note.placeholder}
        placeholderTextColor={c.muted}
        style={[styles.input, { color: c.text, borderColor: c.border }]}
      />
      <Text style={{ color: c.muted, textAlign: 'right' }}>{value.length}/{NOTE_LIMIT}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, padding: 14, gap: 6 },
  title: { fontWeight: '700', fontSize: 16 },
  input: { borderWidth: 1, borderRadius: 8, padding: 10, minHeight: 100, textAlignVertical: 'top' },
});
