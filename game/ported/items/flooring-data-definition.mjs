/** FlooringDataDefinition.cs shares its source branches with Wallpaper but
 * has (FL), 88 legacy IDs, IsFlooring sets and source floor localization keys.
 * The source actually uses 16x48 sourceRect here; do not silently change to32x32. */
import {createSurfaceFinishDataDefinition} from './wallpaper-data-definition.mjs';
export const createFlooringDataDefinition=options=>createSurfaceFinishDataDefinition(true,options);
