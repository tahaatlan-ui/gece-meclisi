// Gece defteri: hangi gece kime baktığın ve ne öğrendiğin.
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { Clue } from '../game/engine';
import { useI18n } from '../i18n';
import { Button, Label, Title } from './components';
import { useTheme } from './theme';

/** Sonucun kısa işareti; evlerin isim levhasında da görünür. Sonuç vermeyen gidişlerde boş. */
export function findingSign(c: Clue): string {
  if (c.kind === 'vampire') return c.yes ? '🦇' : '✅';
  if (c.kind === 'trace') return c.yes ? '❗' : '✅';
  if (c.kind === 'visitors') return '👁';
  if (c.kind === 'track') return '👣';
  if (c.kind === 'snare') return c.yes ? '❗' : '';
  return '';
}

export function Findings({ rows, onClose }: { rows: { day: number; sign: string; text: string }[]; onClose: () => void }) {
  const { t } = useI18n();
  const c = useTheme();
  return (
    <View style={styles.shade}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
      <View style={[styles.card, { backgroundColor: c.card, borderColor: c.gold }]}>
        <Title center>{t.game.findings}</Title>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.list}>
          {rows.map((row, i) => (
            <View key={i} style={[styles.row, { borderColor: c.border }]}>
              <Text style={[styles.day, { color: c.gold }]}>{t.game.night.replace('{n}', String(row.day))}</Text>
              <Text style={styles.sign}>{row.sign || '🏠'}</Text>
              <View style={styles.text}><Label>{row.text}</Label></View>
            </View>
          ))}
        </ScrollView>
        <Button small label={t.qr.close} onPress={onClose} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shade: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center', padding: 16 },
  card: { width: '62%', maxWidth: 520, maxHeight: '100%', borderWidth: 2, borderRadius: 18, padding: 14, gap: 8 },
  scroll: { flexGrow: 0, flexShrink: 1 },
  list: { gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: 1, paddingVertical: 6 },
  day: { width: 62, fontSize: 12, fontWeight: '700' },
  sign: { width: 24, fontSize: 16, textAlign: 'center' },
  text: { flex: 1 },
});
