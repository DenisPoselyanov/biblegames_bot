import { isFeatureEnabled } from '../../lib/flags';

/** Behind the catalogue flag until the owner opens the new places to players. */
export const placesEnabled = () => isFeatureEnabled('lessonCatalogue') && isFeatureEnabled('designSystemV2');
