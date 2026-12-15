// İlk açılışta ve Roller Rehberi'nden açılan kısa "nasıl oynanır" anlatımı.
import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { useI18n } from '../i18n';
import { Button, Row } from './components';
import { ROLE_ICONS } from './roleIcons';
import { SERIF, useTheme } from './theme';

const PICTURES = [ROLE_ICONS.koylu, ROLE_ICONS.vampir, ROLE_ICONS.dedektif, ROLE_ICONS.muhtar];

export function Tutorial({ onDone }: { onDone: () => void }) {
  const { t } = useI18n();
  const c = useTheme();
  const [page, setPage] = useState(0);
  const last = page === t.tutorial.pages.length - 1;
  const { title, text } = t.tutorial.pages[page];
  return (
    <View style={styles.shade}>
      <View style={[styles.card, { backgroundColor: c.bg, borderColor: c.gold }]}>
        <Image source={PICTURES[page]} style={styles.picture} />
        <View style={styles.body}>
          <Text style={[styles.title, { color: c.accent }]}>{title}</Text>
          <Text style={[styles.text, { color: c.text }]}>{text}</Text>
          <View style={styles.dots}>
            {t.tutorial.pages.map((p, i) => <View key={p.title} style={[styles.dot, { backgroundColor: i === page ? c.gold : c.border }]} />)}
          </View>
          <Row>
            {!last && <Button small label={t.tutorial.skip} onPress={onDone} />}
            <View style={styles.fill}>
              <Button small primary label={last ? t.tutorial.done : t.tutorial.next} onPress={() => (last ? onDone() : setPage(page + 1))} />
            </View>
          </Row>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shade: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center', padding: 16 },
  card: { width: '100%', maxWidth: 560, borderWidth: 1.5, borderRadius: 20, padding: 18, flexDirection: 'row', alignItems: 'center', gap: 18 },
  picture: { width: 112, height: 112 },
  body: { flex: 1, gap: 10 },
  title: { fontSize: 22, fontWeight: '800', fontFamily: SERIF },
  text: { fontSize: 14.5, lineHeight: 21 },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  fill: { flex: 1 },
});
