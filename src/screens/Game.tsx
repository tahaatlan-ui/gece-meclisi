import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useKeepAwake } from 'expo-keep-awake';
import { play } from '../audio/sounds';
import type { SoundId } from '../audio/types';
import { useI18n } from '../i18n';
import { BOMBS_NEEDED, CHAT_LIMIT, type Clue } from '../game/engine';
import { ROLES } from '../game/roles';
import { useSettings } from '../store/settings';
import { Credits } from '../ui/Credits';
import { HangCard } from '../ui/HangCard';
import type { RoomStore } from '../store/useRoom';
import { Button, Card, Field, Label, Row, Title } from '../ui/components';
import { Notebook } from '../ui/Notebook';
import { useTheme } from '../ui/theme';
import { cutsceneCues, cutsceneSeconds } from '../three/cutscenes';
import { palette } from '../three/models';
import { SceneView } from '../three/SceneView';
import { cutsceneFrame, gallowsFrame, GALLOWS_SECONDS, TRAPDOOR_AT, villageFrame } from '../three/stage';

export function Game({ room }: { room: RoomStore }) {
  const { t } = useI18n();
  const g = room.game!;
  const [seconds, setSeconds] = useState(0);
  const [draft, setDraft] = useState('');
  const [notes, setNotes] = useState(g.myNotes);
  const { settings } = useSettings();
  /** Asılma kartı kapatıldıysa o günün numarası. */
  const [seenHang, setSeenHang] = useState(0);
  const [credits, setCredits] = useState(false);
  const [replay, setReplay] = useState(0);
  const [open, setOpen] = useState(true);
  const theme = useTheme();
  const { isDark } = theme;
  useKeepAwake();
  const panelWidth = Math.min(380, Math.round(useWindowDimensions().width * 0.38));

  useEffect(() => {
    const update = () => setSeconds(Math.max(0, Math.ceil((room.endsAt - Date.now()) / 1000)));
    update();
    const timer = setInterval(update, 250);
    return () => clearInterval(timer);
  }, [room.endsAt]);

  const player = (id: string) => g.players.find((p) => p.id === id)!;
  const name = (id: string) => player(id).name;
  const fill = (text: string, value: string) => text.replace('{name}', value);
  const isVampire = ROLES[g.you.role].team === 'vampir';
  const announcing = g.phase === 'morning' || g.phase === 'result';

  const pickTitle = g.action ? t.game.pick[g.action.kind] : '';
  // Kendi evini seçmek rolüne göre farklı şey demektir.
  const optionLabel = (id: string) => {
    if (id === g.you.id && g.action?.kind === 'vest') return `🦺 ${t.game.wearVest}`;
    if (id === g.you.id && g.action?.kind === 'bomb') return `💥 ${t.game.detonate}`;
    return `🏠 ${name(id)}${id === g.you.id ? ` (${t.game.you})` : ''}`;
  };
  const clue = (c: Clue) => {
    const text = c.kind === 'vampire' ? (c.yes ? t.game.seenYes : t.game.seenNo)
      : c.kind === 'trace' ? (c.yes ? t.game.traceYes : t.game.traceNo)
      : c.kind === 'visitors' ? (c.ids.length ? t.game.visitors.replace('{list}', c.ids.map(name).join(', ')) : t.game.noVisitors)
      : c.to ? t.game.trackTo.replace('{house}', name(c.to)) : t.game.trackHome;
    return fill(text, name(c.target));
  };

  const choose = (target: string | null) =>
    room.session.current?.send({ t: 'act', target, phase: g.phase, day: g.day });

  const events = g.events.map((e) => e.kind);
  // Gece sahneleri hâlâ geceyken oynar; sonradan yalnızca Avcı'nın atışı gösterilir.
  const cutscene = events.length > 0 && (g.phase === 'dawn' || (announcing && events.includes('hunterShot')));
  const hanged = g.phase === 'result' && g.votes ? g.deaths[0] : undefined;
  const nightTime = g.phase === 'night' || g.phase === 'dawn';
  const walkTo = g.phase === 'night' && g.action?.done ? g.action.chosen : null;

  // Eve ya da karaktere dokunmak da seçim yapar. Kendi evin: evde kal.
  const tap = (id: string) => {
    if (!g.action) return;
    if (g.action.targets.includes(id)) choose(id);
    else if (id === g.you.id && g.phase === 'night') choose(null);
  };

  const scene = hanged
    ? (time: number) => gallowsFrame(player(hanged).character, isDark, time)
    : cutscene
    ? (time: number) => cutsceneFrame(events, player(g.you.id).character, isDark, time)
    : (time: number) => villageFrame({
        players: g.players, you: g.you.id, isDark, night: nightTime,
        walkTo, selected: g.action?.chosen ?? null,
      }, time);

  const clip = hanged ? `hang-${g.day}-${replay}`
    : cutscene ? `cut-${g.day}-${events.join()}-${replay}` : `village-${g.day}-${walkTo}`;

  // Aşama değişince kısa bir işaret sesi.
  useEffect(() => {
    const sound: SoundId | null = g.phase === 'night' ? 'night'
      : g.phase === 'morning' ? 'morning'
      : g.phase === 'vote' ? 'vote'
      : g.phase === 'over' ? (g.winnerIds.includes(g.you.id) ? 'win' : 'lose')
      : null;
    if (sound) play(sound);
  }, [g.phase, g.day]);

  // Gece animasyonunun sesleri görüntüyle aynı anda başlar.
  useEffect(() => {
    const cues = hanged
      ? [{ at: TRAPDOOR_AT * 1000, sound: 'trap' as const }, { at: TRAPDOOR_AT * 1000 + 400, sound: 'death' as const }]
      : cutscene ? cutsceneCues(events) : [];
    const timers = cues.map((c) => setTimeout(() => play(c.sound), c.at));
    return () => timers.forEach(clearTimeout);
  }, [clip]);

  // Oyun bitince (varsa son gece animasyonundan sonra) jenerik başlar.
  useEffect(() => {
    if (g.phase !== 'over') return setCredits(false);
    const timer = setTimeout(() => setCredits(true), 2500);
    return () => clearTimeout(timer);
  }, [g.phase]);

  // Not kartı idam sahnesi bitince açılır.
  const [hangShown, setHangShown] = useState(false);
  useEffect(() => {
    setHangShown(false);
    if (!hanged) return;
    const timer = setTimeout(() => setHangShown(true), GALLOWS_SECONDS * 1000);
    return () => clearTimeout(timer);
  }, [hanged]);

  const tip = !g.you.alive ? t.tips.dead
    : g.phase === 'reveal' ? t.tips.reveal
    : g.phase === 'night' ? (g.you.locked ? t.tips.nightLocked : isVampire ? t.tips.nightVampire : t.tips.night)
    : g.phase === 'morning' ? t.tips.morning
    : g.phase === 'day' ? t.tips.day
    : g.phase === 'vote' ? t.tips.vote
    : null;

  const send = () => {
    if (!draft.trim()) return;
    room.session.current?.send({ t: 'chat', text: draft });
    setDraft('');
  };

  return (
    <View style={styles.fill}>
      <SceneView frame={scene} onPick={tap} inset={open ? panelWidth : 0} dark={isDark} sky={palette(isDark).sky}
        clip={clip} />

      <View style={[styles.hud, { backgroundColor: theme.card, borderColor: theme.border }]} pointerEvents="none">
        <Title>{t.game.phase[g.phase]}</Title>
        <Label muted>
          {g.day > 0 ? t.game.day.replace('{n}', String(g.day)) : ''}
          {g.phase !== 'over' ? `  ⏳ ${seconds}` : ''}
        </Label>
      </View>

      <KeyboardAvoidingView style={styles.side} pointerEvents="box-none"
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={styles.buttons} pointerEvents="box-none">
          {(cutscene || hanged) && <Button small label={t.game.replay} onPress={() => setReplay(replay + 1)} />}
          <Button small label={open ? '▶' : '◀'} onPress={() => setOpen(!open)} />
        </View>
        {open && (
          <ScrollView style={[styles.panel, { width: panelWidth, backgroundColor: theme.bg }]} contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled">
      {g.action && !cutscene && <Label muted>{t.game.tapHouse}</Label>}
      {settings.tips && tip && <Label muted>💡 {tip}</Label>}

      <Card>
        <Label bold>{t.game.role}: {t.roles[g.you.role].name}</Label>
        <Label>{t.roles[g.you.role].desc}</Label>
        <Label muted>{t.goals[ROLES[g.you.role].goal]}</Label>
        {!g.you.alive && <Label bold>{t.game.dead}</Label>}
        {g.seen.map((c, i) => <Label key={i}>{clue(c)}</Label>)}
        {g.you.locked && <Label bold>{t.game.locked}</Label>}
        {g.you.vests !== null && <Label>{t.game.vests.replace('{n}', String(g.you.vests))}</Label>}
        {g.bombs && (
          <Label>{t.game.bombs.replace('{n}', String(g.bombs.length)).replace('{need}', String(BOMBS_NEEDED))}
            {g.bombs.length ? `: ${g.bombs.map(name).join(', ')}` : ''}</Label>
        )}
      </Card>

      {g.phase === 'dawn' && !cutscene && <Label muted>{t.game.dawnWait}</Label>}

      {g.events.length > 0 && (
        <Card>
          <Label bold>{t.nightTitle}</Label>
          {g.events.map((e) => <Label key={e.kind}>{t.events[e.kind]}</Label>)}
        </Card>
      )}

      {announcing && (
        <Card>
          {g.deaths.length === 0 && <Label>{g.phase === 'result' && g.votes ? t.game.noHang : t.game.nobody}</Label>}
          {g.deaths.map((id) => {
            const role = player(id).role;
            const text = g.phase === 'result' && g.votes ? t.game.hanged : t.game.died;
            return (
              <Label key={id} bold>
                {fill(text, name(id))}{role ? ` (${t.roles[role].name})` : ''}
              </Label>
            );
          })}
        </Card>
      )}

      {g.phase === 'hunter' && !g.action && <Label>{t.game.hunterWait}</Label>}

      {g.phase === 'over' && g.winner && (
        <Card>
          <Label bold>{t.game.win[g.winner]}</Label>
          {g.winnerIds.length > 0 && <Label>{t.game.winners}: {g.winnerIds.map(name).join(', ')}</Label>}
        </Card>
      )}

      {g.action && (
        <Card>
          <Label bold>{pickTitle}</Label>
          {g.action.targets.map((id) => (
            <Button key={id} label={optionLabel(id)}
              selected={g.action!.chosen === id} onPress={() => choose(id)} />
          ))}
          <Button label={g.phase === 'night' ? t.game.stay : t.game.skip}
            selected={g.action.done && g.action.chosen === null} onPress={() => choose(null)} />
          {g.action.done && <Label muted>{t.game.confirmed}</Label>}
          {g.packPicks && Object.entries(g.packPicks).map(([id, target]) =>
            target && <Label key={id} muted>{name(id)} → {player(id).role === 'engelleyici' ? '🔒 ' : ''}{name(target)}</Label>)}
        </Card>
      )}

      <Card>
        {g.players.map((p) => (
          <Label key={p.id} muted={!p.alive}>
            {p.alive ? '●' : '✝'} {p.name} · {t.characters[p.character]}
            {p.role ? ` · ${t.roles[p.role].name}` : ''}
            {g.votes && p.id in g.votes ? ` → ${g.votes[p.id] ? name(g.votes[p.id]!) : t.game.skip}` : ''}
            {p.online ? '' : ` (${t.game.offline})`}
          </Label>
        ))}
      </Card>

      {(g.chat.length > 0 || g.canChat) && (
        <Card>
          <Label bold>{g.phase === 'night' ? t.game.vampireChat : t.game.chat}</Label>
          {g.chat.filter((m) => (m.channel === 'vampire') === (g.phase === 'night')).slice(-30).map((m) => (
            <Label key={m.id}>{name(m.from)}: {m.text}</Label>
          ))}
          {g.canChat && (
            <Row>
              <Field value={draft} onChangeText={setDraft} placeholder={t.game.message}
                maxLength={CHAT_LIMIT} onSubmitEditing={send} />
              <Button small label={t.game.send} onPress={send} />
            </Row>
          )}
        </Card>
      )}

      {g.notes.length > 0 && (
        <Card>
          <Label bold>{t.game.notes}</Label>
          {g.notes.map((n) => (
            <Label key={n.player}>
              {name(n.player)}: {n.lines.map((l) => `${l.about ? `${name(l.about)} — ` : ''}${l.text}`).join(' · ')}
            </Label>
          ))}
        </Card>
      )}

      {g.phase !== 'over' && (
        <Notebook value={notes} alive={g.you.alive} people={g.players.filter((p) => p.id !== g.you.id)}
          onChange={(about, text) => {
            setNotes({ ...notes, [about]: text });
            room.session.current?.send({ t: 'note', about, text });
          }} />
      )}

      {g.phase === 'over' && room.isHost && (
        <Button label={t.game.again} onPress={() => room.host.current?.backToLobby()} />
      )}
      <Button small label={t.ui.leave} onPress={() => room.leave()} />
          </ScrollView>
        )}
      </KeyboardAvoidingView>

      {hanged && hangShown && seenHang !== g.day && <HangCard game={g} player={hanged} onClose={() => setSeenHang(g.day)} />}
      {credits && (
        <Credits game={g} isHost={room.isHost} onMenu={() => room.leave()}
          onLobby={() => room.host.current?.backToLobby()} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  hud: { position: 'absolute', top: 12, left: 44, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 8 },
  side: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, flexDirection: 'row', justifyContent: 'flex-end' },
  buttons: { justifyContent: 'flex-end', alignItems: 'flex-end', gap: 8, padding: 10 },
  panel: { flexGrow: 0, borderTopLeftRadius: 18, borderBottomLeftRadius: 18 },
  content: { padding: 12, paddingRight: 36, gap: 10, paddingBottom: 24 },
});
