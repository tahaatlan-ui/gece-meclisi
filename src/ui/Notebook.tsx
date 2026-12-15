import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { useI18n } from '../i18n';
import { NOTE_LIMIT, PERSON_NOTE_LIMIT, type Notes } from '../game/notes';
import { Button, Row } from './components';
import { useTheme } from './theme';

interface Props {
  value: Notes;
  /** Hakkında not alınabilecek diğer oyuncular. */
  people: { id: string; name: string }[];
  onChange: (about: string, text: string) => void;
  alive: boolean;
}

export function Notebook({ value, people, onChange, alive }: Props) {
  const { t } = useI18n();
  const c = useTheme();
  const [about, setAbout] = useState('');
  const person = people.find((p) => p.id === about);
  const limit = about ? PERSON_NOTE_LIMIT : NOTE_LIMIT;
  const text = value[about] ?? '';
  const mark = (id: string) => (value[id]?.trim() ? ' ✎' : '');
  return (
    <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]}>
      <Text style={[styles.title, { color: c.text }]}>{t.note.title}</Text>
      <Text style={{ color: c.muted }}>{t.note.hint}</Text>
      <Row>
        <Button small label={t.note.general + mark('')} selected={about === ''} onPress={() => setAbout('')} />
        {people.map((p) => (
          <Button key={p.id} small label={p.name + mark(p.id)} selected={about === p.id} onPress={() => setAbout(p.id)} />
        ))}
      </Row>
      <TextInput
        key={about}
        value={text}
        onChangeText={(next: string) => onChange(about, next)}
        editable={alive}
        multiline
        maxLength={limit}
        placeholder={person ? t.note.about.replace('{name}', person.name) : t.note.placeholder}
        placeholderTextColor={c.muted}
        style={[styles.input, { color: c.text, borderColor: c.border }]}
      />
      <Text style={{ color: c.muted, textAlign: 'right' }}>{text.length}/{limit}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, padding: 14, gap: 6 },
  title: { fontWeight: '700', fontSize: 16 },
  input: { borderWidth: 1, borderRadius: 8, padding: 10, minHeight: 80, textAlignVertical: 'top' },
});
