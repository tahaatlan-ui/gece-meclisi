// Sahneleri bilgisayarda yatay telefon oranında PNG olarak çizer (telefondakiyle aynı üçgenler ve renkler).
// npx tsx scripts/preview.ts
import { writeFileSync } from 'fs';
import { deflateSync } from 'zlib';
import { CHARACTER_IDS } from '../src/game/characters';
import { bake, halos, shadows } from '../src/three/mesh';
import { palette } from '../src/three/models';
import { cutsceneFrame, villageFrame, type Frame } from '../src/three/stage';

const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));

/** Derinlik tamponlu küçük çizici; 2x örnekleyip küçültür. */
function render(frame: Frame, dark: boolean, w: number, h: number): Uint8Array {
  const S = 2, W = w * S, H = h * S;
  const { target, width, height, center, yaw, pitch } = frame.camera;
  const view = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
  const right = [Math.cos(yaw), 0, -Math.sin(yaw)];
  const up = [-Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch), -Math.cos(yaw) * Math.sin(pitch)];
  const zoom = Math.min(W / width, H / height);
  const drop = -center;
  const img = new Uint8Array(W * H * 3);
  const sky = hex(palette(dark).sky);
  for (let i = 0; i < W * H; i++) img.set(sky, i * 3);
  const depth = new Float32Array(W * H).fill(-1e9);
  const shaded = new Uint8Array(W * H);

  const draw = (pos: ArrayLike<number>, paint: (tri: number, i: number, u: number, v: number, s: number) => void, test: boolean) => {
    for (let t = 0; t < pos.length; t += 9) {
      const p = [0, 3, 6].map((o) => {
        const d = [pos[t + o] - target[0], pos[t + o + 1] - target[1], pos[t + o + 2] - target[2]];
        const dot = (a: number[]) => d[0] * a[0] + d[1] * a[1] + d[2] * a[2];
        return [W / 2 + dot(right) * zoom, H / 2 - (dot(up) + drop) * zoom, dot(view)];
      });
      const [[x0, y0, z0], [x1, y1, z1], [x2, y2, z2]] = p;
      const area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
      if (Math.abs(area) < 1e-6) continue;
      for (let y = Math.max(0, Math.floor(Math.min(y0, y1, y2))); y <= Math.min(H - 1, Math.ceil(Math.max(y0, y1, y2))); y++) {
        for (let x = Math.max(0, Math.floor(Math.min(x0, x1, x2))); x <= Math.min(W - 1, Math.ceil(Math.max(x0, x1, x2))); x++) {
          const u = ((x1 - x) * (y2 - y) - (x2 - x) * (y1 - y)) / area;
          const v = ((x2 - x) * (y0 - y) - (x0 - x) * (y2 - y)) / area;
          const s = 1 - u - v;
          if (u < -1e-4 || v < -1e-4 || s < -1e-4) continue;
          const z = u * z0 + v * z1 + s * z2, i = y * W + x;
          if (z <= depth[i]) continue;
          if (test) depth[i] = z;
          paint(t, i, u, v, s);
        }
      }
    }
  };

  const solid = (rigs: Frame['rigs'], look = frame.scenery.look) => {
    const soup = bake(rigs, look);
    // Köşe renkleri üçgen içinde yumuşak geçer (telefondaki ekran kartı gibi).
    draw(soup.pos, (t, i, u, v, s) => {
      for (let k = 0; k < 3; k++) img[i * 3 + k] = Math.round(255 * Math.min(1, Math.max(0, u * soup.col[t + k] + v * soup.col[t + 3 + k] + s * soup.col[t + 6 + k])));
    }, true);
  };
  solid(frame.scenery.rigs);
  solid(frame.rigs.filter((r) => r.visible), { dark, lights: [{ pos: [1.5, 2, 2.5], radius: 7, color: [1.3, 0.8, 0.35] }] });
  const tone = hex(dark ? '#02040c' : '#1d3a1a'), alpha = dark ? 0.34 : 0.26;
  draw(shadows(frame.scenery.rigs), (_, i) => {
    if (shaded[i]) return;
    shaded[i] = 1;
    for (let k = 0; k < 3; k++) img[i * 3 + k] = Math.round(img[i * 3 + k] * (1 - alpha) + tone[k] * alpha);
  }, false);
  // Parıltılar: toplamalı, renk üçgen içinde yumuşak geçer.
  const shine = halos(frame.scenery.glows, yaw, pitch);
  drawGlow(shine);

  function drawGlow(soup: { pos: ArrayLike<number>; col: ArrayLike<number> }) {
    for (let t = 0; t < soup.pos.length; t += 9) {
      const p = [0, 3, 6].map((o) => {
        const d = [soup.pos[t + o] - target[0], soup.pos[t + o + 1] - target[1], soup.pos[t + o + 2] - target[2]];
        const dot = (a: number[]) => d[0] * a[0] + d[1] * a[1] + d[2] * a[2];
        return [W / 2 + dot(right) * zoom, H / 2 - (dot(up) + drop) * zoom, dot(view)];
      });
      const [[x0, y0, z0], [x1, y1, z1], [x2, y2, z2]] = p;
      const area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
      if (Math.abs(area) < 1e-6) continue;
      for (let y = Math.max(0, Math.floor(Math.min(y0, y1, y2))); y <= Math.min(H - 1, Math.ceil(Math.max(y0, y1, y2))); y++) {
        for (let x = Math.max(0, Math.floor(Math.min(x0, x1, x2))); x <= Math.min(W - 1, Math.ceil(Math.max(x0, x1, x2))); x++) {
          const u = ((x1 - x) * (y2 - y) - (x2 - x) * (y1 - y)) / area;
          const v = ((x2 - x) * (y0 - y) - (x0 - x) * (y2 - y)) / area;
          const s = 1 - u - v;
          if (u < 0 || v < 0 || s < 0) continue;
          const i = y * W + x;
          if (u * z0 + v * z1 + s * z2 <= depth[i]) continue;
          for (let k = 0; k < 3; k++) img[i * 3 + k] = Math.min(255, img[i * 3 + k] + Math.round(255 * (u * soup.col[t + k] + v * soup.col[t + 3 + k] + s * soup.col[t + 6 + k])));
        }
      }
    }
  }

  const out = new Uint8Array(w * h * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let k = 0; k < 3; k++) {
    const a = ((y * 2) * W + x * 2) * 3 + k;
    out[(y * w + x) * 3 + k] = (img[a] + img[a + 3] + img[a + W * 3] + img[a + W * 3 + 3]) >> 2;
  }
  return out;
}

