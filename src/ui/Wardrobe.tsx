// Özelleştirme sekmesi: üstte parça sekmeleri ve rastgele tuşu, altta o parçanın seçenekleri.
import { useStats } from '../store/stats';
import { progress } from '../game/stats';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LOOK_COUNTS, LOOK_ORDER, LOOK_PARTS, lookCode, parseLook, randomLook, type CharacterId, type LookPart } from '../game/characters';
import { useI18n } from '../i18n';
import { itemColor } from '../three/models';
import { Button, Press } from './components';
import { useTheme } from './theme';

/** En çok seçeneği olan parçaya göre sabit yükseklik: sekmeler arasında menü boyutu değişmez. */
const ROW = 40; // 36 + 4 aralık
const ROWS = Math.ceil(Math.max(...Object.values(LOOK_COUNTS)) / 4); // 5 satır, hepsi dolu

export function Wardrobe({ code, onPick }: { code: CharacterId; onPick: (code: CharacterId) => void }) {
  const { t } = useI18n();
  const { stats } = useStats();
  const { xp } = progress(stats, Date.now());
  const c = useTheme();
  const [part, setPart] = useState<LookPart>('hat');
  const look = parseLook(code);
  if (!look) return null;

  return (
    <View style={styles.box}>
      <View style={{flexDirection:'row',flexWrap:'wrap',gap:6,justifyContent:'center'}}>
      <Button small label={xp<100?'🔒 100 XP':'🌙'} onPress={()=>{if(xp>=100)onPick('14.15.13.9.11');}}/>
      <Button small label={xp<400?'🔒 400 XP':'🔥'} onPress={()=>{if(xp>=400)onPick('5.3.7.5.6');}}/>
      <Button small disabled={xp<800} label={xp<800?'800 XP':'❄️'} onPress={()=>onPick('8.12.16.3.14')}/>
      <Button small primary label={`🎲 ${t.wardrobe.random}`} onPress={() => onPick(randomLook())} /></View>
      <View style={styles.tabs}>
        {LOOK_PARTS.map((p) => (
          <Press key={p} onPress={() => setPart(p)} outer={styles.tabOuter}
            style={[styles.tab, { borderColor: part === p ? c.gold : c.border, backgroundColor: part === p ? c.border : c.card }]}>
            <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.tabText, { color: c.text }]}>{t.wardrobe.tabs[p]}</Text>
          </Press>
        ))}
      </View>
      <View style={[styles.grid, { minHeight: ROWS * ROW }]}>
        {LOOK_ORDER[part].map((i) => {
          const chosen = look[part] === i;
          const color = itemColor(part, i);
          return (
            <Press key={`${part}${i}`} outer={styles.quarter} onPress={() => onPick(lookCode({ ...look, [part]: i }))}
              style={[styles.item, { borderColor: chosen ? c.gold : c.border, backgroundColor: chosen ? c.border : c.card }]}>
              {color && <View style={[styles.dot, { backgroundColor: color }]} />}
              <Text numberOfLines={2} style={[styles.itemText, { color: c.text }]}>{t.wardrobe[part][i]}</Text>
            </Press>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 6 },
  tabs: { flexDirection: 'row', gap: 4 },
  tabOuter: { flex: 1 },
  tab: { borderWidth: 1.5, borderRadius: 9, paddingVertical: 6, paddingHorizontal: 2, alignItems: 'center' },
  tabText: { fontSize: 12.5, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 4 },
  quarter: { width: '25%', paddingHorizontal: 2 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1.5, borderRadius: 8, paddingHorizontal: 5, height: 36 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  itemText: { flex: 1, fontSize: 10.5, lineHeight: 13 },
});
