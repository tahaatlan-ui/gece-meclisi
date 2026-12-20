import { requireOptionalNativeModule, type NativeModule } from 'expo';
import type { Voice } from '../net/protocol';

interface Radio extends NativeModule<{ frame:(event:{pcm:string;epoch:number})=>void }> {
  permission?():Promise<boolean>;
  thermal?():number;
  begin(epoch:number):boolean;
  end():void;
  play(pcm:string):void;
  quiet():void;
  speak(text:string):void;
  pulse():void;
  dawn():void;
}
export const radio=requireOptionalNativeModule<Radio>('VillageRadio');
let listen: ((m:Voice)=>void) | undefined;
export function monitor(fn:(m:Voice)=>void) {
  listen=fn;
  return ()=>{if(listen===fn) listen=undefined;};
}
export function receiveVoice(m:Voice) { listen?.(m); }
