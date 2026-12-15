import { useI18n } from '../i18n';
import { ROLES, type RoleId, type Team } from '../game/roles';
import { Button, Card, Label, Title } from '../ui/components';

const TEAMS: Team[] = ['koy', 'vampir', 'tarafsiz'];
const DOT: Record<Team, string> = { koy: '🟢', vampir: '🔴', tarafsiz: '🔵' };

export function Guide({ onBack, onTutorial }: { onBack: () => void; onTutorial: () => void }) {
  const { t } = useI18n();
  const ids = Object.keys(ROLES) as RoleId[];
  return (
    <>
      <Title>{t.menu.guide}</Title>
      <Button small label={t.ui.back} onPress={onBack} />

      <Button small primary label={`▶ ${t.tutorial.replay}`} onPress={onTutorial} />

      <Card>
        <Label bold>{t.guide.howTitle}</Label>
        {t.guide.how.map((line, i) => <Label key={i}>{`${i + 1}. ${line}`}</Label>)}
      </Card>

      {TEAMS.map((team) => (
        <Card key={team}>
          <Label bold>— {t.teams[team]} —</Label>
          {team !== 'tarafsiz' && <Label muted>{t.guide.goal.replace('{goal}', t.goals[team])}</Label>}
          {ids.filter((id) => ROLES[id].team === team).map((id) => (
            <Card key={id}>
              <Label bold>{DOT[team]} {t.roles[id].name}</Label>
              <Label>{t.roles[id].desc}</Label>
              {team === 'tarafsiz' && <Label muted>{t.guide.goal.replace('{goal}', t.goals[ROLES[id].goal])}</Label>}
            </Card>
          ))}
        </Card>
      ))}

      <Button small label={t.ui.back} onPress={onBack} />
    </>
  );
}
