// Oyun kurallarını bilgisayarda dener (telefon gerekmez).
import { Game, DURATIONS, IMPLEMENTED, type Phase } from '../src/game/engine';
import { validateRoles, ROLES, type RoleCounts, type RoleId } from '../src/game/roles';
import { addPlayer, createLobby, removePlayer, setSlot, type Lobby, type LobbyPlayer } from '../src/game/lobby';
import { character, LOOK_SIZES } from '../src/three/models';
import { DEFAULT_LOOKS, LOOK_COUNTS, LOOK_PARTS, lookCode, parseLook, randomLook } from '../src/game/characters';
import { dealRoles, SLOT_MAX, SLOTS, validateMix, presetMix } from '../src/game/deal';
import { Room, type Peer } from '../src/net/room';
import { PROTOCOL_VERSION, type HostMessage } from '../src/net/protocol';

const check = (ok: boolean, what: string) => {
  console.log(ok ? 'OK  ' : 'HATA', what);
  if (!ok) process.exitCode = 1;
};

let clock = 0;
const people = (n: number): LobbyPlayer[] =>
  Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `O${i}`, character: DEFAULT_LOOKS[i], isHost: i === 0 }));

function setup(counts: RoleCounts) {
  const n = Object.values(counts).reduce((a, b) => a + b!, 0);
  const game = new Game(people(n), counts, true, () => clock, () => 0.5);
  const who = (role: RoleId) => game.viewFor('p0').players.map((p) => p.id).find((id) => game.viewFor(id).you.role === role)!;
  const skip = () => {
    clock += 100_000; game.tick();
    if ((game.phase as Phase) === 'dawn') { clock += 100_000; game.tick(); }
  };
  const act = (id: string, target: string | null) => game.act(id, target, game.phase, game.day);
  return { game, who, skip, act };
}

const basic: RoleCounts = { vampir: 1, doktor: 1, kahin: 1, koylu: 2 };

