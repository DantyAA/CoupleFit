/** Actual persisted staging basket for the project pantry errand.
 * Inventory, basket and quest progress are returned as ONE farm transaction.
 * Count inventory owns ordinary quality-zero carrots; it never aliases the
 * instance bank or claims metadata items were transferred from that bank. */
import {createQuestContainerMenu,applyQuestContainerAction} from './ported/quests/quest-container-menu.mjs';
import {createDonateObjective,loadTransferOrderObjective,registerTransferOrderObjective,updateOrderDonationCounts,confirmDonateObjective,getDonateObjectiveAcceptCount} from './ported/quests/order-transfer-objectives.mjs';
import {createQuestJournal,upgradeQuestJournal,applyQuestJournalDelivery,FARM_QUESTS} from './quest-journal-host.mjs';
const copy=x=>structuredClone(x),fail=code=>{const e=new Error(code);e.code=code;throw e;};
const id='pantry_delivery',required=FARM_QUESTS[id].amount;
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const carrot=count=>({itemId:'carrot',qualifiedItemId:'(O)carrot',typeId:'(O)',runtimeType:'Object',objectType:true,count,quality:0,maxStack:999});
const validCarrot=item=>{const expected=carrot(item?.count);return exact(item,Object.keys(expected))&&Object.entries(expected).every(([k,v])=>item[k]===v)&&Number.isInteger(item.count)&&item.count>=1&&item.count<=required;};
const tags={getContextTags:item=>item.qualifiedItemId==='(O)carrot'?['couplefit_carrot']:[]};
export function createQuestDeliveryBasket(){return{schemaVersion:1,revision:0,questId:id,slots:Array(9).fill(null)};}
export function questBasketCount(basket){return basket.slots.reduce((n,item)=>n+(item?.count??0),0);}
export function validateQuestDeliveryBasket(basket,journal){
 if(!exact(basket,['schemaVersion','revision','questId','slots'])||basket.schemaVersion!==1||!Number.isSafeInteger(basket.revision)||basket.revision<0||basket.questId!==id||!Array.isArray(basket.slots)||basket.slots.length!==9||basket.slots.some(item=>item!==null&&!validCarrot(item))||questBasketCount(basket)>required)fail('INVALID_QUEST_BASKET');
 if(questBasketCount(basket)>0){const entry=upgradeQuestJournal(journal??createQuestJournal()).entries[id];if(!entry.accepted||entry.completed||entry.claimed)fail('QUEST_BASKET_JOURNAL_MISMATCH');}return basket;
}
function objective(basket){let o=createDonateObjective({id:'pantry-provisions',maxCount:required});o=loadTransferOrderObjective(o,{AcceptedContextTags:'couplefit_carrot',DropBox:'couplefit-pantry-basket',DropBoxGameLocation:'CoupleFitFarm'},{parseOrderText:x=>x}).state;o=registerTransferOrderObjective(o,id,tags).state;return updateOrderDonationCounts([o],basket.slots,tags).objectives[0];}
function bumped(basket,journal){if(basket.revision===Number.MAX_SAFE_INTEGER)fail('QUEST_BASKET_REVISION_LIMIT');basket.revision++;return validateQuestDeliveryBasket(basket,journal);}
export function applyQuestBasketAction(input,journal,inventory,command){
 const basket=copy(validateQuestDeliveryBasket(input,journal)),j=upgradeQuestJournal(journal??createQuestJournal()),entry=j.entries[id];if(command.type!=='questBasketAction'||command.id!==id||!entry.accepted||entry.completed)fail('QUEST_BASKET_UNAVAILABLE');
 if(!Number.isSafeInteger(inventory?.carrot)||inventory.carrot<0)fail('INVALID_BASKET_INVENTORY');let nextInventory={...inventory},nextJournal=j;
 if(command.action==='confirm'){
  if(!exact(command,['type','action','id'])||questBasketCount(basket)!==required)fail('QUEST_BASKET_INCOMPLETE');
  const confirmed=confirmDonateObjective(objective(basket),tags);if(!confirmed.state.confirmed||!confirmed.state._complete)fail('QUEST_BASKET_CONFIRMATION_REQUIRED');
  // Only already removed basket contents are consumed. Never debit the backpack
  // again or replace its aggregate by the small virtual settlement stack.
  const result=applyQuestJournalDelivery(j,id,{carrot:questBasketCount(basket)});if(result.inventory.carrot!==0)fail('QUEST_BASKET_SETTLEMENT_INCOMPLETE');nextJournal=result.journal;basket.slots.fill(null);
 }else{
  if(!exact(command,command.action==='deposit'?['type','action','id','amount']:['type','action','id','slot','amount'])||!['deposit','withdraw'].includes(command.action)||!Number.isSafeInteger(command.amount)||command.amount<1||command.amount>999)fail('INVALID_QUEST_BASKET_COMMAND');
  if(command.action==='deposit'&&inventory.carrot<1)fail('DELIVERY_ITEMS_REQUIRED');
  if(command.action==='withdraw'&&(!Number.isInteger(command.slot)||command.slot<0||command.slot>=basket.slots.length||basket.slots[command.slot]===null))fail('QUEST_BASKET_SLOT_REQUIRED');
  const menu=createQuestContainerMenu({containerSlots:basket.slots,playerSlots:command.action==='deposit'?[carrot(Math.min(999,inventory.carrot))]:[null]});
  const o=objective(basket),moved=applyQuestContainerAction(menu,{type:command.action==='deposit'?'place':'grab',slot:command.action==='deposit'?0:command.slot,amount:command.amount},{...tags,stackCapacityCheck:item=>getDonateObjectiveAcceptCount(o,item,item.count,tags)});
  if(moved.moved<1)fail('QUEST_BASKET_NO_CHANGE');const count=inventory.carrot+(command.action==='deposit'?-moved.moved:moved.moved);if(!Number.isSafeInteger(count)||count<0)fail('BASKET_INVENTORY_LIMIT');nextInventory.carrot=count;basket.slots=moved.state.containerSlots;
 }
 return{basket:bumped(basket,nextJournal),journal:nextJournal,inventory:nextInventory};
}
export function questDeliveryBasketView(input=createQuestDeliveryBasket(),journal=createQuestJournal(),inventory={}){validateQuestDeliveryBasket(input,journal);const e=upgradeQuestJournal(journal).entries[id];return{id,required,count:questBasketCount(input),available:inventory.carrot??0,completed:e.completed,canConfirm:e.accepted&&!e.completed&&questBasketCount(input)===required,slots:input.slots.map((item,slot)=>({slot,count:item?.count??0}))};}
