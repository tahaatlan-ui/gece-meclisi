// Yazı yazılırken sistem çubukları (gezinme/durum) gizli tutulmaz. Eski Android telefonlarda (menü/geri tuşlu,
// MIUI) klavye açılınca sistem çubukları belirir; uygulama onları anında yeniden gizleyince pencere
// değişir ve klavye yazmaya fırsat vermeden kapanır. Yazarken çubuklara dokunmamak bunu önler.
import { useSyncExternalStore } from 'react';

let typing = false;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function setTyping(on: boolean) {
  if (timer) { clearTimeout(timer); timer = undefined; }
  if (on) {
    if (!typing) { typing = true; emit(); }
    return;
  }
  // Odak alanlar arasında geçerken çubuklar oynamasın.
  timer = setTimeout(() => { timer = undefined; if (typing) { typing = false; emit(); } }, 600);
}

export const useTyping = () =>
  useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => typing);
