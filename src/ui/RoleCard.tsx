// Rol sembolüne dokununca açılan kart: ne yaptığın, nasıl kazandığın ve öğrendiklerin.
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useI18n } from '../i18n';
import type { RoleId } from '../game/roles';
import { Button, Label, Title } from './components';
import { ROLE_ICONS } from './roleIcons';
import { useTheme } from './theme';

interface Props {
  role: RoleId;
  goal: string;
  /** Kahin sonuçları, yelek ve bomba sayısı gibi ek satırlar. */
  lines: string[];
  onClose: () => void;
  onLeave: () => void;
}

export function RoleCard({ role, goal, lines, onClose, onLeave }: Props) {
  const { t } = useI18n();
  const c = useTheme();
  return (
    <View style={styles.shade}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
      <View style={[styles.card, { backgroundColor: c.card, borderColor: c.gold }]}>
        <Image source={ROLE_ICONS[role]} style={styles.icon} />
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
          <Title>{t.roles[role].name}</Title>
          <Label>{t.roles[role].desc}</Label>
          <Label muted>{goal}</Label>
          {lines.map((line, i) => <Label key={i} bold>{line}</Label>)}
          <View style={styles.buttons}>
            <Button small label={t.qr.close} onPress={onClose} />
            <Button small label={t.ui.leave} onPress={onLeave} />
          </View>
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shade: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center', padding: 16 },
  card: { flexDirection: 'row', width: '70%', maxWidth: 560, maxHeight: '100%', borderWidth: 2, borderRadius: 18, padding: 16, gap: 16 },
  icon: { width: 104, height: 104, alignSelf: 'center' },
  scroll: { flex: 1, flexGrow: 1 },
  content: { gap: 7 },
  buttons: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
});
