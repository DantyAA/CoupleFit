export const BuildingChestType=Object.freeze({Chest:0,Collect:1,Load:2});
export function normalizeBuildingChestType(v){if(typeof v==='string'&&Object.hasOwn(BuildingChestType,v))return BuildingChestType[v];if(Number.isInteger(v)&&v>=0&&v<=2)return v;throw TypeError('Invalid BuildingChestType');}
