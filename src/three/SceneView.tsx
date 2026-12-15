import { useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { Canvas, useFrame, useThree } from '@react-three/fiber/native';
import { AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, LessDepth, SRGBColorSpace, Color, type Group, type OrthographicCamera } from 'three';
import { bake, halos, shadows, type Look, type Soup } from './mesh';
import type { Frame, Rig } from './stage';

function toGeometry({ pos, col }: Soup): BufferGeometry {
  const color = new Color();
  const linear = new Float32Array(col.length);
  for (let i = 0; i < col.length; i += 3) {
    color.setRGB(col[i], col[i + 1], col[i + 2], SRGBColorSpace);
    linear.set([color.r, color.g, color.b], i);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('color', new BufferAttribute(linear, 3));
  g.computeBoundingSphere();
  return g;
}

/** Işık renklerin içine pişirildiği için sahne ışığı gerekmez. */
function Solid({ geometry }: { geometry: BufferGeometry }) {
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry} frustumCulled={false}>
      <meshBasicMaterial vertexColors side={DoubleSide} toneMapped={false} />
    </mesh>
  );
}

function Halos({ geometry }: { geometry: BufferGeometry }) {
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry} frustumCulled={false} renderOrder={2}>
      <meshBasicMaterial vertexColors transparent depthWrite={false} blending={AdditiveBlending} side={DoubleSide} toneMapped={false} />
    </mesh>
  );
}

/**
 * Gölgeler aynı düzlemde üst üste biner. Derinlik yuvarlanmazsa iki üçgen arasındaki küçücük hesap farkı
 * bazı piksellerin iki kez koyulaşmasına, ekranda titreyen çizgili yırtıklara yol açar.
 */
function snapDepth(shader: { fragmentShader: string }) {
  shader.fragmentShader = shader.fragmentShader.replace(/}\s*$/, '  gl_FragDepth = floor(gl_FragCoord.z * 8192.0) / 8192.0;\n}');
}

function Shadows({ rigs, dark }: { rigs: Rig[]; dark: boolean }) {
  const geometry = useMemo(() => {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(shadows(rigs)), 3));
    return g;
  }, [rigs]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  // LessDepth: üst üste binen gölgeler iki kez koyulaşmaz.
  return (
    <mesh geometry={geometry} frustumCulled={false} renderOrder={1}>
      <meshBasicMaterial color={dark ? '#02040c' : '#1d3a1a'} transparent opacity={dark ? 0.34 : 0.26} depthFunc={LessDepth} side={DoubleSide} toneMapped={false}
        onBeforeCompile={snapDepth} />
    </mesh>
  );
}

/** Hareketli parça: şekli bir kez kurulur, sonra yalnızca yeri değişir. */
function Mover({ rig, dark, register }: { rig: Rig; dark: boolean; register: (key: string, g: Group | null) => void }) {
  const geometry = useMemo(
    () => {
      // Hareketliler ateşin ve pencerelerin sıcaklığını hafifçe alır.
      const look: Look = { dark, lights: [{ pos: [1.5, 2, 2.5], radius: 7, color: [1.3, 0.8, 0.35] }] };
      return toGeometry(bake([{ ...rig, pos: [0, 0, 0], rotY: 0, tilt: 0, scale: 1 }], look));
    },
    [rig.parts, dark],
  );
  return (
    <group ref={(g: Group | null) => register(rig.key, g)} visible={false}>
      <Solid geometry={geometry} />
    </group>
  );
}

interface Props {
  /** t: sahne başladığından beri geçen saniye. */
  frame: (t: number) => Frame;
  /** Değişince süre baştan başlar. */
  clip: string;
  dark: boolean;
  onPick?: (playerId: string) => void;
  /** Sağdaki panelin kapladığı genişlik; sahne kalan alana ortalanır. */
  inset?: number;
}

function World({ frame, clip, dark, onPick, inset = 0 }: Props) {
  const groups = useRef(new Map<string, Group>());
  const elapsed = useRef(0);
  const camera = useThree((s) => s.camera) as OrthographicCamera;
  const size = useThree((s) => s.size);
  const first = frame(0);
  const still = useMemo(() => toGeometry(bake(first.scenery.rigs, first.scenery.look)), [first.scenery.key]);
  const shine = useMemo(() => toGeometry(halos(first.scenery.glows, first.camera.yaw, first.camera.pitch)), [first.scenery.key]);
  const register = (key: string, g: Group | null) => { if (g) groups.current.set(key, g); else groups.current.delete(key); };

  useEffect(() => { elapsed.current = 0; }, [clip]);

  useFrame((_, delta) => {
    elapsed.current += delta;
    const f = frame(elapsed.current);
    for (const r of f.rigs) {
      const g = groups.current.get(r.key);
      if (!g) continue;
      g.position.set(...r.pos);
      g.rotation.set(r.tilt, r.rotY, 0, 'YXZ');
      g.scale.setScalar(r.scale);
      g.visible = r.visible;
    }
    const { target, width, height, center, yaw, pitch } = f.camera;
    const flat = Math.cos(pitch);
    // Panelin solunda kalan alana hem enine hem boyuna sığdır.
    const zoom = Math.min((size.width - inset) / width, size.height / height);
    // Kamerayı ekranda sağa (panel payı) ve yukarı kaydır.
    const side = inset / 2 / zoom;
    const x = target[0] + Math.cos(yaw) * side - Math.sin(yaw) * Math.sin(pitch) * center;
    const y = target[1] + flat * center;
    const z = target[2] - Math.sin(yaw) * side - Math.cos(yaw) * Math.sin(pitch) * center;
    camera.position.set(x + Math.sin(yaw) * flat * 80, y + Math.sin(pitch) * 80, z + Math.cos(yaw) * flat * 80);
    camera.lookAt(x, y, z);
    camera.zoom = zoom;
    camera.updateProjectionMatrix();
  });

  return (
    <>
      <Solid geometry={still} />
      <Shadows rigs={first.scenery.rigs} dark={dark} />
      <Halos geometry={shine} />
      {first.rigs.map((r) => <Mover key={r.key} rig={r} dark={dark} register={register} />)}
      {onPick && first.hits.map((h, i) => (
        <mesh key={i} position={h.pos} onClick={(e: { stopPropagation(): void }) => { e.stopPropagation(); onPick(h.id); }}>
          <boxGeometry args={h.size} />
          <meshBasicMaterial visible={false} />
        </mesh>
      ))}
    </>
  );
}

export function SceneView({ sky, ...world }: Props & { sky: string }) {
  return (
    <View style={StyleSheet.absoluteFill}>
      <Canvas orthographic flat camera={{ near: 20, far: 170 }}>
        <color attach="background" args={[sky]} />
        <World {...world} />
      </Canvas>
    </View>
  );
}
