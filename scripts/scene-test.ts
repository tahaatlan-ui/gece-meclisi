import { villageFrame, replayFrame, gallowsFrame, view } from '../src/three/stage';
import { DEFAULT_LOOKS } from '../src/game/characters';
let n=0;
for(const count of [5,8,12]){
  const players=Array.from({length:count},(_,i)=>({id:String(i),character:DEFAULT_LOOKS[i],alive:true}));
  const input={players,you:'0',night:true,selected:null,banner:4};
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
