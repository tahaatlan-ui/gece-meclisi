import { useEffect, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useKeepAwake } from 'expo-keep-awake';
import * as Network from 'expo-network';
import { useI18n } from '../i18n';
import { CHARACTER_IDS } from '../game/characters';
import { SLOT_MAX, SLOTS, validateMix, type MixError } from '../game/deal';
import { DAY_OPTIONS } from '../game/lobby';
import { MAX_PLAYERS, MIN_PLAYERS } from '../game/roles';
import { roomCode } from '../net/qr';
import { PORT } from '../net/protocol';
import { useSettings } from '../store/settings';
import { QrCode } from '../ui/QrCode';
import type { RoomStore } from '../store/useRoom';
import { Button, FitScroll, Label, Row } from '../ui/components';
import { HouseLabels } from '../ui/HouseLabels';
import { SidePanel } from '../ui/SidePanel';
import { useTheme } from '../ui/theme';
import { useStage } from '../three/SceneStage';
import { villageFrame } from '../three/stage';

type Tab = 'players' | 'character' | 'rules';

/** Solda katılanların evleriyle köy, sağda üç sekmeli panel; hiçbir sekme kaydırma gerektirmez. */
export function Lobby({ room }: { room: RoomStore }) {
  const { t } = useI18n();
  const c = useTheme();
  const { settings } = useSettings();
  const { width } = useWindowDimensions();
  const [ip, setIp] = useState('');
  const [tab, setTab] = useState<Tab>('players');
  const [size, setSize] = useState({ width: 0, height: 0 });
  useKeepAwake();

  useEffect(() => {
    if (room.isHost) Network.getIpAddressAsync().then(setIp).catch(() => setIp(''));
  }, [room.isHost]);

  const lobby = room.lobby;
  const panelWidth = Math.round(Math.min(480, width * 0.56));
  const frame = (time: number) => villageFrame({
    players: (lobby?.players ?? []).map((p) => ({ id: p.id, character: p.character, alive: true })),
    you: room.you ?? '', night: false, selected: null,
  }, time);
  // Köy burada hazırlandığı için oyun başlayınca beklemeden görünür.
  useStage(lobby?.players.length ? { frame, clip: 'lobby', night: c.isDark ? 1 : 0, inset: panelWidth } : null);

  if (!lobby) return null;
  const me = lobby.players.find((p) => p.id === room.you);
  const errors = validateMix(lobby.mix, lobby.players.length);
  const total = SLOTS.reduce((sum, s) => sum + lobby.mix[s], 0);
  const showQr = room.isHost && !!ip && ip !== '0.0.0.0';

  const describe = (e: MixError) => {
    let text: string = t.errors[e.code];
    if (e.code === 'total') text = text.replace('{total}', String(e.total)).replace('{players}', String(e.players));
    return text;
  };

  return (
    <View style={styles.fill}
      onLayout={(e: { nativeEvent: { layout: { width: number; height: number } } }) => setSize(e.nativeEvent.layout)}>
      {lobby.players.length > 0 && (
        <HouseLabels frame={frame(0)} size={size} inset={panelWidth}
          names={Object.fromEntries(lobby.players.map((p) => [p.id, { name: p.name, mine: p.id === room.you }]))} />
      )}

      <SidePanel width={panelWidth} page="lobby">
        <View style={styles.tabs}>
          <Button grow small selected={tab === 'players'} label={`${t.ui.players} ${lobby.players.length}/${MAX_PLAYERS}`} onPress={() => setTab('players')} />
          <Button grow small selected={tab === 'character'} label={t.ui.character} onPress={() => setTab('character')} />
          <Button grow small selected={tab === 'rules'} label={t.lobby.rules} onPress={() => setTab('rules')} />
        </View>

        <FitScroll key={tab} contentStyle={styles.body}>
          {tab === 'players' && (
            <>
              <View style={styles.columns}>
                {showQr && (
                  <View style={styles.qr}>
                    <QrCode value={roomCode(ip, PORT)} size={132} />
                    <Label muted center>{t.lobby.qr}</Label>
                    <Label muted center>IP: {ip}</Label>
                  </View>
                )}
                <View style={styles.list}>
                  {lobby.players.map((p) => (
                    <Text key={p.id} numberOfLines={1} style={[styles.player, { color: p.id === room.you ? c.gold : c.text }]}>
                      {p.isHost ? '♛ ' : p.bot ? '⚙ ' : '• '}{p.name}
                    </Text>
                  ))}
                </View>
              </View>
              {room.isHost && (
                <>
                  <Row>
                    <Button grow small label={t.lobby.addBot} disabled={lobby.players.length >= MAX_PLAYERS}
                      onPress={() => room.host.current?.addBot()} />
                    <Button grow small label={t.lobby.removeBot} disabled={!lobby.players.some((p) => p.bot)}
                      onPress={() => room.host.current?.removeBot()} />
                  </Row>
                  <Label muted>{t.lobby.botHint}</Label>
                </>
              )}
              {!room.isHost && settings.tips && <Label muted>💡 {t.tips.lobby}</Label>}
            </>
          )}

          {tab === 'character' && (
            <View style={styles.grid}>
              {CHARACTER_IDS.map((id) => (
                <View key={id} style={styles.third}>
                  <Button small label={t.characters[id]} selected={me?.character === id}
                    disabled={lobby.players.some((p) => p.character === id && p.id !== room.you)}
                    onPress={() => room.session.current?.send({ t: 'character', id })} />
                </View>
              ))}
            </View>
          )}

          {tab === 'rules' && (
            <>
              {room.isHost && (
                <Row>
                  {(['balanced', 'surprise'] as const).map((kind) => (
                    <Button key={kind} grow small label={t.lobby.presets[kind]} disabled={lobby.players.length < MIN_PLAYERS}
                      onPress={() => room.host.current?.preset(kind)} />
                  ))}
                </Row>
              )}
              <View style={styles.grid}>
                {SLOTS.map((slot) => {
                  const n = lobby.mix[slot];
                  return (
                    <View key={slot} style={styles.half}>
                      {room.isHost && <Button small label="−" disabled={n === 0} onPress={() => room.host.current?.setSlot(slot, n - 1)} />}
                      <Label bold>{n}</Label>
                      {room.isHost && (
                        <Button small label="+" disabled={n >= SLOT_MAX[slot] || total >= lobby.players.length}
                          onPress={() => room.host.current?.setSlot(slot, n + 1)} />
                      )}
                      <Label>{t.slots[slot]}</Label>
                    </View>
                  );
                })}
              </View>
              <Label muted>{t.lobby.total.replace('{total}', String(total)).replace('{players}', String(lobby.players.length))}</Label>
              <Button small label={`${t.ui.reveal}: ${lobby.revealOnDeath ? t.ui.yes : t.ui.no}`}
                disabled={!room.isHost} onPress={() => room.host.current?.setReveal(!lobby.revealOnDeath)} />
              <Label muted>{t.lobby.day}</Label>
              <Row>
                {DAY_OPTIONS.filter((s) => room.isHost || s === lobby.daySeconds).map((s) => (
                  <Button key={s} small label={t.lobby.seconds.replace('{n}', String(s))} selected={s === lobby.daySeconds}
                    disabled={!room.isHost} onPress={() => room.host.current?.setDay(s)} />
                ))}
              </Row>
            </>
          )}
        </FitScroll>

        <View style={styles.footer}>
          {errors.length > 0 && <Label muted center>{describe(errors[0])}</Label>}
          <Row>
            <Button small label={t.ui.leave} onPress={() => room.leave()} />
            <View style={styles.fill}>
              {room.isHost
                ? <Button primary label={t.ui.start} disabled={errors.length > 0} onPress={() => room.host.current?.start()} />
                : <Label muted center>{t.ui.waiting}</Label>}
            </View>
          </Row>
        </View>
      </SidePanel>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  tabs: { flexDirection: 'row', gap: 6, paddingTop: 8, paddingLeft: 10 },
  body: { padding: 10, gap: 8 },
  footer: { paddingLeft: 10, paddingBottom: 8, gap: 4 },
  columns: { flexDirection: 'row', gap: 12 },
  qr: { alignItems: 'center', gap: 2 },
  list: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignContent: 'flex-start' },
  player: { width: '50%', paddingVertical: 4, fontSize: 14, fontWeight: '600' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 8 },
  third: { width: '33.33%', paddingHorizontal: 3 },
  half: { width: '50%', flexDirection: 'row', alignItems: 'center', gap: 7 },
});
