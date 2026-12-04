/** Project-authored optional island order on adapted source objective/order rules.
 * This local farm participant is not an authenticated spouse or shared server.
 * The ledger lives in the SAME farm snapshot, with no health-point authority. */
import {totalDays} from './ported/world-date.mjs';
import {normalizeSpecialOrderData,QuestDuration} from './ported/quests/special-order-data.mjs';
import {createSpecialOrderState,setSpecialOrderDuration,checkSpecialOrderCompletion,failSpecialOrder,getSpecialOrderMoneyReward,removeSpecialOrderParticipant,specialOrderHasMoneyReward} from './ported/quests/special-order.mjs';
import {createOrderObjective,loadOrderObjective,registerOrderObjective,dispatchOrderObjectiveEvent,failOrderObjective} from './ported/quests/order-objectives.mjs';
import {createOrderReward,loadOrderReward,getRewardMoneyAmount} from './ported/quests/order-rewards.mjs';
import {createSpecialOrdersBoard,dispatchSpecialOrdersBoard} from './ported/quests/special-orders-board.mjs';
export const ISLAND_ORDER_ID='weekend_table';
export const ISLAND_ORDER=Object.freeze(normalizeSpecialOrderData({Name:'一起备好周末的小餐桌',Requester:'共同小岛',Duration:QuestDuration.Week,Text:'收获蔬菜、收集木料，再带回一条亲手钓到的银光小鱼。收集只记进度，物品留在背包。经营币可用于种子和住所。',Objectives:[{Type:'Collect',Text:'亲手收获胡萝卜',RequiredCount:'3',Data:{AcceptedContextTags:'couplefit_carrot'}},{Type:'Collect',Text:'采集漂流木',RequiredCount:'4',Data:{AcceptedContextTags:'couplefit_driftwood'}},{Type:'Fish',Text:'亲手钓获银光小鱼',RequiredCount:'1',Data:{AcceptedContextTags:'couplefit_silver_minnow'}}],Rewards:[{Type:'Money',Data:{Amount:'60'}}]}));
const copy=x=>structuredClone(x),fail=code=>{const e=new Error(code);e.code=code;throw e;};
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const localActor='local-farm-participant';
const limits=ISLAND_ORDER.Objectives.map(o=>Number(o.RequiredCount));
const context={isMaster:true,actorId:localActor,ruleActive:()=>false,rewardCall:(r,method)=>method==='GetRewardMoneyAmount'?getRewardMoneyAmount(r):fail('UNSUPPORTED_PROJECT_ORDER_REWARD'),objectiveCall:(o,method)=>method==='OnFail'?failOrderObjective(o):fail('UNSUPPORTED_PROJECT_ORDER_OBJECTIVE')};
export function createIslandOrders(){return{schemaVersion:1,revision:0,entry:null};}
/** Existing island catalog projected into the source board. There is one real
 * project order, so never invent a second choice or copy the original catalog. */
export function islandOrderBoard(input=createIslandOrders(),date){
 input=expireIslandOrders(input,date);const e=input.entry;
 const due=setSpecialOrderDuration(createSpecialOrderState(),ISLAND_ORDER.Duration,date).dueDate;
 const prospective={attempt:(e?.attempt??0)+1,startedOn:totalDays(date),dueDate:due,counts:limits.map(()=>0),status:0,claimed:false};
 const order={...sourceState(prospective),participants:{}},locked=Boolean(e&&e.status!==2&&!(e.claimed&&totalDays(date)>=e.dueDate));
 const team={availableSpecialOrders:[order],acceptedSpecialOrderTypes:locked?['']:[],specialOrders:locked?[sourceState(e)]:[],completedSpecialOrders:e?.claimed?[ISLAND_ORDER_ID]:[]};
 const providers={date,loadString:key=>key==='Strings\\UI:AcceptQuest'?'接下共同筹备':fail('UNSUPPORTED_PROJECT_BOARD_TEXT'),measureText:text=>({x:text.length*16,y:24}),playerName:'本机玩家'};
 const board=createSpecialOrdersBoard({boardType:'',team,viewport:{width:1352,height:792}},providers);
 return{...board,providers};
}
function acceptBoardOrder(input,date){
 const board=islandOrderBoard(input,date),accepted=dispatchSpecialOrdersBoard(board.state,{type:'accept',side:'left'},{...board.providers,team:board.team});
 const orders=accepted.intents.filter(i=>i.type==='addSpecialOrder');
 if(orders.length!==1||orders[0].questKey!==ISLAND_ORDER_ID||orders[0].generationSeed!==0||!accepted.team.acceptedSpecialOrderTypes.includes(''))fail('ORDER_ALREADY_ACCEPTED');
 return accepted;
}
export function validateIslandOrders(ledger){
 if(!exact(ledger,['schemaVersion','revision','entry'])||ledger.schemaVersion!==1||!Number.isSafeInteger(ledger.revision)||ledger.revision<0)fail('INVALID_ISLAND_ORDERS');
 const e=ledger.entry;if(e===null)return ledger;
 if(!exact(e,['attempt','startedOn','dueDate','counts','status','claimed'])||!Number.isSafeInteger(e.attempt)||e.attempt<1||!Number.isSafeInteger(e.startedOn)||e.startedOn<0||!Number.isSafeInteger(e.dueDate)||e.dueDate<=e.startedOn||e.dueDate-e.startedOn>7||!Array.isArray(e.counts)||e.counts.length!==limits.length||e.counts.some((n,i)=>!Number.isInteger(n)||n<0||n>limits[i])||![0,1,2].includes(e.status)||typeof e.claimed!=='boolean'||e.claimed&&e.status!==1||e.status===1&&!e.counts.every((n,i)=>n===limits[i])||e.status===0&&e.counts.every((n,i)=>n===limits[i]))fail('INVALID_ISLAND_ORDERS');return ledger;
}
function bumped(s){if(s.revision===Number.MAX_SAFE_INTEGER)fail('ORDER_REVISION_LIMIT');s.revision++;return validateIslandOrders(s);}
function sourceState(e){
 const objectives=ISLAND_ORDER.Objectives.map((data,i)=>{let s=createOrderObjective({kind:data.Type==='Fish'?'fish':'collect',id:'objective-'+i,maxCount:limits[i],currentCount:e.counts[i],description:data.Text});s=loadOrderObjective(s,data.Data,{parseOrderText:x=>x}).state;s=registerOrderObjective(s,ISLAND_ORDER_ID).state;return s;});
 return createSpecialOrderState({questKey:ISLAND_ORDER_ID,questName:ISLAND_ORDER.Name,questDescription:ISLAND_ORDER.Text,requester:ISLAND_ORDER.Requester,_orderData:ISLAND_ORDER,objectives,rewards:ISLAND_ORDER.Rewards.map(r=>loadOrderReward(createOrderReward(r.Type),{},r.Data,{parse:x=>x})),dueDate:e.dueDate,questDuration:ISLAND_ORDER.Duration,questState:e.status,participants:e.claimed?{}:{[localActor]:true}});
}
/** Expiration uses GAME days only. No real-time absence penalty, health impact,
 * item destruction or fee. The optional order can be taken again after expiry. */
