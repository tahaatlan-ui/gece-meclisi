import { StyleSheet, Text, View } from 'react-native';
import { useI18n } from '../i18n';
import { NAME_LIMIT } from '../game/lobby';
import type { RoomError } from '../store/useRoom';
import { Button, Divider, Field, Label, Row, Title } from '../ui/components';
import { SERIF, useTheme } from '../ui/theme';

interface Props {
  name: string;
  onName: (name: string) => void;
  onCreate: () => void;
  onJoin: () => void;
  onGuide: () => void;
  onSettings: () => void;
  error: RoomError | null;
  busy: boolean;
}

export function Home({ name, onName, onCreate, onJoin, onGuide, onSettings, error, busy }: Props) {
  const { t } = useI18n();
  const c = useTheme();
  const disabled = busy || !name.trim();
  return (
    <>
      <View>
        <Text style={[styles.moon, { color: c.gold }]}>☾</Text>
        <Title center>{t.appName}</Title>
      </View>
      <Divider />
      <Text style={[styles.tagline, { color: c.muted }]}>{t.tagline}</Text>
      <Field value={name} onChangeText={onName} placeholder={t.ui.nickname} maxLength={NAME_LIMIT} />
      <Button primary label={`✦  ${t.menu.create}  ✦`} onPress={onCreate} disabled={disabled} />
      <Button label={t.menu.join} onPress={onJoin} disabled={disabled} />
      <Row>
        <Button grow label={t.menu.guide} onPress={onGuide} />
        <Button grow label={t.menu.settings} onPress={onSettings} />
      </Row>
      {busy && <Label muted center>{t.ui.connecting}</Label>}
      {error && <Label bold center>{t.roomErrors[error]}</Label>}
    </>
  );
}

const styles = StyleSheet.create({
  moon: { textAlign: 'center', fontSize: 24, marginBottom: -4 },
  tagline: { textAlign: 'center', fontStyle: 'italic', fontFamily: SERIF, fontSize: 13 },
});
