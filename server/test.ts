import {WebSocketServer} from 'ws';
import {internet,validInvite} from '../src/net/internet';
import {serve} from './rooms';
import {PROTOCOL_VERSION} from '../src/net/protocol';
import assert from 'node:assert/strict';
import {once} from 'node:events';
const server=new WebSocketServer({port:0,host:'127.0.0.1'});
serve(server);
await once(server,'listening');
const address=server.address();
if(!address||typeof address==='string')throw Error();
function connect(name:string,code='',token?:string){
  const ws=new WebSocket('ws://127.0.0.1:'+addressPort+'/?room='+code);
  const messages:any[]=[];
  const send=(m:object)=>ws.send(JSON.stringify(m));
  ws.onopen=()=>send({t:'join',v:PROTOCOL_VERSION,name,token});
  ws.onmessage=e=>messages.push(JSON.parse(String(e.data)));
  async function read(t:string,p=(x:any)=>true){
    for(let i=0;i<200;i++){
      const x=messages.find(x=>x.t===t&&p(x));
      if(x)return x;
      await new Promise(r=>setTimeout(r,10));
    }
    throw Error('timeout '+name+' '+t+' '+messages.map(x=>x.t));
  }
  return {ws,send,read,messages};
}
const addressPort=address.port;
try{
  assert(!validInvite('ws://untrusted.test'));
  const Native=globalThis.WebSocket;
  const url='wss://test.invalid/ws';
  globalThis.WebSocket=class extends Native{
    constructor(address:string){super(address.replace(url,'ws://127.0.0.1:'+addressPort))}
  } as typeof Native;
  try{
    const join=(host:string,name:string)=>new Promise<{invite:string;leader:boolean;client:ReturnType<typeof internet>}>((resolve,reject)=>{
      const client=internet({host,name,net:null!,port:443,onMessage:()=>{},onClose:reject},
        (invite,leader)=>resolve({invite,leader,client}));
    });
    const owner=await join(url,'Ada');
    const guest=await join(owner.invite,'Cem');
    assert(owner.leader&&!guest.leader);
    assert.equal(guest.invite,owner.invite);
    owner.client.close();guest.client.close();
  }finally{globalThis.WebSocket=Native}
  const a=connect('Ada');
  const {code,leader}=await a.read('meta');
  assert(leader);
  const b=connect('Bora',code);
  assert(!(await b.read('meta')).leader);
  b.send({t:'admin',op:'addBot'});
  b.send({t:'ping'});
  await b.read('pong');
  assert.equal(b.messages.filter(x=>x.t==='lobby').at(-1).lobby.players.length,2);
  for(let i=0;i<5;i++)a.send({t:'admin',op:'addBot'});
  a.send({t:'admin',op:'preset',a:'balanced'});
  a.send({t:'admin',op:'start'});
  const first=(await a.read('game')).game;
  const second=(await b.read('game')).game;
  assert.notEqual(first.you.id,second.you.id);
  a.ws.close();
  await b.read('meta',x=>x.leader);
  const c=connect('Ada',code,(await a.read('welcome')).token);
  const back=(await c.read('game')).game;
  assert.equal(back.you.id,first.you.id);
  assert.equal(back.you.role,first.you.role);
  assert.equal(back.matchId,first.matchId);
  assert(!(await c.read('meta')).leader);
  console.log('Online room, privileges, election and resume OK');
  c.ws.close();b.ws.close();
}finally{
  for(const ws of server.clients)ws.terminate();
  server.close();
}
