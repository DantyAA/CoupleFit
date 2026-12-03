/** Project-authored, untimed farm errands on the source quest lifecycle.
 * Only real successful store operations emit events. Journal, produce and
 * operating coins commit in ONE farm snapshot. Never touches health scores. */
import {createQuestState,acceptQuest,questComplete,hasMoneyReward,getMoneyReward,onMoneyRewardClaimed} from './ported/quests/quest.mjs';
import {createResourceCollectionQuest,checkResourceCollectionQuest} from './ported/quests/resource-collection-quest.mjs';
import {createFishingQuest,checkFishingQuest} from './ported/quests/fishing-quest.mjs';
import {createItemDeliveryQuest,planItemDeliveryStack} from './ported/quests/item-delivery-quest.mjs';
import {createCraftingQuest,createItemHarvestQuest,checkActivityQuest} from './ported/quests/activity-quests.mjs';

export const FARM_QUESTS=Object.freeze({
 carrot_basket:Object.freeze({title:'给餐桌添一点新鲜',description:'接下委托后，亲手收获 2 个胡萝卜。收获留在背包，可以做饭、留种或分享。',activity:'harvest',itemId:'(O)carrot',amount:2,reward:20}),
 strawberry_basket:Object.freeze({title:'我们的草莓季',description:'接下委托后，收获 3 个草莓。可以把它们交给腌制罐，做成一罐果酱。',activity:'harvest',itemId:'(O)strawberry',amount:3,reward:30}),
 wood_for_home:Object.freeze({title:'为小屋备一点木料',description:'接下委托后，采集 4 份枯木，再记入共同手记。木料留在背包，可用于手作、扩建或照护设施。',activity:'resource',itemId:'(O)driftwood',amount:4,reward:18,completion:'shared-journal'}),
 waterside_memory:Object.freeze({title:'水边的小小发现',description:'接下委托后，亲手钓获 2 条银光小鱼，再记入共同手记。放养后取回不算钓获，鱼仍留在鱼篓中。',activity:'fishing',itemId:'(O)silverMinnow',amount:2,reward:25,completion:'shared-journal'}),
 pantry_delivery:Object.freeze({title:'小岛的一篮新鲜蔬菜',description:'交付 3 个胡萝卜完成共同补给委托。交付会消耗这 3 个物品，完成后可领取 45 经营币；这不是健康打卡。',activity:'delivery',itemId:'(O)carrot',itemName:'胡萝卜',amount:3,reward:45,completion:'delivery'}),
 wooden_keepsake:Object.freeze({title:'一件亲手做的纪念品',description:'接下委托后，用手作台制作并收取一件木雕小挂饰。先去采集手记收集 4 份漂流木。',activity:'crafting',itemId:'(O)wooden_charm',amount:1,reward:25})
});
const copy=x=>structuredClone(x),fail=code=>{const e=new Error(code);e.code=code;throw e;};
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const legacyIds=['carrot_basket','strawberry_basket','wooden_keepsake'];
const v2Ids=[...legacyIds,'wood_for_home','waterside_memory'];
const initialEntry=q=>({accepted:false,completed:false,claimed:false,remaining:q.amount});
export function createQuestJournal(){return{schemaVersion:3,revision:0,entries:Object.fromEntries(Object.entries(FARM_QUESTS).map(([id,q])=>[id,initialEntry(q)]))};}
export function validateQuestJournal(j){
 if(!exact(j,['schemaVersion','revision','entries'])||![1,2,3].includes(j.schemaVersion)||!Number.isSafeInteger(j.revision)||j.revision<0||!exact(j.entries,j.schemaVersion===1?legacyIds:j.schemaVersion===2?v2Ids:Object.keys(FARM_QUESTS)))fail('INVALID_QUEST_JOURNAL');
 for(const[id,e]of Object.entries(j.entries)){const q=FARM_QUESTS[id];if(!exact(e,['accepted','completed','claimed','remaining'])||['accepted','completed','claimed'].some(k=>typeof e[k]!=='boolean')||!Number.isInteger(e.remaining)||e.remaining<0||e.remaining>q.amount||e.completed&&e.remaining!==0||q.completion!=='shared-journal'&&e.completed!==(e.remaining===0)||e.claimed&&!e.completed||!e.accepted&&(e.completed||e.claimed||e.remaining!==q.amount))fail('INVALID_QUEST_JOURNAL');}return j;
}
/** Read-only migration preserves all previous task progress and claimed flags. */
export function upgradeQuestJournal(input){validateQuestJournal(input);if(input.schemaVersion===3)return input;const next=createQuestJournal();next.revision=input.revision;for(const id of Object.keys(input.entries))next.entries[id]=copy(input.entries[id]);return validateQuestJournal(next);}
const qualify=id=>id.startsWith('(')?id:'(O)'+id;
const recipientId='couplefit-shared-journal';
// Explicit project receiver substitution, not an invented villager or NPC visit.
const recipientProvider={getCharacterFromName:id=>{if(id!==recipientId)fail('QUEST_RECIPIENT_UNAVAILABLE');return{runtimeType:'ProjectQuestJournal',id:recipientId,displayName:'共同手记'};}};
function sourceState(id,e){
 const q=FARM_QUESTS[id],base=createQuestState({id,accepted:e.accepted,completed:e.completed,destroy:e.claimed,moneyReward:e.claimed?0:q.reward,canBeCancelled:false,dailyQuest:false,nextQuests:[]});
 if(q.activity==='harvest')return createItemHarvestQuest(q.itemId,e.remaining,{base,qualifyItemId:qualify});
 if(q.activity==='crafting')return createCraftingQuest(q.itemId,{base,qualifyItemId:qualify});
 if(q.activity==='delivery')return createItemDeliveryQuest({...base,questType:3,target:recipientId,itemId:q.itemId,number:q.amount,questTitle:q.title,questDescription:q.description},{qualifyItemId:qualify});
 if(q.activity==='resource')return createResourceCollectionQuest({...base,questType:10,ItemId:q.itemId,target:recipientId,number:q.amount,numberCollected:q.amount-e.remaining,reward:q.reward});
 const state=createFishingQuest(q.itemId,q.amount,recipientId,q.title,q.description,null,{base,qualifyItemId:qualify});state.numberFished=q.amount-e.remaining;state.reward=q.reward;return state;
}
function bumped(j){if(j.revision===Number.MAX_SAFE_INTEGER)fail('QUEST_REVISION_LIMIT');j.revision++;return validateQuestJournal(j);}
export function applyQuestJournalAction(input,{action,id},coins){input=upgradeQuestJournal(input);if(!Object.hasOwn(FARM_QUESTS,id)||!['accept','claim','report'].includes(action)||!Number.isSafeInteger(coins)||coins<0)fail('INVALID_QUEST_COMMAND');const next=copy(input),e=next.entries[id],state=sourceState(id,e);
 if(action==='accept'){if(e.accepted)fail('QUEST_ALREADY_ACCEPTED');const accepted=acceptQuest(state);e.accepted=accepted.accepted===true;}
 else if(action==='report'){if(!e.accepted||e.completed||e.remaining!==0||FARM_QUESTS[id].completion!=='shared-journal')fail('QUEST_REPORT_UNAVAILABLE');const result=questComplete(state);e.completed=result.state.completed===true;}
 else{if(!hasMoneyReward(state)||e.claimed)fail('QUEST_REWARD_UNAVAILABLE');const amount=getMoneyReward(state);if(!Number.isSafeInteger(amount)||amount<1||coins>Number.MAX_SAFE_INTEGER-amount)fail('COIN_LIMIT');const claimed=onMoneyRewardClaimed(state);if(claimed.moneyReward!==0||claimed.destroy!==true)fail('QUEST_CLAIM_INCOMPLETE');coins+=amount;e.claimed=true;}
 return{journal:bumped(next),coins};
}
/** Explicit project commission receiver, not the source NPC dialogue gate.
 * Plain count inventory projects one available stack (up to999) without minting
 * a bank item. Only consumed.count is debited, preserving the aggregate remainder. */
