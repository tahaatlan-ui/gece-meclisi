import { StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NavigationBar } from 'expo-navigation-bar';
import { I18nProvider } from './src/i18n';
import { SettingsProvider } from './src/store/settings';
import { useTheme } from './src/ui/theme';
import { useRoom } from './src/store/useRoom';
import { Menu } from './src/screens/Menu';
import { Lobby } from './src/screens/Lobby';
import { Game } from './src/screens/Game';
import { SceneStage } from './src/three/SceneStage';

function Root() {
  const c = useTheme();
  const room = useRoom();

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
      <StatusBar hidden />
      <NavigationBar hidden />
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
        <Root />
      </I18nProvider>
    </SettingsProvider>
  );
}
