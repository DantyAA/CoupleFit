import {createQuestState,questComplete,QUEST_NET_FIELDS} from './quest.mjs';
import {createDescriptionElement as element,loadDescriptionElement} from './description-element.mjs';
const copy=v=>structuredClone(v), prefix='Strings\\StringsFromCSFiles:ResourceCollectionQuest.cs.';
const fail=dependency=>{const e=new Error(`RESOURCE_QUEST_PROVIDER_REQUIRED:${dependency}`);e.code='RESOURCE_QUEST_PROVIDER_REQUIRED';throw e;};
const provider=(p,key)=>typeof p[key]==='function'?p[key]:fail(key);
export const RESOURCE_QUEST_NET_FIELDS=Object.freeze([...QUEST_NET_FIELDS,'parts','dialogueparts','objective','target','targetMessage','numberCollected','number','reward','ItemId']);
/** ItemId is the source field; XML calls it resource. No separate resource balance. */
export function createResourceCollectionQuest(fields={}) {return createQuestState({subclass:'ResourceCollectionQuest',questType:10,target:null,targetMessage:null,numberCollected:0,number:0,reward:0,ItemId:null,parts:[],dialogueparts:[],objective:null,...copy(fields)});}
function randomApi(p){const next=provider(p,'nextInt');return{next:(...args)=>{const value=next(...args);const [min,max]=args.length===0?[0,2147483647]:args.length===1?[0,args[0]]:args;if(!Number.isInteger(value)||value<min||value>=max)throw new Error('RESOURCE_QUEST_RANDOM_RANGE');return value;},choose:values=>{const index=next(values.length);if(!Number.isInteger(index)||index<0||index>=values.length)throw new Error('RESOURCE_QUEST_RANDOM_RANGE');return values[index];},bool:()=>{const value=provider(p,'nextBool')();if(typeof value!=='boolean')throw new Error('RESOURCE_QUEST_RANDOM_BOOL');return value;}};}
/** Source seeded Random belongs to host; preserve every Next call including loop-condition draws. */
export function loadResourceCollectionQuestInfo(state,p={}) {
 const s=copy(state);if(s.target!==null||p.gameMode===6)return s;
 if(!Number.isInteger(p.gameMode))fail('gameMode');
 s._questTitle=provider(p,'loadString')(prefix+'13640');const r=randomApi(p),kind=r.next(6)*2;
 for(let i=0;i<r.next(1,100);i++)r.next();
 const farmers=provider(p,'getAllFarmers')();if(!Array.isArray(farmers))fail('getAllFarmers array');
 let mining=0,foraging=0;for(const f of farmers){const m=f.MiningLevel??f.miningLevel;if(!Number.isInteger(m))fail('farmer MiningLevel');mining=Math.max(mining,m);}for(const f of farmers){const v=f.ForagingLevel??f.foragingLevel;if(!Number.isInteger(v))fail('farmer ForagingLevel');foraging=Math.max(foraging,v);}
 switch(kind){
 case 0:s.ItemId='(O)378';s.number=20+mining*2+r.next(-2,4)*2;s.reward=s.number*10;s.number-=s.number%5;s.target='Clint';break;
 case 2:s.ItemId='(O)380';s.number=15+mining+r.next(-1,3)*2;s.reward=s.number*15;s.number=Math.trunc(Math.fround(Math.fround(s.number)*Math.fround(.75)));s.number-=s.number%5;s.target='Clint';break;
 case 4:s.ItemId='(O)382';s.number=10+mining+r.next(-1,3)*2;s.reward=s.number*25;s.number=Math.trunc(Math.fround(Math.fround(s.number)*Math.fround(.75)));s.number-=s.number%5;s.target='Clint';break;
 case 6:s.ItemId=provider(p,'getAllPlayerDeepestMineLevel')()>40?'(O)384':'(O)378';s.number=8+Math.trunc(mining/2)+r.next(-1,1)*2;s.reward=s.number*30;s.number=Math.trunc(Math.fround(Math.fround(s.number)*Math.fround(.75)));s.number-=s.number%2;s.target='Clint';break;
 case 8:s.ItemId='(O)388';s.number=25+foraging+r.next(-3,3)*2;s.number-=s.number%5;s.reward=s.number*8;s.target='Robin';break;
 default:s.ItemId='(O)390';s.number=25+mining+r.next(-3,3)*2;s.number-=s.number%5;s.reward=s.number*8;s.target='Robin';break;
 }
 const item=provider(p,'createItem')(s.ItemId);s.parts=[];s.dialogueparts=[];
 if(s.ItemId!=='(O)388'&&s.ItemId!=='(O)390'){
  const rand=r.next(4);s.parts.push(element(prefix+'13647',s.number,item,element(prefix+['13649','13650','13651','13652'][rand])));
  if(rand===3)s.dialogueparts.push(element(prefix+'13655'),element(prefix+r.choose(['13656','13657','13658'])),element(prefix+'13659'));
  else {s.dialogueparts.push(element(prefix+'13662'),element(prefix+r.choose(['13656','13657','13658'])));s.dialogueparts.push(r.bool()?element(prefix+'13667',element(prefix+r.choose(['13668','13669','13670']))):element(prefix+'13672'));s.dialogueparts.push(element(prefix+'13673'));}
 }else{
  s.parts.push(element(prefix+'13674',s.number,item));s.dialogueparts.push(element(prefix+'13677',element(prefix+(s.ItemId==='(O)388'?'13678':'13679'))),element(prefix+r.choose(['13681','13682','13683'])));
 }
 s.parts.push(element('Strings\\StringsFromCSFiles:ItemDeliveryQuest.cs.13607',s.reward),element(s.target==='Clint'?prefix+'13688':''));
 s.objective=element(prefix+'13691','0',s.number,item);return s;
}
export function reloadResourceQuestDescription(state,p={}){let s=copy(state);if(s._questDescription==='')s=loadResourceCollectionQuestInfo(s,p);if(!s.parts.length||!s.dialogueparts.length)return s;s._questDescription=s.parts.map(v=>loadDescriptionElement(v,p)).join('');s.targetMessage=s.dialogueparts.map(v=>loadDescriptionElement(v,p)).join('');return s;}
export function reloadResourceQuestObjective(state,p={}){const s=copy(state);if(s.numberCollected<s.number)s.objective=element(prefix+'13691',s.numberCollected,s.number,provider(p,'createItem')(s.ItemId));if(s.objective!==null)s._currentObjective=loadDescriptionElement(s.objective,p);return s;}
/** Collection deliberately returns matched=false, even when quota reached. Only talking to target completes. */
export function checkResourceCollectionQuest(state,event={},p={}){
 let s=copy(state);const intents=[],npc=event.n??event.npc??null,amount=event.amount??-1,probe=event.probe===true;
 if(s.completed)return{state:s,intents,matched:false};
 const qualified=event.item?.QualifiedItemId??event.item?.qualifiedItemId??null;
 if(npc===null&&qualified===s.ItemId&&amount!==-1&&s.numberCollected<s.number){
  if(!probe){if(!Number.isInteger(amount))throw new Error('RESOURCE_QUEST_AMOUNT_INVALID');s.numberCollected=Math.min(s.number,s.numberCollected+amount);intents.push({type:'pingQuest',id:s.id});
   if(s.numberCollected>=s.number){const actual=provider(p,'getCharacterFromName')(s.target);s.objective=element('Strings\\StringsFromCSFiles:FishingQuest.cs.13277',actual);intents.push({type:'playSound',cue:'jingle1'});}
  }
 }else if((npc?.IsVillager??npc?.isVillager)===true&&(npc.Name??npc.name)===s.target&&s.numberCollected>=s.number){
  if(!probe){intents.push({type:'pushNpcDialogue',npcName:s.target,text:s.targetMessage,dialogueId:null});s.moneyReward=s.reward;const done=questComplete(s,p);s=done.state;intents.push(...done.intents,{type:'drawNpcDialogue',npcName:s.target});}
  return{state:s,intents,matched:true};
 }
 return{state:s,intents,matched:false};
}
/** Base lazy-property hooks; caller merges with localization and actual world providers. */
export const resourceQuestProviders=p=>({...p,reloadDescription:s=>reloadResourceQuestDescription(s,p),reloadObjective:s=>reloadResourceQuestObjective(s,p)});
