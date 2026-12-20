import { useEffect, useRef, useState } from 'react';
import { Share,StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useKeepAwake } from 'expo-keep-awake';
import * as Network from 'expo-network';
import { useI18n } from '../i18n';
import { SLOT_MAX, SLOTS, validateMix, type MixError } from '../game/deal';
import { DAY_OPTIONS, PACES } from '../game/lobby';
import { BOT_LEVELS } from '../game/bot';
import { MAX_PLAYERS, MIN_PLAYERS } from '../game/roles';
import { roomCode } from '../net/qr';
import { PORT } from '../net/protocol';
import { useScale, useSettings } from '../store/settings';
import { symbolMap } from '../game/symbols';
import { QrCode } from '../ui/QrCode';
import type { RoomStore } from '../store/useRoom';
import { Button, FitScroll, Label, Row } from '../ui/components';
import { HouseLabels } from '../ui/HouseLabels';
import { SidePanel } from '../ui/SidePanel';
import { useTheme } from '../ui/theme';
import { Wardrobe } from '../ui/Wardrobe';
import { useStage } from '../three/SceneStage';
import { villageFrame, wardrobeFrame } from '../three/stage';

type Tab = 'players' | 'character' | 'rules';

/** Solda katılanların evleriyle köy, sağda üç sekmeli panel; hiçbir sekme kaydırma gerektirmez. */
export function Lobby({ room }: { room: RoomStore }) {
  const { t } = useI18n();
  const c = useTheme();
  const { settings, loaded, update } = useSettings();
  const { width } = useWindowDimensions();
  const scale = useScale();
  const [ip, setIp] = useState('');
  const [tab, setTab] = useState<Tab>('players');
  const [size, setSize] = useState({ width: 0, height: 0 });
  useKeepAwake();

  useEffect(() => {
    if (room.isHost) Network.getIpAddressAsync().then(setIp).catch(() => setIp(''));
  }, [room.isHost]);

  const lobby = room.lobby;
  const panelWidth = Math.round(Math.min(480, width * 0.56));
  const me = lobby?.players.find((p) => p.id === room.you);
  const village = {
    players: (lobby?.players ?? []).map((p) => ({ id: p.id, character: p.character, alive: true })),
    you: room.you ?? '', night: false, selected: null,
  };
  // Özelleştirirken kamera kendi karakterine yaklaşır.
  const dressing = tab === 'character' && !!me;
  const frame = (time: number) => (dressing ? wardrobeFrame(village, me.character, time) : villageFrame(village, time));
  // Köy burada hazırlandığı için oyun başlayınca beklemeden görünür.
  useStage(lobby?.players.length ? { frame, clip: dressing ? 'wardrobe' : 'lobby', night: c.isDark ? 1 : 0, inset: panelWidth } : null);

  const restored = useRef(false);
  useEffect(() => {
    if (restored.current || !me || !loaded) return;
    restored.current = true;
    if (settings.look && settings.look !== me.character) room.session.current?.send({ t: 'character', id: settings.look });
  }, [me, loaded]);

  if (!lobby) return null;
  const errors = validateMix(lobby.mix, lobby.players.length);
  const total = SLOTS.reduce((sum, s) => sum + lobby.mix[s], 0);
  const showQr = !room.invite && room.isHost && !!ip && ip !== '0.0.0.0';
  const symbols = settings.colorBlind ? symbolMap(lobby.players.map((p) => p.id)) : null;
  const sym = (id: string) => (symbols ? `${symbols[id]} ` : '');

  const describe = (e: MixError) => {
    let text: string = t.errors[e.code];
    if (e.code === 'total') text = text.replace('{total}', String(e.total)).replace('{players}', String(e.players));
    return text;
  };

  const playerName = (p: (typeof lobby.players)[number]) => (
    <Text onPress={p.bot||p.id===room.you?undefined:()=>{
        const names=settings.friends??[];
        update({friends:names.includes(p.name)?names.filter(n=>n!==p.name):[p.name,...names].slice(0,100)});
      }} key={p.id} numberOfLines={1} style={[styles.player, !showQr && styles.halfName, { color: p.id === room.you ? c.gold : c.text, fontSize: 14 * scale }]}>
      {settings.friends?.includes(p.name)?'★ ':''}{p.isHost ? '♛ ' : p.bot ? '⚙ ' : '• '}{sym(p.id)}{p.name}
    </Text>
  );

  return (
    <View style={styles.fill}
      onLayout={(e: { nativeEvent: { layout: { width: number; height: number } } }) => setSize(e.nativeEvent.layout)}>
      {lobby.players.length > 0 && !dressing && (
        <HouseLabels frame={frame(0)} size={size} inset={panelWidth}
          names={Object.fromEntries(lobby.players.map((p) => [p.id, { name: `${sym(p.id)}${p.name}`, mine: p.id === room.you }]))} />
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
              {room.invite && <Button small label={'↗ '+room.invite} onPress={()=>{void Share.share({message:room.invite!}).catch(()=>{})}}/>}
              {showQr ? (
                // QR kod tam ortada; isimler iki yanında.
                <View style={styles.columns}>
                  <View style={styles.side}>{lobby.players.slice(0, Math.ceil(lobby.players.length / 2)).map(playerName)}</View>
                  <View style={styles.qr}>
                    <QrCode value={roomCode(ip, PORT)} size={132} />
                    <Label muted center>{t.lobby.qr}</Label>
                    <Label muted center>IP: {ip}</Label>
                  </View>
                  <View style={styles.side}>{lobby.players.slice(Math.ceil(lobby.players.length / 2)).map(playerName)}</View>
                </View>
              ) : (
                <View style={styles.list}>{lobby.players.map(playerName)}</View>
              )}
              {room.isHost && (
                <>
                  <Row>
                    <Button grow small label={t.lobby.addBot} disabled={lobby.players.length >= MAX_PLAYERS}
                      onPress={() => room.host.current?.addBot()} />
                    <Button grow small label={t.lobby.removeBot} disabled={!lobby.players.some((p) => p.bot)}
                      onPress={() => room.host.current?.removeBot()} />
                  </Row>
                  <Label muted>{t.lobby.botLevelTitle}</Label>
                  <Row>
                    {BOT_LEVELS.map((level) => (
                      <Button key={level} grow small selected={lobby.botLevel === level} label={t.lobby.botLevels[level]}
                        onPress={() => room.host.current?.setBotLevel(level)} />
                    ))}
                  </Row>
                  <Label muted>{t.lobby.botHint}</Label>
                </>
              )}
              {!room.isHost && settings.tips && <Label muted>💡 {t.tips.lobby}</Label>}
            </>
          )}

          {tab === 'character' && me && (
            <Wardrobe code={me.character} onPick={(id) => {
              room.session.current?.send({ t: 'character', id });
              update({ look: id });
            }} />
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
              <Label muted>{t.lobby.paceTitle}</Label>
              <Row>
                {PACES.map((pace) => (
                  <Button key={pace} grow small selected={lobby.pace === pace} label={t.lobby.paces[pace]}
                    disabled={!room.isHost} onPress={() => room.host.current?.setPace(pace)} />
                ))}
              </Row>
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
          {/* Uyarı çıksa da çıkmasa da aynı yer ayrılır: menü boyut değiştirmesin. */}
          <View style={styles.warn}>{errors.length > 0 && <Label muted center>{describe(errors[0])}</Label>}</View>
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
  warn: { minHeight: 36, justifyContent: 'center' },
  footer: { paddingLeft: 10, paddingBottom: 8, gap: 4 },
  columns: { flexDirection: 'row', gap: 12 },
  qr: { alignItems: 'center', gap: 2 },
  side: { flex: 1 },
  list: { flexDirection: 'row', flexWrap: 'wrap', alignContent: 'flex-start' },
  player: { paddingVertical: 4, fontSize: 14, fontWeight: '600' },
  halfName: { width: '50%' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 8 },
  half: { width: '50%', flexDirection: 'row', alignItems: 'center', gap: 7 },
});
