// Bilgisayarda gerçek TCP soketleriyle lobi denemesi (telefon gerekmez).
import * as net from 'net';
import { joinRoom, type CloseReason } from '../src/net/client';
import { hostRoom } from '../src/net/server';
import type { Lobby } from '../src/game/lobby';
import type { HostMessage } from '../src/net/protocol';
import type { Net } from '../src/net/types';

const n = net as unknown as Net;
const PORT = 47899;
const wait = () => new Promise((r) => setTimeout(r, 200));
const check = (ok: boolean, what: string) => {
  console.log(ok ? 'OK  ' : 'HATA', what);
  if (!ok) process.exitCode = 1;
};

async function main() {
  let hostView: Lobby | null = null;
  const onHost = (m: HostMessage) => { if (m.t === 'lobby') hostView = m.lobby; };
  const view = () => hostView as unknown as Lobby;
  const host = hostRoom({ net: n, port: PORT, name: 'Işıl', onMessage: onHost, onListening: () => {}, onError: () => check(false, 'port') });
  await wait();

  const join = (name: string, token?: string) => {
    const state: { lobby?: Lobby; closed?: CloseReason; token?: string; role?: string; visibleRoles?: number } = {};
    const session = joinRoom({
      net: n, host: '127.0.0.1', port: PORT, name, token,
      onMessage: (m) => {
        if (m.t === 'welcome') state.token = m.token;
        if (m.t === 'lobby') state.lobby = m.lobby;
        if (m.t === 'game') {
          state.role = m.game.you.role;
          // Vampir olmayan biri yalnızca kendi rolünü görmeli.
          state.visibleRoles = m.game.players.filter((p) => p.role).length;
        }
      },
      onClose: (r) => { state.closed = r; },
    });
    return { state, session };
  };

  const a = join('Çağrı');
  await wait();
  check(view().players.length === 2, 'oyuncu katıldı');
  check(a.state.lobby?.players[0].name === 'Işıl' && view().players[1].name === 'Çağrı', 'Türkçe harfler bozulmadı');

  const b = join('çağrı');
  await wait();
  check(b.state.closed === 'name', 'aynı takma ad reddedildi');

  a.session.send({ t: 'character', id: '3.1.4.2.5' });
  await wait();
  check(view().players[1].character === '3.1.4.2.5', 'karakter seçimi');

  host.setSlot('vampir', 0);
  host.setSlot('koy', 2);
  host.setSlot('koy', 9);
  await wait();
  check(a.state.lobby?.mix.koy === 2, 'takım sayısı herkese gitti');

  a.session.close();
  await wait();
  check(view().players.length === 1, 'ayrılan oyuncu silindi');

  const others = ['Ali', 'Ece', 'Can', 'Su'].map(join);
  await wait();
  host.setSlot('koy', 4);
  host.start();
  await wait();
  check(others.every((o) => o.state.role !== undefined), 'oyun başladı, herkes rolünü aldı');
  check(others.every((o) => o.state.visibleRoles! <= 1), 'rol bilgisi sızmıyor');
  const late = join('Geç');
  await wait();
  check(late.state.closed === 'started', 'oyun sürerken yeni katılım yok');
  const token = others[0].state.token;
  others[0].session.close();
  await wait();
  const back = join('Ali', token);
  await wait();
  check(back.state.role === others[0].state.role, 'kopan oyuncu koltuğuna döndü');

  host.close();
  await wait();
  check(others[1].state.closed === 'lost', 'kurucu kapanınca haber verildi');
  [...others, late, back].forEach((o) => o.session.close());
}

main();
