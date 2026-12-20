import {radio} from '../audio/radio';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { useSettings } from '../store/settings';
import { Canvas, useFrame, useThree } from '@react-three/fiber/native';
import { BufferGeometry, Color, type Group, type OrthographicCamera } from 'three';
import { bake, halos } from './mesh';
import {
  bakeLayer, DUSK, haloMaterial, SHADOW, shadowMaterial, SKY, solidMaterial, toGeometry, uniforms, WHITE, type Baked,
} from './materials';
import type { Part } from './models';
import { loadPrebaked } from './prebaked';
import { layerInputs, view, type Frame, type Rig } from './stage';

/** Havanın kararması ya da aydınlanması (sn). */
const TRANSITION = 5;
/** Ekranlar arasında hava kaldığı yerden değişsin diye saklanır; -1: henüz sahne yok. */
let nightNow = -1;
const baked = new Map<string, Baked>();

/** Derlemede hazırlanmış köy dosyası; okunana kadar hiçbir şey baştan hesaplanmaz. */
let preloaded = false;
const preload = loadPrebaked()
  .then((ready) => ready.forEach((b, k) => baked.set(k, b)))
  // Dosya okunamazsa köy eskisi gibi telefonda hesaplanır.
  .catch(() => {})
  .finally(() => { preloaded = true; });

/** İlk sahne ekrana geldiğinde açılış ekranını kapatmak için. */
let shownListener: (() => void) | null = null;
export const onFirstScene = (listener: () => void) => { shownListener = listener; };

/** Bir sahnenin hazırlanacak parçaları. */
function plan(frame: Frame) {
  const layers = layerInputs(frame);
  return { keys: layers.map((l) => l.key), make: (i: number) => bakeLayer(layers[i].rigs, layers[i].look, layers[i].night) };
}

/**
 * Eksik parçaları aralarda nefes alarak hazırlar; bitince haber verir. `keep`: atılmaması gerekenler.
 */
function prepare(frame: Frame, keep: string[], done: () => void): () => void {
  const { keys, make } = plan(frame);
  let timer: ReturnType<typeof setTimeout>;
  const step = () => {
    const i = keys.findIndex((k) => !baked.has(k));
    if (i < 0) return done();
    baked.set(keys[i], make(i));
    // En eskiler atılır.
    for (const [k, b] of baked) {
      if (baked.size <= 160) break;
      if (keys.includes(k) || keep.includes(k)) continue;
      baked.delete(k);
      b.solid.dispose();
      b.shade?.dispose();
    }
    timer = setTimeout(step, 0);
  };
  timer = setTimeout(step, 0);
  return () => clearTimeout(timer);
}

/**
 * Ekranda gösterilen sahne. Yeni sahnenin bütün parçaları hazır olana kadar eskisi olduğu gibi
 * kalır; yarısı eski yarısı yeni bir görüntü hiç çıkmaz. `next` hazırsa arkada önceden kurulur.
 */
function useScene(props: SceneProps) {
  const [, setVersion] = useState(0);
  const [loaded, setLoaded] = useState(preloaded);
  useEffect(() => { if (!loaded) preload.then(() => setLoaded(true)); }, []);
  const { keys } = plan(props.frame(0));
  const ready = keys.every((k) => baked.has(k));
  const shown = useRef<{ props: SceneProps; keys: string[] } | null>(null);
  if (ready) shown.current = { props, keys };

  const signature = keys.join('|');
  useEffect(() => (ready || !loaded ? undefined : prepare(props.frame(0), shown.current?.keys ?? [], () => setVersion((v) => v + 1))),
    [signature, ready, loaded]);

  const nextSignature = ready && props.next ? plan(props.next(0)).keys.join('|') : '';
  useEffect(() => (nextSignature ? prepare(props.next!(0), keys, () => {}) : undefined), [nextSignature]);

  return shown.current && { props: shown.current.props, layers: shown.current.keys.map((k) => baked.get(k)!) };
}

/** Hareketli parçaların şekli bir kez kurulur. */
const movers = new WeakMap<Part[], BufferGeometry>();
// Hareketliler ateşin ve pencerelerin sıcaklığını hafifçe alır.
const FIRE = [{ pos: [1.5, 2, 2.5] as [number, number, number], radius: 7, color: [1.3, 0.8, 0.35] as [number, number, number] }];

