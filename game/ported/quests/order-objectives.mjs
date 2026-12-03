/** SpecialOrders.Objectives: pure local counts; Netcode/order completion effects require host. */
import {doAnyTagsMatch,CaseInsensitiveTagSet} from '../items/item-context-tag-manager.mjs';
const copy=v=>structuredClone(v),fail=code=>{const e=new Error(code);e.code=code;throw e;};
const kinds=['base','collect','fish','ship','slay','reachMineFloor','jkScore'];
const eventFor={collect:'itemCollected',fish:'fishCaught',ship:'itemShipped',slay:'monsterSlain',reachMineFloor:'mineFloorReached',jkScore:'jkScoreAchieved'};
const net=['currentCount','maxCount','failOnCompletion','description'];
export const ORDER_OBJECTIVE_NET_FIELDS=Object.freeze(Object.fromEntries(kinds.map(kind=>[kind,Object.freeze([...net,...(['collect','fish','ship'].includes(kind)?['acceptableContextTagSets']:[]),...(kind==='ship'?['useShipmentValue']:[]),...(kind==='slay'?['targetNames']:[]),...(kind==='reachMineFloor'?['skullCave']:[])])])));
const int=n=>{if(!Number.isInteger(n)||n<-2147483648||n>2147483647)fail('ORDER_OBJECTIVE_INT32_REQUIRED');return n;};
const fn=(p,key)=>typeof p[key]==='function'?p[key]:(()=>fail('ORDER_OBJECTIVE_PROVIDER_REQUIRED:'+key));
export function createOrderObjective(fields={}){const {kind='base'}=fields;if(!kinds.includes(kind)&&fields.customKind!==true)fail('ORDER_OBJECTIVE_KIND_REQUIRED');const s={kind,currentCount:0,maxCount:0,description:null,failOnCompletion:false,_complete:false,_registered:false,orderId:null,...(['collect','fish','ship'].includes(kind)?{acceptableContextTagSets:[]}:{}),...(kind==='ship'?{useShipmentValue:false}:{}),...(kind==='slay'?{targetNames:[]}:{}),...(kind==='reachMineFloor'?{skullCave:false}:{}),...copy(fields)};int(s.currentCount);int(s.maxCount);return s;}
export const createOrderObjectiveState=createOrderObjective;
export const getOrderObjectiveCount=s=>s.currentCount;
export const getOrderObjectiveMaxCount=s=>s.maxCount;
export const isOrderObjectiveComplete=s=>s._complete;
export const getOrderObjectiveDescription=s=>s.description;
export const orderObjectiveShouldShowProgress=()=>true;
export const canOrderObjectiveComplete=(s,p={})=>p.canComplete?Boolean(p.canComplete(copy(s))):true;
export const canOrderObjectiveUncomplete=(s,p={})=>p.canUncomplete?Boolean(p.canUncomplete(copy(s))):false;
export function failOrderObjective(state,p={}){return p.onFail?p.onFail(copy(state)):{state:copy(state),intents:[]};}
/** Host must apply orderCheckCompletion BEFORE deciding conditional jingle. No speculative global status. */
export function checkOrderObjectiveCompletion(state,p={}){
 let s=copy(state),justCompleted=false,intents=[];if(!s._registered)return{state:s,intents};
 if(s.currentCount>=s.maxCount&&canOrderObjectiveComplete(s,p)){
  if(!s._complete){justCompleted=true;if(p.onCompletion){const result=p.onCompletion(copy(s));if(!result?.state||!Array.isArray(result.intents))fail('ORDER_OBJECTIVE_COMPLETION_RESULT_REQUIRED');s=copy(result.state);intents.push(...copy(result.intents));}}
  s._complete=true;
 }else if(canOrderObjectiveUncomplete(s,p)&&s._complete)s._complete=false;
 if(s.orderId!==null){intents.push({type:'orderCheckCompletion',orderId:s.orderId});if(justCompleted&&p.playSound!==false)intents.push({type:'playSoundUnlessOrderComplete',orderId:s.orderId,cue:'jingle1',after:'orderCheckCompletion'});}
 return{state:s,intents};
}
export function onOrderObjectiveCurrentCountChanged(state,oldValue,newValue,p={}){int(oldValue);int(newValue);if(p.shouldIgnoreValueChangeCallback===true||typeof p.shouldIgnoreValueChangeCallback==='function'&&p.shouldIgnoreValueChangeCallback())return{state:copy(state),intents:[]};return checkOrderObjectiveCompletion(state,p);}
export function setOrderObjectiveCount(state,count,p={}){const s=copy(state);int(count);const next=Math.min(count,s.maxCount);if(next===s.currentCount)return{state:s,intents:[]};const old=s.currentCount;s.currentCount=next;return onOrderObjectiveCurrentCountChanged(s,old,next,p);}
export function incrementOrderObjective(state,amount,p={}){int(amount);const sum=int(state.currentCount+amount);return setOrderObjectiveCount(state,Math.min(Math.max(sum,0),state.maxCount),p);}
export function registerOrderObjective(state,orderId,p={}){const s={...copy(state),_registered:true,orderId};if(typeof orderId!=='string')fail('ORDER_OBJECTIVE_ORDER_ID_REQUIRED');const checked=checkOrderObjectiveCompletion(s,{...p,playSound:false});return{state:checked.state,intents:[...(eventFor[s.kind]?[{type:'subscribeOrderEvent',orderId,event:eventFor[s.kind],objectiveId:s.id??null}]:[]),...checked.intents]};}
export function unregisterOrderObjective(state){const s=copy(state);s._registered=false;const intents=eventFor[s.kind]?[{type:'unsubscribeOrderEvent',orderId:s.orderId,event:eventFor[s.kind],objectiveId:s.id??null}]:[];s.orderId=null;return{state:s,intents};}
function raw(data,key){return data instanceof Map?data.get(key):data?.[key];}
export function loadOrderObjective(state,data,p={}){const s=copy(state),tags=raw(data,'AcceptedContextTags');if(['collect','fish','ship'].includes(s.kind)&&tags!==undefined)s.acceptableContextTagSets.push(fn(p,'parseOrderText')(tags));
 if(s.kind==='ship'){const v=raw(data,'UseShipmentValue');if(v!==undefined&&v.toLowerCase().trim()==='true')s.useShipmentValue=true;}
 if(s.kind==='slay'){const v=raw(data,'TargetName');if(v!==undefined)s.targetNames.push(...fn(p,'parseOrderText')(v).split(',').map(v=>v.trim()));}
 if(s.kind==='reachMineFloor'){const v=raw(data,'SkullCave');if(v!==undefined&&v.toLowerCase()==='true')s.skullCave=true;}return{state:s,intents:[]};}
