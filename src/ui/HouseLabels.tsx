// Evlerin üstündeki isim levhaları. Gece bir eve gitmek için levhaya ya da eve dokunulur.
import { Image, StyleSheet, Text, View } from 'react-native';
import { project, type Frame } from '../three/stage';
import { useScale } from '../store/settings';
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
  /** Gece defterindeki son sonucun işareti. */
  mark?: string;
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

const WIDTH = 136;
/** Levhanın iki yanındaki eşit boşluk: solda sembol, sağda oy sayısı. */
const SIDE = 20;

export function HouseLabels({ frame, size, inset, names, targets = [], chosen, onPick }: Props) {
  const c = useTheme();
  const scale = useScale();
  const width = WIDTH * scale;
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
            styles.plate, { maxWidth: width - SIDE * 2 - 4 },
            { backgroundColor: picked ? c.primary : c.bg, borderColor: who.mine ? c.gold : target ? c.accent : 'transparent' },
          ]}>
            <Text numberOfLines={1} style={[styles.name, { fontSize: 10 * scale, color: picked ? c.onPrimary : who.dead ? c.muted : who.mine ? c.gold : c.text }]}>
              {who.mine ? '⌂ ' : who.dead ? '✝ ' : ''}{who.name}{who.mark ? ` ${who.mark}` : ''}
            </Text>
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
            <View style={[styles.spot, { left: tag.x - width / 2, top: tag.y - 9, width }]} pointerEvents="box-none">
              <View style={styles.side} pointerEvents="none">
                {who.icon ? <Image source={who.icon} style={styles.icon} /> : null}
              </View>
              {target ? <Press sound="select" label={who.name} onPress={press}>{plate}</Press> : plate}
              <View style={styles.side} pointerEvents="none">
                {who.votes ? <Text style={[styles.votes, { backgroundColor: c.primary, color: c.onPrimary }]}>{who.votes}</Text> : null}
              </View>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  spot: { position: 'absolute', width: WIDTH, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 2 },
  side: { width: SIDE, alignItems: 'center' },
  icon: { width: 18, height: 18 },
  votes: { fontSize: 11, fontWeight: '800', borderRadius: 9, overflow: 'hidden', minWidth: 18, lineHeight: 18, textAlign: 'center' },
  plate: { borderWidth: 1, borderRadius: 7, paddingHorizontal: 5, maxWidth: WIDTH - SIDE * 2 - 4, opacity: 0.72 },
  name: { fontSize: 10, fontWeight: '600', fontFamily: SERIF },
});
