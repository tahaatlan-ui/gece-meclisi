import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useI18n } from '../i18n';
import type { GameView } from '../game/engine';
import type { StoryEntry } from '../game/story';
import { play } from '../audio/sounds';

/** Saniyede kayan nokta sayısı. */
const SPEED = 45;

interface Props {
  game: GameView;
  isHost: boolean;
  onLobby: () => void;
  onMenu: () => void;
}

/** Film sonu jeneriği: ekran kararır, olanlar aşağıdan yukarı akar, sonunda düğmeler kalır. */
export function Credits({ game, isHost, onLobby, onMenu }: Props) {
  const { t } = useI18n();
  const { height } = useWindowDimensions();
  const [length, setLength] = useState(0);
  const fade = useRef(new Animated.Value(0)).current;
  const y = useRef(new Animated.Value(height)).current;
  const end = Math.min(0, height - length);

  useEffect(() => {
    Animated.timing(fade, { toValue: 1, duration: 1200, useNativeDriver: true }).start();
  }, []);
  useEffect(() => {
    if (!length) return;
    const scroll = Animated.timing(y, {
      toValue: end, duration: ((height - end) / SPEED) * 1000, delay: 1200, easing: Easing.linear, useNativeDriver: true,
    });
    scroll.start();
    return () => scroll.stop();
  }, [length]);

  const player = (id: string) => game.players.find((p) => p.id === id);
  const name = (id: string) => player(id)?.name ?? '?';
  const describe = (e: StoryEntry): string => {
    const s = t.story;
    const fill = (text: string) => text
      .replace('{a}', 'actor' in e ? name(e.actor) : '')
      .replace('{b}', 'target' in e ? name(e.target) : '');
    switch (e.t) {
      case 'attack': return `${fill(e.by === 'vampire' ? s.attack : s.attackSerial)} — ${fill(s.result[e.result])}`;
      case 'blast': return fill(e.dead.length ? s.blast : s.blastNone).replace('{list}', e.dead.map(name).join(', '));
      case 'vampireCheck': return fill(e.yes ? s.vampireYes : s.vampireNo);
      case 'traceCheck': return fill(e.yes ? s.traceYes : s.traceNo);
      case 'hang': return fill(s.hang).replace('{n}', String(e.votes));
      case 'noHang': return s.noHang;
      case 'spared': return fill(s.spared);
      default: return fill(s[e.t]);
    }
  };
  const story = game.story ?? [];
  const days = [...new Set(story.map((e) => e.day))];
  const press = (action: () => void) => () => { play('tap'); action(); };
  const button = (label: string, action: () => void) => (
    <Pressable accessibilityRole="button" style={styles.button} onPress={press(action)}>
      <Text style={styles.line}>{label}</Text>
    </Pressable>
  );

  return (
    <Animated.View style={[styles.screen, { opacity: fade }]}>
      <Animated.View style={[styles.roll, { transform: [{ translateY: y }] }]} onLayout={(e: { nativeEvent: { layout: { height: number } } }) => setLength(e.nativeEvent.layout.height)}>
        {game.winner && <Text style={styles.title}>{t.game.win[game.winner]}</Text>}
        {game.winnerIds.length > 0 && <Text style={styles.line}>{t.game.winners}: {game.winnerIds.map(name).join(', ')}</Text>}

        <Text style={styles.head}>{t.story.cast}</Text>
        {game.players.map((p) => (
          <Text key={p.id} style={styles.line}>
            {p.alive ? '' : '✝ '}{p.name} · {p.role ? t.roles[p.role].name : ''}
          </Text>
        ))}

        <Text style={styles.head}>{t.story.title}</Text>
        {days.map((day) => (
          <View key={day} style={styles.day}>
            <Text style={styles.sub}>— {t.game.day.replace('{n}', String(day))} —</Text>
            {story.filter((e) => e.day === day).map((e, i) => <Text key={i} style={styles.line}>{describe(e)}</Text>)}
          </View>
        ))}

        <Text style={styles.title}>{t.story.end}</Text>
        {isHost ? button(t.story.lobby, onLobby) : <Text style={styles.muted}>{t.story.hostDecides}</Text>}
        {button(t.story.menu, onMenu)}
      </Animated.View>

      <Pressable accessibilityRole="button" style={styles.skip} onPress={press(() => { y.stopAnimation(); y.setValue(end); })}>
        <Text style={styles.muted}>{t.story.skip} ⏭</Text>
      </Pressable>
    </Animated.View>
  );
}

// Jenerik her temada karanlıktır.
const styles = StyleSheet.create({
  screen: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(5,3,9,0.96)', overflow: 'hidden' },
  roll: { position: 'absolute', left: 0, right: 0, top: 0, alignItems: 'center', paddingHorizontal: 40, paddingVertical: 30, gap: 8 },
  day: { alignItems: 'center', gap: 6 },
  title: { color: '#e8354a', fontSize: 34, fontWeight: '800', textAlign: 'center', marginVertical: 10 },
  head: { color: '#ffd36a', fontSize: 22, fontWeight: '700', marginTop: 34, marginBottom: 8, textAlign: 'center' },
  sub: { color: '#9a90ad', fontSize: 16, marginTop: 16 },
  line: { color: '#ece6f5', fontSize: 17, textAlign: 'center' },
  muted: { color: '#9a90ad', fontSize: 14, textAlign: 'center' },
  button: { borderWidth: 2, borderColor: '#c4283d', borderRadius: 12, paddingVertical: 14, width: 260, alignItems: 'center' },
  skip: { position: 'absolute', right: 30, bottom: 16, padding: 10 },
});
