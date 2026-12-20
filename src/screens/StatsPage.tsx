import { useState } from 'react';
import { useI18n } from '../i18n';
import {useSettings} from "../store/settings";
import { season,ACHIEVEMENTS, progress } from '../game/stats';
import { ROLES, type RoleId } from '../game/roles';
import { useStats } from '../store/stats';
import { Button, Card, Label, Row, Title } from '../ui/components';

export function StatsPage({ onBack }: { onBack: () => void }) {
  const { t, lang } = useI18n();
  const {settings,update}=useSettings();
  const friends=settings.friends??[],id=season(Date.now());
  const { stats, reset } = useStats();
  const [sure, setSure] = useState(false);
  const { xp, level, prestige, daily } = progress(stats, Date.now());
  const names = {
    tr: ['Çırak','Gözcü','Kâtip','Meclis Ustası','Seviye','Prestij','Bugün'],
    en: ['Apprentice','Watcher','Scribe','Council Master','Level','Prestige','Today'],
    es: ['Aprendiz','Vigía','Escriba','Maestro','Nivel','Prestigio','Hoy'],
  }[lang];
  const rate = stats.games ? `${Math.round((100 * stats.wins) / stats.games)}%` : '-';
  const roles = (Object.keys(stats.byRole) as RoleId[]).sort((a, b) => (stats.byRole[b]?.played ?? 0) - (stats.byRole[a]?.played ?? 0));
  const earned = ACHIEVEMENTS.filter((id) => stats.achievements[id]).length;
  return (
    <>
      <Title>{settings.name} · {t.menu.stats}</Title>
      <Card>
        <Label bold>{earned>=12?'🥇':earned>=6?'🥈':earned?'🥉':'☆'} {earned}/{ACHIEVEMENTS.length}</Label>
        {Object.entries({[id]:{played:0,won:0,xp:0},...stats.seasons}).sort(([a],[b])=>b.localeCompare(a)).map(([k,s])=><Label key={k}>{k} · 🏆 {s.won}/{s.played} · {s.xp} XP</Label>)}
        <Label>{{tr:'Arkadaşlar · Lobide isme dokunarak ekle',en:'Friends · Tap a name in the lobby',es:'Amigos · Toca un nombre en la sala'}[lang]}</Label>
        {friends.map(n=><Button small key={n} label={'★ '+n+' ×'} onPress={()=>update({friends:friends.filter(f=>f!==n)})}/>)}
      </Card>
      <Button small label={t.ui.back} onPress={onBack} />

      <Card>
        <Label bold>✦ {names[Math.floor((level-1)/5)]} · {names[4]} {level} · {names[5]} {prestige}</Label>
        <Label>{xp} XP  ·  {xp%100}/100 XP</Label>
        <Label bold>{names[6]}</Label>
        <Label>{daily.played>=2?'✓':'○'} {t.stats.games} {Math.min(2,daily.played)}/2  +40 XP</Label>
        <Label>{daily.won?'✓':'○'} {t.stats.wins} {Math.min(1,daily.won)}/1  +30 XP</Label>
        <Label>{daily.survived?'✓':'○'} {t.stats.survived} {Math.min(1,daily.survived)}/1  +30 XP</Label>
      </Card>
      <Card>
        {stats.games === 0 ? <Label muted>{t.stats.none}</Label> : (
          <>
            <Row>
              <Label bold>{t.stats.games}: {stats.games}</Label>
              <Label bold>{t.stats.wins}: {stats.wins}</Label>
              <Label bold>{t.stats.rate}: {rate}</Label>
            </Row>
            <Row>
              <Label>{t.stats.survived}: {stats.survived}</Label>
              <Label>{t.stats.streak}: {stats.streak}</Label>
              <Label>{t.stats.best}: {stats.bestStreak}</Label>
            </Row>
            <Label muted>{t.stats.byRole}</Label>
            {roles.map((id) => {
              const x = stats.byRole[id]!;
              return <Label key={id}>{t.roles[id].name} ({t.teams[ROLES[id].team]}): {x.won}/{x.played}</Label>;
            })}
          </>
        )}
      </Card>

      <Card>
        <Label bold>🏆 {t.stats.achievements} {earned}/{ACHIEVEMENTS.length}</Label>
        {ACHIEVEMENTS.map((id) => {
          const got = !!stats.achievements[id];
          return (
            <Label key={id} muted={!got}>
              {got ? '★' : '☆'} {t.stats.list[id].name} — {t.stats.list[id].desc}{got ? '' : ` (${t.stats.locked})`}
            </Label>
          );
        })}
      </Card>

      {stats.games > 0 && (
        <Button small label={sure ? t.stats.confirm : t.stats.reset}
          onPress={() => { if (sure) { reset(); setSure(false); } else setSure(true); }} />
      )}
    </>
  );
}