{ // Doktor kurtarır, kim olduğu gönderilmez
  const { game, who, skip, act } = setup(basic);
  const [v, d, s, k] = [who('vampir'), who('doktor'), who('kahin'), who('koylu')];
  skip();
  act(v, k); act(d, k); act(s, v); skip();
  const view = game.viewFor(k);
  check(view.you.alive && view.events.length === 1 && view.events[0].kind === 'savedDoctor', 'doktor kurtardı');
  check(Object.keys(view.events[0]).join() === 'kind', 'olayda saldırgan bilgisi yok');
  check((game.viewFor(s).seen[0] as { yes: boolean }).yes === true, 'kahin vampiri gördü');
  check(view.players.filter((p) => p.role).length === 1, 'yaşayan başkasının rolü gizli');
  check(view.seen.length === 0, 'kahin sonucu başkasına gitmiyor');
}
{ // Ölüm, not, sohbet, asma ve köyün zaferi
  const { game, who, skip, act } = setup(basic);
  const [v, d, k] = [who('vampir'), who('doktor'), who('koylu')];
  skip();
  game.setNote(k, 'şüpheliyim');
  act(v, k); skip();
  check(!game.viewFor(d).players.find((p) => p.id === k)!.alive, 'saldırı öldürdü');
  check(game.viewFor(d).notes.length === 0, 'gece ölenin notu gizli');
  check(game.viewFor(d).story === null, 'perde arkası oyun bitmeden gönderilmiyor');
  skip();
  check(game.phase === 'day' && game.say(d, 'selam'), 'yaşayan yazar');
  clock += 1000;
  check(!game.say(d, '/vampirim'), 'köylü / ile yazamaz');
  check(game.say(v, '/sessiz ol') && game.viewFor(v).chat.some((m) => m.channel === 'vampire' && m.text === 'sessiz ol')
    && !game.viewFor(d).chat.some((m) => m.channel === 'vampire'), 'gündüz / mesajı yalnızca vampire gider');
  clock += 1000;
  check(game.say(k, 'buradayım') && game.viewFor(k).chat.some((m) => m.channel === 'ghost')
    && !game.viewFor(d).chat.some((m) => m.channel === 'ghost'), 'hayalet sohbetini yalnızca ölüler duyar');
  skip();
  for (const p of game.viewFor(d).players) if (p.alive && p.id !== v) act(p.id, v);
  act(v, d);
  check((game.phase as Phase) === 'vote' && act(v, null) && act(v, d), 'herkes oy verse de süre dolana kadar oy değiştirilebilir');
  skip();
  check((game.phase as Phase) === 'result', 'süre dolunca sonuç');
  skip();
  check(game.viewFor(d).winner === 'koy', 'köy kazandı');
}
{ // Seri Katil kurbanının notu gizli; vampir ona dokunamaz
  const { game, who, skip, act } = setup({ vampir: 1, katil: 1, koylu: 3 });
  const [v, sk, k] = [who('vampir'), who('katil'), who('koylu')];
  skip();
  game.setNote(k, 'gizli');
  act(v, sk); act(sk, k); skip();
  const view = game.viewFor(v);
  check(view.players.find((p) => p.id === sk)!.alive, 'Seri Katil vampir saldırısından etkilenmedi');
  check(view.notes.length === 0, 'Seri Katil kurbanının notu gizli');
}
{ // Avcı gece ölünce atış yapar
  const { game, who, skip, act } = setup({ vampir: 1, avci: 1, koylu: 3 });
  const [v, h] = [who('vampir'), who('avci')];
  skip(); act(v, h); skip(); skip();
  check(game.phase === 'hunter', 'avcı aşaması');
  act(h, v);
  check(!game.viewFor(h).players.find((p) => p.id === v)!.alive, 'avcı vurdu');
  skip();
  check(game.viewFor(h).winner === 'koy', 'köy kazandı (avcı)');
}
{ // Soytarı asılınca kazanır, oyun sürer
  const { game, who, skip, act } = setup({ vampir: 1, soytari: 1, koylu: 4 });
  const j = who('soytari');
  skip(); skip(); skip(); skip();
  for (const p of game.viewFor(j).players) if (p.id !== j) act(p.id, j);
  act(j, null); skip(); skip();
  check(game.phase === 'night', 'soytarı asıldı, oyun sürüyor');
}
{ // Gece sonu canlandırması: gidişin ve sana görünen gri gölgeler, kimlik olmadan
  const { game, who, act } = setup({ vampir: 1, tuzakci: 1, gozcu: 1, koylu: 3 });
  const [v, tz, gz, k] = [who('vampir'), who('tuzakci'), who('gozcu'), who('koylu')];
  clock += 100_000; game.tick();
  act(tz, k); act(v, k); act(gz, v);
  for (const p of game.viewFor(v).players) if (![v, tz, gz].includes(p.id)) act(p.id, v);
  check((game.phase as Phase) === 'dawn', 'canlandırma gece biterken oynar');
  const trap = game.viewFor(tz).replay;
  check(trap[0].t === 'go' && trap[0].deed === 'trap' && trap.some((s) => s.t === 'visitor' && s.does === 'trapped' && s.house === k), 'tuzakçı tuzağa basanı görür');
  const prey = game.viewFor(v).replay[0];
  check(prey.t === 'go' && prey.deed === 'bite' && prey.caught === true, 'vampir tuzağa yakalandığını görür');
  check(game.viewFor(k).events.some((e) => e.kind === 'savedTrap'), 'ev sahibi yakalananı pencere sahnesinde görür');
  check(!game.viewFor(k).replay.some((s) => s.t === 'visitor' && s.house === k), 'aynı olay köyde ikinci kez oynamaz');
  check(game.viewFor(gz).replay.filter((s) => s.t === 'visitor').length >= 1, 'gözcü gelenleri gölge olarak görür');
  check(!JSON.stringify([trap, game.viewFor(k).replay]).includes(`"actor"`), 'canlandırmada kimlik yok');
}
{ // Yaşayan herkes "Hazırım" derse tartışma biter
  const { game, skip, act } = setup(basic);
  skip(); skip(); skip();
  check(game.phase === 'day', 'tartışma');
  const ids = game.viewFor('p0').players.map((p) => p.id);
  for (const id of ids.slice(1)) act(id, id);
  check((game.phase as Phase) === 'day' && game.viewFor('p0').ready!.count === 4, 'biri hazır değilse sürer');
  act('p0', 'p0');
  check((game.phase as Phase) === 'vote', 'herkes hazır: oylama');
}
{ // Hazır dağılımlar her oyuncu sayısında geçerli
  let ok = true;
  for (let n = 5; n <= 12; n++) {
    for (const kind of ['balanced', 'surprise'] as const) ok = ok && validateMix(presetMix(n, kind), n).length === 0;
  }
  check(ok, 'hazır dağılımlar geçerli');
}
{ // Kimse bir şey yapmazsa 3 sessiz turda berabere
  const { game, skip } = setup(basic);
  for (let i = 0; i < 30 && game.phase !== 'over'; i++) skip();
  check(game.viewFor('p0').winner === 'draw', 'sessiz oyun berabere biter');
}

