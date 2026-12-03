/** Existing paid grass scythe only; source schema defaults are not combat stats. */
import {normalizeWeaponData} from './ported/data/weapons/weapon-data.mjs';
import {createWeaponDataDefinition} from './ported/items/weapon-data-definition.mjs';
import {createProjectItemRegistry} from './project-item-registry.mjs';
export function existingGrassScytheData(){return{itemId:'47',isScythe:true,data:normalizeWeaponData({Name:'镰刀',DisplayName:'镰刀',Type:0,CustomFields:{'couplefit.origin':'grass-farm-bridge.existing-scythe','couplefit.combatAvailable':'false','couplefit.atlasAvailable':'false'}}),availability:{combat:false,texture:false,projectiles:false}};}
/** Ownership is supplied by the authoritative same-farm grass snapshot. */
const scytheCatalog=existingGrassScytheData();
const scytheDefinition=createWeaponDataDefinition({entries:{[scytheCatalog.itemId]:scytheCatalog.data},createMeleeWeapon:(id,data)=>({itemId:id,qualifiedItemId:'(W)'+id,typeId:'(W)',count:1,quality:0,maxStack:1,objectType:false,runtimeType:'MeleeWeapon',projectScytheProjection:true,ownershipSource:'farm.grass.tools.scythe',weaponType:data.rawData.Type,isScythe:data.category===-99})});
const scytheRegistry=createProjectItemRegistry({typeDefinitions:[scytheDefinition]});
export function grassScytheTool(owned){if(typeof owned!=='boolean')throw new TypeError('Invalid grass scythe ownership');if(!owned)return null;const tool=scytheRegistry.createItem('(W)'+scytheCatalog.itemId);return{kind:'melee',weaponType:tool.weaponType,itemId:tool.itemId,isScythe:tool.isScythe};}
