/** Read-only existing Object/BC catalog bridge. No generated fish prices,
 * categories or color tags; an absent palette remains absent. */
import {WORKSHOP_RECIPES} from './workshop-catalog.mjs';
import {createObjectDataRegistry} from './object-data-host.mjs';
import {createBigCraftableDataRegistry} from './big-craftable-data-host.mjs';
import {itemTypeId,qualifiedItemId,unqualifiedItemId} from './ported/items/item.mjs';
import {createItemContextTagManager,getColorFromContextTags} from './ported/items/item-context-tag-manager.mjs';
export function createProjectItemContextTags({objects=createObjectDataRegistry(),craftables=createBigCraftableDataRegistry(),getMachineData=id=>Object.values(WORKSHOP_RECIPES).some(recipe=>'(BC)'+recipe.station===id)?{HasInput:true,HasOutput:true}:null}={}){
 const registryFor=id=>id.startsWith('(BC)')?craftables:objects;
 const manager=createItemContextTagManager({getItemData:id=>{const q=/^\([^()]+\)/.test(id)?id:'(O)'+id,registry=registryFor(q),instance=registry.createItem(q),data=registry.dataForItemId(q);if(!instance||!data)return null;const available=registry.availabilityForItemId(q);return{qualifiedItemId:qualifiedItemId(instance),itemId:unqualifiedItemId(instance),typeId:itemTypeId(instance),standardDescriptor:null,internalName:data.Name,objectType:available?.category?data.Type:null,category:available?.category?data.Category:undefined,rawData:data};},getMachineData});
 function tagsForItem(item){const tags=new Set();try{for(const tag of manager.getBaseContextTags(qualifiedItemId(item)))tags.add(tag);}catch(error){if(error.code!=='ITEM_CONTEXT_ITEM_NOT_REGISTERED')throw error;}
  for(const key of ['contextTags','tags'])if(item[key]!==undefined){if(!Array.isArray(item[key])||item[key].some(tag=>typeof tag!=='string'))throw new TypeError('INVALID_INSTANCE_CONTEXT_TAGS');for(const tag of item[key])tags.add(tag);}
  const q={0:'quality_none',1:'quality_silver',2:'quality_gold',4:'quality_iridium'}[item.quality??0];if(q)tags.add(q);return tags;
 }
 return Object.freeze({manager,getBaseContextTags:manager.getBaseContextTags,tagsForItem,getColorFromTags:item=>getColorFromContextTags(item,{getContextTags:tagsForItem}),getDyeColor:item=>getColorFromContextTags(item,{getContextTags:tagsForItem})});
}