export function expireIslandOrders(input,date){validateIslandOrders(input);const e=input.entry;if(!e||e.status!==0||totalDays(date)<e.dueDate)return input;const ended=failSpecialOrder(sourceState(e),context);if(ended.state.questState!==2||ended.intents.some(i=>i.type==='returnDonation'))fail('PROJECT_ORDER_FAILURE_INCOMPLETE');const next=copy(input);next.entry.status=2;return bumped(next);}
export function applyIslandOrderAction(input,action,date,coins){input=expireIslandOrders(input,date);if(!['accept','claim'].includes(action)||!Number.isSafeInteger(coins)||coins<0)fail('INVALID_ORDER_ACTION');const next=copy(input),e=next.entry;
 if(action==='accept'){
  acceptBoardOrder(input,date);const attempt=(e?.attempt??0)+1;if(!Number.isSafeInteger(attempt))fail('ORDER_ATTEMPT_LIMIT');const due=setSpecialOrderDuration(createSpecialOrderState(),ISLAND_ORDER.Duration,date).dueDate;next.entry={attempt,startedOn:totalDays(date),dueDate:due,counts:limits.map(()=>0),status:0,claimed:false};
 }else{
  if(!e||e.claimed)fail('ORDER_REWARD_UNAVAILABLE');const source=sourceState(e);if(!specialOrderHasMoneyReward(source,context).value)fail('ORDER_REWARD_UNAVAILABLE');const amount=getSpecialOrderMoneyReward(source,context).value;if(!Number.isSafeInteger(amount)||amount<1||coins>Number.MAX_SAFE_INTEGER-amount)fail('COIN_LIMIT');const claimed=removeSpecialOrderParticipant(source,context);if(Object.hasOwn(claimed.participants,localActor))fail('ORDER_CLAIM_INCOMPLETE');next.entry.claimed=true;coins+=amount;
 }
 return{ledger:bumped(next),coins};
}
const tags=Object.freeze({carrot:['couplefit_carrot'],driftwood:['couplefit_driftwood'],silverMinnow:['couplefit_silver_minnow']});
export function applyIslandOrderEvents(input,events,date){input=expireIslandOrders(input,date);if(!input.entry||input.entry.status!==0)return input;let order=sourceState(input.entry),changed=false;
 for(const event of events){if(!['harvest','resource','fishing','crafting'].includes(event.activity)||!Number.isSafeInteger(event.quantity)||event.quantity<1||typeof event.itemId!=='string')fail('INVALID_ORDER_EVENT');const id=event.itemId.replace(/^\(O\)/,'');if(!Object.hasOwn(tags,id))continue;const type=event.activity==='fishing'?'fishCaught':event.activity==='resource'||event.activity==='harvest'?'itemCollected':null;if(!type)continue;
  order.objectives=order.objectives.map(o=>{if(!o._registered)return o;const r=dispatchOrderObjectiveEvent(o,{type,item:{itemId:id,count:event.quantity}},{getContextTags:()=>tags[id]});if(r.state.currentCount!==o.currentCount)changed=true;return r.state;});
  order=checkSpecialOrderCompletion(order,context).state;if(order.questState!==0)break;
 }
 if(!changed)return input;const next=copy(input);next.entry.counts=order.objectives.map(o=>o.currentCount);next.entry.status=order.questState;return bumped(next);
}
export function islandOrderView(input=createIslandOrders(),date){input=expireIslandOrders(input,date);const e=input.entry,canAccept=islandOrderBoard(input,date).state.buttons.left.visible,nextWeek=Boolean(e?.claimed&&canAccept);return{id:ISLAND_ORDER_ID,canAccept,previouslyCompleted:Boolean(e?.claimed),title:ISLAND_ORDER.Name,description:ISLAND_ORDER.Text,status:nextWeek?'available':e?.claimed?'claimed':e?.status===1?'complete':e?.status===2?'expired':e?'active':'available',daysLeft:e&&e.status===0?e.dueDate-totalDays(date):0,reward:60,objectives:ISLAND_ORDER.Objectives.map((o,i)=>({text:o.Text,count:nextWeek?0:e?.counts[i]??0,required:limits[i]}))};}
