import {createQuestState,questComplete,getRawQuestFields,QUEST_NET_FIELDS} from './quest.mjs';
import {createDescriptionElement,loadDescriptionElement} from './description-element.mjs';
import {qualifiedItemId,cloneItemInstance} from '../items/item.mjs';
const copy=v=>structuredClone(v);
const fail=key=>{const e=new Error(`LOST_QUEST_PROVIDER_REQUIRED:${key}`);e.code='LOST_QUEST_PROVIDER_REQUIRED';throw e;};
const provider=(p,key)=>typeof p[key]==='function'?p[key]:fail(key);
export const LOST_ITEM_QUEST_NET_FIELDS=Object.freeze([...QUEST_NET_FIELDS,'objective','npcName','locationOfItem','ItemId','tileX','tileY','itemFound']);
/** No-argument source ctor leaves questType at zero. Parameter ctor surprisingly sets nine. */
export function createLostItemQuest(fields,p={}){
 const s=createQuestState({subclass:'LostItemQuest',npcName:null,locationOfItem:null,ItemId:null,tileX:0,tileY:0,itemFound:false,objective:null,...copy(fields??{})});
 if(fields===undefined)return s;
 const raw=fields.itemId??fields.ItemId;
 s.ItemId=provider(p,'qualifyItemId')(raw)??raw;delete s.itemId;s.questType=9;
 const data=provider(p,'getItemDataOrError')(s.ItemId),type=data?.getItemTypeId?.()??data?.GetItemTypeId?.()??data?.typeId??data?.TypeId;
 if(type!=='(O)')throw new Error(`Can't create LostItemQuest #${s.id??''} because the lost item (${s.ItemId}) isn't an object-type item.`);
 return s;
}
/** World adapter must consume ordered remove/add intents atomically; this is not a pickup implementation. */
export function adjustLostItemQuestLocation(state,location,p={}){
 const s=copy(state),intents=[];
 if(!s.itemFound&&(location?.name??location?.Name)===s.locationOfItem){
  const item=cloneItemInstance(provider(p,'createObject')(s.ItemId));
  if(qualifiedItemId(item)!==s.ItemId||!s.ItemId.startsWith('(O)'))throw new Error('LOST_QUEST_OBJECT_TYPE_REQUIRED');
  const tile={x:s.tileX,y:s.tileY};Object.assign(item,{tileLocation:tile,questItem:true,questId:s.id,isSpawnedObject:true});
  intents.push({type:'removeOverlayObject',locationName:s.locationOfItem,tile},{type:'addOverlayObject',locationName:s.locationOfItem,tile,item});
 }
 return{state:s,intents};
}
/** Source says `new`, not `override`: explicit concrete reload only. Do not silently install as base virtual hook. */
export function reloadLostItemQuestObjective(state,p={}){const s=copy(state);if(s.objective!==null)s._currentObjective=loadDescriptionElement(s.objective,p);return s;}
export function checkLostItemQuest(state,event={},p={}){
 let s=copy(state);const intents=[],npc=event.n??event.npc??null,item=event.item??null,probe=event.probe===true;
 if(s.completed)return{state:s,intents,matched:false};
 const itemId=item==null?null:item.QualifiedItemId??(item.itemId!=null?qualifiedItemId(item):item.qualifiedItemId);
 if(!s.itemFound&&item!==null&&itemId===s.ItemId){
  if(!probe){
   s.itemFound=true;const named=provider(p,'getCharacterFromName')(s.npcName),name=named?(named.displayName??named.DisplayName):s.npcName;
   const displayName=item.DisplayName??item.displayName;if(typeof displayName!=='string')fail('item.DisplayName');
   const message=provider(p,'loadString')('Strings\\Quests:MessageFoundLostItem',displayName,name);
   intents.push({type:'stopPlayerAction'},{type:'objectDialogue',text:message});
   s.objective=createDescriptionElement('Strings\\Quests:ObjectiveReturnToNPC',named);intents.push({type:'playSound',cue:'jingle1'});
  }
 }else if(s.itemFound&&npc!==null&&(npc.Name??npc.name)===s.npcName&&(npc.IsVillager??npc.isVillager)===true&&provider(p,'inventoryContainsId')(s.ItemId)){
  if(!probe){
   const result=questComplete(s,p);s=result.state;intents.push(...result.intents);
   const fields=getRawQuestFields(s.id,p),raw=fields?.[9],thankYou=typeof raw==='string'&&raw.trim()?raw:'Data\\ExtraDialogue:LostItemQuest_DefaultThankYou';
   intents.push({type:'setNpcDialogue',npcName:s.npcName,dialogueId:null,textOrTranslationKey:thankYou},{type:'drawNpcDialogue',npcName:s.npcName},{type:'changeFriendship',npcName:s.npcName,amount:250},{type:'removeFirstItemFromInventory',itemId:s.ItemId,count:1});
  }
  return{state:s,intents,matched:true};
 }
 return{state:s,intents,matched:false};
}
