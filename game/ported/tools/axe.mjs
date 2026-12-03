/** Axe.cs transaction plan: temporary power is scoped to callbacks, never
 * persisted into the owned tool level. Callbacks return plans, never save. */
const clone=x=>structuredClone(x);
const fail=c=>{const e=new Error(c);e.code=c;throw e;};
const need=(ctx,key)=>{if(typeof ctx[key]!=='function')fail('AXE_ADAPTER_REQUIRED:'+key);return ctx[key];};
export function createSourceAxe({upgradeLevel=0,additionalPower=0,isEfficient=false}={}){if(!Number.isInteger(upgradeLevel)||upgradeLevel<0||!Number.isInteger(additionalPower)||typeof isEfficient!=='boolean')fail('INVALID_SOURCE_AXE');return{type:'axe',baseName:'Axe',upgradeLevel,additionalPower,isEfficient,itemId:sourceAxeLegacyItemId(upgradeLevel),parentTileIndex:189,menuIndex:215,stackable:false};}
export const sourceAxeLegacyItemId=level=>['Axe','CopperAxe','SteelAxe','GoldAxe','IridiumAxe'][level]??'Axe';
export const copySourceAxe=()=>createSourceAxe();
export const beginSourceAxe=(tool,{facing})=>({tool:clone(tool),handled:true,effects:[{type:'update-tool',facing,power:0},{type:'end-using-tool'}]});
const handled=r=>r===true||r?.removed===true;
function merge(result,kind,ref,value){result.operations.push({kind,ref,result:value});}
export function useSourceAxe(tool,{x,y,power,foragingLevel=0,...ctx}={}){createSourceAxe(tool);if(![x,y,power,foragingLevel].every(Number.isFinite))fail('INVALID_AXE_TARGET');const tile={x:Math.trunc(x/64),y:Math.trunc(y/64)},rect={x:tile.x*64,y:tile.y*64,width:64,height:64},out={tool:clone(tool),staminaCost:tool.isEfficient?0:2*power-foragingLevel*.1,operations:[],effects:[],handled:false};
 if(need(ctx,'hasMapTreeStump')(tile)){out.effects.push({type:'blocked-map-tree-stump'});return out;}
 const temporary={...tool,upgradeLevel:tool.upgradeLevel+tool.additionalPower};merge(out,'location-tool',tile,need(ctx,'performLocationToolAction')(temporary,tile));
 const terrain=need(ctx,'terrainAt')(tile);if(terrain){const result=need(ctx,'performTerrainToolAction')(terrain,temporary,0,tile);merge(out,'terrain-tool',terrain.id??tile,result);if(handled(result))out.operations.push({kind:'remove-terrain',ref:terrain.id??tile});}
 const large=need(ctx,'largeTerrainFeatures')();if(large!==null){if(!Array.isArray(large))fail('INVALID_AXE_LARGE_TERRAIN');for(let i=large.length-1;i>=0;i--){const f=large[i],b=need(ctx,'largeBounds')(f);if(b.x<rect.x+rect.width&&b.x+b.width>rect.x&&b.y<rect.y+rect.height&&b.y+b.height>rect.y){const result=need(ctx,'performLargeToolAction')(f,temporary,0,tile);merge(out,'large-terrain-tool',f.id??i,result);if(handled(result))out.operations.push({kind:'remove-large-terrain',ref:f.id??i});}}}
 const object=need(ctx,'objectAt')(tile);if(object&&object.Type!==null&&object.Type!==undefined){const result=need(ctx,'performObjectToolAction')(object,temporary);merge(out,'object-tool',object.id??tile,result);if(handled(result)){if(object.Type==='Crafting'&&object.fragility!==2)out.operations.push({kind:'drop-object',itemId:object.qualifiedItemId,count:1,origin:ctx.toolLocation,destination:ctx.standingPixel});out.operations.push({kind:'perform-object-remove-action',ref:object.id??tile},{kind:'remove-object',ref:object.id??tile});}}
 out.handled=true;return out;
}
