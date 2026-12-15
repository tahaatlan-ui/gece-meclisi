import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import { useI18n } from '../i18n';
import type { GameView } from '../game/engine';
import { Button, Label, Title } from './components';
import { useTheme } from './theme';

/** Biri asılınca rolü ve not defteri herkesin ekranının ortasına gelir. */
export function HangCard({ game, player, onClose }: { game: GameView; player: string; onClose: () => void }) {
  const { t } = useI18n();
  const c = useTheme();
  const hanged = game.players.find((p) => p.id === player)!;
  const note = game.notes.find((n) => n.player === player)?.text;
  return (
    <Modal transparent animationType="fade" supportedOrientations={['landscape']} onRequestClose={onClose}>
      <View style={styles.shade}>
        <View style={[styles.card, { backgroundColor: c.card, borderColor: c.accent }]}>
          <ScrollView contentContainerStyle={styles.content}>
            <Title>{t.note.hanged.replace('{name}', hanged.name)}</Title>
            <Label bold>{t.characters[hanged.character]}{hanged.role ? ` · ${t.roles[hanged.role].name}` : ''}</Label>
            {note ? <Label>📝 {note}</Label> : <Label muted>{t.note.none}</Label>}
            <Button small label={t.qr.close} onPress={onClose} />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  shade: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  card: { width: '100%', maxWidth: 440, maxHeight: '100%', borderWidth: 2, borderRadius: 18 },
  content: { padding: 18, gap: 8 },
});
