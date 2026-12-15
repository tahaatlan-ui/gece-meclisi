// Ekranın köşesinde duran not kâğıdı; dokununca büyüyüp üzerine yazılır.
import { useEffect } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { play } from '../audio/sounds';
import { useI18n } from '../i18n';
import { NOTE_LIMIT } from '../game/notes';
import { Press } from './components';
import { SERIF } from './theme';

// Kâğıt her temada aynı kâğıttır.
const PAPER = '#f6e8bf', EDGE = '#c9a45e', INK = '#3a2816', FADED = '#8a7350', RULE = '#dcc690';

export function NoteTab({ written, onPress }: { written: boolean; onPress: () => void }) {
  const { t } = useI18n();
  return (
    <Press label={t.note.title} onPress={onPress} style={styles.sheet}>
      <View style={styles.tape} />
      {[0, 1, 2].map((i) => <View key={i} style={[styles.scribble, { width: written ? 34 - i * 6 : 34, opacity: written ? 0.7 : 0.3 }]} />)}
      <Text style={styles.tabText}>✎ {t.game.noteShort}</Text>
    </Press>
  );
}

interface Props {
  value: string;
  /** Kurucu telefon bu metni aldı. */
  saved: boolean;
  onChange: (text: string) => void;
  alive: boolean;
  /** Oyunun kaçıncı günü (0: henüz yok); en fazla 7. güne kadar satır başı açılır. */
  day: number;
  /** Asılanların köye açılan notları. */
  others: { name: string; text: string }[];
  onClose: () => void;
}

export function NotePaper({ value, saved, onChange, alive, day, others, onClose }: Props) {
  const { t } = useI18n();
  // Kâğıt açılınca o günün satırı hazır olur: "Gün 3: " ve imleç hemen sonunda.
  useEffect(() => {
    if (!alive || day < 1 || day > 7) return;
    const head = t.note.day.replace('{n}', String(day));
    if (value.split('\n').some((line) => line.startsWith(head))) return;
    onChange(`${value}${value && !value.endsWith('\n') ? '\n' : ''}${head}`);
  }, []);
  return (
    <KeyboardAvoidingView style={styles.shade} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
      {/* Klavye altta açılır; kâğıt üstte durur. */}
      <View style={styles.page}>
        <View style={styles.tape} />
        <View style={styles.head}>
          <Text style={styles.title}>{t.note.title}</Text>
          <Text style={styles.count}>{saved ? '✓ ' : ''}{value.length}/{NOTE_LIMIT}</Text>
          <Pressable accessibilityRole="button" hitSlop={12} onPress={() => { play('tap'); onClose(); }}>
            <Text style={styles.close}>✕</Text>
          </Pressable>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled">
          <View>
            {Array.from({ length: 6 }, (_, i) => <View key={i} style={[styles.rule, { top: 25 + i * 24 }]} />)}
            <TextInput value={value} onChangeText={onChange} editable={alive} multiline disableFullscreenUI
              maxLength={NOTE_LIMIT} placeholder={t.note.placeholder} placeholderTextColor={FADED} style={styles.input} />
          </View>
          <Text style={styles.hint}>{t.note.hint}</Text>
          {others.length > 0 && <Text style={styles.sub}>{t.game.notes}</Text>}
          {others.map((n) => <Text key={n.name} style={styles.other}>{n.name}: {n.text}</Text>)}
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  sheet: { transform: [{ rotate: '-5deg' }], width: 66, height: 70, backgroundColor: PAPER, borderColor: EDGE, borderWidth: 1, borderRadius: 4, borderBottomRightRadius: 16, alignItems: 'center', justifyContent: 'center', gap: 5, elevation: 5 },
  tape: { position: 'absolute', top: -6, alignSelf: 'center', width: 30, height: 12, backgroundColor: 'rgba(230,200,140,0.75)' },
  scribble: { height: 2, borderRadius: 1, backgroundColor: INK },
  tabText: { color: INK, fontSize: 12, fontWeight: '800', fontFamily: SERIF },
  shade: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', paddingTop: 16 },
  page: { width: '56%', minWidth: 320, maxHeight: '92%', backgroundColor: PAPER, borderColor: EDGE, borderWidth: 1.5, borderRadius: 6, borderBottomRightRadius: 28, paddingHorizontal: 20, paddingVertical: 12, transform: [{ rotate: '-0.6deg' }] },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 2, borderColor: '#b5564a', paddingBottom: 6 },
  title: { flex: 1, color: INK, fontSize: 19, fontWeight: '800', fontFamily: SERIF },
  count: { color: FADED, fontSize: 12 },
  close: { color: INK, fontSize: 20, fontWeight: '700' },
  rule: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: RULE },
  input: { color: INK, fontSize: 16, lineHeight: 24, minHeight: 146, padding: 0, paddingTop: 1, textAlignVertical: 'top', fontFamily: SERIF },
  hint: { color: FADED, fontSize: 12, fontStyle: 'italic', marginTop: 6 },
  sub: { color: INK, fontWeight: '800', marginTop: 10, fontFamily: SERIF },
  other: { color: INK, marginTop: 4, fontFamily: SERIF },
});
