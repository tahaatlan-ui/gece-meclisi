import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSettings } from '../store/settings';
import type { RoomStore } from '../store/useRoom';
import { useTheme } from '../ui/theme';
import { palette } from '../three/models';
import { SceneView } from '../three/SceneView';
import { menuFrame } from '../three/stage';
import { Guide } from './Guide';
import { Home } from './Home';
import { JoinRoom } from './JoinRoom';
import { SettingsPage } from './SettingsPage';

type Page = 'home' | 'join' | 'guide' | 'settings';

/** Arkada canlı köy, sağda menü paneli. Sayfalar arasında köy yeniden kurulmaz. */
export function Menu({ room }: { room: RoomStore }) {
  const theme = useTheme();
  const { settings, update } = useSettings();
  const { width } = useWindowDimensions();
  const [page, setPage] = useState<Page>('home');
  const [ready, setReady] = useState(false);
  // Sayfa ekrana sığıyorsa panel hiç kaymaz; yalnızca uzun sayfalar kaydırılır.
  const [viewHeight, setViewHeight] = useState(0);
  const [contentHeight, setContentHeight] = useState(0);
  const busy = room.status === 'connecting';
  const home = () => setPage('home');

  // Köyü kurmak biraz sürer; önce menü görünsün.
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), 250);
    return () => clearTimeout(timer);
  }, []);

  const animated = settings.animatedMenu;
  const panelWidth = Math.round(page === 'guide' ? Math.min(560, width * 0.6) : Math.min(420, width * 0.46));

  return (
    <View style={[styles.fill, { backgroundColor: theme.bg }]}>
      {animated && ready && (
        <SceneView frame={(t) => menuFrame(theme.isDark, t)} clip="menu" dark={theme.isDark}
          sky={palette(theme.isDark).sky} inset={panelWidth} />
      )}
      <KeyboardAvoidingView style={[styles.side, { justifyContent: animated ? 'flex-end' : 'center' }]} pointerEvents="box-none"
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView key={page} style={[styles.panel, { width: animated ? panelWidth : Math.min(560, width), backgroundColor: theme.bg }]}
          contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled"
          scrollEnabled={contentHeight > viewHeight + 1} bounces={false} overScrollMode="never"
          onLayout={(e: { nativeEvent: { layout: { height: number } } }) => setViewHeight(e.nativeEvent.layout.height)}
          onContentSizeChange={(_: number, h: number) => setContentHeight(h)}>
          {page === 'join' && !busy ? (
            <JoinRoom onBack={home}
              onPick={(host, port) => { home(); room.join(host, port, settings.name.trim()); }} />
          ) : page === 'guide' ? (
            <Guide onBack={home} />
          ) : page === 'settings' ? (
            <SettingsPage onBack={home} />
          ) : (
            <Home name={settings.name} onName={(name) => update({ name })} error={room.error} busy={busy}
              onCreate={() => room.create(settings.name.trim())} onJoin={() => setPage('join')}
              onGuide={() => setPage('guide')} onSettings={() => setPage('settings')} />
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  side: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, flexDirection: 'row' },
  panel: { flexGrow: 0, borderTopLeftRadius: 22, borderBottomLeftRadius: 22 },
  content: { flexGrow: 1, justifyContent: 'center', paddingVertical: 12, paddingLeft: 16, paddingRight: 40, gap: 8 },
});