{ // Asılanın rolü ve kişi bazlı notları ekrana gelir; oyun sonunda özet açılır
  const game = new Game(people(5), basic, false, () => clock, () => 0.5);
  const ids = game.viewFor('p0').players.map((p) => p.id);
  const role = (id: string) => game.viewFor(id).you.role;
  const v = ids.find((id) => role(id) === 'vampir')!;
  const k = ids.find((id) => role(id) === 'koylu')!;
  const other = ids.find((id) => id !== k && id !== v)!;
  const skip = () => {
    clock += 100_000; game.tick();
    if ((game.phase as Phase) === 'dawn') { clock += 100_000; game.tick(); }
  };
  game.setNote(k, 'gece evinde değildi');
  skip(); skip(); skip(); skip();
  check(game.viewFor(other).notes.length === 0, 'asılmadan not görünmez');
  for (const id of ids) if (id !== k) game.act(id, k, game.phase, game.day);
  game.act(k, v, game.phase, game.day);
  skip();
  const view = game.viewFor(other);
  check(view.players.find((p) => p.id === k)!.role === 'koylu', 'asılanın rolü açıklandı');
  check(view.notes[0]?.player === k && view.notes[0].text === 'gece evinde değildi', 'asılanın not defteri açıldı');
  skip();
  for (const id of ids) if (id !== k && id !== v) game.act(v, id, game.phase, game.day);
  for (let i = 0; i < 40 && game.phase !== 'over'; i++) skip();
  const story = game.viewFor(other).story!;
  check(story.some((e) => e.t === 'hang' && e.target === k) && story.some((e) => e.t === 'attack' && e.actor === v), 'oyun sonu özeti dolu');
}
{ // Takım sayılarından dağıtım: sayılar tutar, vampirler azınlıkta kalır
  let ok = true;
  for (let i = 0; i < 4000; i++) {
    const n = 5 + Math.floor(Math.random() * 8);
    const mix = { koy: 0, vampir: 1, tarafsiz: 0, rastgele: 0 };
    for (let left = n - 1; left > 0; left--) {
      const slot = SLOTS[Math.floor(Math.random() * SLOTS.length)];
      if (mix[slot] < SLOT_MAX[slot]) mix[slot]++; else mix.koy++;
    }
    if (validateMix(mix, n).length) continue;
    const counts = dealRoles(mix);
    const team = (t: string) => (Object.keys(counts) as RoleId[]).filter((r) => ROLES[r].team === t).reduce((a, r) => a + counts[r]!, 0);
    const total = Object.values(counts).reduce((a, b) => a + b!, 0);
    ok &&= total === n && team('vampir') >= mix.vampir && team('vampir') * 2 < n && team('koy') >= mix.koy && team('tarafsiz') >= mix.tarafsiz
      && (Object.keys(counts) as RoleId[]).every((r) => counts[r]! <= ROLES[r].max);
  }
  check(ok, 'takım sayılarına göre dağıtım kurallara uyuyor');
}

{ // Animasyonlar gece sürerken oynar; ölümler sabaha kadar saklı kalır
  const game = new Game(people(5), basic, true, () => clock, () => 0.5);
  const ids = game.viewFor('p0').players.map((p) => p.id);
  const role = (id: string) => game.viewFor(id).you.role;
  const v = ids.find((id) => role(id) === 'vampir')!;
  const k = ids.find((id) => role(id) === 'koylu')!;
  const other = ids.find((id) => id !== k && id !== v)!;
  clock += 100_000; game.tick();
  game.act(v, k, game.phase, game.day);
  clock += 100_000; game.tick();
  check((game.phase as Phase) === 'dawn', 'gece olayından sonra animasyon aşaması');
  const seen = game.viewFor(other);
  check(seen.deaths.length === 0 && seen.players.find((p) => p.id === k)!.alive && seen.events.length === 0, 'ölüm başkasına henüz görünmüyor');
  check(game.viewFor(k).events[0].kind === 'died' && !game.viewFor(k).you.alive, 'ölen kendi sahnesini görüyor');
  clock += 100_000; game.tick();
  check((game.phase as Phase) === 'morning' && game.viewFor(other).deaths[0] === k, 'sabah duyurusu');
}

// ---- Adım 5 rolleri ----
const viewOf = (g: Game, id: string) => g.viewFor(id);
const aliveIn = (g: Game, id: string) => g.viewFor(id).you.alive;
const events = (g: Game, id: string) => g.viewFor(id).events.map((e) => e.kind).join();
const many = (g: Game, role: RoleId) => g.viewFor('p0').players.map((p) => p.id).filter((id) => g.viewFor(id).you.role === role);
/** Sabah, tartışma, oylama (kimse asılmaz) ve sonuç: sıradaki geceye geç. */
const toNight = (t: ReturnType<typeof setup>) => { for (let i = 0; i < 4 && t.game.phase !== 'night'; i++) t.skip(); };

