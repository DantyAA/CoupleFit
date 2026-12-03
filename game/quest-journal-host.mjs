/** Project-authored, untimed farm errands on the source quest lifecycle.
 * Only real successful store operations emit events. Journal, produce and
 * operating coins commit in ONE farm snapshot. Never touches health scores. */
import {createQuestState,acceptQuest,questComplete,hasMoneyReward,getMoneyReward,onMoneyRewardClaimed} from './ported/quests/quest.mjs';
import {createCraftingQuest,createItemHarvestQuest,checkActivityQuest} from './ported/quests/activity-quests.mjs';

export const FARM_QUESTS=Object.freeze({
 carrot_basket:Object.freeze({title:'给餐桌添一点新鲜',description:'接下委托后，亲手收获 2 个胡萝卜。收获留在背包，可以做饭、留种或分享。',activity:'harvest',itemId:'(O)carrot',amount:2,reward:20}),
 strawberry_basket:Object.freeze({title:'我们的草莓季',description:'接下委托后，收获 3 个草莓。可以把它们交给腌制罐，做成一罐果酱。',activity:'harvest',itemId:'(O)strawberry',amount:3,reward:30}),
 wooden_keepsake:Object.freeze({title:'一件亲手做的纪念品',description:'接下委托后，用手作台制作并收取一件木雕小挂饰。先去采集手记收集 4 份漂流木。',activity:'crafting',itemId:'(O)wooden_charm',amount:1,reward:25})
});
const copy=x=>structuredClone(x),fail=code=>{const e=new Error(code);e.code=code;throw e;};
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
export function createQuestJournal(){return{schemaVersion:1,revision:0,entries:Object.fromEntries(Object.entries(FARM_QUESTS).map(([id,q])=>[id,{accepted:false,completed:false,claimed:false,remaining:q.amount}]))};}
export function validateQuestJournal(j){
 if(!exact(j,['schemaVersion','revision','entries'])||j.schemaVersion!==1||!Number.isSafeInteger(j.revision)||j.revision<0||!exact(j.entries,Object.keys(FARM_QUESTS)))fail('INVALID_QUEST_JOURNAL');
 for(const[id,q]of Object.entries(FARM_QUESTS)){const e=j.entries[id];if(!exact(e,['accepted','completed','claimed','remaining'])||['accepted','completed','claimed'].some(k=>typeof e[k]!=='boolean')||!Number.isInteger(e.remaining)||e.remaining<0||e.remaining>q.amount||e.completed!==(e.remaining===0)||e.claimed&&!e.completed||!e.accepted&&(e.completed||e.claimed||e.remaining!==q.amount))fail('INVALID_QUEST_JOURNAL');}return j;
}
const qualify=id=>id.startsWith('(')?id:'(O)'+id;
function sourceState(id,e){const q=FARM_QUESTS[id],base=createQuestState({id,accepted:e.accepted,completed:e.completed,destroy:e.claimed,moneyReward:e.claimed?0:q.reward,canBeCancelled:false,dailyQuest:false,nextQuests:[]});return q.activity==='harvest'?createItemHarvestQuest(q.itemId,e.remaining,{base,qualifyItemId:qualify}):createCraftingQuest(q.itemId,{base,qualifyItemId:qualify});}
function bumped(j){if(j.revision===Number.MAX_SAFE_INTEGER)fail('QUEST_REVISION_LIMIT');j.revision++;return validateQuestJournal(j);}
export function applyQuestJournalAction(input,{action,id},coins){validateQuestJournal(input);if(!Object.hasOwn(FARM_QUESTS,id)||!['accept','claim'].includes(action)||!Number.isSafeInteger(coins)||coins<0)fail('INVALID_QUEST_COMMAND');const next=copy(input),e=next.entries[id],state=sourceState(id,e);
 if(action==='accept'){if(e.accepted)fail('QUEST_ALREADY_ACCEPTED');const accepted=acceptQuest(state);e.accepted=accepted.accepted===true;}
 else{if(!hasMoneyReward(state)||e.claimed)fail('QUEST_REWARD_UNAVAILABLE');const amount=getMoneyReward(state);if(!Number.isSafeInteger(amount)||amount<1||coins>Number.MAX_SAFE_INTEGER-amount)fail('COIN_LIMIT');const claimed=onMoneyRewardClaimed(state);if(claimed.moneyReward!==0||claimed.destroy!==true)fail('QUEST_CLAIM_INCOMPLETE');coins+=amount;e.claimed=true;}
 return{journal:bumped(next),coins};
}
export function applyQuestJournalEvents(input,events){validateQuestJournal(input);const next=copy(input);let changed=false;
 for(const event of events){if(!['harvest','crafting'].includes(event.activity)||typeof event.itemId!=='string'||!Number.isSafeInteger(event.quantity)||event.quantity<1)fail('INVALID_QUEST_EVENT');for(const[id,q]of Object.entries(FARM_QUESTS)){const e=next.entries[id];if(!e.accepted||e.completed||q.activity!==event.activity)continue;const result=checkActivityQuest(sourceState(id,e),{item:{qualifiedItemId:qualify(event.itemId)},numberHarvested:event.quantity},{baseComplete:s=>questComplete(s).state});const remaining=q.activity==='harvest'?Math.max(0,result.state.number):result.state.completed?0:e.remaining;if(remaining!==e.remaining||result.state.completed!==e.completed){e.remaining=remaining;e.completed=result.state.completed===true;changed=true;}}}
 return changed?bumped(next):input;
}
export function questJournalView(journal=createQuestJournal()){validateQuestJournal(journal);return Object.entries(FARM_QUESTS).map(([id,q])=>({...q,id,...copy(journal.entries[id]),progress:q.amount-journal.entries[id].remaining}));}
