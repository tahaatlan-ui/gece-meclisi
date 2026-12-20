import type {HostSession} from './server';
import type {JoinOptions} from './client';
import {PING_MS,PROTOCOL_VERSION,TIMEOUT_MS,MAX_HOST_LINE} from './protocol';

export const validInvite=(s:string)=>/^wss:\/\/[a-z0-9.-]+(:[0-9]{1,5})?(\/[a-z0-9_/-]*)?(#[0-9a-f]{18})?$/i.test(s);
export function internet(o:JoinOptions,meta:(invite:string,leader:boolean)=>void):HostSession{
  const [url,code]=o.host.split('#');
  if(!validInvite(o.host))throw Error('Invalid invitation');
  const ws=new WebSocket(url+(code?'?room='+code:''));
  let done=false,last=Date.now(),joined=false;
  function send(x:unknown){if(!done&&ws.readyState===1)ws.send(JSON.stringify(x))}
  function close(){done=true;clearInterval(timer);ws.close()}
  function fail(){if(!done){close();o.onClose(joined?'lost':'connect')}}
  const timer=setInterval(()=>Date.now()-last>TIMEOUT_MS?fail():send({t:'ping'}),PING_MS);
  ws.onopen=()=>send({t:'join',name:o.name,token:o.token,v:PROTOCOL_VERSION});
  ws.onerror=fail;
  ws.onclose=fail;
  ws.onmessage=e=>{
    if(done)return;
    try{
      if(typeof e.data!=='string'||e.data.length>MAX_HOST_LINE)return fail();
      const m=JSON.parse(e.data);
      last=Date.now();
      if(m.t==='reject'){close();o.onClose(m.code);return}
      if(m.t==='meta'&&/^[0-9a-f]{18}$/.test(m.code))return meta(url+'#'+m.code,m.leader===true);
      if(m.t==='welcome')joined=true;
      if(['welcome','lobby','game','voice'].includes(m.t))o.onMessage(m);
    }catch{fail()}
  };
  const admin=(op:string,a?:unknown,b?:unknown)=>send({t:'admin',op,a,b});
  return {close,send,candidate:()=>undefined,offer:()=>{},
    setSlot:(a,b)=>admin('setSlot',a,b),setDay:a=>admin('setDay',a),setReveal:a=>admin('setReveal',a),
    setPace:a=>admin('setPace',a),setBotLevel:a=>admin('setBotLevel',a),preset:a=>admin('preset',a),
    addBot:()=>admin('addBot'),removeBot:()=>admin('removeBot'),start:()=>admin('start'),backToLobby:()=>admin('backToLobby')};
}