{ // Tuzakçı: saldırgan yakalanır, ertesi gece evde kalır
  const t = setup({ vampir: 1, tuzakci: 1, koylu: 3 });
  const [v, tz, k] = [t.who('vampir'), t.who('tuzakci'), t.who('koylu')];
  t.skip(); t.act(tz, k); t.act(v, k); t.skip();
  check(aliveIn(t.game, k) && events(t.game, k) === 'savedTrap', 'tuzak ev sahibini korudu');
  check(events(t.game, v) === 'trapped', 'yakalanan yalnızca kendisi biliyor');
  toNight(t);
  check(viewOf(t.game, v).you.locked && viewOf(t.game, v).action === null, 'yakalanan ertesi gece çıkamıyor');
  check(!viewOf(t.game, tz).action!.targets.includes(k), 'aynı eve üst üste tuzak yok');
}
{ // Tuzak dost ziyaretçiyi de yakalar
  const t = setup({ vampir: 1, tuzakci: 1, doktor: 1, koylu: 3 });
  const [v, tz, d] = [t.who('vampir'), t.who('tuzakci'), t.who('doktor')];
  const [a, b] = many(t.game, 'koylu');
  t.skip(); t.act(tz, a); t.act(d, a); t.act(v, b); t.skip();
  check(events(t.game, d) === 'trapped' && !aliveIn(t.game, b), 'tuzağa gelen doktor da yakalandı');
}
{ // Muhafız: saldırgan da muhafız da ölür
  const t = setup({ vampir: 1, muhafiz: 1, koylu: 3 });
  const [v, m, k] = [t.who('vampir'), t.who('muhafiz'), t.who('koylu')];
  t.skip(); t.act(m, k); t.act(v, k); t.skip();
  check(aliveIn(t.game, k) && !aliveIn(t.game, v) && !aliveIn(t.game, m), 'nöbet: ikisi de öldü, ev sahibi yaşıyor');
  check(events(t.game, k) === 'savedGuard' && events(t.game, v) === 'diedByGuard' && events(t.game, m) === 'diedGuarding', 'nöbet olayları doğru kişilere');
}
{ // Doktor muhafızı karşılıktan kurtarır
  const t = setup({ vampir: 1, muhafiz: 1, doktor: 1, koylu: 2 });
  const [v, m, d, k] = [t.who('vampir'), t.who('muhafiz'), t.who('doktor'), t.who('koylu')];
  t.skip(); t.act(m, k); t.act(d, m); t.act(v, k); t.skip();
  check(aliveIn(t.game, m) && !aliveIn(t.game, v), 'doktor muhafızı kurtardı');
}
{ // Engelleyici doktoru evde tutar
  const t = setup({ vampir: 1, engelleyici: 1, doktor: 1, koylu: 4 });
  const [v, e, d, k] = [t.who('vampir'), t.who('engelleyici'), t.who('doktor'), t.who('koylu')];
  t.skip();
  check(viewOf(t.game, e).action!.kind === 'block', 'engelleyici engelliyor');
  t.act(e, d); t.act(d, k); t.act(v, k); t.skip();
  check(!aliveIn(t.game, k) && events(t.game, d) === 'blocked', 'engellenen doktor kurtaramadı');
}
{ // Tek kalan engelleyici saldırır
  const t = setup({ engelleyici: 1, koylu: 4 });
  const [e, k] = [t.who('engelleyici'), t.who('koylu')];
  t.skip();
  check(viewOf(t.game, e).action!.kind === 'attack', 'tek vampir engelleyici saldırgan olur');
  t.act(e, k); t.skip();
  check(!aliveIn(t.game, k), 'engelleyicinin saldırısı öldürdü');
}
{ // Hayatta Kalan
  const t = setup({ vampir: 1, hayatta: 1, koylu: 3 });
  const [v, h] = [t.who('vampir'), t.who('hayatta')];
  t.skip(); t.act(h, h); t.act(v, h); t.skip();
  check(aliveIn(t.game, h) && events(t.game, h) === 'savedVest' && viewOf(t.game, h).you.vests === 2, 'yelek korudu, 2 yelek kaldı');
  toNight(t); t.act(v, h); t.skip();
  check(!aliveIn(t.game, h), 'yeleksiz gece ölür');
}
{ // Bilgi rolleri
  const t = setup({ vampir: 1, dedektif: 1, gozcu: 1, izsurucu: 1, koylu: 3 });
  const [v, de, gz, iz] = [t.who('vampir'), t.who('dedektif'), t.who('gozcu'), t.who('izsurucu')];
  const [a, b] = many(t.game, 'koylu');
  t.skip(); t.act(v, a); t.act(de, v); t.act(gz, a); t.act(iz, b); t.act(b, a); t.skip();
  const seen = (id: string) => viewOf(t.game, id).seen[0] as { yes: boolean; ids: string[]; to: string | null };
  check(seen(de).yes === true, 'dedektif izi buldu');
  check(seen(gz).ids.sort().join() === [v, b].sort().join(), 'gözcü ziyaretçileri gördü');
  check(seen(iz).to === a, 'iz sürücü gidilen evi gördü');
  check(viewOf(t.game, a).seen.length === 0, 'sonuçlar başkasına gitmiyor');
}
{ // Kahin: lider gizli, engelleyici vampir görünür
  const t = setup({ lider: 1, engelleyici: 1, kahin: 1, koylu: 4 });
  const [l, e, s] = [t.who('lider'), t.who('engelleyici'), t.who('kahin')];
  t.skip(); t.act(s, l); t.skip(); toNight(t); t.act(s, e); t.skip();
  const [first, second] = viewOf(t.game, s).seen as { yes: boolean }[];
  check(!first.yes && second.yes, 'kahin lideri göremez, engelleyiciyi görür');
}
{ // Bombacı: 3 bombalı ev olmadan patlatamaz
  const t = setup({ bombaci: 1, koylu: 5 });
  const bomber = t.who('bombaci');
  const houses = many(t.game, 'koylu');
  t.skip();
  for (let i = 0; i < 3; i++) {
    check(!viewOf(t.game, bomber).action!.targets.includes(bomber), `${i} bombalı evle patlatılamaz`);
    t.act(bomber, houses[i]); t.skip(); toNight(t);
  }
  check(t.game.phase === 'night' && viewOf(t.game, bomber).bombs!.length === 3, '3 ev bombalandı, oyun sürüyor');
  check(viewOf(t.game, houses[0]).bombs === null, 'bombalı evler gizli');
  t.act(bomber, bomber); t.skip();
  check(houses.slice(0, 3).every((id) => !aliveIn(t.game, id)) && aliveIn(t.game, bomber), 'patlama bombalı evdekileri öldürdü');
  check(events(t.game, houses[0]) === 'diedBlast', 'patlama olayı');
  const seen = viewOf(t.game, bomber).players;
  check(t.game.phase === 'morning' && houses.slice(0, 3).every((id) => viewOf(t.game, bomber).blasts.includes(id) && !seen.find((x) => x.id === id)!.ruined),
    'sabah bombalanan evler tek tek patlayacak, henüz yıkık değil');
  t.skip();
  const later = viewOf(t.game, bomber).players;
  check(houses.slice(0, 3).every((id) => later.find((x) => x.id === id)!.ruined) && viewOf(t.game, bomber).blasts.length === 0, 'bombalanan evler yıkık görünür');
  check(!seen.find((x) => x.id === bomber)!.ruined, 'diğer evler yıkılmaz');
  toNight(t);
  check(t.game.phase === 'night', 'patlamadan sonra oyun sürüyor');
}
{ // Rastgele 3000 oyun: hepsi bitmeli
  let finished = 0;
  let played = 0;
  const winners: Record<string, number> = {};
  while (played < 3000) {
    const n = 5 + Math.floor(Math.random() * 8);
    const counts: RoleCounts = { vampir: 1 };
    for (let left = n - 1; left > 0;) {
      const role = IMPLEMENTED[Math.floor(Math.random() * IMPLEMENTED.length)];
      if ((counts[role] ?? 0) < ROLES[role].max) { counts[role] = (counts[role] ?? 0) + 1; left--; }
    }
    if (validateRoles(counts, n).length) continue;
    played++;
    const game = new Game(people(n), counts, true, () => clock);
    for (let step = 0; step < 500 && game.phase !== 'over'; step++) {
      for (let i = 0; i < n; i++) {
        const a = game.viewFor(`p${i}`).action;
        if (a && Math.random() < 0.8) game.act(`p${i}`, a.targets[Math.floor(Math.random() * a.targets.length)], game.phase, game.day);
      }
      clock += 100_000;
      game.tick();
    }
    if ((game.phase as Phase) === 'over' && game.viewFor('p0').winner) finished++;
    const w = game.viewFor('p0').winner ?? 'yok';
    winners[w] = (winners[w] ?? 0) + 1;
  }
  check(finished === played, `${finished}/${played} rastgele oyun bitti`);
  console.log('     kazananlar', JSON.stringify(winners));
}

