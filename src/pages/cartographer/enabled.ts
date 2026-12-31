import { isFeatureEnabled } from '../../lib/flags';

export const cartographerEnabled = () => isFeatureEnabled('cartographer') && isFeatureEnabled('designSystemV2');
