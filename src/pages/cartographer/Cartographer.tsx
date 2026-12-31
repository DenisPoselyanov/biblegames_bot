/** «Картограф»: find a place, lay a journey, tell what a place is known for. No coins or progress: a prototype. */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { LessonBlock } from '../../../contracts/api/learning';
import { MapCredits } from '../../components/maps/MapCredits';
import { AppPage, Button, ContentCard, PageHeader, SegmentedControl } from '../../components/ui';
import { StoriesFormat } from '../catalogue/StoriesFormat';
import { lessonOf } from '../places/content';
import { makeRound, type Scope } from './round';
import styles from './Cartographer.module.css';

const RULES = ['Знайди місце на карті без підписів', 'Проклади шлях, торкаючись зупинок по порядку', 'Згадай, чим відоме позначене місце'];

/** The answers of a game do not go to «Згадай пройдене». */
const keepNothing = () => {};

export function Cartographer() {
  const navigate = useNavigate();
  const [scope, setScope] = useState<Scope>('all');
  const [round, setRound] = useState<LessonBlock[] | null>(null);

  if (round) {
    return (
      <StoriesFormat
        lesson={lessonOf('Картограф', round)}
        onExit={() => setRound(null)}
        label="Картограф"
        finishTitle="Карту пройдено!"
        record={keepNothing}
      />
    );
  }

  return (
    <AppPage className={styles.page}>
      <PageHeader title="Картограф" description="Вісім завдань на справжній карті" onBack={() => navigate('/play')} />
      <SegmentedControl
        label="Які карти"
        value={scope}
        onChange={setScope}
        options={[
          { value: 'all', label: 'Усі' },
          { value: 'old', label: 'Старий Завіт' },
          { value: 'new', label: 'Новий Завіт' },
        ]}
      />
      <ContentCard>
        <ol className={styles.rules}>
          {RULES.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ol>
      </ContentCard>
      <Button size="lg" fullWidth onClick={() => setRound(makeRound(scope, String(Date.now())))}>
        Почати
      </Button>
      <MapCredits />
    </AppPage>
  );
}