// Botlar: kurucu tek başına, 4–11 botla oyunu sonuna kadar oynayabilir.
{
  for (const bots of [4, 7, 11]) {
    let clock = 0;
    const room = new Room(() => clock);
    let last: HostMessage | undefined;
    const me: Peer = { send: (m) => { if (m.t !== 'pong') last = m; }, close: () => {} };
    room.connect(me, true);
    room.receive(me, { t: 'join', v: PROTOCOL_VERSION, name: 'Ben' });
    for (let i = 0; i < bots; i++) room.addBot();
    const lobby = (last as Extract<HostMessage, { t: 'lobby' }>).lobby;
    const total = SLOTS.reduce((sum, s) => sum + lobby.mix[s], 0);
    check(lobby.players.length === bots + 1 && total === bots + 1, `${bots} bot eklendi, rol sayısı uydu`);
    room.start();
    const phase = () => (last as Extract<HostMessage, { t: 'game' }>).game.phase;
    for (let step = 0; step < 20000 && phase() !== 'over'; step++) { clock += 500; room.tick(); }
    check(phase() === 'over', `${bots} botlu oyun bitti`);
    room.backToLobby();
    check(last?.t === 'lobby' && last.lobby.players.length === bots + 1, 'lobiye dönünce botlar kalır');
    for (let i = 0; i < bots; i++) room.removeBot();
    check(last?.t === 'lobby' && last.lobby.players.length === 1, 'botlar çıkarılabilir');
  }
}

