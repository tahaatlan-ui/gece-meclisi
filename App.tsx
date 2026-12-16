import { useEffect } from 'react';
import * as SplashScreen from 'expo-splash-screen';
import { AppState, StyleSheet, View } from 'react-native';
import { ambience, setAmbiencePaused, type AmbienceId } from './src/audio/sounds';
import { StatusBar } from 'expo-status-bar';
import { NavigationBar } from 'expo-navigation-bar';
import { I18nProvider } from './src/i18n';
import { SettingsProvider, useSettings } from './src/store/settings';
import { StatsProvider } from './src/store/stats';
import { useTheme } from './src/ui/theme';
import { useTyping } from './src/ui/typing';
import { useRoom } from './src/store/useRoom';
import { Menu } from './src/screens/Menu';
import { Lobby } from './src/screens/Lobby';
import { Game } from './src/screens/Game';
import { SceneStage } from './src/three/SceneStage';
import { onFirstScene } from './src/three/SceneView';

// Açılış ekranı köy çizilene kadar kalır; menü ile köy birlikte görünür.
SplashScreen.preventAutoHideAsync().catch(() => {});
const hideSplash = () => { SplashScreen.hideAsync().catch(() => {}); };
onFirstScene(hideSplash);

function Root() {
  const c = useTheme();
  const room = useRoom();
  const { settings, loaded } = useSettings();
  const typing = useTyping();

  // Hareketli menü kapalıysa beklenecek köy yoktur; köy gecikirse de ekran açılır.
  useEffect(() => { if (loaded && !settings.animatedMenu) hideSplash(); }, [loaded, settings.animatedMenu]);
  useEffect(() => {
    const timer = setTimeout(hideSplash, 6000);
    return () => clearTimeout(timer);
  }, []);

  // Menü ve lobide müzik; oyunda gece ve gündüz sesleri.
  const phase = room.game?.phase;
  const air: AmbienceId = !phase || phase === 'over' ? 'music' : phase === 'night' || phase === 'dawn' ? 'night' : 'day';
  useEffect(() => ambience(air), [air]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => setAmbiencePaused(state !== 'active'));
    return () => sub.remove();
  }, []);

  let screen;
  if (room.status === 'lobby' && room.game) {
    screen = <Game room={room} />;
  } else if (room.status === 'lobby') {
    screen = <Lobby room={room} />;
  } else {
    screen = <Menu room={room} />;
  }

  return (
    // Köy hazır olana kadar ekran siyahtır.
    <View style={styles.root}>
      {/* Tam ekran: saat, şarj ve gezinme çubuğu gizli (kenardan kaydırınca kısa süre görünür). */}
      <StatusBar hidden={!typing} />
      <NavigationBar hidden={!typing} />
      <SceneStage />
      {screen}
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: '#000' } });

export default function App() {
  return (
    <SettingsProvider>
      <I18nProvider>
        <StatsProvider>
          <Root />
        </StatsProvider>
      </I18nProvider>
    </SettingsProvider>
  );
}