function matchesTags(state,item,p){for(const query of state.acceptableContextTagSets){let failed=false;for(const group of query.split(',')){const tags=fn(p,'getContextTags')(item);const set=tags?.has?tags:new CaseInsensitiveTagSet(tags);if(!doAnyTagsMatch(group.split('/'),set)){failed=true;if(state.kind!=='ship')break;}}if(!failed)return true;}return false;}
/** Direct source handler adapter. Event bus ownership/duplicate subscriptions remain in host, not hidden here. */
export function dispatchOrderObjectiveEvent(state,event,p={}){
 const s=copy(state);if(event.type!==eventFor[s.kind])return{state:s,intents:[],matched:false};let result,matched=false;
 switch(s.kind){
 case'collect':case'fish':case'ship':if(matchesTags(s,event.item,p)){matched=true;const count=s.kind==='ship'&&s.useShipmentValue?event.shippedPrice:event.item?.count??event.item?.Stack;result=incrementOrderObjective(s,count,p);}break;
 case'slay':{const name=event.monster?.Name??event.monster?.name;if(typeof name!=='string')fail('ORDER_OBJECTIVE_MONSTER_REQUIRED');if(s.targetNames.some(target=>name.includes(target))){matched=true;result=incrementOrderObjective(s,1,p);}break;}
 case'reachMineFloor':{let value=int(event.value);if(s.skullCave)value=int(value-120);else if(value>120)break;if(value>0){matched=true;result=setOrderObjectiveCount(s,Math.min(Math.max(value,s.currentCount),s.maxCount),p);}break;}
 case'jkScore':matched=true;result=setOrderObjectiveCount(s,Math.min(Math.max(int(event.value),s.currentCount),s.maxCount),p);break;
 }
 return{...(result??{state:s,intents:[]}),matched};
}