// Özelleştirme: her parça kurulabilir ve hiçbirinde gri yoktur (gri, bilinmeyen kişinin rengidir).
{
  check(LOOK_PARTS.every((p) => LOOK_SIZES[p] === LOOK_COUNTS[p]), 'kıyafet sayıları modellerle aynı');
  const grey = (hex: string) => {
    const v = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const max = Math.max(...v);
    return max - Math.min(...v) < 30 && max > 60 && max < 235;
  };
  const bad = new Set<string>();
  for (const part of LOOK_PARTS) {
    for (let i = 0; i < LOOK_COUNTS[part]; i++) {
      const look = { hat: 0, mask: 0, top: 0, bottom: 0, shoes: 0, [part]: i };
      for (const piece of character(lookCode(look))) if (grey(piece.color)) bad.add(`${part}${i}:${piece.color}`);
    }
  }
  check(bad.size === 0, `kıyafetlerde gri yok ${[...bad].join(' ')}`);
  check([...Array(200)].every(() => parseLook(randomLook())), 'rastgele görünüm geçerli');
  check(!parseLook('99.0.0.0.0') && !parseLook('1.2.3') && !parseLook('a.0.0.0.0') && !parseLook(5), 'bozuk görünüm reddedilir');
  check(new Set(DEFAULT_LOOKS.map((c) => parseLook(c)!.top)).size === 12, 'hazır görünümlerin üst renkleri ayrı');
}

// Gece defteri ve asma oylamasında kendine oy.
{
  const t = setup({ vampir: 1, kahin: 1, tuzakci: 1, koylu: 3 });
  const [v, s_, tz] = [t.who('vampir'), t.who('kahin'), t.who('tuzakci')];
  const [a, b, c] = many(t.game, 'koylu');
  t.skip(); t.act(a, b); t.act(s_, v); t.act(tz, b); t.act(v, c); t.skip();
  const log = (id: string) => viewOf(t.game, id).seen;
  check(log(s_)[0].kind === 'vampire' && log(s_)[0].day === 1 && log(s_)[0].target === v, 'kahin defterinde gece ve hedef var');
  check(log(a)[0].kind === 'failed' && log(a)[0].target === b, 'tuzağa yakalanan sonuç alamadığını görüyor');
  check(log(tz)[0].kind === 'snare' && (log(tz)[0] as { yes: boolean }).yes, 'tuzakçı kapanın çalıştığını görüyor');
  check(log(v).length === 0, 'vampire defter tutulmuyor');
  for (let i = 0; i < 3 && (t.game.phase as Phase) !== 'vote'; i++) t.skip();
  check(viewOf(t.game, v).action!.targets.includes(v), 'asma oylamasında kendine oy verilebiliyor');
}

// Rol sayısı odadaki oyuncu sayısını geçemez.
{
  const sum = (l: Lobby) => SLOTS.reduce((a, s) => a + l.mix[s], 0);
  let lobby = createLobby();
  for (let i = 0; i < 11; i++) lobby = addPlayer(lobby, `q${i}`, `O${i}`, i === 0) as Lobby;
  check(sum(lobby) === 11 && lobby.mix.vampir === 1, '11 oyuncuda 11 rol');
  for (const slot of SLOTS) lobby = setSlot(lobby, slot, 17);
  check(sum(lobby) === 11, '"+" oyuncu sayısını aşamaz');
  lobby = setSlot(setSlot(lobby, 'koy', 7), 'vampir', 9);
  check(sum(lobby) <= 11, 'boşalan yer kadar eklenir');
  for (let i = 10; i > 4; i--) lobby = removePlayer(lobby, `q${i}`);
  check(sum(lobby) <= 5 && lobby.mix.vampir >= 1, 'oyuncu ayrılınca sayı düşer');
}

// Yeni: kurban görünümü, maç şablonu, hayalet görevleri, botlar, istatistik.
import { BotBrain, BotTable, BOT_LEVELS } from '../src/game/bot';
import { PACE_TIMES, setPace, createLobby as newLobby } from '../src/game/lobby';
import { ACHIEVEMENTS, EMPTY_STATS, record } from '../src/game/stats';
import { GHOST_COOLDOWN_MS, LAMP_COUNT, LAMP_OFF_MS } from '../src/game/ghost';
import { LineDecoder, parseClientMessage } from '../src/net/protocol';
import { symbolMap } from '../src/game/symbols';

