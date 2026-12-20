import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { File, Paths } from 'expo-file-system';
import { setAmbienceEnabled, setSoundEnabled, setVibrationEnabled } from '../audio/sounds';
import type { Lang } from '../i18n';
import { setTextures } from '../three/materials';

export interface Settings {
  /** null = telefonun dilini izle */
  lang: Lang | null;
  weather: number;
  narration: boolean;
  voice: boolean;
  sound: boolean;
  /** Menünün arkasındaki canlı 3D köy. Eski telefonlarda kapatılabilir. */
  animatedMenu: boolean;
  /** Oyunda aşamaya göre kısa ipuçları. */
  tips: boolean;
  /** Müzik ve ortam sesi. */
  music: boolean;
  /** Yüzey dokuları; eski telefonlarda kapatılabilir. */
  textures: boolean;
  /** Çizim hızı: düşük (30 kare, az yorar) ya da yüksek (60 kare). */
  quality: 'auto'|'low'|'medium'|'high'|'ultra';
  battery?:boolean;
  friends?:string[];
  /** "Nasıl oynanır" bir kez gösterildi. */
  seenTutorial: boolean;
  name: string;
  /** Son seçilen görünüm; boşsa oda verir. */
  look: string;
  /** Erişilebilirlik: büyük yazı, oyunculara ayrı semboller, sesin yerine titreşim. */
  bigText: boolean;
  colorBlind: boolean;
  vibrate: boolean;
}

const DEFAULTS: Settings = { lang: null, weather: 0, narration: false, voice: false, sound: true, animatedMenu: true, tips: true, music: true, textures: true, quality: 'auto', seenTutorial: false, name: '', look: '', bigText: false, colorBlind: false, vibrate: false };
const file = () => new File(Paths.document, 'settings.json');

interface Store {
  settings: Settings;
  /** Kayıtlı ayarlar okundu. */
  loaded: boolean;
  update: (change: Partial<Settings>) => void;
}

const Context = createContext<Store | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  // Dosya okunmadan yapılan değişiklikler okununca silinmesin.
  const changed = useRef<Partial<Settings>>({});
  const [loaded, setLoaded] = useState(false);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const latest = useRef<Settings>(DEFAULTS);

  useEffect(() => {
    (async () => {
      try {
        const saved = file();
        if (!saved.exists) return;
        const stored = JSON.parse(await saved.text()) as Partial<Settings>;
        const merged = { ...DEFAULTS, ...stored, ...changed.current };
        latest.current = merged;
        setSettings(merged);
      } catch {
        // bozuk ya da okunamayan dosya: varsayılanlarla devam
      } finally {
        setLoaded(true);
      }
    })();
  }, []);

  useEffect(() => setSoundEnabled(settings.sound), [settings.sound]);
  useEffect(() => setAmbienceEnabled(settings.music), [settings.music]);
  useEffect(() => setTextures(settings.textures), [settings.textures]);
  useEffect(() => setVibrationEnabled(settings.vibrate), [settings.vibrate]);

  const update = (change: Partial<Settings>) => {
    changed.current = { ...changed.current, ...change };
    const next = { ...latest.current, ...change };
    latest.current = next;
    setSettings(next);
    // Kaydetme yan etkisi artık durum güncelleyicisinin içinde değil; yazma sırayla ve en son değerle yapılır.
    queue.current = queue.current.then(async () => {
      try {
        const target = file();
        if (!target.exists) target.create();
        await target.write(JSON.stringify(latest.current));
      } catch {
        // kaydedilemezse ayar yalnızca bu açılışta geçerli olur
      }
    });
  };

  return <Context.Provider value={{ settings, loaded, update }}>{children}</Context.Provider>;
}

export function useSettings(): Store {
  const value = useContext(Context);
  if (!value) throw new Error('SettingsProvider eksik');
  return value;
}

/** Yazı boyu çarpanı (büyük yazı açıksa 1.25). */
export function useScale(): number {
  return useSettings().settings.bigText ? 1.25 : 1;
}
