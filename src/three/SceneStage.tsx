// Bütün ekranların arkasında tek bir 3B tuval durur. Ekran değişirken köy yeniden kurulmaz,
// her ekran yalnızca "arkada ne görünsün" der.
import { useLayoutEffect, useSyncExternalStore } from 'react';
import { SceneView, type SceneProps } from './SceneView';

let current: SceneProps | null = null;
const listeners = new Set<() => void>();

const same = (a: SceneProps | null, b: SceneProps | null) =>
  a === b || (!!a && !!b && a.frame === b.frame && a.clip === b.clip && a.night === b.night && a.inset === b.inset && a.next === b.next);

function set(next: SceneProps | null) {
  // Aynı sahne yeniden istenirse (örn. isim yazarken menü her tuşta çizilir) 3B taraf hiç uyanmaz.
  if (same(next, current)) return;
  current = next;
  listeners.forEach((l) => l());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

export function useStage(props: SceneProps | null) {
  useLayoutEffect(() => set(props));
  useLayoutEffect(() => () => set(null), []);
}

export function SceneStage() {
  const props = useSyncExternalStore(subscribe, () => current);
  return props ? <SceneView {...props} /> : null;
}