{ // Gecenin kurbanı sabah ve gündüz "fallen" listesinde, şafakta boş
  const { game, who, skip, act } = setup({ vampir: 1, doktor: 1, kahin: 1, koylu: 3 });
  const v = who('vampir');
  const victim = who('koylu');
  skip();
  act(v, victim);
  clock += 100_000; game.tick();
  check(viewOf(game, v).phase === 'dawn' ? viewOf(game, v).fallen.length === 0 : true, 'şafakta kurban listesi boş');
  if ((game.phase as Phase) === 'dawn') { clock += 100_000; game.tick(); }
  check((game.phase as Phase) === 'morning' && viewOf(game, v).fallen.includes(victim), 'sabah kurban listede');
  clock += 100_000; game.tick();
  check(viewOf(game, who('doktor')).fallen.includes(victim), 'gündüz de listede');
}

{ // Maç şablonu: gece ve oylama süreleri
  const lobby = setPace(newLobby(), 'short');
  check(lobby.daySeconds === PACE_TIMES.short.day && lobby.pace === 'short', 'kısa şablon tartışma süresini de ayarlar');
  const game = new Game(people(5), { vampir: 1, doktor: 1, kahin: 1, koylu: 2 }, true, () => clock, () => 0.5, 60_000, PACE_TIMES.short);
  clock += 100_000; game.tick();
  check(game.phase === 'night' && game.viewFor('p0').remaining === 20_000, 'kısa maçta gece 20 sn');
}

{ // Hayalet görevleri
  const { game, who, skip, act } = setup({ vampir: 1, doktor: 1, kahin: 1, koylu: 2 });
  const v = who('vampir');
  const victim = who('koylu');
  check(!game.ghostAct(victim, 'lamp'), 'yaşayan hayalet görevi yapamaz');
  skip(); act(v, victim); skip();
  const view = () => viewOf(game, victim);
  check(!view().you.alive && view().ghost?.lamp === 0, 'ölünce hayalet ilerlemesi görünür');
  check(viewOf(game, v).ghost === null, 'yaşayanda hayalet ilerlemesi yok');
  check(game.ghostAct(victim, 'lamp') && viewOf(game, v).lamps.length === 1, 'fener söndü, herkes görür');
  check(!game.ghostAct(victim, 'bell'), 'bekleme süresi dolmadan ikinci görev olmaz');
  clock += GHOST_COOLDOWN_MS + 1;
  const bell = viewOf(game, v).bell;
  check(game.ghostAct(victim, 'bell') && viewOf(game, v).bell === bell + 1 && view().ghost?.bell === 1, 'çan çalındı');
  clock += LAMP_OFF_MS + 1;
  check(game.tick() && viewOf(game, v).lamps.length === 0, 'fener süresi bitince yanar');
  check(LAMP_COUNT === 7, 'fener sayısı köyle uyumlu');
}

{ // Ağdan gelen hayalet mesajı doğrulanır
  check(parseClientMessage({ t: 'ghost', kind: 'lamp' })?.t === 'ghost', 'hayalet mesajı geçerli');
  check(parseClientMessage({ t: 'ghost', kind: 'x' }) === null, 'bilinmeyen hayalet görevi reddedilir');
}

{ // Renk körü semboller benzersiz
  const map = symbolMap(['p3', 'p10', 'p1', 'p2']);
  check(new Set(Object.values(map)).size === 4 && map.p1 !== map.p10, 'semboller ayrı');
}

{
  let bad=false;
  try{new LineDecoder(3).push('1234\n');}catch{bad=true;}
  check(bad,'Tek pakette büyük satır engellendi');
  let now=100000;
  const room=new Room(()=>now);
  const boxes:HostMessage[][]=Array.from({length:6},()=>[]);
  const peers:Peer[]=boxes.map((messages,i)=>({address:'192.168.1.'+(i+1),send:m=>messages.push(m),close:()=>{}}));
  const connect=(r:Room,i:number,token?:string)=>{
    r.connect(peers[i],i===0);r.receive(peers[i],{t:'join',v:PROTOCOL_VERSION,name:'Oyuncu'+i,token});
  };
  peers.forEach((_,i)=>connect(room,i));
  SLOTS.forEach(s=>room.setSlot(s,0));
  room.setSlot('vampir',2);room.setSlot('koy',4);
  room.start();
  now+=DURATIONS.reveal+1;
  peers.forEach(p=>room.receive(p,{t:'ping'}));
  room.tick();
  const state=(i:number)=>(boxes[i].filter(m=>m.t==='game').at(-1) as Extract<HostMessage,{t:'game'}>).game;
  const pack=peers.map((_,i)=>i).filter(i=>state(i).voiceChannel==='vampire');
  const civilian=peers.findIndex((_,i)=>!pack.includes(i));
  const frame={t:'voice' as const,channel:'vampire' as const,day:state(0).day,matchId:state(0).matchId!,pcm:'A'.repeat(427)+'='};
  check(parseClientMessage(frame)?.t==='voice' && !parseClientMessage({...frame,pcm:'!'}),'Ses paketi biçimi denetlendi');
  room.receive(peers[civilian],frame);
  room.receive(peers[pack[0]],frame);
  room.receive(peers[pack[0]],frame);
  check(boxes.every((b,i)=>b.filter(m=>m.t==='voice').length===(i===pack[1]?1:0)),'Vampir sesi yalnızca ikinci vampire bir defa iletildi');
  const before=state(1);
  room.offer(before.you.id);
  room.receive(peers[2],{t:'acceptHost'});
  check(boxes.every(b=>!b.some(m=>m.t==='transfer')),'Yetkisiz oyuncu kurucu olamadı');
  room.receive(peers[1],{t:'acceptHost'});
  const hand=boxes[1].find(m=>m.t==='transfer') as Extract<HostMessage,{t:'transfer'}>;
  const next=new Room(()=>now+90000);
  next.restore(JSON.parse(JSON.stringify(hand.data)),peers[1]);
  room.receive(peers[1],{t:'hostReady'});
  const route=boxes[2].find(m=>m.t==='redirect') as Extract<HostMessage,{t:'redirect'}>;
  const prev=state(2);
  connect(next,2,route.token);
  check(state(1).matchId===before.matchId && state(1).remaining===before.remaining && state(1).you.role===before.you.role &&
    state(2).you.id===prev.you.id && state(2).players.find(p=>p.id===before.you.id)?.online===true &&
    boxes[0].some(m=>m.t==='depart') && boxes[1].some(m=>m.t==='takeover') && boxes.every((b,i)=>i===1||!b.some(m=>m.t==='transfer')),
    'Devirden sonra süre, rol, koltuk ve gizlilik korundu');
}

