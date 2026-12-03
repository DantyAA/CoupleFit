/** FishingQuest.cs: pure quest snapshots; actual catch/NPC/base rewards are host transactions. */
import {createQuestState} from './quest.mjs';
import {createDescriptionElement as element,loadDescriptionElement} from './description-element.mjs';
const clone=value=>structuredClone(value);
const fail=code=>{const error=new Error(code);error.code=code;throw error;};
const required=(p,key)=>typeof p[key]==='function'?p[key]:fail('FISHING_QUEST_PROVIDER_REQUIRED:'+key);
const integer=n=>Number.isInteger(n)&&n>=-2147483648&&n<=2147483647;
const checked=n=>integer(n)?n:fail('FISHING_QUEST_INT32_REQUIRED');
const prefix='Strings\\StringsFromCSFiles:FishingQuest.cs.';
const part=(suffix,...args)=>element(prefix+suffix,...args);
export const FISHING_QUEST_NET_FIELDS=Object.freeze(['parts','dialogueparts','objective','target','numberToFish','reward','numberFished','ItemId']);
export const FISHING_QUEST_SEASON_FISH=Object.freeze({
 Demetrius:Object.freeze({spring:Object.freeze(['(O)129','(O)131','(O)136','(O)137','(O)142','(O)143','(O)145','(O)147']),summer:Object.freeze(['(O)130','(O)136','(O)138','(O)142','(O)144','(O)145','(O)146','(O)149','(O)150']),fall:Object.freeze(['(O)129','(O)131','(O)136','(O)137','(O)139','(O)142','(O)143','(O)150']),winter:Object.freeze(['(O)130','(O)131','(O)136','(O)141','(O)144','(O)146','(O)147','(O)150','(O)151'])}),
 Willy:Object.freeze({spring:Object.freeze(['(O)129','(O)131','(O)136','(O)137','(O)142','(O)143','(O)145','(O)147','(O)702']),summer:Object.freeze(['(O)128','(O)130','(O)136','(O)138','(O)142','(O)144','(O)145','(O)146','(O)149','(O)150','(O)702']),fall:Object.freeze(['(O)129','(O)131','(O)136','(O)137','(O)139','(O)142','(O)143','(O)150','(O)699','(O)702','(O)705']),winter:Object.freeze(['(O)130','(O)131','(O)136','(O)141','(O)143','(O)144','(O)146','(O)147','(O)151','(O)699','(O)702','(O)705'])})
});
function qualify(id,p){if(typeof id!=='string')fail('FISHING_QUEST_ITEM_ID_REQUIRED');if(typeof p.qualifyItemId==='function')return p.qualifyItemId(id);if(/^\([^()\s]+\).+/.test(id))return id;fail('FISHING_QUEST_PROVIDER_REQUIRED:qualifyItemId');}
export function createFishingQuest(itemId,numberToFish=0,target=null,questTitle='',questDescription='',returnDialogue=null,p={}){
 const state=createQuestState({...clone(p.base??{}),subclass:'FishingQuest',questType:7,target:null,targetMessage:null,numberToFish:0,reward:0,numberFished:0,ItemId:null,parts:[],dialogueparts:[],objective:null});
 if(itemId!==undefined){state.ItemId=qualify(itemId,p);state.numberToFish=checked(numberToFish);state.target=target;state._questTitle=questTitle;state._questDescription=questDescription;state._loadedTitle=true;state.targetMessage=returnDialogue;}
 return state;
}
function roll(p){const r=required(p,typeof p.random==='function'?'random':'rng')();if(!Number.isFinite(r)||r<0||r>=1)fail('FISHING_QUEST_RANDOM_INVALID');return r;}
function choose(values,p){if(typeof p.choose==='function'){const index=p.choose(values.map(clone));if(Number.isInteger(index)&&index>=0&&index<values.length)return clone(values[index]);const position=values.findIndex(value=>JSON.stringify(value)===JSON.stringify(index));if(position<0)fail('FISHING_QUEST_CHOICE_INVALID');return clone(values[position]);}return clone(values[Math.floor(roll(p)*values.length)]);}
function fishItem(id,p){const item=required(p,'createItem')(id);if(!item||typeof item!=='object')fail('FISHING_QUEST_ITEM_REQUIRED');return clone(item);}
export function getFishingQuestGoldRewardPerItem(item,p={}){
 if(!item||typeof item!=='object')fail('FISHING_QUEST_ITEM_REQUIRED');
 const object=typeof p.isObject==='function'?p.isObject(item):item.objectType===true||['Object','ColoredObject'].includes(item.runtimeType);
 if(object)return checked(item.Price??item.price);
 const sale=required(p,'salePrice')(clone(item));if(!Number.isFinite(sale))fail('FISHING_QUEST_PRICE_REQUIRED');return checked(Math.trunc(Math.fround(Math.fround(sale)*Math.fround(1.5))));
}
function objectiveFor(state,p){if(state.ItemId==='(O)149')return part('13243',state.numberFished,state.numberToFish);if(state.ItemId==='(O)151')return part('13255',state.numberFished,state.numberToFish);return part('13244',state.numberFished,state.numberToFish,fishItem(state.ItemId,p));}
export function loadFishingQuestInfo(state,p={}){
 const next=clone(state);if(next.target!=null&&next.ItemId!=null)return next;
 next._questTitle=required(p,'loadString')(prefix+'13227');
 const demetrius=typeof p.nextBool==='function'?p.nextBool():roll(p)<0.5;if(typeof demetrius!=='boolean')fail('FISHING_QUEST_RANDOM_INVALID');
 const target=demetrius?'Demetrius':'Willy',pool=FISHING_QUEST_SEASON_FISH[target][p.season];if(!pool)fail('FISHING_QUEST_SEASON_REQUIRED');
 next.ItemId=choose(pool,p);const fish=fishItem(next.ItemId,p),gold=getFishingQuestGoldRewardPerItem(fish,p),level=checked(p.fishingLevel);next.numberToFish=checked(Math.ceil(90/Math.max(1,gold))+Math.trunc(level/5));next.reward=checked(next.numberToFish*gold);next.target=target;
 if(demetrius){next.parts=[part('13228',fish,next.numberToFish)];next.dialogueparts=[part('13231',fish,choose([part('13233'),part('13234'),part('13235'),part('13236',fish)],p))];}
 else{next.parts=[part('13248',next.reward,next.numberToFish,next.ItemId==='(O)151'?part('13253'):fish)];
 // C# evaluates the nested choice before choosing among the outer dialogue candidates.
 const nested=part(choose(['13261','13262','13263','13264','13265','13266'],p));next.dialogueparts=[part('13256',fish),choose([part('13258'),part('13259'),part('13260',nested),part('13267')],p),part('13268')];}
 next.objective=next.ItemId==='(O)149'&&demetrius?part('13243',0,next.numberToFish):next.ItemId==='(O)151'&&!demetrius?part('13255',0,next.numberToFish):part('13244',0,next.numberToFish,fish);
 next.parts.push(part('13274',next.reward),part('13275'));return next;
}
export function reloadFishingQuestDescription(state,p={}){let next=clone(state);if(next._questDescription==='')next=loadFishingQuestInfo(next,p);if(!Array.isArray(next.parts)||!Array.isArray(next.dialogueparts))fail('FISHING_QUEST_STATE_REQUIRED');if(next.parts.length===0||next.dialogueparts.length===0)return next;next._questDescription=next.parts.map(value=>loadDescriptionElement(value,p)).join('');next.targetMessage=next.dialogueparts.map(value=>loadDescriptionElement(value,p)).join('');return next;}
export function reloadFishingQuestObjective(state,p={}){const next=clone(state);if(next.numberFished<next.numberToFish)next.objective=objectiveFor(next,p);if(next.objective!=null)next._currentObjective=loadDescriptionElement(next.objective,p);return next;}
export function checkFishingQuest(state,event={},p={}){
 let next=loadFishingQuestInfo(state,p);const effects=[],probe=p.probe===true||event.probe===true,npc=event.npc??event.n??null,fishid=event.fishid??null;let matches=false,complete=false;
 if(npc===null&&fishid!==null&&qualify(fishid,p)===next.ItemId&&next.numberFished<next.numberToFish){matches=true;if(!probe){const count=checked(event.number2??event.numberCaught??1);next.numberFished=Math.min(checked(next.numberToFish),checked(checked(next.numberFished)+count));effects.push({type:'quest-ping'});if(next.numberFished>=next.numberToFish){if(next.target==null)next.target='Willy';const target=required(p,'getCharacterFromName')(next.target);if(!target||typeof target!=='object')fail('FISHING_QUEST_TARGET_REQUIRED');next.objective=element('Strings\\Quests:ObjectiveReturnToNPC',clone(target));effects.push({type:'playSound',cue:'jingle1'});}}}
 else if(npc!==null&&next.numberFished>=next.numberToFish&&next.target!=null&&(npc.Name??npc.name)===next.target&&(npc.IsVillager??npc.isVillager)===true&&!next.completed){matches=true;complete=true;if(!probe){effects.push({type:'pushNpcDialogue',npcName:next.target,text:next.targetMessage,translationKey:null});next.moneyReward=checked(next.reward);if(typeof p.baseComplete==='function'){const result=p.baseComplete(clone(next));if(!result||typeof result!=='object')fail('FISHING_QUEST_BASE_RESULT_REQUIRED');next=result.state??result;effects.push(...(result.intents??result.effects??[]));}else effects.push({type:'quest-complete'});effects.push({type:'drawDialogue',npcName:next.target});}}
 return{state:next,matches,complete,completionIntent:complete&&!probe,effects};
}
