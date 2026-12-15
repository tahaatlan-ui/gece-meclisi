// scripts/icons.js ile çizilen rol sembolleri.
import type { RoleId } from '../game/roles';

export const ROLE_ICONS: Record<RoleId, number> = {
  koylu: require('../../assets/roles/koylu.png'),
  doktor: require('../../assets/roles/doktor.png'),
  kahin: require('../../assets/roles/kahin.png'),
  dedektif: require('../../assets/roles/dedektif.png'),
  gozcu: require('../../assets/roles/gozcu.png'),
  izsurucu: require('../../assets/roles/izsurucu.png'),
  tuzakci: require('../../assets/roles/tuzakci.png'),
  muhafiz: require('../../assets/roles/muhafiz.png'),
  avci: require('../../assets/roles/avci.png'),
  muhtar: require('../../assets/roles/muhtar.png'),
  vampir: require('../../assets/roles/vampir.png'),
  lider: require('../../assets/roles/lider.png'),
  engelleyici: require('../../assets/roles/engelleyici.png'),
  soytari: require('../../assets/roles/soytari.png'),
  bombaci: require('../../assets/roles/bombaci.png'),
  katil: require('../../assets/roles/katil.png'),
  hayatta: require('../../assets/roles/hayatta.png'),
};
