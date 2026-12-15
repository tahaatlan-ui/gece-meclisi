// Bütün ekranların arkasında tek bir 3B tuval durur. Ekran değişirken köy yeniden kurulmaz,
// her ekran yalnızca "arkada ne görünsün" der.
import { useLayoutEffect, useSyncExternalStore } from 'react';
import { SceneView, type SceneProps } from './SceneView';

let current: SceneProps | null = null;
const listeners = new Set<() => void>();

function set(next: SceneProps | null) {
  if (next === current) return;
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
