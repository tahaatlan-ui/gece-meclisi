import { LANGS, useI18n } from '../i18n';
import { useSettings } from '../store/settings';
import { Button, Card, Label, Row, Title } from '../ui/components';

export function SettingsPage({ onBack }: { onBack: () => void }) {
  const { t, setLang } = useI18n();
  const { settings, update } = useSettings();
  const toggle = (on: boolean) => (on ? t.settings.on : t.settings.off);
  return (
    <>
      <Title>{t.menu.settings}</Title>

      <Card>
        <Label bold>{t.menu.language}</Label>
        <Row>
          <Button small selected={settings.lang === null} label={t.settings.auto} onPress={() => setLang(null)} />
          {LANGS.map((l) => (
            <Button key={l} small selected={settings.lang === l} label={l.toUpperCase()} onPress={() => setLang(l)} />
          ))}
        </Row>
      </Card>

      <Card>
        <Label bold>{t.settings.sound}</Label>
        <Button small selected={settings.sound} label={toggle(settings.sound)}
          onPress={() => update({ sound: !settings.sound })} />
      </Card>

      <Card>
        <Label bold>{t.settings.animated}</Label>
        <Button small selected={settings.animatedMenu} label={toggle(settings.animatedMenu)}
          onPress={() => update({ animatedMenu: !settings.animatedMenu })} />
        <Label muted>{t.settings.animatedHint}</Label>
      </Card>

      <Card>
        <Label bold>{t.settings.tips}</Label>
        <Button small selected={settings.tips} label={toggle(settings.tips)}
          onPress={() => update({ tips: !settings.tips })} />
      </Card>

      <Label muted>{t.settings.theme}</Label>
      <Button small label={t.ui.back} onPress={onBack} />
    </>
  );
}
