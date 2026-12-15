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
  const lines = game.notes.find((n) => n.player === player)?.lines ?? [];
  const name = (id: string) => game.players.find((p) => p.id === id)?.name ?? '';
  return (
    <Modal transparent animationType="fade" supportedOrientations={['landscape']} onRequestClose={onClose}>
      <View style={styles.shade}>
        <View style={[styles.card, { backgroundColor: c.card, borderColor: c.accent }]}>
          <ScrollView contentContainerStyle={styles.content}>
            <Title>{t.note.hanged.replace('{name}', hanged.name)}</Title>
            <Label bold>{t.characters[hanged.character]}{hanged.role ? ` · ${t.roles[hanged.role].name}` : ''}</Label>
            {lines.length === 0 && <Label muted>{t.note.none}</Label>}
            {lines.map((l) => (
              <Label key={l.about ?? ''}>📝 {l.about ? name(l.about) : t.note.general}: {l.text}</Label>
            ))}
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
