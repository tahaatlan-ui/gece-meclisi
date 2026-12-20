import { useEffect, useRef, useState } from 'react';
import { Image, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Radio } from '../ui/Radio';
import { NightSky } from '../ui/NightSky';
import { Weather } from '../ui/Weather';
import { useKeepAwake } from 'expo-keep-awake';
import { play } from '../audio/sounds';
import type { SoundId } from '../audio/types';
import { useI18n } from '../i18n';
import { BOMBS_NEEDED, type Clue } from '../game/engine';
import { ROLES } from '../game/roles';
import { useScale, useSettings } from '../store/settings';
import { useStats } from '../store/stats';
import { symbolMap } from '../game/symbols';
import { BELL_GOAL, LAMP_GOAL } from '../game/ghost';
import { ACHIEVEMENTS, type AchievementId } from '../game/stats';
import { Credits } from '../ui/Credits';
import { HangCard } from '../ui/HangCard';
import { HouseLabels } from '../ui/HouseLabels';
import type { RoomStore } from '../store/useRoom';
import { Button, Label, Press } from '../ui/components';
import { ChatPanel } from '../ui/ChatPanel';
import { NotePaper, NoteTab } from '../ui/NotePaper';
import { RoleCard } from '../ui/RoleCard';
import { Findings, findingSign } from '../ui/Findings';
import { ROLE_ICONS } from '../ui/roleIcons';
import { SERIF, useTheme } from '../ui/theme';
import { cutsceneCues, cutsceneSeconds } from '../three/cutscenes';
import { useStage } from '../three/SceneStage';
import { BLAST_GAP, BLAST_START, cutsceneFrame, gallowsFrame, GALLOWS_SECONDS, replayFrame, TRAPDOOR_AT, villageFrame } from '../three/stage';
import { windowScenes } from '../game/events';
import { replayCues, timeline } from '../game/replay';

