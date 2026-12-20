import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useI18n } from '../i18n';
import type { GameView } from '../game/engine';
import type { StoryEntry } from '../game/story';
import { play } from '../audio/sounds';

function Jester({name}:{name:string}){
  const v=useRef(new Animated.Value(0)).current;
  useEffect(()=>{
    const a=Animated.timing(v,{toValue:1,duration:1550,useNativeDriver:true});
    a.start();return ()=>a.stop();
  },[v]);
  return <Animated.Text style={[styles.line,{color:'#ffce65',transform:[
    {rotate:v.interpolate({inputRange:[0,.35,.68,1],outputRange:['-14deg','11deg','-6deg','0deg']})},
    {scale:v.interpolate({inputRange:[0,.45,1],outputRange:[.4,1.32,1]})}
  ]}]}>✦ 🃏 {name} ✦</Animated.Text>;
}

/** Saniyede kayan nokta sayısı. */
const SPEED = 45;

interface Props {
  index:number;
  seek:(index:number)=>void;
  running:boolean;
  run:(on:boolean)=>void;
  onVote: (target:string)=>void;
  game: GameView;
  isHost: boolean;
  onLobby: () => void;
  onMenu: () => void;
}

/** Film sonu jeneriği: ekran kararır, olanlar aşağıdan yukarı akar, sonunda düğmeler kalır. */
export function Credits({ index,seek,running,run,onVote, game, isHost, onLobby, onMenu }: Props) {
  const { t, lang } = useI18n();
  const { height } = useWindowDimensions();
  const [length, setLength] = useState(0);
  const fade = useRef(new Animated.Value(0)).current;
  const scroller = useRef<ScrollView>(null);
  const offset = useRef(0);
  const auto = useRef(true);

  const dissolve = useRef(new Animated.Value(1)).current;
  const end = Math.max(0, length - height);

  useEffect(() => {
    Animated.timing(fade, { toValue: 1, duration: 1200, useNativeDriver: true }).start();
  }, []);
  // Kendiliğinden akar; sonuna varınca ya da parmak değince durur, sonra elle kaydırılabilir.
  useEffect(() => {
    if (!length || index>=0 || !auto.current) return;
    let last = Date.now();
    const start = last + 1200;
    const id = setInterval(() => {
      const now = Date.now();
      if (!auto.current || now < start) { last = now; return; }
      offset.current = Math.min(end, offset.current + ((now - last) / 1000) * SPEED);
      last = now;
      scroller.current?.scrollTo({ y: offset.current, animated: false });
      if (offset.current >= end) { auto.current = false; clearInterval(id); }
    }, 33);
    return () => clearInterval(id);
  }, [length,index]);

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
      default: return fill(s[e.t]);
    }
  };
  const story = game.story ?? [];
  const days = [...new Set(story.map((e) => e.day))];
  const labels = {
    tr: ['Tekrar','Jenerik','Kritik hamleler','Oylar','Oynat','Duraklat','Rövanş'],
    en: ['Replay','Credits','Key moves','Ballots','Play','Pause','Rematch'],
    es: ['Repetición','Créditos','Jugadas clave','Votos','Reproducir','Pausa','Revancha'],
  }[lang];
  const entry = story[index];
  useEffect(() => {
    if (!entry) return;
    dissolve.setValue(0);
    const anim = Animated.timing(dissolve, {toValue:1,duration:390,useNativeDriver:true});
    anim.start();
    return () => anim.stop();
  }, [index]);
  useEffect(() => {
    if (!running || index < 0) return;
    const timer = setTimeout(() => {
      if(index+1 < story.length) seek(index+1);
      else run(false);
    }, 5800);
    return () => clearTimeout(timer);
  }, [running,index,story.length]);
  const ballots = (day:number) => game.ballots?.find(b=>b.day===day);
  const votes = (day:number) => {
    const b = ballots(day);
    return b ? <Text style={styles.muted}>{labels[3]} · {Object.entries(b.votes).map(([a,v])=>name(a)+' → '+(v?name(v):'—')).join('   ')}</Text> : null;
  };
  const score=(id:string)=>Object.values(game.acclaim??{}).filter(v=>v===id).length;
  const best=Math.max(0,...game.players.map(p=>score(p.id)));
  const highlights = story.flatMap((e,i)=>e.t==='attack' && e.saver || e.t==='hunter' || e.t==='blast' || e.t==='hang' ? [i] : []);
  const press = (action: () => void) => () => { play('tap'); action(); };
  const button = (label: string, action: () => void) => (
    <Pressable accessibilityRole="button" style={[styles.button,index>=0 && {width:'auto',minWidth:46,paddingHorizontal:12,paddingVertical:8,margin:3}]} onPress={press(action)}>
      <Text style={styles.line}>{label}</Text>
    </Pressable>
  );

  if (entry) return (
    <View style={[styles.screen,{left:'55%',backgroundColor:'rgba(9,6,16,.93)'}]}>
      <ScrollView ref={scroller} contentContainerStyle={{alignItems:'center',padding:22}}>
        <Text style={styles.sub}>{t.game.day.replace('{n}', String(entry.day))}   ·   {index+1} / {story.length}</Text>
        <Animated.View style={{opacity:dissolve,alignItems:'center',paddingVertical:14,transform:[{translateY:dissolve.interpolate({inputRange:[0,1],outputRange:[10,0]})}]}}>
          <Text style={[styles.head,{marginTop:0,fontSize:17}]}>{describe(entry)}</Text>
          {entry.t==='attack' && entry.saver && <Text style={styles.line}>✦ {name(entry.saver)}</Text>}
          {(entry.t==='hang'||entry.t==='noHang') && votes(entry.day)}
        </Animated.View>
        <View style={{flexDirection:'row',flexWrap:'wrap',justifyContent:'center'}}>
          {button('◀',()=>{run(false);seek(Math.max(0,index-1));})}
          {button(running?labels[5]:labels[4],()=>{if(!running && index===story.length-1) seek(0);run(!running);})}
          {button('▶',()=>{run(false);seek(Math.min(story.length-1,index+1));})}
          {button(labels[1],()=>{run(false);seek(-1);offset.current=0;})}
        </View>
        {highlights.length>0 && <Text style={styles.sub}>{labels[2]}</Text>}
        {highlights.map(i=><Pressable key={i} accessibilityRole="button" style={{padding:10}} onPress={()=>{run(false);seek(i);scroller.current?.scrollTo({y:0});}}>
          <Text style={styles.line}>{story[i].day} · {describe(story[i])}</Text>
        </Pressable>)}
      </ScrollView>
    </View>
  );
  return (
    <Animated.View style={[styles.screen, { opacity: fade }]}>
      <ScrollView ref={scroller} showsVerticalScrollIndicator={false} scrollEventThrottle={16}
        onScrollBeginDrag={() => { auto.current = false; }}
        onScroll={(e: { nativeEvent: { contentOffset: { y: number } } }) => { if (!auto.current) offset.current = e.nativeEvent.contentOffset.y; }}>
      <View style={[styles.roll, { paddingTop: height }]} onLayout={(e: { nativeEvent: { layout: { height: number } } }) => setLength(e.nativeEvent.layout.height)}>
        {game.players.filter(p=>p.role==='soytari'&&game.winnerIds.includes(p.id)).map(p=><Jester key={p.id} name={p.name}/>)}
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
            {votes(day)}
            {story.filter((e) => e.day === day).map((e, i) => <Text key={i} style={styles.line}>{describe(e)}</Text>)}
          </View>
        ))}

        <Text style={styles.title}>{t.story.end}</Text>
        <Text style={styles.head}>★ MVP {best>0 ? ' · '+game.players.filter(p=>score(p.id)===best).map(p=>p.name).join(', ') : ''}</Text>
        <View style={{flexDirection:'row',flexWrap:'wrap',justifyContent:'center',gap:6}}>
          {game.players.filter(p=>p.id!==game.you.id).map(p=>
            <Pressable key={p.id} accessibilityRole="button" style={{padding:12,borderRadius:10,backgroundColor:'#302238'}}
              onPress={()=>{auto.current=false;onVote(p.id);}}>
              <Text style={styles.line}>{game.acclaim?.[game.you.id]===p.id?'★ ':'☆ '}{p.name} · {score(p.id)}</Text>
            </Pressable>)}
        </View>
        {story.length>0 && button('▶ '+labels[0],()=>{auto.current=false;seek(0);run(true);})}
        {isHost ? button(labels[6]+' · '+t.story.lobby, onLobby) : <Text style={styles.muted}>{t.story.hostDecides}</Text>}
        {button(t.story.menu, onMenu)}
      </View>
      </ScrollView>

      <Pressable accessibilityRole="button" style={styles.skip} onPress={press(() => { auto.current = false; offset.current = end; scroller.current?.scrollTo({ y: end, animated: true }); })}>
        <Text style={styles.muted}>{t.story.skip} ⏭</Text>
      </Pressable>
    </Animated.View>
  );
}

// Jenerik her temada karanlıktır.
const styles = StyleSheet.create({
  screen: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(5,3,9,0.96)', overflow: 'hidden' },
  roll: { alignItems: 'center', paddingHorizontal: 40, paddingVertical: 30, gap: 8 },
  day: { alignItems: 'center', gap: 6 },
  title: { color: '#e8354a', fontSize: 34, fontWeight: '800', textAlign: 'center', marginVertical: 10 },
  head: { color: '#ffd36a', fontSize: 22, fontWeight: '700', marginTop: 34, marginBottom: 8, textAlign: 'center' },
  sub: { color: '#9a90ad', fontSize: 16, marginTop: 16 },
  line: { color: '#ece6f5', fontSize: 17, textAlign: 'center' },
  muted: { color: '#9a90ad', fontSize: 14, textAlign: 'center' },
  button: { borderWidth: 2, borderColor: '#c4283d', borderRadius: 12, paddingVertical: 14, width: 260, alignItems: 'center' },
  skip: { position: 'absolute', right: 30, bottom: 16, padding: 10 },
});
