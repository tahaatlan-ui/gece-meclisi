import { useEffect, useRef, useState } from 'react';
import { AppState, Platform, PermissionsAndroid, Pressable, Text } from 'react-native';
import { monitor, radio } from '../audio/radio';
import type { RoomStore } from '../store/useRoom';
import { useSettings } from '../store/settings';
import { useI18n } from '../i18n';

let epoch=0;
export function Radio({room,seconds}:{room:RoomStore;seconds:number}) {
  const {settings}=useSettings();
  const {lang}=useI18n();
  const g=room.game!;
  const channel=settings.voice && !room.reconnecting ? g.voiceChannel : null;
  const [active,setActive]=useState(false);
  const [denied,deny]=useState(false);
  const held=useRef(0);
  const stop=()=>{held.current=0;radio?.end();setActive(false);};
  useEffect(()=>{
    if(!radio || !settings.sound) return;
    if(g.phase==='morning' && AppState.currentState==='active')radio.dawn();
    if(!settings.narration)return;
    const speech:Partial<Record<typeof g.phase,string>>={
      night:'Gece çöktü. Köy uyurken gölgeler kapılara yaklaşıyor.',
      morning:'Gün ağardı. Meydanda kim eksik?',
      day:'Meclis toplandı. Şimdi söz sizin.',vote:'Karar vakti. Oyunuzu verin.',
      over:'Meclis dağıldı. Şimdi sırlar açığa çıkıyor.'
    };
    const line=speech[g.phase];
    const timer=setTimeout(()=>{if(line && AppState.currentState==='active')radio.speak(line);},g.phase==='morning'?1950:180);
    return ()=>{clearTimeout(timer);radio.speak('');};
  },[g.phase,g.day,settings.sound,settings.narration]);
  useEffect(()=>{
    if(!radio || !settings.sound || active || g.phase!=='vote' || seconds<1 || seconds>10) return;
    const beat=()=>{if(AppState.currentState==='active')radio.pulse();};
    beat();
    if(seconds<=5){const timer=setTimeout(beat,420);return ()=>clearTimeout(timer);}
  },[g.phase,seconds,settings.sound,active]);
  useEffect(()=>{
    if(!radio || !channel || !g.matchId) return;
    const matchId=g.matchId, day=g.day;
    const off=monitor(m=>{
      if(AppState.currentState==='active' && !held.current && m.channel===channel && m.day===day && m.matchId===matchId) radio.play(m.pcm);
    });
    const queue:{epoch:number;pcm:string}[]=[];
    const pump=()=>{
      const e=queue.shift();
      if(e&&held.current===e.epoch && AppState.currentState==='active')
        room.session.current?.send({t:'voice',channel,day,matchId,pcm:e.pcm});
    };
    const timer=Platform.OS==='ios'?setInterval(pump,20):undefined;
    const sub=radio.addListener('frame',e=>{
      if(held.current!==e.epoch)return;
      if(queue.length>=12)queue.shift();
      queue.push(e);
      if(!timer)pump();
    });
    const app=AppState.addEventListener('change',s=>{if(s!=='active'){stop();radio.quiet();radio.speak('');}});
    return ()=>{clearInterval(timer);off();sub.remove();app.remove();stop();radio.quiet();};
  },[channel,g.matchId,g.day]);
  useEffect(()=>{if(active){const timer=setTimeout(stop,20000);return ()=>clearTimeout(timer);}},[active]);
  if(!channel || !radio || !g.matchId)return null;
  const start=async()=>{
    const id=++epoch;
    held.current=id;
    try{
      if(Platform.OS==='ios'){
        if(!await radio.permission?.()){stop();deny(true);return}
      }else{
      const perm=PermissionsAndroid.PERMISSIONS.RECORD_AUDIO;
      if(!await PermissionsAndroid.check(perm)){
        stop();
        deny(await PermissionsAndroid.request(perm)!==PermissionsAndroid.RESULTS.GRANTED);
        return;
      }
      }
      if(held.current!==id || AppState.currentState!=='active')return;
      radio.quiet();
      if(!radio.begin(id))throw Error();
      deny(false);setActive(true);
    }catch{stop();deny(true);}
  };
  const name={tr:'Bas konuş',en:'Hold to talk',es:'Mantén pulsado'}[lang];
  return <Pressable accessibilityRole="button" accessibilityLabel={name} onPressIn={start} onPressOut={stop}
    style={{padding:6,borderRadius:8,marginTop:5,backgroundColor:active?'#b82542':'#302238'}}>
    <Text style={{color:'#ffdf96',textAlign:'center'}}>{channel==='vampire'?'🦇':channel==='ghost'?'👻':'🎙'} {denied?'⚠':active?'●':name}</Text>
  </Pressable>;
}