function png(file: string, panels: { x: number; y: number; w: number; h: number; data: Uint8Array }[], W: number, H: number) {
  const raw = Buffer.alloc((W * 3 + 1) * H, 40);
  for (let y = 0; y < H; y++) raw[y * (W * 3 + 1)] = 0;
  for (const p of panels) for (let y = 0; y < p.h; y++) {
    Buffer.from(p.data.subarray(y * p.w * 3, (y + 1) * p.w * 3)).copy(raw, (p.y + y) * (W * 3 + 1) + 1 + p.x * 3);
  }
  const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b: Buffer) => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type), data]), len = Buffer.alloc(4), sum = Buffer.alloc(4);
    len.writeUInt32BE(data.length); sum.writeUInt32BE(crc(body));
    return Buffer.concat([len, body, sum]);
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(W, 0); head.writeUInt32BE(H, 4); head[8] = 8; head[9] = 2;
  writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
  console.log(file, 'hazır');
}

const players = CHARACTER_IDS.slice(0, 12).map((character, i) => ({ id: `p${i}`, character, alive: i !== 7 }));
// Yatay telefon oranı (yaklaşık 19,5:9), panel kapalı.
const W = 1200, H = 554;
const village = (dark: boolean, night = false) => {
  const f = villageFrame({
    players, you: 'p0', night, walkTo: night ? 'p4' : null, selected: night ? 'p4' : 'p1',
  }, night ? 1.3 : 1);
  return render({ ...f, scenery: dark ? f.night! : f.scenery }, dark, W, H);
};
png('onizleme-gece.png', [{ x: 0, y: 0, w: W, h: H, data: village(true, true) }], W, H);
png('onizleme-koy.png', [{ x: 0, y: 0, w: W, h: H, data: village(true) }, { x: 0, y: H + 12, w: W, h: H, data: village(false) }], W, H * 2 + 12);

const shots: [Parameters<typeof cutsceneFrame>[0], number, boolean][] = [
  [['died'], 1.65, true], [['died'], 2.7, true], [['savedDoctor'], 3.3, true],
  [['diedBlast'], 0.55, false], [['savedTrap'], 2.3, false], [['savedGuard'], 1.6, false],
];
png('onizleme-pencere.png', shots.map(([ev, t, dark], i) => ({
  x: (i % 3) * 432, y: Math.floor(i / 3) * 332, w: 420, h: 320,
  // Pencereye odaklı.
  data: render(cutsceneFrame(ev, 'lal', dark, t), dark, 420, 320),
})), 1284, 652);
