// Only the pure SVG engine is shared with the app. No Node exporter or studio.
import * as catalog from './catalog.mjs';
import { createComposer } from './compose.mjs';
import { layers } from './layers.mjs';

export { coin, trophy } from './trophy.mjs';

export const choices = catalog.choices;
export const art = createComposer(catalog, layers());
