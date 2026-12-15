import { StatusBar } from 'expo-status-bar';
import { I18nProvider } from './src/i18n';
import { SettingsProvider } from './src/store/settings';
import { useTheme } from './src/ui/theme';
import { useRoom } from './src/store/useRoom';
import { Menu } from './src/screens/Menu';
import { Lobby } from './src/screens/Lobby';
import { Game } from './src/screens/Game';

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
    <>
      <StatusBar style={c.isDark ? 'light' : 'dark'} />
      {screen}
    </>
  );
}

export default function App() {
  return (
    <SettingsProvider>
      <I18nProvider>
        <Root />
      </I18nProvider>
    </SettingsProvider>
  );
}
