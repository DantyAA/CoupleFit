/** Existing paid grass scythe only; source schema defaults are not combat stats. */
import {normalizeWeaponData} from './ported/data/weapons/weapon-data.mjs';
export function existingGrassScytheData(){return{itemId:'47',isScythe:true,data:normalizeWeaponData({Name:'镰刀',DisplayName:'镰刀',Type:0,CustomFields:{'couplefit.origin':'grass-farm-bridge.existing-scythe','couplefit.combatAvailable':'false','couplefit.atlasAvailable':'false'}}),availability:{combat:false,texture:false,projectiles:false}};}
/** Ownership is supplied by the authoritative same-farm grass snapshot. */
export function grassScytheTool(owned){if(typeof owned!=='boolean')throw new TypeError('Invalid grass scythe ownership');if(!owned)return null;const d=existingGrassScytheData();return{kind:'melee',weaponType:d.data.Type,itemId:d.itemId,isScythe:d.isScythe};}
