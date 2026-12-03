/** SecretLostItemQuest.cs; completion intentionally bypasses Quest.questComplete.
 * Actual inventory/NPC/dialogue application is an ordered host transaction. */
import {createQuestState,getRawQuestFields} from './quest.mjs';
import {qualifiedItemId} from '../items/item.mjs';
const copy=value=>structuredClone(value),fail=code=>{const error=new Error(code);error.code=code;throw error;};
const fn=(c,key)=>typeof c[key]==='function'?c[key]:fail('SECRET_LOST_PROVIDER_REQUIRED:'+key);
const int32=n=>Number.isInteger(n)&&n>=-2147483648&&n<=2147483647;
export const SECRET_LOST_ITEM_NET_FIELDS=Object.freeze(['npcName','friendshipReward','exclusiveQuestId','ItemId','itemFound']);
function qualify(id,c){if(typeof id!=='string')fail('SECRET_LOST_ITEM_ID_REQUIRED');if(typeof c.qualifyItemId==='function')return c.qualifyItemId(id)??id;if(/^\([^()\s]+\).+/.test(id))return id;fail('SECRET_LOST_PROVIDER_REQUIRED:qualifyItemId');}
export function createSecretLostItemQuest(npcName,itemId,friendshipReward=0,exclusiveQuestId=null,c={}){
 const next=createQuestState({...copy(c.base??{}),subclass:'SecretLostItemQuest',npcName:null,friendshipReward:0,exclusiveQuestId:null,ItemId:null,itemFound:false});
 if(npcName!==undefined){if(!int32(friendshipReward))fail('SECRET_LOST_FRIENDSHIP_INT32_REQUIRED');next.npcName=npcName;next.ItemId=qualify(itemId,c);next.friendshipReward=friendshipReward;next.exclusiveQuestId=exclusiveQuestId;next.questType=9;}return next;
}
export const isSecretLostItemQuest=()=>true;
/** Source removes this exact quest instance, not every task with the same ID.
 * Optional snapshot application requires its actual index; otherwise intents
 * refer to self and leave reference identity to the transaction host. */
export function completeSecretLostItemQuest(state,c={}){
 const next=copy(state),intents=[];let questLog;if(c.questLog!==undefined){if(!Array.isArray(c.questLog))fail('SECRET_LOST_QUEST_LOG_REQUIRED');questLog=copy(c.questLog);}
 if(next.completed)return{state:next,intents,...(questLog?{questLog}:{})};
 next.completed=true;intents.push({type:'removeQuestInstance',self:true,id:next.id});
 if(questLog){const index=c.currentQuestIndex;if(!Number.isInteger(index)||index<0||index>=questLog.length||questLog[index]===null||questLog[index].id!==next.id)fail('SECRET_LOST_CURRENT_QUEST_INDEX_REQUIRED');questLog.splice(index,1);for(const q of questLog)if(q!==null&&q.id===next.exclusiveQuestId)q.destroy=true;}
 intents.push({type:'markQuestDestroyedById',id:next.exclusiveQuestId,includeNullId:true},{type:'playSound',cue:'questcomplete'});return{state:next,intents,...(questLog?{questLog}:{})};
}
function eventItemId(item){if(item==null)return null;return qualifiedItemId(item);}
export function checkSecretLostItemQuest(state,event={},c={}){
 const next=copy(state),probe=event.probe??c.probe??false,intents=[];const result={state:next,matches:false,complete:false,completionIntent:false,intents};if(next.completed)return result;
 if(!next.itemFound&&eventItemId(event.item)===next.ItemId){result.matches=true;if(!probe){next.itemFound=true;intents.push({type:'playSound',cue:'jingle1'});}return result;}
 if(!next.itemFound)return result;
 const npc=event.npc??event.n??null,name=npc?.Name??npc?.name;if(npc===null||(npc.IsVillager??npc.isVillager)!==true||name!==next.npcName)return result;
 const contains=fn(c,'containsItemId')(next.ItemId);if(typeof contains!=='boolean')fail('SECRET_LOST_INVENTORY_BOOLEAN_REQUIRED');if(!contains)return result;result.matches=true;result.complete=true;if(probe)return result;
 const completion=completeSecretLostItemQuest(next,c),fields=getRawQuestFields(next.id,c),value=fields?.[9],dialogue=typeof value==='string'&&value.trim()!==''?value:'Data\\ExtraDialogue:LostItemQuest_DefaultThankYou';
 if(!int32(next.friendshipReward))fail('SECRET_LOST_FRIENDSHIP_INT32_REQUIRED');
 return{state:completion.state,matches:true,complete:true,completionIntent:true,...(completion.questLog?{questLog:completion.questLog}:{}),intents:[...completion.intents,{type:'setNewNpcDialogue',npcName:name,textOrKey:dialogue,translationKey:null},{type:'drawDialogue',npcName:name},{type:'friendship-change',npcName:name,amount:next.friendshipReward},{type:'remove-first-item-from-inventory',itemId:next.ItemId,count:1,activeObjectFirst:true}]};
}
