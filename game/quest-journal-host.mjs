/** Project-authored, untimed farm errands on the source quest lifecycle.
 * Only real successful store operations emit events. Journal, produce and
 * operating coins commit in ONE farm snapshot. Never touches health scores. */
import {createQuestState,acceptQuest,questComplete,hasMoneyReward,getMoneyReward,onMoneyRewardClaimed} from './ported/quests/quest.mjs';
import {createResourceCollectionQuest,checkResourceCollectionQuest} from './ported/quests/resource-collection-quest.mjs';
import {createFishingQuest,checkFishingQuest} from './ported/quests/fishing-quest.mjs';
import {createCraftingQuest,createItemHarvestQuest,checkActivityQuest} from './ported/quests/activity-quests.mjs';

export const FARM_QUESTS=Object.freeze({
 carrot_basket:Object.freeze({title:'给餐桌添一点新鲜',description:'接下委托后，亲手收获 2 个胡萝卜。收获留在背包，可以做饭、留种或分享。',activity:'harvest',itemId:'(O)carrot',amount:2,reward:20}),
 strawberry_basket:Object.freeze({title:'我们的草莓季',description:'接下委托后，收获 3 个草莓。可以把它们交给腌制罐，做成一罐果酱。',activity:'harvest',itemId:'(O)strawberry',amount:3,reward:30}),
 wood_for_home:Object.freeze({title:'为小屋备一点木料',description:'接下委托后，采集 4 份枯木，再记入共同手记。木料留在背包，可用于手作、扩建或照护设施。',activity:'resource',itemId:'(O)driftwood',amount:4,reward:18,completion:'shared-journal'}),
 waterside_memory:Object.freeze({title:'水边的小小发现',description:'接下委托后，亲手钓获 2 条银光小鱼，再记入共同手记。放养后取回不算钓获，鱼仍留在鱼篓中。',activity:'fishing',itemId:'(O)silverMinnow',amount:2,reward:25,completion:'shared-journal'}),
 wooden_keepsake:Object.freeze({title:'一件亲手做的纪念品',description:'接下委托后，用手作台制作并收取一件木雕小挂饰。先去采集手记收集 4 份漂流木。',activity:'crafting',itemId:'(O)wooden_charm',amount:1,reward:25})
});
const copy=x=>structuredClone(x),fail=code=>{const e=new Error(code);e.code=code;throw e;};
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const legacyIds=['carrot_basket','strawberry_basket','wooden_keepsake'];
const initialEntry=q=>({accepted:false,completed:false,claimed:false,remaining:q.amount});
export function createQuestJournal(){return{schemaVersion:2,revision:0,entries:Object.fromEntries(Object.entries(FARM_QUESTS).map(([id,q])=>[id,initialEntry(q)]))};}
export function validateQuestJournal(j){
 if(!exact(j,['schemaVersion','revision','entries'])||![1,2].includes(j.schemaVersion)||!Number.isSafeInteger(j.revision)||j.revision<0||!exact(j.entries,j.schemaVersion===1?legacyIds:Object.keys(FARM_QUESTS)))fail('INVALID_QUEST_JOURNAL');
 for(const[id,e]of Object.entries(j.entries)){const q=FARM_QUESTS[id];if(!exact(e,['accepted','completed','claimed','remaining'])||['accepted','completed','claimed'].some(k=>typeof e[k]!=='boolean')||!Number.isInteger(e.remaining)||e.remaining<0||e.remaining>q.amount||e.completed&&e.remaining!==0||q.completion!=='shared-journal'&&e.completed!==(e.remaining===0)||e.claimed&&!e.completed||!e.accepted&&(e.completed||e.claimed||e.remaining!==q.amount))fail('INVALID_QUEST_JOURNAL');}return j;
}
/** Read-only migration preserves all previous task progress and claimed flags. */
export function upgradeQuestJournal(input){validateQuestJournal(input);if(input.schemaVersion===2)return input;const next=createQuestJournal();next.revision=input.revision;for(const id of legacyIds)next.entries[id]=copy(input.entries[id]);return validateQuestJournal(next);}
const qualify=id=>id.startsWith('(')?id:'(O)'+id;
const recipientId='couplefit-shared-journal';
// Explicit project receiver substitution, not an invented villager or NPC visit.
const recipientProvider={getCharacterFromName:id=>{if(id!==recipientId)fail('QUEST_RECIPIENT_UNAVAILABLE');return{runtimeType:'ProjectQuestJournal',id:recipientId,displayName:'共同手记'};}};
function sourceState(id,e){
 const q=FARM_QUESTS[id],base=createQuestState({id,accepted:e.accepted,completed:e.completed,destroy:e.claimed,moneyReward:e.claimed?0:q.reward,canBeCancelled:false,dailyQuest:false,nextQuests:[]});
 if(q.activity==='harvest')return createItemHarvestQuest(q.itemId,e.remaining,{base,qualifyItemId:qualify});
 if(q.activity==='crafting')return createCraftingQuest(q.itemId,{base,qualifyItemId:qualify});
 if(q.activity==='resource')return createResourceCollectionQuest({...base,ItemId:q.itemId,target:recipientId,number:q.amount,numberCollected:q.amount-e.remaining,reward:q.reward});
 const state=createFishingQuest(q.itemId,q.amount,recipientId,q.title,q.description,null,{base,qualifyItemId:qualify});state.numberFished=q.amount-e.remaining;state.reward=q.reward;return state;
}
function bumped(j){if(j.revision===Number.MAX_SAFE_INTEGER)fail('QUEST_REVISION_LIMIT');j.revision++;return validateQuestJournal(j);}
export function applyQuestJournalAction(input,{action,id},coins){input=upgradeQuestJournal(input);if(!Object.hasOwn(FARM_QUESTS,id)||!['accept','claim','report'].includes(action)||!Number.isSafeInteger(coins)||coins<0)fail('INVALID_QUEST_COMMAND');const next=copy(input),e=next.entries[id],state=sourceState(id,e);
 if(action==='accept'){if(e.accepted)fail('QUEST_ALREADY_ACCEPTED');const accepted=acceptQuest(state);e.accepted=accepted.accepted===true;}
 else if(action==='report'){if(!e.accepted||e.completed||e.remaining!==0||FARM_QUESTS[id].completion!=='shared-journal')fail('QUEST_REPORT_UNAVAILABLE');const result=questComplete(state);e.completed=result.state.completed===true;}
 else{if(!hasMoneyReward(state)||e.claimed)fail('QUEST_REWARD_UNAVAILABLE');const amount=getMoneyReward(state);if(!Number.isSafeInteger(amount)||amount<1||coins>Number.MAX_SAFE_INTEGER-amount)fail('COIN_LIMIT');const claimed=onMoneyRewardClaimed(state);if(claimed.moneyReward!==0||claimed.destroy!==true)fail('QUEST_CLAIM_INCOMPLETE');coins+=amount;e.claimed=true;}
 return{journal:bumped(next),coins};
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
export function questJournalView(journal=createQuestJournal()){journal=upgradeQuestJournal(journal);return Object.entries(FARM_QUESTS).map(([id,q])=>({...q,id,...copy(journal.entries[id]),readyToReport:q.completion==='shared-journal'&&journal.entries[id].accepted&&!journal.entries[id].completed&&journal.entries[id].remaining===0,progress:q.amount-journal.entries[id].remaining}));}
