import { isFeatureEnabled } from '../../lib/flags';
import { hasApi } from '../../lib/apiClient';

/** Apart from `useDuels`, so the router does not pull the socket into the first bundle. */
export const duelsEnabled = () => hasApi() && isFeatureEnabled('designSystemV2')
  && isFeatureEnabled('journeyProfile') && isFeatureEnabled('friendDuels');
