import { useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { I18nProvider } from './src/i18n';
import { useTheme } from './src/ui/theme';
import { useRoom } from './src/store/useRoom';
import { Home } from './src/screens/Home';
import { JoinRoom } from './src/screens/JoinRoom';
import { Lobby } from './src/screens/Lobby';
import { Game } from './src/screens/Game';

function Root() {
  const c = useTheme();
  const room = useRoom();
  const [name, setName] = useState('');
  const [browsing, setBrowsing] = useState(false);

  let screen;
  if (room.status === 'lobby' && room.game) {
    screen = <Game room={room} />;
  } else if (room.status === 'lobby') {
    screen = <Lobby room={room} />;
  } else if (browsing && room.status === 'idle') {
    screen = (
      <JoinRoom
        onBack={() => setBrowsing(false)}
        onPick={(host, port) => {
          setBrowsing(false);
          room.join(host, port, name);
        }}
      />
    );
  } else {
    screen = (
      <Home name={name} onName={setName} error={room.error} busy={room.status === 'connecting'}
        onCreate={() => room.create(name.trim())} onJoin={() => setBrowsing(true)} />
    );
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
    <I18nProvider>
      <Root />
    </I18nProvider>
  );
}
