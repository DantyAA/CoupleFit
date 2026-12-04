import {gardenOccupiedPlots, gardenPlantPresentation} from './garden-rules.mjs';

const noFlowers = Object.freeze([]);

/** Project the committed lawn flowers into read-only pet interests in world pixels.
 * Keep the result until the garden snapshot or calendar date changes.
 */
export function getPetFlowerInterests({buildings, calendar} = {}) {
  const garden = buildings?.garden;
  if (garden === undefined) return noFlowers;

  try {
    const plots = gardenOccupiedPlots(garden);
    if (!plots.length) return noFlowers;
    const plants = new Map(garden.plants.map(plant => [plant.id, plant]));
    const flowers = [];
    for (const {flowerId, x, y} of plots) {
      if (gardenPlantPresentation(plants.get(flowerId), calendar).stage === 'bloom') {
        flowers.push(Object.freeze({id: `garden:${flowerId}`, kind: 'flower', x, y}));
      }
    }
    return flowers.length ? Object.freeze(flowers) : noFlowers;
  } catch {
    return noFlowers;
  }
}
