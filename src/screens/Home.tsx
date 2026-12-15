import { useI18n } from '../i18n';
import { NAME_LIMIT } from '../game/lobby';
import type { RoomError } from '../store/useRoom';
import { Button, Field, Label, Row, Title } from '../ui/components';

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
  const disabled = busy || !name.trim();
  return (
    <>
      <Title>{t.appName}</Title>
      <Label muted>{t.tagline}</Label>
      <Field value={name} onChangeText={onName} placeholder={t.ui.nickname} maxLength={NAME_LIMIT} />
      <Row>
        <Button grow label={t.menu.create} onPress={onCreate} disabled={disabled} />
        <Button grow label={t.menu.join} onPress={onJoin} disabled={disabled} />
      </Row>
      <Row>
        <Button grow label={t.menu.guide} onPress={onGuide} />
        <Button grow label={t.menu.settings} onPress={onSettings} />
      </Row>
      {busy && <Label muted>{t.ui.connecting}</Label>}
      {error && <Label bold>{t.roomErrors[error]}</Label>}
    </>
  );
}
