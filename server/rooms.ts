import type {WebSocketServer,WebSocket} from 'ws';
import {randomBytes} from 'node:crypto';
import {Room,type Peer} from '../src/net/room';
import {parseClientMessage} from '../src/net/protocol';
import {SLOTS} from '../src/game/deal';

function manage(r:Room,{op,a,b}:{op:string;a:any;b:any}){
  switch(op){
    case 'setSlot':if(SLOTS.includes(a)&&Number.isSafeInteger(b))r.setSlot(a,b);break;
    case 'setDay':if(Number.isInteger(a))r.setDay(a);break;
    case 'setReveal':if(typeof a==='boolean')r.setReveal(a);break;
    case 'setPace':if(['short','normal','long'].includes(a))r.setPace(a);break;
    case 'setBotLevel':if(['easy','normal','hard'].includes(a))r.setBotLevel(a);break;
    case 'preset':if(['balanced','surprise'].includes(a))r.preset(a);break;
    case 'addBot':r.addBot();break;
    case 'removeBot':r.removeBot();break;
    case 'start':r.start();break;
    case 'backToLobby':r.backToLobby();break;
  }
}
function createTable(){
  return {room:new Room(Date.now,Math.random,()=>randomBytes(24).toString('hex')),seats:new Map<WebSocket,string>(),empty:Date.now()};
}
export function serve(server:WebSocketServer){
  const tables=new Map<string,ReturnType<typeof createTable>>();
  const timer=setInterval(()=>{
    for(const [code,t] of tables){
      if(t.seats.size)t.room.tick();
      else if(Date.now()-t.empty>90000)tables.delete(code);
    }
  },100);
  server.on('close',()=>clearInterval(timer));
  server.on('connection',(ws,req)=>{
    if(server.clients.size>512)return ws.terminate();
    let code=new URLSearchParams((req.url||'').split('?')[1]).get('room')||'';
    if(!code){
      if(tables.size>=128)return ws.terminate();
      code=randomBytes(9).toString('hex');
      tables.set(code,createTable());
    }
    const t=tables.get(code);
    if(!t)return ws.terminate();
    const send=(m:unknown)=>{
      if(ws.bufferedAmount>524288)return ws.terminate();
      if(ws.readyState===1)ws.send(JSON.stringify(m));
    };
    function elect(){
      if(!t)return;
      const leader=t.seats.values().next().value;
      if(!leader){t.empty=Date.now();return;}
      t.room.leader(leader);
      for(const [s,id] of t.seats)if(s.readyState===1)s.send(JSON.stringify({t:'meta',code,leader:id===leader}));
    }
    const peer:Peer={close:()=>ws.close(),send(m){
      send(m);
      if(m.t==='welcome'){
        t.seats.set(ws,m.you);
        elect();
      }
    }};
    t.room.connect(peer);
    let at=Date.now(),count=0;
    const timeout=setTimeout(()=>{if(!t.seats.has(ws))ws.terminate()},10000);
    ws.on('error',()=>ws.terminate());
    ws.on('close',()=>{
      clearTimeout(timeout);
      t.room.disconnect(peer);
      if(t.seats.delete(ws))elect();
    });
    ws.on('message',(raw,binary)=>{
      if(Date.now()-at>=1000){count=0;at=Date.now();}
      if(binary||++count>90)return ws.terminate();
      try{
        const x=JSON.parse(raw.toString());
        if(x?.t==='admin'){
          if(t.seats.keys().next().value===ws)manage(t.room,x);
          return;
        }
        const m=parseClientMessage(x);
        if(!m||(!t.seats.has(ws))!==(m.t==='join'))return ws.terminate();
        t.room.receive(peer,m);
      }catch{ws.terminate();}
    });
  });
}
