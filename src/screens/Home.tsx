import { StyleSheet, Text, View } from 'react-native';
import { useI18n } from '../i18n';
import { NAME_LIMIT } from '../game/lobby';
import type { RoomError } from '../store/useRoom';
import { Field, Label, Press } from '../ui/components';
import { SERIF, useTheme } from '../ui/theme';

interface Props {
  name: string;
  onName: (name: string) => void;
  onCreate: () => void;
  onOnline:()=>void;
  onJoin: () => void;
  onGuide: () => void;
  onSettings: () => void;
  onStats: () => void;
  /** Kopan oyuna dönülebilirse oyuncunun adı. */
  resume: string | null;
  onResume: () => void;
  error: RoomError | null;
  busy: boolean;
}

/** Büyük eylem: başlık, altında ne yaptığı, sağda ok. */
function Entry({ title, hint, onPress, disabled, primary }: {
  title: string; hint: string; onPress: () => void; disabled: boolean; primary?: boolean;
}) {
  const c = useTheme();
  const ink = primary ? c.onPrimary : c.text;
  return (
    <Press label={title} onPress={onPress} disabled={disabled}
      style={[styles.entry, { backgroundColor: primary ? c.primary : c.card, borderColor: primary ? c.gold : c.border, opacity: disabled ? 0.45 : 1 }]}>
      <View style={styles.fill}>
        <Text style={[styles.entryTitle, { color: ink }]}>{title}</Text>
        <Text style={[styles.entryHint, { color: primary ? c.onPrimary : c.muted }]}>{hint}</Text>
      </View>
      <Text style={[styles.arrow, { color: primary ? c.onPrimary : c.gold }]}>›</Text>
    </Press>
  );
}

export function Home({ name, onName, onCreate, onJoin, onOnline, onGuide, onSettings, onStats, resume, onResume, error, busy }: Props) {
  const { t } = useI18n();
  const c = useTheme();
  const disabled = busy || !name.trim();
  const [first, ...rest] = t.appName.split(' ');
  return (
    <>
      <View>
        <Text style={[styles.over, { color: c.gold }]}>☾  {first.toLocaleUpperCase()}</Text>
        <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.name, { color: c.accent }]}>{rest.join(' ').toLocaleUpperCase()}</Text>
        <View style={[styles.rule, { backgroundColor: c.gold }]} />
        <Text style={[styles.tagline, { color: c.muted }]}>{t.tagline}</Text>
      </View>
      <Field value={name} onChangeText={onName} placeholder={t.ui.nickname} maxLength={NAME_LIMIT} />
      {resume && <Entry primary title={`${t.menu.resume} (${resume})`} hint={t.menu.resumeHint} onPress={onResume} disabled={busy} />}
      <Entry primary={!resume} title={t.menu.create} hint={t.menu.createHint} onPress={onCreate} disabled={disabled} />
      <Entry title="Online" hint="WSS · Android / iOS" onPress={onOnline} disabled={disabled} />
      <Entry title={t.menu.join} hint={t.menu.joinHint} onPress={onJoin} disabled={disabled} />
      <View style={styles.links}>
        {([[t.menu.guide, onGuide], [t.menu.stats, onStats], [t.menu.settings, onSettings]] as const).map(([label, press]) => (
          <Press key={label} label={label} onPress={press} style={styles.link}>
            <Text style={[styles.linkText, { color: c.text }]}>{label}</Text>
          </Press>
        ))}
      </View>
      {busy && <Label muted center>{t.ui.connecting}</Label>}
      {error && <Label bold center>{t.roomErrors[error]}</Label>}
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  over: { fontSize: 15, fontWeight: '700', letterSpacing: 6, fontFamily: SERIF },
  name: { fontSize: 40, fontWeight: '800', letterSpacing: 2, fontFamily: SERIF },
  rule: { width: 56, height: 2, marginVertical: 6 },
  tagline: { fontStyle: 'italic', fontFamily: SERIF, fontSize: 13 },
  entry: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1.5, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 9 },
  entryTitle: { fontSize: 18, fontWeight: '800', fontFamily: SERIF },
  entryHint: { fontSize: 11.5, opacity: 0.85 },
  arrow: { fontSize: 28, fontWeight: '300' },
  links: { flexDirection: 'row', gap: 22 },
  link: { paddingVertical: 6 },
  linkText: { fontSize: 14, fontWeight: '700', fontFamily: SERIF, textDecorationLine: 'underline' },
});
