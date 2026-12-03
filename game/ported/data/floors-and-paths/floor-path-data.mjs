import {shape} from '../machines/schema-helpers.mjs';
import {geometry} from '../buildings/schema-helpers.mjs';
import {normalizeFloorPathConnectType} from './floor-path-connect-type.mjs';
import {normalizeFloorPathShadowType} from './floor-path-shadow-type.mjs';
export const FLOOR_PATH_DATA_DEFAULTS=Object.freeze({Id:null,ItemId:null,Texture:null,Corner:Object.freeze({x:0,y:0}),WinterTexture:null,WinterCorner:Object.freeze({x:0,y:0}),PlacementSound:null,RemovalSound:null,RemovalDebrisType:14,FootstepSound:null,ConnectType:0,ShadowType:0,CornerSize:4,FarmSpeedBuff:-1});
/** CLR field defaults, before effective texture/audio fallbacks. No original atlas or item catalog. */
export function normalizeFloorPathData(input={}){
 const d=shape(input,FLOOR_PATH_DATA_DEFAULTS,{Id:'string',ItemId:'string',Texture:'string',WinterTexture:'string',PlacementSound:'string',RemovalSound:'string',RemovalDebrisType:'int',FootstepSound:'string',CornerSize:'int',FarmSpeedBuff:'float'});
 d.Corner=geometry(d.Corner,'Point','Corner');d.WinterCorner=geometry(d.WinterCorner,'Point','WinterCorner');
 d.ConnectType=normalizeFloorPathConnectType(d.ConnectType);d.ShadowType=normalizeFloorPathShadowType(d.ShadowType);return d;
}
/** Flooring.cs 258–317: greenhouse suppresses winter; no winter texture means use normal corner too. */
export function floorPathPresentation(input,{isWinter=false,isGreenhouse=false}={}){
 const d=normalizeFloorPathData(input),winter=isWinter&&!isGreenhouse&&d.WinterTexture!==null;
 return {texture:winter?d.WinterTexture:d.Texture,corner:{...(winter?d.WinterCorner:d.Corner)},connectType:d.ConnectType,shadowType:d.ShadowType,cornerSize:d.CornerSize,placementSound:d.PlacementSound,removalSound:d.RemovalSound??d.PlacementSound,removalDebrisType:d.RemovalDebrisType,footstepSound:d.FootstepSound??'stoneStep',farmSpeedBuff:d.FarmSpeedBuff>=0?d.FarmSpeedBuff:.1,passable:true};
}
