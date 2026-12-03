import {FISH} from '../../fishing-store.mjs';
import {fishPondView} from './pond-rules.mjs';
import {pondHabitatView} from './pond-habitat.mjs';
import {pondProductionView} from './pond-production.mjs';

const isCount = value => Number.isSafeInteger(value) && value >= 0;
const fishIds = Object.keys(FISH);

/** Build one panel snapshot from the host's verified facility, date and inventory reads. */
export function projectPondPanel({
  pond, calendar, inventory, inventoryRevision, facilityRevision, habitat, habitatConfig, materials, production, products,
} = {}) {
  if (![inventoryRevision, facilityRevision].every(isCount) || !inventory
      || !fishIds.every(id => Object.hasOwn(inventory, id) && isCount(inventory[id]))) {
    throw new TypeError('A saved pond, facility revision and fish rack are required');
  }

  let habitatView = null;
  if (habitat || materials) {
    if (materials && !isCount(materials.revision)) throw new TypeError('Invalid pond materials revision');
    const projected = pondHabitatView({pond, habitat, config:materials && habitatConfig,
      catalog:materials?.catalog, inventory:materials?.counts});
    const itemId = projected.nextRequest?.request.itemId;
    const itemName = itemId && materials.catalog[itemId]?.name;
    habitatView = {...projected, inventoryRevision:materials?.revision ?? null,
      itemName:typeof itemName === 'string' && itemName.trim() ? itemName : itemId ?? null};
  }
  return {
    pond:fishPondView(pond, {calendar, capacity:habitatView?.capacity}),
    inventory:Object.fromEntries(fishIds.map(id => [id, inventory[id]])), facilityRevision, inventoryRevision,
    habitat:habitatView,
    production:production && products ? pondProductionView({state:production, pond, catalog:products.catalog,
      inventory:products.counts, inventoryRevision:products.revision, canAdd:products.canAdd}, {calendar}) : null,
  };
}
