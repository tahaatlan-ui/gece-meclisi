// Evlerin üstündeki isim levhaları. Gece bir eve gitmek için levhaya ya da eve dokunulur.
import { Image, StyleSheet, Text, View } from 'react-native';
import { project, type Frame } from '../three/stage';
import { Press } from './components';
import { SERIF, useTheme } from './theme';

export interface HouseName {
  name: string;
  mine?: boolean;
  dead?: boolean;
  /** Rolünü görme hakkın varsa sembolü (vampir arkadaşın, asılan...). */
  icon?: number;
  /** Aldığı oy. */
  votes?: number;
}

interface Props {
  frame: Frame;
  size: { width: number; height: number };
  inset: number;
  names: Record<string, HouseName>;
  /** Seçilebilen evler. */
  targets?: string[];
  chosen?: string | null;
  onPick?: (id: string) => void;
}

const WIDTH = 104;

export function HouseLabels({ frame, size, inset, names, targets = [], chosen, onPick }: Props) {
  const c = useTheme();
  if (!size.width) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {frame.labels.map(({ id, pos, body }) => {
        const who = names[id];
        if (!who) return null;
        const tag = project(frame.camera, size.width, size.height, inset, pos);
        const house = project(frame.camera, size.width, size.height, inset, body);
        const target = !!onPick && targets.includes(id);
        const picked = chosen === id;
        const press = () => onPick?.(id);
        const reach = house.zoom * 2.3;
        const plate = (
          <View style={[
            styles.plate,
            { backgroundColor: picked ? c.primary : c.bg, borderColor: who.mine ? c.gold : target ? c.accent : c.border },
            who.mine && styles.mine,
          ]}>
            <Text numberOfLines={1} style={[styles.name, { color: picked ? c.onPrimary : who.dead ? c.muted : who.mine ? c.gold : c.text }]}>
              {who.mine ? '⌂ ' : who.dead ? '✝ ' : ''}{who.name}
            </Text>
            {who.votes ? <Text style={[styles.votes, { backgroundColor: c.primary, color: c.onPrimary }]}>{who.votes}</Text> : null}
          </View>
        );
        return (
          <View key={id} style={StyleSheet.absoluteFill} pointerEvents="box-none">
            {target && (
              <Press sound="select" label={who.name} onPress={press}
                outer={{ position: 'absolute', left: house.x - reach / 2, top: house.y - reach / 2 }}
                style={{ width: reach, height: reach }}>
                {null}
              </Press>
            )}
            <View style={[styles.spot, { left: tag.x - WIDTH / 2, top: tag.y - 11 }]} pointerEvents="box-none">
              {who.icon ? <Image source={who.icon} style={styles.icon} /> : null}
              {target ? <Press sound="select" label={who.name} onPress={press}>{plate}</Press> : plate}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  // Sembol levhanın solunda durur.
  spot: { position: 'absolute', width: WIDTH, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 2 },
  icon: { width: 22, height: 22 },
  votes: { fontSize: 11, fontWeight: '800', borderRadius: 8, overflow: 'hidden', minWidth: 16, textAlign: 'center' },
  plate: { borderWidth: 1.5, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 1, maxWidth: WIDTH - 22, opacity: 0.93, flexDirection: 'row', alignItems: 'center', gap: 4 },
  mine: { borderWidth: 2.5 },
  name: { flexShrink: 1, fontSize: 11.5, fontWeight: '700', fontFamily: SERIF },
});
