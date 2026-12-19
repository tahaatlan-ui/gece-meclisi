import { radio } from '../audio/radio';
import { LANGS, useI18n } from '../i18n';
import { useSettings } from '../store/settings';
import { Button, Card, Label, Row, Title } from '../ui/components';

export function SettingsPage({ onBack }: { onBack: () => void }) {
  const { t, setLang, lang } = useI18n();
  const { settings, update } = useSettings();
  const words = {
    tr:['Hava','Açık','Yağmur','Kar','Sonbahar','Ev flaması','Bas konuş','Türkçe anlatıcı','Android · Ses aynı Wi-Fi ağında şifresiz iletilir. Yalnızca güvendiğin ağlarda kullan.'],
    en:['Weather','Clear','Rain','Snow','Autumn','House flag','Push to talk','Turkish narrator','Android · Voice is unencrypted on local Wi-Fi. Use only on trusted networks.'],
    es:['Clima','Despejado','Lluvia','Nieve','Otoño','Bandera','Pulsar y hablar','Narrador turco','Android · Voz sin cifrar en Wi-Fi local. Usa solo redes de confianza.'],
  }[lang];
  const toggle = (on: boolean) => (on ? t.settings.on : t.settings.off);
  return (
    <>
      <Title>{t.menu.settings}</Title>

      <Card>
        <Row>
          <Label bold>{t.menu.language}</Label>
          <Button small selected={settings.lang === null} label={t.settings.auto} onPress={() => setLang(null)} />
          {LANGS.map((l) => (
            <Button key={l} small selected={settings.lang === l} label={l.toUpperCase()} onPress={() => setLang(l)} />
          ))}
        </Row>
        <Row>
          <Button small selected={settings.sound} label={`${t.settings.sound}: ${toggle(settings.sound)}`}
            onPress={() => update({ sound: !settings.sound })} />
          <Button small selected={settings.music} label={`${t.settings.music}: ${toggle(settings.music)}`}
            onPress={() => update({ music: !settings.music })} />
          <Button small selected={settings.tips} label={`${t.settings.tips}: ${toggle(settings.tips)}`}
            onPress={() => update({ tips: !settings.tips })} />
          <Button small label={`${t.settings.quality}: ${t.settings.qualities[settings.quality]}`}
            onPress={() => update({ quality: settings.quality === 'low' ? 'high' : 'low' })} />
          <Button small selected={settings.textures} label={`${t.settings.textures}: ${toggle(settings.textures)}`}
            onPress={() => update({ textures: !settings.textures })} />
          <Button small selected={settings.animatedMenu} label={`${t.settings.animated}: ${toggle(settings.animatedMenu)}`}
            onPress={() => update({ animatedMenu: !settings.animatedMenu })} />
        </Row>
        <Row>
          <Button small label={words[0]+' · '+words[1+settings.weather]} onPress={()=>update({weather:(settings.weather+1)%4})}/>
          <Button small label={words[5]+' · '+['—','🔴','🔵','🟢','🟡'][settings.banner]} onPress={()=>update({banner:(settings.banner+1)%5})}/>
        </Row>
        {radio && <>
          <Label muted>{words[8]}</Label>
          <Row>
            <Button small selected={settings.voice} label={words[6]+' · '+toggle(settings.voice)} onPress={()=>update({voice:!settings.voice})}/>
            <Button small selected={settings.narration} label={words[7]+' · '+toggle(settings.narration)} onPress={()=>update({narration:!settings.narration})}/>
          </Row>
        </>}
        <Label muted>{t.settings.animatedHint}</Label>
      </Card>

      <Card>
        <Row>
          <Button small selected={settings.colorBlind} label={`${t.settings.colorBlind}: ${toggle(settings.colorBlind)}`}
            onPress={() => update({ colorBlind: !settings.colorBlind })} />
          <Button small selected={settings.bigText} label={`${t.settings.bigText}: ${toggle(settings.bigText)}`}
            onPress={() => update({ bigText: !settings.bigText })} />
          <Button small selected={settings.vibrate} label={`${t.settings.vibrate}: ${toggle(settings.vibrate)}`}
            onPress={() => update({ vibrate: !settings.vibrate })} />
        </Row>
        <Label muted>{t.settings.accessHint}</Label>
      </Card>

      <Button small label={t.ui.back} onPress={onBack} />
    </>
  );
}