/** Sonradan yalnızca yeri değişir. */
const Mover = memo(function Mover({ rig, dual, dark, register }: { rig: Rig; dual: boolean; dark: boolean; register: (key: string, g: Group | null) => void }) {
  const geometry = useMemo(() => {
    let g = movers.get(rig.parts);
    if (!g) {
      const still = { ...rig, pos: [0, 0, 0] as [number, number, number], rotY: 0, tilt: 0, scale: 1 };
      // Aynı model hem köyde hem tek görünümlü sahnede kullanılabilir; gündüz ve gece rengi hep hazırlanır.
      g = toGeometry(bake([still], { dark, lights: FIRE }, dual ? { rigs: [{ ...still, parts: rig.night ?? rig.parts }], look: { dark: true, lights: FIRE } } : undefined));
      // Işık gerçek yerinde hesaplanır; sonra eklem sıfır noktasına alınır.
      if (rig.pivot) g.translate(-rig.pivot[0], -rig.pivot[1], -rig.pivot[2]);
      movers.set(rig.parts, g);
    }
    return g;
  }, [rig.parts,dual,dark,rig.night]);
  return (
    <group ref={(g: Group | null) => register(rig.key, g)} visible={false}>
      <mesh geometry={geometry} material={rig.blob ? shadowMaterial : solidMaterial} renderOrder={rig.blob ? 1 : 0} frustumCulled={false} />
    </group>
  );
},(a,b)=>a.register===b.register && a.dark===b.dark && a.dual===b.dual &&
  a.rig.parts===b.rig.parts && a.rig.night===b.rig.night && a.rig.blob===b.rig.blob);

export interface SceneProps {
  /** t: sahne başladığından beri geçen saniye. */
  frame: (t: number) => Frame;
  /** Değişince süre baştan başlar. */
  clip: string;
  /** Gece görünümü olan sahnelerde hedef: 1 gece, 0 gündüz. */
  night?: number;
  /** Sağdaki panelin kapladığı genişlik; sahne kalan alana ortalanır. */
  inset?: number;
  /** Birazdan gösterilecek sahne; boş vakitte hazırlanır. */
  next?: (t: number) => Frame;
}

function World(props: SceneProps) {
  const live = useScene(props);
  return live && <Stage {...live.props} layers={live.layers} />;
}

function Stage({ frame, clip, night = 0, inset = 0, layers }: SceneProps & { layers: Baked[] }) {
  const groups = useRef(new Map<string, Group>());
  const elapsed = useRef(0);
  const playing = useRef(clip);
  const camera = useThree((s) => s.camera) as OrthographicCamera;
  const size = useThree((s) => s.size);
  const background = useRef(new Color()).current;
  const scene = useThree((s) => s.scene);
  const first = frame(0);
  const dual = !!first.night;
  const glowing = first.night ?? first.scenery;
  const shine = useMemo(() => {
    const { pos, col } = halos(glowing.glows, first.camera.yaw, first.camera.pitch);
    const flat = Float32Array.from(col);
    return toGeometry({ pos: Float32Array.from(pos), col: flat, col2: flat });
  }, [glowing.key]);
  useEffect(() => () => shine.dispose(), [shine]);
  const register = useCallback((key: string, g: Group | null) => { if (g) groups.current.set(key, g); else groups.current.delete(key); },[]);

  useEffect(() => { scene.background = background; }, [scene]);

  const frames = useRef(0);
  const lastNow = useRef(0);
  useFrame(() => {
    // Süreyi R3F'nin saatinden değil gerçek zamandan alırız; 'never' kipinde R3F saati zaman damgasını saniye sayar.
    const now = performance.now();
    const delta = lastNow.current ? Math.min((now - lastNow.current) / 1000, 0.1) : 0;
    lastNow.current = now;
    // İkinci karede ilki ekrana çizilmiş olur.
    if (shownListener && ++frames.current === 2) { shownListener(); shownListener = null; }
    // Yeni sahne ilk karesinden başlar.
    if (playing.current !== clip) {
      playing.current = clip;
      elapsed.current = 0;
    }
    uniforms.uTime.value=now/1000;
    elapsed.current += delta;
    const f = frame(elapsed.current);
    for (const r of f.rigs) {
      const g = groups.current.get(r.key);
      if (!g) continue;
      if (!r.visible) {g.visible=false;continue;}
      g.position.set(...r.pos);
      g.rotation.set(r.tilt, r.rotY, 0, 'YXZ');
      g.scale.setScalar(r.scale);
      g.visible = r.visible;
    }

    // Gündüz ile gece arasında yumuşak geçiş: arada gökyüzü turuncuya çalar.
    // Uzun süren bir kareden sonra ışık sıçramasın diye adım sınırlanır.
    const step = Math.min(delta, 0.05) / TRANSITION;
    // Tek görünümlü sahnenin (pencere, idam) ışığından da yumuşakça dönülür.
    nightNow = nightNow < 0 || !f.night ? night : nightNow + Math.max(-step, Math.min(step, night - nightNow));
    const amount = f.night ? Math.max(0, nightNow) : 0;
    const k = amount * amount * amount * (amount * (amount * 6 - 15) + 10);
    uniforms.uNight.value = k;
    uniforms.uTint.value.lerpColors(WHITE, DUSK, f.night ? Math.sin(Math.PI * k) * 0.8 : 0);
    const dim = f.night ? k : f.scenery.look.dark ? 1 : 0;
    shadowMaterial.color.lerpColors(SHADOW.day, SHADOW.night, dim);
    shadowMaterial.opacity = 0.26 + 0.08 * dim;
    haloMaterial.opacity = (f.night ? k : 1) * (0.94 + 0.04*Math.sin(now*.006) + 0.02*Math.sin(now*.017));
    background.lerpColors(SKY.day, SKY.night, dim).multiply(uniforms.uTint.value);

    const { zoom, look } = view(f.camera, size.width, size.height, inset);
    const { yaw, pitch } = f.camera;
    const flat = Math.cos(pitch);
    camera.position.set(look[0] + Math.sin(yaw) * flat * 80, look[1] + Math.sin(pitch) * 80, look[2] + Math.cos(yaw) * flat * 80);
    camera.lookAt(...look);
    camera.zoom = zoom;
    camera.updateProjectionMatrix();
  });

  return (
    <>
      {layers.map((b, i) => <mesh key={`s${i}`} geometry={b.solid} material={solidMaterial} frustumCulled={false} />)}
      {layers.map((b, i) => b.shade && <mesh key={`h${i}`} geometry={b.shade} material={shadowMaterial} frustumCulled={false} renderOrder={1} />)}
      <mesh geometry={shine} material={haloMaterial} frustumCulled={false} renderOrder={2} />
      {first.rigs.map((r) => <Mover key={`${r.key}:${dual}`} rig={r} dual={dual} dark={first.scenery.look.dark} register={register} />)}
    </>
  );
}

