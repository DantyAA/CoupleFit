/** Physical tank furniture only. Fish belong to the unified farm fishery. */
import {upgradeInteriorKitchenStations} from './interior-kitchen-stations.mjs';
import {fishTankView} from './ported/fishing/fish-tank-rules.mjs';
export const INTERIOR_FISH_TANK_RECIPES=Object.freeze({fish_tank:Object.freeze({wood:5,stone:2})});
/** Call after validation, on actual craft/place migration; load never writes. */
export function upgradeInteriorFishTanks(room){const next=upgradeInteriorKitchenStations(room);if(next.schemaVersion<4){next.inventory.fish_tank=0;next.schemaVersion=4;}return next;}
export function validFishTankOccupiedFurnitureIds(ids,room){return Array.isArray(ids)&&ids.length<=256&&new Set(ids).size===ids.length&&ids.every(id=>typeof id==='string'&&room.furniture.some(f=>f.id===id&&f.kind==='fish_tank'));}
/** The caller gathers this from the fresh fish ledger under the shared lock. */
export function occupiedFishTankFurnitureIds(ledger,room){if(!ledger||!Array.isArray(ledger.tanks))throw TypeError('Fresh unified fishery required');return ledger.tanks.filter(t=>t.homeId===room.homeId).map(t=>fishTankView(t)).filter(t=>t.occupiedSlots>0&&room.furniture.some(f=>f.kind==='fish_tank'&&f.id===t.furnitureId)).map(t=>t.furnitureId);}