{ // Her seviyedeki botlar oyunu geçerli hamlelerle bitirir; istatistik bir kez sayılır
  const rnd = (() => { let a = 7; return () => { a = (a * 1664525 + 1013904223) % 4294967296; return a / 4294967296; }; })();
  for (const level of BOT_LEVELS) {
    const results: Record<string,number> = {};
    let finished = 0, invalid = 0;
    for (let g = 0; g < (process.argv.includes('--balance') ? 1000 : 12); g++) {
      const n = 5 + (g % 8);
      let now = 1;
      const game = new Game(people(n), dealRoles(presetMix(n, Math.floor(g/8) % 2 ? 'surprise' : 'balanced'), rnd), true, () => now, rnd, 60_000);
      const table = new BotTable();
      const brains = new Map(people(n).map((p) => [p.id, new BotBrain(level, rnd, table)]));
      for (let step = 0; step < 300 && (game.phase as Phase) !== 'over'; step++) {
        let acted = true;
        while (acted && (game.phase as Phase) !== 'over') {
          acted = false;
          for (const p of people(n)) {
            const view = game.viewFor(p.id);
            if (view.phase !== 'over' && (view.story || view.ballots)) throw Error('Erken tekrar');
            brains.get(p.id)!.observe(view);
            if (!view.action || view.action.done) continue;
            const choice = brains.get(p.id)!.decide(view);
            if (choice === undefined) continue;
            if (game.act(p.id, choice, view.phase, view.day)) acted = true; else invalid++;
          }
        }
        now += game.viewFor('p0').remaining + 1; game.tick();
      }
      if ((game.phase as Phase) === 'over') {
        finished++;
        const end = game.viewFor('p0');
        results[end.winner!] = (results[end.winner!] ?? 0)+1;
        if (!end.matchId || !end.ballots) throw Error('Maç kaydı');
        if(!game.nominate('p0','p1') || game.nominate('p0','p0') || game.nominate('p0','p1') || game.viewFor('p1').acclaim?.p0!=='p1') invalid++;
        const first = record(EMPTY_STATS, end, 1, 'k');
        const again = record(first.stats, end, 2, 'k');
        const second=record(first.stats,end,3,'two');
        const third=record(second.stats,end,4,'three');
        const fourth=record(third.stats,end,5,'four');
        const rollover=record(fourth.stats,end,Date.UTC(2026,6,15),'new-season');
        const quarters=Object.values(rollover.stats.seasons??{});
        if(quarters.length!==2||quarters[0].played!==4||quarters[1].played!==1||quarters[0].xp!==fourth.stats.xp)invalid++;
        if(second.stats.daily?.played!==2 || second.stats.xp!-first.stats.xp! !== 70 + 20*Number(end.winnerIds.includes('p0')) + 10*Number(end.you.alive) ||
          fourth.stats.xp!-third.stats.xp! !== third.stats.xp!-second.stats.xp!) invalid++;
        if (first.stats.games !== 1 || again.stats.games !== 1 || again.unlocked.length) invalid++;
      }
    }
    if (process.argv.includes('--balance')) console.log(level, results);
    check(finished === (process.argv.includes('--balance') ? 1000 : 12) && invalid === 0, `${level} botlar ${finished} oyunu geçerli hamlelerle bitirdi`);
  }
  check(ACHIEVEMENTS.length === 16, '16 başarım tanımlı');
}