export function applyQuestJournalDelivery(input,id,inventory){
 input=upgradeQuestJournal(input);const q=FARM_QUESTS[id],e=input.entries[id];
 if(!q||q.activity!=='delivery'||!e?.accepted||e.completed)fail('QUEST_DELIVERY_UNAVAILABLE');
 const key=q.itemId.slice(3),count=inventory?.[key];if(!Number.isSafeInteger(count)||count<q.amount)fail('DELIVERY_ITEMS_REQUIRED');
 const item={itemId:key,qualifiedItemId:q.itemId,typeId:'(O)',runtimeType:'Object',objectType:true,count:Math.min(999,count),quality:0,maxStack:999};
 const state=sourceState(id,e),plan=planItemDeliveryStack(state,item);if(!plan.matches||plan.consumed?.count!==q.amount)fail('DELIVERY_ITEMS_REQUIRED');
 const completed=questComplete(state);if(completed.state.completed!==true)fail('QUEST_DELIVERY_INCOMPLETE');
 const next=copy(input);next.entries[id].completed=true;next.entries[id].remaining=0;
 return{journal:bumped(next),inventory:{...inventory,[key]:count-plan.consumed.count},delivered:plan.consumed};
}
export function applyQuestJournalEvents(input,events){input=upgradeQuestJournal(input);const next=copy(input);let changed=false;
 for(const event of events){
  if(!['harvest','crafting','resource','fishing'].includes(event.activity)||typeof event.itemId!=='string'||!Number.isSafeInteger(event.quantity)||event.quantity<1)fail('INVALID_QUEST_EVENT');
  for(const[id,q]of Object.entries(FARM_QUESTS)){
   const e=next.entries[id];if(!e.accepted||e.completed||q.activity!==event.activity)continue;
   const state=sourceState(id,e);let remaining,completed;
   if(q.activity==='resource'){const result=checkResourceCollectionQuest(state,{item:{qualifiedItemId:qualify(event.itemId)},amount:event.quantity},recipientProvider);remaining=q.amount-result.state.numberCollected;completed=result.state.completed;}
   else if(q.activity==='fishing'){const result=checkFishingQuest(state,{fishid:qualify(event.itemId),number2:event.quantity},recipientProvider);remaining=q.amount-result.state.numberFished;completed=result.state.completed;}
   else{const result=checkActivityQuest(state,{item:{qualifiedItemId:qualify(event.itemId)},numberHarvested:event.quantity},{baseComplete:s=>questComplete(s).state});remaining=q.activity==='harvest'?Math.max(0,result.state.number):result.state.completed?0:e.remaining;completed=result.state.completed;}
   if(remaining!==e.remaining||completed!==e.completed){e.remaining=remaining;e.completed=completed===true;changed=true;}
  }
 }
 return changed?bumped(next):input;
}
export function questJournalView(journal=createQuestJournal(),{inventory={}}={}){journal=upgradeQuestJournal(journal);return Object.entries(FARM_QUESTS).map(([id,q])=>({...q,id,...copy(journal.entries[id]),availableCount:q.activity==='delivery'?(inventory[q.itemId.slice(3)]??0):null,canDeliver:q.activity==='delivery'&&journal.entries[id].accepted&&!journal.entries[id].completed&&(inventory[q.itemId.slice(3)]??0)>=q.amount,readyToReport:q.completion==='shared-journal'&&journal.entries[id].accepted&&!journal.entries[id].completed&&journal.entries[id].remaining===0,progress:q.amount-journal.entries[id].remaining}));}

/** Read-only IQuest projection for the source log navigation. Rewards remain
 * authoritative in applyQuestJournalAction, never in a view-local wallet.
 * Claimed errands use destroy=true so the active source log omits them. */
export function questJournalMenuQuests(journal,{inventory={}}={}){
 return questJournalView(journal,{inventory}).map(q=>createQuestState({
  id:q.id,accepted:q.accepted,completed:q.completed,destroy:q.claimed,
  canBeCancelled:false,dailyQuest:false,moneyReward:q.claimed?0:q.reward,
  _questTitle:q.title,_questDescription:q.description,
  _currentObjective:q.activity==='delivery'?(q.completed?`已交付 ${q.amount} / ${q.amount}`:`背包 ${q.availableCount} · 需 ${q.amount}`):`${q.progress} / ${q.amount}`,
  _loadedTitle:true,_loadedDescription:true,showNew:!q.accepted
 }));
}