export function Game({ room }: { room: RoomStore }) {
  const { t } = useI18n();
  const g = room.game!;
  const [seconds, setSeconds] = useState(0);
  const [note, setNote] = useState(g.myNote);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const { settings } = useSettings();
  const scale = useScale();
  const { add: addStats } = useStats();
  const [unlocked, setUnlocked] = useState<AchievementId[]>([]);
  /** Ekrandaki asılma kartı; aşama değişse de kapatılana kadar (en çok 9 sn) durur. */
  const [card, setCard] = useState<string | null>(null);
  const [film,seek]=useState(-1);
  const [rolling,run]=useState(false);
  const filmClock=useRef({index:-1,prev:0,t:0});
  useEffect(()=>{if(film<0)filmClock.current.index=-1;},[film]);
  const [credits, setCredits] = useState(false);
  const [sheet, setSheet] = useState<'role' | 'note' | 'findings' | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [readChat, setReadChat] = useState(0);
  const theme = useTheme();
  useKeepAwake();
  const screen = useWindowDimensions();
  const chatWidth = Math.min(340, Math.round(screen.width * 0.34));
  const column = Math.min(220, Math.max(160, Math.round(screen.width * 0.2)));

  useEffect(() => {
    const update = () => setSeconds(Math.max(0, Math.ceil((room.endsAt - Date.now()) / 1000)));
    update();
    const timer = setInterval(update, 250);
    return () => clearInterval(timer);
  }, [room.endsAt]);

  const player = (id: string) => g.players.find((p) => p.id === id)!;
  const symbols = settings.colorBlind ? symbolMap(g.players.map((p) => p.id)) : null;
  const name = (id: string) => `${symbols ? `${symbols[id]} ` : ''}${player(id).name}`;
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
    const text = c.kind === 'went' ? t.game.wentTo : c.kind === 'failed' ? t.game.failed
      : c.kind === 'snare' ? (c.yes ? t.game.snareYes : t.game.snareNo)
      : c.kind === 'vampire' ? (c.yes ? t.game.seenYes : t.game.seenNo)
      : c.kind === 'trace' ? (c.yes ? t.game.traceYes : t.game.traceNo)
      : c.kind === 'visitors' ? (c.ids.length ? t.game.visitors.replace('{list}', c.ids.map(name).join(', ')) : t.game.noVisitors)
      : c.to ? t.game.trackTo.replace('{house}', name(c.to)) : t.game.trackHome;
    return fill(text, name(c.target));
  };

  const choose = (target: string | null) =>
    room.session.current?.send({ t: 'act', target, phase: g.phase, day: g.day });

  const events = g.events.map((e) => e.kind);
  // Gece sonunda önce canlandırma oynar (gidişin ve gelen gölgeler), sonra varsa yakın sahne.
  const [playedDay, setPlayedDay] = useState(0);
  const replayMs = g.phase === 'dawn' && g.replay.length ? timeline(g.replay).total * 1000 : 0;
  const replaying = replayMs > 0 && playedDay !== g.day;
  useEffect(() => {
    if (!replayMs) return;
    const timer = setTimeout(() => setPlayedDay(g.day), replayMs);
    return () => clearTimeout(timer);
  }, [g.day, replayMs]);
  // Gece sahneleri hâlâ geceyken oynar; sonradan yalnızca Avcı'nın atışı gösterilir.
  const scenes = windowScenes(g.events, g.phase === 'dawn');
  const cutscene = scenes.length > 0 && !replaying && (g.phase === 'dawn' || announcing);
  const hanged = g.phase === 'result' && g.votes ? g.deaths[0] : undefined;
  const nightTime = g.phase === 'night' || g.phase === 'dawn';

  const inVillage = !hanged && !cutscene && !replaying;
  // Eve/meydana yürüyüş yalnızca akşam ya da sabah ilk olduğunda oynar; gece biterken
  // herkes yeniden dışarı çıkmaz.
  const mood = `${g.day}-${nightTime}`;
  const villageClip = `village-${mood}`;
  const depart = useRef({ mood: '', clip: '' });
  if (!inVillage) depart.current.clip = '';
  else if (depart.current.mood !== mood) depart.current = { mood, clip: villageClip };
  else if (depart.current.clip !== villageClip) depart.current.clip = '';
  const commute = depart.current.clip === villageClip;

  // Sabah bombayla yıkılan evler tek tek patlar: her patlamada ses çalar, ev yıkık hâline geçer.
  const [blasted, setBlasted] = useState({ key: '', count: 0 });
  const blastKey = `${g.day}-${g.blasts.join()}`;
  const blastsNow = g.phase === 'morning' && inVillage ? g.blasts : [];
  useEffect(() => {
    if (!blastsNow.length) return;
    const timers = blastsNow.flatMap((_, n) => [
      setTimeout(() => play('boom'), (BLAST_START + n * BLAST_GAP) * 1000),
      setTimeout(() => setBlasted({ key: blastKey, count: n + 1 }), (BLAST_START + n * BLAST_GAP + 0.3) * 1000),
    ]);
    return () => timers.forEach(clearTimeout);
  }, [g.phase, g.day, blastsNow.length > 0]);
  const shown = blasted.key === blastKey ? blasted.count : 0;
  const players = g.players.map((p) => {
    const n = blastsNow.indexOf(p.id);
    return n >= 0 && n < shown ? { ...p, ruined: true } : p;
  });

  // Gece sahneleri hep gece, idam hep gündüz ışığında; köy aşamaya göre kararır ve aydınlanır.
  const [lift,setLift]=useState(0);
  useEffect(()=>{
    setLift(0);
    if(!commute||!nightTime||!inVillage||settings.battery)return;
    const start=performance.now();
    const id=setInterval(()=>{
      const k=(performance.now()-start)/3000;
      setLift(k<1?Math.sin(Math.PI*k)**2:0);
      if(k>=1)clearInterval(id);
    },40);
    return ()=>clearInterval(id);
  },[commute,nightTime,inVillage,settings.battery,villageClip]);
  const ruins=useRef({id:g.matchId,days:{} as Record<string,number>});
  if(ruins.current.id!==g.matchId)ruins.current={id:g.matchId,days:{}};
  for(const p of players)if(!p.alive)ruins.current.days[p.id]??=g.day;
  const village = (time: number) => villageFrame({
    players,lift, day:g.day,abandoned:ruins.current.days,left: 146, you: g.you.id, night: nightTime, blasts: blastsNow, fallen: g.fallen, lampsOff: g.lamps,
    selected: g.phase === 'day' ? null : g.action?.chosen ?? null, commute,
  }, time);
  const night_ = (time: number) => replayFrame({ players: g.players, you: g.you.id, night: true, selected: null }, g.replay, time);
  const gallows = (id: string) => (time: number) => gallowsFrame(player(id).character, false, time);
  const window_ = (time: number) => cutsceneFrame(scenes.length ? scenes : ['died'], player(g.you.id).character, true, time);
  const scene = hanged ? gallows(hanged) : cutscene ? window_ : replaying ? night_ : village;

  const clip = hanged ? `hang-${g.day}`
    : cutscene ? `cut-${g.day}-${scenes.join()}`
    : replaying ? `night-${g.day}` : villageClip;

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
      // Davul, kapak, ardından ağır bir çan.
      ? [{ at: 100, sound: 'drum' as const }, { at: TRAPDOOR_AT * 1000, sound: 'trap' as const }, { at: TRAPDOOR_AT * 1000 + 700, sound: 'toll' as const }]
      : cutscene ? cutsceneCues(scenes) : replaying ? replayCues(g.replay) : [];
    const timers = cues.map((c) => setTimeout(() => play(c.sound), c.at));
    return () => timers.forEach(clearTimeout);
  }, [clip]);

  // Oyun bitince (varsa son gece animasyonundan sonra) jenerik başlar.
  useEffect(() => {
    if (g.phase !== 'over') return setCredits(false);
    const timer = setTimeout(() => setCredits(true), 2500);
    return () => clearTimeout(timer);
  }, [g.phase]);

  // Oyun bitince sayılır; yeni başarımlar kısa süre gösterilir.
  useEffect(() => {
    if (g.phase !== 'over') return;
    const fresh = addStats(g);
    if (!fresh.length) return;
    setUnlocked(fresh);
    const timer = setTimeout(() => setUnlocked([]), 9000);
    return () => clearTimeout(timer);
  }, [g.phase]);

  // Hayaletlerden biri çanı çalınca herkesin telefonunda çalar.
  const bellSeen = useRef(g.bell);
  useEffect(() => {
    if (g.bell !== bellSeen.current) play('toll');
    bellSeen.current = g.bell;
  }, [g.bell]);
  const ghostOn = !g.you.alive && g.ghost && g.phase !== 'over' && g.phase !== 'reveal' && g.phase !== 'hunter';
  const haunt = (kind: 'lamp' | 'bell') => room.session.current?.send({ t: 'ghost', kind });

  // Not kartı idam sahnesi bitince açılır.
  const [hangShown, setHangShown] = useState(false);
  useEffect(() => {
    setHangShown(false);
    if (!hanged) return;
    const timer = setTimeout(() => setHangShown(true), GALLOWS_SECONDS * 1000);
    return () => clearTimeout(timer);
  }, [hanged]);

  useEffect(() => {
    if (!hanged || !hangShown) return;
    setCard(hanged);
  }, [hanged, hangShown]);
  useEffect(() => {
    if (!card) return;
    const timer = setTimeout(() => setCard(null), 9000);
    return () => clearTimeout(timer);
  }, [card]);

  // Sohbeti oyuncu açar; aşama değişince kapanır (tartışmadan oylamaya geçerken açık kalır).
  useEffect(() => {
    if (g.phase !== 'vote') setChatOpen(false);
  }, [g.phase]);
  /** Bu gece öğrenilenleri sabah göstermek için. */
  const known = useRef(g.seen.length);
  if (g.phase === 'night') known.current = g.seen.length;

  const tip = !g.you.alive ? t.tips.dead
    : g.phase === 'reveal' ? t.tips.reveal
    : g.phase === 'night' ? (g.you.locked ? t.tips.nightLocked : isVampire ? t.tips.nightVampire : t.tips.night)
    : g.phase === 'morning' ? t.tips.morning
    : g.phase === 'day' ? t.tips.day
    : g.phase === 'vote' ? t.tips.vote
    : null;

  // Arkadaki sahne önceden hazırlansın ki geçişlerde takılma olmasın.
  const next = g.phase === 'vote' ? gallows(g.you.id)
    : g.phase === 'night' || replaying ? window_
    : (hanged && hangShown) || cutscene ? village
    : undefined;

  // Sohbet köyün üstüne açılır: köy ve isim levhaları yerinden oynamaz.
  // Yaşayan yalnızca o anın kanalını, ölü her şeyi (hayaletleri de) görür.
  const channel = g.phase === 'night' ? 'vampire' : 'village';
  // Gündüz vampirler "/" ile yazdıklarını da görür (sunucu yalnızca onlara gönderir).
  const heard = g.you.alive ? g.chat.filter((m) => m.channel === channel || (channel === 'village' && m.channel === 'vampire')) : g.chat;
  const hasChat = g.canChat || heard.length > 0;
  // Karanlık temalı telefonda oyun gece köyüyle açılır; herkesin kendi ekranı, oyunu etkilemez.
  const nightAmount = hanged ? 0 : cutscene || replaying || nightTime || (g.phase === 'reveal' && theme.isDark) ? 1 : 0;
  // Köy sağdaki bildirim sütununun solunda kalır: ev etiketleri ve oy sayıları örtülmez.
  const villageInset = inVillage ? column + 8 : 0;
  const event=g.phase==='over' && credits && !card ? g.story?.[film] : undefined;
  const filmFrame=(elapsed:number)=>{
    const clock=filmClock.current;
    if(clock.index!==film){
      clock.index=film;clock.prev=0;clock.t=rolling?0:2.7;
    }
    if(elapsed>0){
      if(rolling)clock.t+=Math.max(0,elapsed-clock.prev);
      clock.prev=elapsed;
    }
    const time=clock.t;
    if(!event)return village(time);
    if(event.t==='hang')return gallows(event.target)(time);
    const cast=g.players.map(p=>({...p,alive:true,ruined:false}));
    const input={players:cast,you:'actor' in event?event.actor:g.you.id,night:true,selected:null,commute:false};
    if(event.t==='attack'||event.t==='block'||event.t==='trap'||event.t==='bomb'||event.t==='vampireCheck'||event.t==='traceCheck'){
      const deed=event.t==='attack'?(event.by==='vampire'?'bite':'knife'):event.t==='vampireCheck'?'seer':event.t==='traceCheck'?'inspect':event.t;
      return replayFrame(input,[{t:'go',house:event.target,deed}],time);
    }
    return villageFrame({...input,night:false,blasts:event.t==='blast'?event.dead:[]},time);
  };
  useStage(event ? {frame:filmFrame,clip:'story-'+film,night:event.t==='hang'||event.t==='blast'||event.t==='noHang'?0:1,inset:Math.round(screen.width*.45)} :
    { frame: scene, clip, night: nightAmount, next, inset: villageInset });

  const special = g.phase === 'night' && !!g.action && (g.action.kind === 'vest' || g.action.kind === 'bomb') && g.action.targets.includes(g.you.id);
  const pick = (id: string) => {
    if (!g.action) return;
    // Kendi evine dokunmak yelek giymek ya da bomba patlatmak sayılmasın; bunların düğmesi var.
    if (id === g.you.id && (special || !g.action.targets.includes(id))) choose(null);
    else choose(id);
  };
  const tappable = g.action && g.action.kind !== 'ready' ? (g.phase === 'night' ? [...g.action.targets, g.you.id] : g.action.targets) : [];

  const tally: Record<string, number> = {};
  for (const target of Object.values(g.votes ?? {})) if (target) tally[target] = (tally[target] ?? 0) + 1;
  const marks: Record<string, string> = {};
  for (const c of g.seen) {
    const sign = findingSign(c);
    if (sign) marks[c.target] = sign;
  }
  const names = Object.fromEntries(g.players.map((p) => [p.id, {
    name: `${symbols ? `${symbols[p.id]} ` : ''}${p.online ? p.name : `${p.name} ⚠`}`, mine: p.id === g.you.id, dead: !p.alive, votes: tally[p.id],
    icon: p.role && p.id !== g.you.id ? ROLE_ICONS[p.role] : undefined,
    // Daha önce baktığın evler işaretli kalır (en son sonuç).
    mark: marks[p.id],
  }]));

  // Kimin kime oy verdiği; geceleri vampirlerin seçimleri.
  const picks = g.phase === 'night' || g.phase === 'vote' || g.phase === 'result'
    ? Object.entries((g.phase === 'night' ? g.packPicks : g.votes) ?? {}).flatMap(([id, target]) => {
        if (!target && g.phase === 'night') return [];
        const block = g.phase === 'night' && player(id).role === 'engelleyici' ? '🔒 ' : '';
        return [`${name(id)} → ${block}${target ? name(target) : t.game.skip}`];
      })
    : [];

  // Oylama sonucu: kim kaç oy aldı, oyları kimler verdi.
  const ballot = (() => {
    const by = new Map<string | null, string[]>();
    for (const [voter, target] of Object.entries(g.votes ?? {})) by.set(target, [...(by.get(target) ?? []), voter]);
    const rows = [...by].map(([target, voters]) => ({ target, voters, top: false }));
    rows.sort((a, b) => (a.target === null ? 1 : b.target === null ? -1 : b.voters.length - a.voters.length));
    if (rows[0]?.target && rows[0].voters.length > (rows[1]?.voters.length ?? 0)) rows[0].top = true;
    return rows;
  })();

  const notices: string[] = [];
  if (g.phase === 'dawn' && !cutscene && !replaying) notices.push(t.game.dawnWait);
  if (announcing) {
    if (g.deaths.length === 0) notices.push(g.phase === 'result' && g.votes ? t.game.noHang : t.game.nobody);
    for (const id of g.deaths) {
      const role = player(id).role;
      notices.push(`${fill(g.phase === 'result' && g.votes ? t.game.hanged : t.game.died, name(id))}${role ? ` (${t.roles[role].name})` : ''}`);
    }
    for (const e of g.events) notices.push(t.events[e.kind]);
  }
  if (g.phase === 'morning') notices.push(...g.seen.slice(known.current).filter((c) => c.kind !== 'went' && c.kind !== 'failed').map(clue));
  if (g.phase === 'hunter' && !g.action) notices.push(t.game.hunterWait);
  if (g.phase === 'over' && g.winner) notices.push(t.game.win[g.winner]);
  if (g.phase === 'night' && g.you.locked) notices.push(t.game.locked);

  const roleLines = [
    ...(!g.you.alive ? [t.game.dead] : []),
    ...(isVampire ? [t.game.packHint] : []),
    ...(g.you.vests !== null ? [t.game.vests.replace('{n}', String(g.you.vests))] : []),
    ...(g.bombs ? [`${t.game.bombs.replace('{n}', String(g.bombs.length)).replace('{need}', String(BOMBS_NEEDED))}${g.bombs.length ? `: ${g.bombs.map(name).join(', ')}` : ''}`] : []),
  ];

  const messages = heard.slice(-30)
    .map((m) => ({ id: m.id, name: `${m.channel === 'ghost' ? '👻 ' : m.channel === 'vampire' && g.phase !== 'night' ? '🦇 ' : ''}${name(m.from)}`, text: m.text, mine: m.from === g.you.id }));
  const last = messages.length ? messages[messages.length - 1].id : 0;
  if (chatOpen && last > readChat) setReadChat(last);

  return (
    <View style={styles.fill}
      onLayout={(e: { nativeEvent: { layout: { width: number; height: number } } }) => setSize(e.nativeEvent.layout)}>
      {!event && <>
      {inVillage && nightTime && !settings.weather && !settings.battery && <NightSky/>}
      {inVillage && settings.weather>0 && <Weather mode={settings.weather} night={nightTime} low={!!settings.battery||settings.quality==='low'} />}
      {inVillage && (
        <HouseLabels frame={village(0)} size={size} inset={villageInset} names={names}
          targets={tappable} chosen={g.action?.chosen} onPick={tappable.length ? pick : undefined} />
      )}

      <View style={[styles.hud, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.phase, { color: theme.accent }]}>{t.game.phase[g.phase]}</Text>
        <Label muted center>
          {g.day > 0 ? t.game.day.replace('{n}', String(g.day)) : ''}
          {g.phase !== 'over' ? `  ⏳ ${seconds}` : ''}
        </Label>
        <Press label={t.roles[g.you.role].name} onPress={() => setSheet('role')} style={styles.badge}>
          <Image source={ROLE_ICONS[g.you.role]} style={[styles.emblem, !g.you.alive && styles.faded]} />
          <Text style={[styles.role, { color: theme.gold }]}>{g.you.alive ? '' : '✝ '}{t.roles[g.you.role].name}</Text>
        </Press>
        <Radio room={room} seconds={seconds} />
      </View>

      {room.reconnecting && (
        <View style={[styles.banner, { backgroundColor: theme.bg, borderColor: theme.gold }]} pointerEvents="none">
          <Text style={[styles.bannerText, { color: theme.text, fontSize: 14 * scale }]}>📡 {t.game.reconnecting}</Text>
        </View>
      )}

      {g.phase !== 'over' && (
        <View style={styles.note}>
          {ghostOn && g.ghost && (
            <View style={[styles.ghost, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Label muted>👻 {t.game.ghostTasks}</Label>
              <Button small label={`🕯 ${t.game.ghostLamp} ${Math.min(g.ghost.lamp, LAMP_GOAL)}/${LAMP_GOAL}`} onPress={() => haunt('lamp')} />
              <Button small label={`🔔 ${t.game.ghostBell} ${Math.min(g.ghost.bell, BELL_GOAL)}/${BELL_GOAL}`} onPress={() => haunt('bell')} />
            </View>
          )}
          {g.seen.length > 0 && <Button small label={`🔎 ${t.game.findings}`} onPress={() => setSheet('findings')} />}
          <NoteTab written={note.replace(/Gün\s*\d+:/g, '').trim().length > 0} onPress={() => setSheet('note')} />
        </View>
      )}

      {g.phase === 'result' && g.votes && ballot.length > 0 && (
        <View style={[styles.ballot, { backgroundColor: theme.bg, borderColor: theme.gold }]} pointerEvents="none">
          <Text style={[styles.ballotTitle, { color: theme.gold }]}>🗳 {t.game.voteResult}</Text>
          {ballot.map((row) => (
            <View key={row.target ?? 'skip'} style={styles.ballotRow}>
              <Text style={[styles.ballotTarget, { color: row.top ? theme.gold : theme.text, fontSize: 14 * scale }]}>
                {row.target ? name(row.target) : t.game.abstained} · {t.game.voteCount.replace('{n}', String(row.voters.length))}
              </Text>
              <Text style={[styles.ballotVoters, { color: theme.muted, fontSize: 12.5 * scale }]}>← {row.voters.map(name).join(', ')}</Text>
            </View>
          ))}
        </View>
      )}
      <View style={[styles.column, { width: column, right: 8 }]} pointerEvents="box-none">
        <View style={styles.stack} pointerEvents="none">
          {!cutscene && !hanged && !replaying && notices.map((text, i) => (
            <Text key={i} style={[styles.notice, { backgroundColor: theme.bg, borderColor: theme.gold, color: theme.text, fontSize: 13 * scale }]}>{text}</Text>
          ))}
          {settings.tips && tip && inVillage && !chatOpen && (
            <Text style={[styles.tip, { backgroundColor: theme.card, color: theme.muted, fontSize: 11.5 * scale }]}>💡 {tip}</Text>
          )}
        </View>

        <View style={styles.stack} pointerEvents="box-none">
          {inVillage && g.action?.kind === 'ready' && g.ready && (
            <Button primary={!g.action.chosen} selected={!!g.action.chosen}
              label={`${g.action.chosen ? '✓ ' : ''}${t.game.ready}  ${g.ready.count}/${g.ready.total}`}
              onPress={() => choose(g.action!.chosen ? null : g.you.id)} />
          )}
          {inVillage && g.action && g.action.kind !== 'ready' && (
            <View style={[styles.action, { backgroundColor: theme.bg, borderColor: theme.gold }]}>
              <Label bold center>{pickTitle}</Label>
              <Label muted center>
                {!g.action.done ? t.game.tapHouse
                  : g.action.chosen === null ? (g.phase === 'night' ? t.game.stayed : t.game.confirmed)
                  : g.action.chosen === g.you.id ? optionLabel(g.you.id)
                  : `✓ ${name(g.action.chosen)}`}
              </Label>
              {special && <Button small label={optionLabel(g.you.id)} selected={g.action.chosen === g.you.id} onPress={() => choose(g.you.id)} />}
              {g.phase === 'vote' && <Button small label={t.game.voteSelf} selected={g.action.chosen === g.you.id} onPress={() => choose(g.you.id)} />}
              <Button small label={g.phase === 'night' ? t.game.stay : t.game.skip}
                selected={g.action.done && g.action.chosen === null} onPress={() => choose(null)} />
            </View>
          )}
          {inVillage && picks.length > 0 && g.phase !== 'result' && (
            <View style={[styles.picks, { backgroundColor: theme.card }]} pointerEvents="none">
              {picks.map((line) => <Text key={line} style={[styles.pick, { color: theme.muted, fontSize: 10.5 * scale }]}>{line}</Text>)}
            </View>
          )}
          <View style={styles.buttons} pointerEvents="box-none">
            {hasChat && !chatOpen && g.phase !== 'over' && (
              <Button small label={`💬${last > readChat ? ' ●' : ''}`} onPress={() => setChatOpen(true)} />
            )}
          </View>
        </View>
      </View>

      {chatOpen && hasChat && (
        <ChatPanel width={chatWidth} messages={messages}
          title={!g.you.alive ? t.game.ghostChat : g.phase === 'night' ? t.game.vampireChat : t.game.chat}
          onSend={g.canChat ? (text) => room.session.current?.send({ t: 'chat', text }) : undefined}
          onClose={() => setChatOpen(false)} />
      )}

      {sheet === 'note' && g.phase !== 'over' && (
        <NotePaper value={note} saved={note !== '' && g.myNote === note} alive={g.you.alive} day={g.day}
          onClose={() => {
            room.session.current?.send({ t: 'note', text: note });
            setSheet(null);
          }}
          others={g.notes.map((n) => ({ name: name(n.player), text: n.text }))}
          onChange={(text) => {
            setNote(text);
            room.session.current?.send({ t: 'note', text });
          }} />
      )}
      {sheet === 'findings' && (
        <Findings onClose={() => setSheet(null)}
          rows={[...g.seen].reverse().map((c) => ({ day: c.day, sign: findingSign(c), text: clue(c) }))} />
      )}
      {sheet === 'role' && (
        <RoleCard role={g.you.role} goal={t.goals[ROLES[g.you.role].goal]} lines={roleLines}
          onClose={() => setSheet(null)} onLeave={room.leaveGame} />
      )}

      {unlocked.length > 0 && (
        <View style={[styles.banner, styles.achievements, { backgroundColor: theme.bg, borderColor: theme.gold }]} pointerEvents="none">
          {unlocked.filter((id) => ACHIEVEMENTS.includes(id)).map((id) => (
            <Text key={id} style={[styles.bannerText, { color: theme.gold, fontSize: 14 * scale }]}>🏆 {t.game.unlocked}: {t.stats.list[id].name}</Text>
          ))}
        </View>
      )}

      {card && <HangCard game={g} player={card} onClose={() => setCard(null)} />}
      </>}
      {credits && !card && (
        <Credits index={film} seek={seek} running={rolling} run={run} onVote={target=>room.session.current?.send({t:'mvp',target})} game={g} isHost={room.isHost} onMenu={room.leaveGame}
          onLobby={() => room.host.current?.backToLobby()} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  hud: { position: 'absolute', top: 8, left: 14, width: 124, borderWidth: 1, borderRadius: 16, paddingHorizontal: 8, paddingVertical: 8, alignItems: 'center' },
  phase: { fontSize: 21, fontWeight: '800', fontFamily: SERIF, textAlign: 'center' },
  badge: { alignItems: 'center', gap: 2, marginTop: 6 },
  emblem: { width: 58, height: 58 },
  faded: { opacity: 0.45 },
  role: { fontSize: 13, fontWeight: '800', fontFamily: SERIF, textAlign: 'center' },
  note: { position: 'absolute', left: 40, bottom: 14, gap: 8, alignItems: 'flex-start' },
  column: { position: 'absolute', top: 8, bottom: 8, justifyContent: 'space-between' },
  stack: { gap: 6 },
  notice: { borderWidth: 1, borderRadius: 11, paddingHorizontal: 10, paddingVertical: 6, fontWeight: '700', fontSize: 13, textAlign: 'center', overflow: 'hidden' },
  tip: { borderRadius: 11, paddingHorizontal: 9, paddingVertical: 5, fontSize: 11.5, opacity: 0.92, overflow: 'hidden' },
  action: { borderWidth: 1.5, borderRadius: 14, padding: 8, gap: 5, alignItems: 'stretch', opacity: 0.96 },
  ballot: { position: 'absolute', right: 16, top: 84, width: 240, gap: 6, borderRadius: 12, borderWidth: 2, padding: 10 },
  ballotTitle: { fontSize: 15, fontWeight: '800', textAlign: 'center' },
  ballotRow: { gap: 1 },
  ballotTarget: { fontSize: 14, fontWeight: '800' },
  ballotVoters: { fontSize: 12.5 },
  picks: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 10, borderRadius: 10, padding: 6, opacity: 0.92 },
  pick: { fontSize: 10.5 },
  banner: { position: 'absolute', top: 10, alignSelf: 'center', borderWidth: 1.5, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 8, gap: 2 },
  achievements: { top: 54 },
  bannerText: { fontWeight: '800', textAlign: 'center' },
  ghost: { borderWidth: 1, borderRadius: 12, padding: 8, gap: 6, alignItems: 'stretch' },
  buttons: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
});
