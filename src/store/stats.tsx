import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { File, Paths } from 'expo-file-system';
import type { GameView } from '../game/engine';
import { EMPTY_STATS, record, type AchievementId, type Stats } from '../game/stats';

interface Store {
  stats: Stats;
  /** Bitmiş oyunu sayar; yeni kazanılan başarımları döndürür. */
  add: (game: GameView) => AchievementId[];
  reset: () => void;
}

const Context = createContext<Store | null>(null);
const file = () => new File(Paths.document, 'stats.json');

export function StatsProvider({ children }: { children: ReactNode }) {
  const [stats, setStats] = useState<Stats>(EMPTY_STATS);
  // Dosya okunmadan sayılan oyun, okunan veriyle ezilmesin.
  const live = useRef<Stats>(EMPTY_STATS);
  const loaded = useRef(false);
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  const save = (next: Stats) => {
    live.current = next;
    setStats(next);
    queue.current = queue.current.then(async () => {
      try {
        const target = file();
        if (!target.exists) target.create();
        await target.write(JSON.stringify(next));
      } catch {
        // kaydedilemezse sayılar yalnızca bu açılışta geçerli olur
      }
    });
  };

  useEffect(() => {
    (async () => {
      try {
        const saved = file();
        if (saved.exists) {
          const stored = JSON.parse(await saved.text()) as Partial<Stats>;
          const merged = { ...EMPTY_STATS, ...stored } as Stats;
          // Okuma sürerken bir oyun sayıldıysa ikisi birleştirilir.
          if (live.current.games > 0 && live.current !== EMPTY_STATS) {
            if (live.current.last !== merged.last) merged.games = Math.max(merged.games, live.current.games);
          }
          live.current = merged;
          setStats(merged);
        }
      } catch {
        // bozuk dosya: sıfırdan başla
      } finally {
        loaded.current = true;
      }
    })();
  }, []);

  const add = (game: GameView): AchievementId[] => {
    const key = game.matchId ?? `${game.day}-${game.winner}-${game.you.id}-${game.players.map((p) => p.id).join('')}`;
    const result = record(live.current, game, Date.now(), key);
    if (result.stats !== live.current) save(result.stats);
    return result.unlocked;
  };

  const reset = () => save(EMPTY_STATS);

  return <Context.Provider value={{ stats, add, reset }}>{children}</Context.Provider>;
}

export function useStats(): Store {
  const value = useContext(Context);
  if (!value) throw new Error('StatsProvider eksik');
  return value;
}
