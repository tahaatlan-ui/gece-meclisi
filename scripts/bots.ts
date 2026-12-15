// Deneme botları: npx tsx scripts/bots.ts <kurucu-IP> [bot sayısı]
import * as net from 'net';
import { joinRoom, type Session } from '../src/net/client';
import { PORT } from '../src/net/protocol';
import type { Net } from '../src/net/types';

const [host, count = '4'] = process.argv.slice(2);
if (!host) throw new Error('Kullanım: npx tsx scripts/bots.ts <kurucu-IP> [bot sayısı]');

for (let i = 1; i <= Number(count); i++) {
  let decided = '';
  const session: Session = joinRoom({
    net: net as unknown as Net,
    host,
    port: PORT,
    name: `Bot${i}`,
    onMessage: (m) => {
      if (m.t !== 'game' || !m.game.action) return;
      const { phase, day, action } = m.game;
      const key = `${phase}${day}`;
      if (decided === key) return;
      decided = key;
      const target = action.targets[Math.floor(Math.random() * action.targets.length)] ?? null;
      setTimeout(() => session.send({ t: 'act', target, phase, day }), 2000 + Math.random() * 5000);
    },
    onClose: (reason) => console.log(`Bot${i} ayrıldı: ${reason}`),
  });
}
console.log(`${count} bot bağlanıyor. Durdurmak için Ctrl+C.`);
