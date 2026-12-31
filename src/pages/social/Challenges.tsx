import { useNavigate } from 'react-router-dom';
import { EmptyState } from '../../components/EmptyState';
import { isFeatureEnabled } from '../../lib/flags';
import { AppPage, PageHeader, Pill } from '../../components/ui';
import { FriendsButton } from './FriendsButton';
import { SocialTabs } from './SocialTabs';

/**
 * Friend challenges wait for the server-side duel: the old version lived in
 * localStorage, so the other player never received anything.
 */
export function Challenges() {
  const navigate = useNavigate();
  const designSystemV2 = isFeatureEnabled('designSystemV2');

  return (
    <AppPage>
      <PageHeader
        onBack={() => navigate(designSystemV2 ? '/play' : '/profile')}
        title={designSystemV2 ? 'Спільнота' : 'Виклики друзів'}
        action={<Pill>Скоро</Pill>}
      />
      {designSystemV2 && <SocialTabs active="challenges" />}
      <EmptyState
        icon="challenge"
        title="Виклики друзів скоро"
        description="Тут можна буде викликати друга на дуель із 10 питань, навіть коли ви граєте в різний час."
      />
      <FriendsButton />
    </AppPage>
  );
}
