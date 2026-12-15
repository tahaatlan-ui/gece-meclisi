import { useEffect, useState } from 'react';
import { useKeepAwake } from 'expo-keep-awake';
import * as Network from 'expo-network';
import { useI18n } from '../i18n';
import { CHARACTER_IDS } from '../game/characters';
import { SLOT_MAX, SLOTS, validateMix, type MixError } from '../game/deal';
import { DAY_OPTIONS } from '../game/lobby';
import { roomCode } from '../net/qr';
import { PORT } from '../net/protocol';
import { useSettings } from '../store/settings';
import { QrCode } from '../ui/QrCode';
import type { RoomStore } from '../store/useRoom';
import { Button, Card, Label, Row, Screen, Title } from '../ui/components';

export function Lobby({ room }: { room: RoomStore }) {
  const { t } = useI18n();
  const { settings } = useSettings();
  const [ip, setIp] = useState('');
  useKeepAwake();

  useEffect(() => {
    if (room.isHost) Network.getIpAddressAsync().then(setIp).catch(() => setIp(''));
  }, [room.isHost]);

  const lobby = room.lobby;
  if (!lobby) return null;
  const me = lobby.players.find((p) => p.id === room.you);
  const errors = validateMix(lobby.mix, lobby.players.length);
  const total = SLOTS.reduce((sum, s) => sum + lobby.mix[s], 0);

  const describe = (e: MixError) => {
    let text: string = t.errors[e.code];
    if (e.code === 'total') text = text.replace('{total}', String(e.total)).replace('{players}', String(e.players));
    return text;
  };

  return (
    <Screen>
      <Title>{t.ui.lobby}</Title>
      {room.isHost && !!ip && ip !== '0.0.0.0' && (
        <Card>
          <Label bold>{t.lobby.qr}</Label>
          <QrCode value={roomCode(ip, PORT)} />
          <Label muted>IP: {ip}</Label>
        </Card>
      )}
      {settings.tips && <Label muted>💡 {t.tips.lobby}</Label>}

      <Card>
        <Label bold>{t.ui.players} ({lobby.players.length}/12)</Label>
        {lobby.players.map((p) => (
          <Label key={p.id}>
            {p.name} · {t.characters[p.character]}{p.isHost ? ` · ${t.ui.host}` : ''}
          </Label>
        ))}
        {room.isHost && (
          <>
            <Row>
              <Button small label={t.lobby.addBot} disabled={lobby.players.length >= 12}
                onPress={() => room.host.current?.addBot()} />
              <Button small label={t.lobby.removeBot} disabled={!lobby.players.some((p) => p.bot)}
                onPress={() => room.host.current?.removeBot()} />
            </Row>
            <Label muted>{t.lobby.botHint}</Label>
          </>
        )}
      </Card>

      <Card>
        <Label bold>{t.ui.character}</Label>
        <Row>
          {CHARACTER_IDS.map((id) => (
            <Button key={id} small label={t.characters[id]} selected={me?.character === id}
              disabled={lobby.players.some((p) => p.character === id && p.id !== room.you)}
              onPress={() => room.session.current?.send({ t: 'character', id })} />
          ))}
        </Row>
      </Card>

      <Card>
        <Label bold>{t.lobby.mix}</Label>
        <Label muted>{t.lobby.mixHint}</Label>
        {SLOTS.map((slot) => {
          const n = lobby.mix[slot];
          return (
            <Row key={slot}>
              {room.isHost && <Button small label="−" disabled={n === 0} onPress={() => room.host.current?.setSlot(slot, n - 1)} />}
              <Label bold>{n}</Label>
              {room.isHost && <Button small label="+" disabled={n >= SLOT_MAX[slot]} onPress={() => room.host.current?.setSlot(slot, n + 1)} />}
              <Label>{t.slots[slot]}</Label>
            </Row>
          );
        })}
        <Label muted>{t.lobby.total.replace('{total}', String(total)).replace('{players}', String(lobby.players.length))}</Label>
        <Button small label={`${t.ui.reveal}: ${lobby.revealOnDeath ? t.ui.yes : t.ui.no}`}
          disabled={!room.isHost} onPress={() => room.host.current?.setReveal(!lobby.revealOnDeath)} />
      </Card>

      <Card>
        <Label bold>{t.lobby.day}</Label>
        <Row>
          {DAY_OPTIONS.filter((s) => room.isHost || s === lobby.daySeconds).map((s) => (
            <Button key={s} small label={t.lobby.seconds.replace('{n}', String(s))} selected={s === lobby.daySeconds}
              disabled={!room.isHost} onPress={() => room.host.current?.setDay(s)} />
          ))}
        </Row>
      </Card>

      {errors.map((e, i) => <Label key={i} muted>{describe(e)}</Label>)}
      {room.isHost
        ? <Button label={t.ui.start} disabled={errors.length > 0} onPress={() => room.host.current?.start()} />
        : <Label muted>{t.ui.waiting}</Label>}
      <Button small label={t.ui.leave} onPress={() => room.leave()} />
    </Screen>
  );
}
