import { useState } from 'react';
import { useI18n } from '../i18n';
import { ACHIEVEMENTS } from '../game/stats';
import { ROLES, type RoleId } from '../game/roles';
import { useStats } from '../store/stats';
import { Button, Card, Label, Row, Title } from '../ui/components';

export function StatsPage({ onBack }: { onBack: () => void }) {
  const { t } = useI18n();
  const { stats, reset } = useStats();
  const [sure, setSure] = useState(false);
  const rate = stats.games ? `${Math.round((100 * stats.wins) / stats.games)}%` : '-';
  const roles = (Object.keys(stats.byRole) as RoleId[]).sort((a, b) => (stats.byRole[b]?.played ?? 0) - (stats.byRole[a]?.played ?? 0));
  const earned = ACHIEVEMENTS.filter((id) => stats.achievements[id]).length;
  return (
    <>
      <Title>{t.menu.stats}</Title>
      <Button small label={t.ui.back} onPress={onBack} />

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
