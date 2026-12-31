import { lazy, Suspense } from 'react';
import { useNavigate } from 'react-router-dom';
import { EmptyState } from '../../components/EmptyState';
import { isFeatureEnabled } from '../../lib/flags';
import { AppPage, PageHeader, Pill } from '../../components/ui';
import { duelsEnabled } from './duelsEnabled';
import { SocialTabs } from './SocialTabs';

const DuelHub = lazy(() => import('./DuelHub'));

/**
 * Friend challenges wait for the server-side duel: the old version lived in
 * localStorage, so the other player never received anything.
 */
export function Challenges() {
  const navigate = useNavigate();
  const designSystemV2 = isFeatureEnabled('designSystemV2');
  const duels = duelsEnabled();

  return (
    <AppPage>
      <PageHeader
        onBack={() => navigate(designSystemV2 ? '/play' : '/profile')}
        title={designSystemV2 ? 'Спільнота' : 'Виклики друзів'}
        action={duels ? undefined : <Pill>Скоро</Pill>}
      />
      {designSystemV2 && <SocialTabs active="challenges" />}
      {duels ? <Suspense fallback={<p>Завантажуємо дуелі…</p>}><DuelHub /></Suspense> : <EmptyState
        icon="challenge"
        title="Виклики друзів скоро"
        description="Тут можна буде викликати друга на дуель із 10 питань, навіть коли ви граєте в різний час."
      />}
    </AppPage>
  );
}
