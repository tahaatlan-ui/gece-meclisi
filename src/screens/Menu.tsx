import { useEffect, useState } from 'react';
import {useI18n} from '../i18n';
import {validInvite} from '../net/internet';
import {Button,Label} from '../ui/components';
import { TextInput,StyleSheet, useWindowDimensions, View } from 'react-native';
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

type Page = 'online' | 'home' | 'join' | 'guide' | 'settings' | 'stats';

/** Arkada canlı köy, sağda menü paneli. Sayfalar arasında köy yeniden kurulmaz. */
export function Menu({ room }: { room: RoomStore }) {
  const [address,setAddress]=useState('');
  const {t,lang}=useI18n();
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
          {page==='online'&&!busy?<>
            <Label>{{tr:'Güvendiğin sunucunun adresiyle oda aç veya davet bağlantısını yapıştır. Sunucu oyun ve ses verilerini işler.',en:'Enter a trusted server address to create a room or paste an invitation. The server processes game and voice data.',es:'Usa un servidor de confianza o pega la invitación. El servidor procesa la partida y la voz.'}[lang]}</Label>
            <TextInput style={{color:theme.text,padding:12,borderWidth:1,borderColor:theme.border}} value={address} autoCapitalize="none" autoCorrect={false} placeholder="wss://…" placeholderTextColor={theme.text} onChangeText={v=>setAddress(v.trim())}/>
            <Button primary label={address.includes('#')?t.menu.join:t.menu.create} disabled={!validInvite(address)} onPress={()=>{home();room.join(address,443,settings.name.trim())}}/>
            <Button label={t.ui.back} onPress={home}/>
          </>:page === 'join' && !busy ? (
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
              onOnline={()=>setPage("online")} onCreate={() => room.create(settings.name.trim())} onJoin={() => setPage('join')}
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
