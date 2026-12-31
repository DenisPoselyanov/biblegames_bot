import { isFeatureEnabled } from '../../lib/flags';

export const atlasEnabled = () => isFeatureEnabled('bibleAtlas') && isFeatureEnabled('designSystemV2');
