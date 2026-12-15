import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSettings } from '../store/settings';
import type { RoomStore } from '../store/useRoom';
import { FitScroll } from '../ui/components';
import { MenuShell } from '../ui/MenuShell';
import { Tutorial } from '../ui/Tutorial';
import { useTheme } from '../ui/theme';
import { useStage } from '../three/SceneStage';
import { menuFrame } from '../three/stage';
import { Guide } from './Guide';
import { Home } from './Home';
import { JoinRoom } from './JoinRoom';
import { SettingsPage } from './SettingsPage';
import { StatsPage } from './StatsPage';

type Page = 'home' | 'join' | 'guide' | 'settings' | 'stats';

/** Arkada canlı köy, sağda menü paneli. Sayfalar arasında köy yeniden kurulmaz. */
export function Menu({ room }: { room: RoomStore }) {
  const theme = useTheme();
  const { settings, loaded, update } = useSettings();
  const { width } = useWindowDimensions();
  const [page, setPage] = useState<Page>('home');
  const [ready, setReady] = useState(false);
  const [tutorial, setTutorial] = useState(false);
  const busy = room.status === 'connecting';
  const home = () => setPage('home');

  // Önce menü görünsün, köy hemen ardından hazırlanır.
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), 0);
    return () => clearTimeout(timer);
  }, []);

  const animated = settings.animatedMenu;
  const panelWidth = Math.round(page === 'guide' || page === 'stats' ? Math.min(560, width * 0.6) : Math.min(420, width * 0.46));
  // Telefon karanlık temadaysa menüdeki köy gece, aydınlıksa gündüzdür.
  useStage(animated && ready ? { frame: menuFrame, clip: 'menu', night: theme.isDark ? 1 : 0, inset: panelWidth + 40 } : null);

  return (
    <View style={[styles.fill, !animated && { backgroundColor: theme.bg }]}>
      <MenuShell width={panelWidth} page={page}>
        <FitScroll key={page} contentStyle={styles.content}>
          {page === 'join' && !busy ? (
            <JoinRoom onBack={home}
              onPick={(host, port) => { home(); room.join(host, port, settings.name.trim()); }} />
          ) : page === 'guide' ? (
            <Guide onBack={home} onTutorial={() => setTutorial(true)} />
          ) : page === 'settings' ? (
            <SettingsPage onBack={home} />
          ) : page === 'stats' ? (
            <StatsPage onBack={home} />
          ) : (
            <Home name={settings.name} onName={(name) => update({ name })} error={room.error} busy={busy}
              onCreate={() => room.create(settings.name.trim())} onJoin={() => setPage('join')}
              onGuide={() => setPage('guide')} onSettings={() => setPage('settings')} onStats={() => setPage('stats')}
              resume={room.saved ? room.saved.name : null} onResume={room.resume} />
          )}
        </FitScroll>
      </MenuShell>
      {loaded && (tutorial || !settings.seenTutorial) && (
        <Tutorial onDone={() => { setTutorial(false); update({ seenTutorial: true }); }} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'center', paddingVertical: 10, paddingLeft: 14, gap: 9 },
});
