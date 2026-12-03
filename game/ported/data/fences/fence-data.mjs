/** FenceData.cs source defaults, separate from established playable defaults. */
import {shape} from '../machines/schema-helpers.mjs';
import {record,sourceFloat,reject} from '../wild-trees/schema-utils.mjs';
export const FENCE_DATA_DEFAULTS=Object.freeze({Health:0,RepairHealthAdjustmentMinimum:0,RepairHealthAdjustmentMaximum:0,Texture:null,PlacementSound:null,RemovalSound:null,RemovalToolIds:Object.freeze([]),RemovalToolTypes:Object.freeze([]),RemovalDebrisType:14,HeldObjectDrawOffset:Object.freeze({x:0,y:-20}),LeftEndHeldObjectDrawX:-1,RightEndHeldObjectDrawX:0});
export function normalizeFenceData(input={}){const d=shape(input,FENCE_DATA_DEFAULTS,{Health:'int',RepairHealthAdjustmentMinimum:'float',RepairHealthAdjustmentMaximum:'float',Texture:'string',PlacementSound:'string',RemovalSound:'string',RemovalToolIds:'strings',RemovalToolTypes:'strings',RemovalDebrisType:'int',LeftEndHeldObjectDrawX:'float',RightEndHeldObjectDrawX:'float'});const o=d.HeldObjectDrawOffset;if(!record(o)||Object.keys(o).sort().join(',')!=='x,y')reject('HeldObjectDrawOffset');sourceFloat(o.x,'HeldObjectDrawOffset.x');sourceFloat(o.y,'HeldObjectDrawOffset.y');d.HeldObjectDrawOffset={x:o.x,y:o.y};return d;}
const identifier=s=>typeof s==='string'&&s.length>0&&s.length<=120&&!['__proto__','constructor','prototype'].includes(s);
/** Existing Fence core accepts uppercase X/Y offsets and starts omitted Health
 * at 100. Do not turn source CLR's zero into a breaking save/catalog change. */
export function normalizeFenceDataForRuntime(input={}){
 if(!record(input))reject('object');const provided=input.HeldObjectDrawOffset;if(provided!==undefined&&(!record(provided)||Object.keys(provided).sort().join(',')!=='X,Y'))reject('HeldObjectDrawOffset');
 const d=normalizeFenceData({...input,Health:input.Health===undefined?100:input.Health,HeldObjectDrawOffset:provided===undefined?{x:0,y:-20}:{x:provided.X,y:provided.Y}});
 d.RemovalToolIds??=[];d.RemovalToolTypes??=[];
 if(d.Health<=1||d.RepairHealthAdjustmentMinimum>d.RepairHealthAdjustmentMaximum||d.Health+d.RepairHealthAdjustmentMinimum<=0||d.RemovalDebrisType<0||![d.RemovalToolIds,d.RemovalToolTypes].every(list=>list.every(identifier)))reject('runtime fence data');
 d.HeldObjectDrawOffset={X:d.HeldObjectDrawOffset.x,Y:d.HeldObjectDrawOffset.y};return d;
}
