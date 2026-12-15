import { useEffect, useState } from 'react';
import { useKeepAwake } from 'expo-keep-awake';
import * as Network from 'expo-network';
import { useI18n } from '../i18n';
import { CHARACTER_IDS } from '../game/characters';
import { IMPLEMENTED } from '../game/engine';
import { ROLES, validateRoles, type RoleError, type RoleId } from '../game/roles';
import type { RoomStore } from '../store/useRoom';
import { Button, Card, Label, Row, Screen, Title } from '../ui/components';

export function Lobby({ room }: { room: RoomStore }) {
  const { t } = useI18n();
  const [ip, setIp] = useState('');
  useKeepAwake();

  useEffect(() => {
    if (room.isHost) Network.getIpAddressAsync().then(setIp).catch(() => setIp(''));
  }, [room.isHost]);

  const lobby = room.lobby;
  if (!lobby) return null;
  const me = lobby.players.find((p) => p.id === room.you);
  const errors = validateRoles(lobby.roles, lobby.players.length);

  const describe = (e: RoleError) => {
    let text: string = t.errors[e.code];
    if (e.code === 'roleMax') text = text.replace('{role}', t.roles[e.role].name).replace('{max}', String(e.max));
    if (e.code === 'total') text = text.replace('{total}', String(e.total)).replace('{players}', String(e.players));
    return text;
  };

  return (
    <Screen>
      <Title>{t.ui.lobby}</Title>
      {room.isHost && !!ip && <Label muted>IP: {ip}</Label>}

      <Card>
        <Label bold>{t.ui.players} ({lobby.players.length}/12)</Label>
        {lobby.players.map((p) => (
          <Label key={p.id}>
            {p.name} · {t.characters[p.character]}{p.isHost ? ` · ${t.ui.host}` : ''}
          </Label>
        ))}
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
        <Label bold>{t.ui.roles}</Label>
        {IMPLEMENTED
          .filter((id) => room.isHost || (lobby.roles[id] ?? 0) > 0)
          .map((id) => {
            const n = lobby.roles[id] ?? 0;
            return (
              <Row key={id}>
                {room.isHost && <Button small label="−" disabled={n === 0} onPress={() => room.host.current?.setRole(id, n - 1)} />}
                <Label>{n}</Label>
                {room.isHost && <Button small label="+" disabled={n >= ROLES[id].max} onPress={() => room.host.current?.setRole(id, n + 1)} />}
                <Label>{t.roles[id].name}</Label>
              </Row>
            );
          })}
        <Button small label={`${t.ui.reveal}: ${lobby.revealOnDeath ? t.ui.yes : t.ui.no}`}
          disabled={!room.isHost} onPress={() => room.host.current?.setReveal(!lobby.revealOnDeath)} />
      </Card>

      {errors.map((e, i) => <Label key={i} muted>{describe(e)}</Label>)}
      {room.isHost
        ? <Button label={t.ui.start} disabled={errors.length > 0} onPress={() => room.host.current?.start()} />
        : <Label muted>{t.ui.waiting}</Label>}
      <Button small label={t.ui.leave} onPress={() => room.leave()} />
    </Screen>
  );
}