/** Çizim hızı: moda göre üst sınır, ısı ve yük durumuna göre ek kısıtlama. */
const QUALITY={low:24,medium:30,high:45,ultra:60,auto:60};


/**
 * Çizimi kendisi sürer: kareler arasında bekler (telefon dinlenir), uygulama arka plana
 * ya da bildirim çekmecesine geçince durur. Böylece sistem menüleri takılmaz.
 */
function Pace({ gap:base, auto }: { gap: number; auto:boolean }) {
  const advance = useThree((s) => s.advance);
  const setFrameloop = useThree((s) => s.setFrameloop);
  useEffect(() => {
    setFrameloop('never');
    let raf = 0, next = 0, active = false;
    let gap=base, sample=0, count=0, slow=0, fast=0, cap=60;
    const loop = (now: number) => {
      if (!active) return;
      raf = requestAnimationFrame(loop);
      if (now+.8 < next) return;
      if(!sample)sample=now;
      if(now-sample>=3000){
        const fps=count*1000/(now-sample);
        slow=fps<800/gap ? slow+1 : 0;
        fast=fps>940/gap ? fast+1 : 0;
        if(auto && slow>=2){cap=cap>45?45:cap>30?30:24;slow=0;}
        if(auto && fast>=5){cap=cap<30?30:cap<45?45:60;fast=0;}
        const heat=radio?.thermal?.()??0;
        gap=Math.max(base,1000/cap,heat>=3?50:heat>=2?33.33:0);
        sample=now;count=0;
      }
      count++;
      // Geç kalınan kareleri peş peşe çizme.
      next = next===0 || now-next>=gap ? now+gap : next+gap;
      advance(now / 1000);
    };
    const change=(enabled:boolean)=>{
      if(enabled===active)return;
      active=enabled;
      cancelAnimationFrame(raf);
      next=sample=count=0;
      if(active)raf=requestAnimationFrame(loop);
    };
    const sub=AppState.addEventListener('change',state=>change(state==='active'));
    change(AppState.currentState==='active');
    return ()=>{change(false);sub.remove();};
  }, [base,auto,advance,setFrameloop]);
  return null;
}

export function SceneView(props: SceneProps) {
  const { settings } = useSettings();
  const quality = {gap:1000/(settings.battery?20:QUALITY[settings.quality]??30)};
  uniforms.uRain.value=settings.weather===1 && props.clip.startsWith('village') && !settings.battery?1:0;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Canvas orthographic flat camera={{ near: 20, far: 170 }}>
        <Pace auto={settings.quality==='auto'} gap={props.clip==='menu' ? Math.max(quality.gap,1000/30) : quality.gap} />
        <World {...props} />
      </Canvas>
    </View>
  );
}
