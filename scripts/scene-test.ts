import { villageFrame, replayFrame, gallowsFrame, menuFrame, commutePath, project, view } from '../src/three/stage';
import { DEFAULT_LOOKS } from '../src/game/characters';
let n=0;
for(const count of [5,8,12]){
  const players=Array.from({length:count},(_,i)=>({id:String(i),character:DEFAULT_LOOKS[i],alive:true}));
  const input={players,you:'0',night:true,selected:null};
  for(const t of [0,.4,2.6,3.25,5.4]){
    const frames=[
      villageFrame(input,t),gallowsFrame(players[0].character,false,t),
      replayFrame(input,[{t:'visitor',does:'attack',house:'0'}],t),
      ...(['bite','knife','seer','inspect','trap','block','bomb'] as const).map(deed=>
        replayFrame(input,[{t:'go',deed,house:'1'}],t))
    ];
    for(const f of frames){
      if(f.rigs.some(r=>![...r.pos,r.scale,r.rotY,r.tilt].every(Number.isFinite))) throw Error('Rig');
      for(const [w,h] of [[568,320],[844,390],[1024,768],[1280,720]]){
        const cam=view(f.camera,w,h,w*.45);
        if(!(cam.zoom>0) || !cam.look.every(Number.isFinite)) throw Error('Camera');
        n++;
      }
    }
  }
}
console.log(n,'scene projections OK');

for(const night of [true,false]){
  const players=Array.from({length:12},(_,i)=>({id:String(i),character:DEFAULT_LOOKS[i],alive:true}));
  const f=villageFrame({players,you:'0',night,selected:null,left:146},4);
  if(f.rigs.some(r=>r.key.startsWith('banner')) || f.labels.length!==12) throw Error('House decorations');
  for(const [w,h] of [[568,320],[844,390],[1024,768],[1280,720]]){
    const right=8+Math.min(220,Math.max(160,Math.round(w*.2)));
    for(const label of f.labels){
      const {x,y}=project(f.camera,w,h,right,label.pos);
      if(x<138 || x>w-right || y<0 || y>h) throw Error('House '+[w,h,x,y]);
    }
  }
}
const menu=menuFrame(3);
if(new Set(menu.rigs.map(r=>r.key)).size!==menu.rigs.length)throw Error('Duplicate menu rigs');
console.log('96 house anchors OK');

for(let seat=0;seat<12;seat++)for(let i=0;i<=300;i++){
  const a=commutePath(seat,false,i/300).pos,b=commutePath(seat,true,1-i/300).pos;
  const u=(a[0]-a[2])*Math.SQRT1_2,v=-(a[0]+a[2])*Math.SQRT1_2;
  if(Math.hypot(a[0]-b[0],a[2]-b[2])>1e-6 || (Math.abs(u)<2.9 && v>.4 && v<4.9) ||
    (seat===0 && u<=0)||(seat===11 && u>=0))throw Error('Route '+[seat,i,u,v]);
}
console.log('3612 return-path pairs OK');

let closest=Infinity;
for(let i=0;i<=600;i++){
  const points=Array.from({length:12},(_,k)=>commutePath(k,false,i/600).pos);
  for(let j=0;j<12;j++)for(let k=0;k<j;k++){
    closest=Math.min(closest,Math.hypot(points[j][0]-points[k][0],points[j][2]-points[k][2]));
  }
}
if(!(closest>1.1))throw Error('Collision '+closest);
console.log('Walking clearance',closest.toFixed(3));
const cast=Array.from({length:12},(_,i)=>({id:String(i),character:DEFAULT_LOOKS[i],alive:true}));
for(const deed of ['bite','heal','seer','inspect','trap','guard','bomb','track','watch','block','knife'] as const){
  let keys='';
  for(const t of [0,.8,1.8,2.15,2.71,3.3,4.15,6,8]){
    const f=replayFrame({players:cast,you:'0',night:true,selected:null},[{t:'go',deed,house:'1'},{t:'visitor',house:'0',does:'attack'}],t);
    const list=f.rigs.map(r=>r.key);
    if(new Set(list).size!==list.length || (keys&&keys!==list.join()))throw Error('Rig topology '+deed);
    keys=list.join();
    if(f.rigs.some(r=>r.pos.some(x=>!Number.isFinite(x))))throw Error(deed);
  }
}
console.log('11 night action sequences OK');
