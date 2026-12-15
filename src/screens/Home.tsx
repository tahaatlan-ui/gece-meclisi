import { LANGS, useI18n } from '../i18n';
import { NAME_LIMIT } from '../game/lobby';
import type { RoomError } from '../store/useRoom';
import { Button, Field, Label, Row, Screen, Title } from '../ui/components';

interface Props {
  name: string;
  onName: (name: string) => void;
  onCreate: () => void;
  onJoin: () => void;
  error: RoomError | null;
  busy: boolean;
}

export function Home({ name, onName, onCreate, onJoin, error, busy }: Props) {
  const { t, lang, setLang } = useI18n();
  const disabled = busy || !name.trim();
  return (
    <Screen>
      <Title>{t.appName}</Title>
      <Label muted>{t.tagline}</Label>
      <Row>
        {LANGS.map((l) => (
          <Button key={l} small selected={l === lang} label={l.toUpperCase()} onPress={() => setLang(l)} />
        ))}
      </Row>
      <Field value={name} onChangeText={onName} placeholder={t.ui.nickname} maxLength={NAME_LIMIT} />
      <Button label={t.menu.create} onPress={onCreate} disabled={disabled} />
      <Button label={t.menu.join} onPress={onJoin} disabled={disabled} />
      {busy && <Label muted>{t.ui.connecting}</Label>}
      {error && <Label bold>{t.roomErrors[error]}</Label>}
    </Screen>
  );
}
