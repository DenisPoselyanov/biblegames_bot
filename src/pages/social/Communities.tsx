import { useNavigate } from 'react-router-dom';
import { EmptyState } from '../../components/EmptyState';
import { isFeatureEnabled } from '../../lib/flags';
import { AppPage, PageHeader, Pill } from '../../components/ui';
import { SocialTabs } from './SocialTabs';

/** Groups wait for a server side: the old version was visible only on this device. */
export function Communities() {
  const navigate = useNavigate();
  const designSystemV2 = isFeatureEnabled('designSystemV2');

  return (
    <AppPage>
      <PageHeader
        onBack={() => navigate(designSystemV2 ? '/play' : '/profile')}
        title={designSystemV2 ? 'Спільнота' : 'Спільноти'}
        action={<Pill>Скоро</Pill>}
      />
      {designSystemV2 && <SocialTabs active="communities" />}
      <EmptyState
        icon="community"
        title="Групи скоро"
        description="Тут будуть приватні групи зі спільним планом уроків і тижневою ціллю."
      />
    </AppPage>
  );
}
