// Ekranın köşesinde duran not kâğıdı; dokununca büyüyüp üzerine yazılır.
import { useRef } from 'react';
import { KeyboardLift } from './KeyboardLift';
import { setTyping } from './typing';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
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

/** Not "Gün N: yazı" satırlarından oluşur; her günün başlığı sabittir, yalnızca sağına yazılır. */
function parse(value: string, head: (n: number) => string, rows: number): string[] {
  const out: string[] = [];
  const lines = value.split('\n');
  for (let n = 1; n <= rows; n++) {
    const h = head(n).trim();
    const line = lines.find((l) => l.startsWith(h));
    out.push(line ? line.slice(h.length).trim() : '');
  }
  return out;
}

export function NotePaper({ value, saved, onChange, alive, day, others, onClose }: Props) {
  const { t } = useI18n();
  const rows = Math.max(1, Math.min(7, day));
  const head = (n: number) => t.note.day.replace('{n}', String(n));
  const texts = parse(value, head, rows);
  const refs = useRef<({ focus(): void; blur(): void } | null)[]>([]);
  const commit = (list: string[]) =>
    onChange(list.map((x, i) => (x.trim() ? `${head(i + 1).trim()} ${x.trim()}` : '')).filter(Boolean).join('\n'));
  const edit = (i: number, raw: string) => {
    const enter = /\n/.test(raw);
    const text = raw.replace(/\n/g, '');
    const list = texts.map((x, k) => (k === i ? text : x));
    const room = NOTE_LIMIT - list.reduce((n, x, k) => n + (k === i ? 0 : x.length + 7), 0);
    list[i] = text.slice(0, Math.max(0, room - 7));
    commit(list);
    if (enter) { if (i + 1 < rows) refs.current[i + 1]?.focus(); else refs.current[i]?.blur(); }
  };
  return (
    <KeyboardLift style={styles.shade}>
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
          {texts.map((text, i) => (
            <View key={i} style={styles.dayRow}>
              <Text style={styles.dayHead}>{head(i + 1).trim()}</Text>
              <TextInput ref={(r: { focus(): void; blur(): void } | null) => { refs.current[i] = r; }} value={text} onChangeText={(x: string) => edit(i, x)} editable={alive}
                multiline disableFullscreenUI onFocus={() => setTyping(true)} onBlur={() => setTyping(false)} placeholder={i === 0 ? t.note.placeholder : ''} placeholderTextColor={FADED}
                style={styles.dayInput} />
            </View>
          ))}
          <Text style={styles.hint}>{t.note.hint}</Text>
          {others.length > 0 && <Text style={styles.sub}>{t.game.notes}</Text>}
          {others.map((n) => <Text key={n.name} style={styles.other}>{n.name}: {n.text}</Text>)}
        </ScrollView>
      </View>
    </KeyboardLift>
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
  dayRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, borderBottomWidth: 1, borderColor: RULE, paddingVertical: 4 },
  dayHead: { color: '#b5564a', fontSize: 16, lineHeight: 24, fontWeight: '800', fontFamily: SERIF },
  dayInput: { flex: 1, color: INK, fontSize: 16, lineHeight: 24, minHeight: 24, padding: 0, textAlignVertical: 'top', fontFamily: SERIF },
  hint: { color: FADED, fontSize: 12, fontStyle: 'italic', marginTop: 6 },
  sub: { color: INK, fontWeight: '800', marginTop: 10, fontFamily: SERIF },
  other: { color: INK, marginTop: 4, fontFamily: SERIF },
});
