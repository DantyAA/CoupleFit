import {cloneItemInstance,splitItemStack,canStackItemInstances,addItemToStack,maxItemStack} from '../items/item.mjs';
import {validateItemInstance} from '../../item-instance-bank.mjs';
const copy=v=>structuredClone(v),fail=code=>{const e=new Error(code);e.code=code;throw e;};
export const QUEST_CONTAINER_CHANGE_TYPE=Object.freeze({None:0,Place:1,Grab:2});
function slots(value){if(!Array.isArray(value))fail('QUEST_CONTAINER_SLOTS_REQUIRED');return value.map(item=>item===null?null:cloneItemInstance(validateItemInstance(item)));}
export function createQuestContainerMenu({containerSlots,playerSlots,rows=3,heldItem=null,hoverText='',descriptionTitle=null}={}){
 if(!Number.isSafeInteger(rows)||rows<1)fail('QUEST_CONTAINER_ROWS_INVALID');
 return{containerSlots:slots(containerSlots),playerSlots:slots(playerSlots),rows,heldItem:heldItem===null?null:cloneItemInstance(validateItemInstance(heldItem)),hoverText,descriptionTitle,closed:false};
}
/** Source permits a negative capacity callback result; source callers must return nonnegative capacities. */
export function getQuestContainerDonatableAmount(item,{stackCapacityCheck}={}){if(item===null)return 0;validateItemInstance(item);if(stackCapacityCheck==null)return item.count;const capacity=stackCapacityCheck(cloneItemInstance(item));if(!Number.isInteger(capacity))fail('QUEST_CONTAINER_CAPACITY_INVALID');return Math.min(item.count,capacity);}
/** Partial acceptance is required here. Instance-bank add is intentionally all-or-nothing and is not used. */
function addPartial(destination,item,ctx){const out=slots(destination);let remaining=cloneItemInstance(item);for(let i=0;i<out.length&&remaining;i++){if(out[i]!==null&&canStackItemInstances(out[i],remaining,ctx)){const result=addItemToStack(out[i],remaining,ctx);out[i]=result.stack;remaining=result.remaining;}}
 for(let i=0;i<out.length&&remaining;i++)if(out[i]===null){const take=Math.min(remaining.count,maxItemStack(remaining,ctx)),split=splitItemStack(remaining,take);out[i]=split.taken;remaining=split.remaining;}
 return{slots:out,remaining};}
export function applyQuestContainerAction(state,{type,slot,amount},p={}){
 const s=copy(state);if(s.closed)fail('QUEST_CONTAINER_CLOSED');
 if(!['place','grab'].includes(type)||!Number.isInteger(slot)||slot<0||!Number.isSafeInteger(amount)||amount<0)fail('QUEST_CONTAINER_ACTION_INVALID');
 const source=type==='place'?slots(s.playerSlots):slots(s.containerSlots),destination=type==='place'?slots(s.containerSlots):slots(s.playerSlots);
 if(slot>=source.length)fail('QUEST_CONTAINER_SLOT_INVALID');const item=source[slot];if(item===null)return{state:s,moved:0,intents:[],changeType:QUEST_CONTAINER_CHANGE_TYPE.None};
 const count=type==='place'?Math.min(amount,getQuestContainerDonatableAmount(item,p)):Math.min(amount,item.count);
 // Source negative values would create invalid stacks. Target refuses the malformed callback without a write.
 if(count<0)fail('QUEST_CONTAINER_CAPACITY_INVALID');if(count===0)return{state:s,moved:0,intents:[],changeType:QUEST_CONTAINER_CHANGE_TYPE.None};
 const split=splitItemStack(item,count),result=addPartial(destination,split.taken,p),leftover=result.remaining?.count??0;
 source[slot]=item.count-count+leftover>0?{...cloneItemInstance(item),count:item.count-count+leftover}:null;
 if(type==='place'){s.playerSlots=source;s.containerSlots=result.slots;}else{s.containerSlots=source;s.playerSlots=result.slots;}
 const moved=count-leftover,intents=[];if(moved>0)intents.push({type:'playSound',cue:type==='place'?'Ship':'coin'});
 // Source invokes callback after an attempted positive transfer, even when inventory fully rejects it.
 intents.push({type:'onItemChanged',changeType:QUEST_CONTAINER_CHANGE_TYPE[type==='place'?'Place':'Grab'],moved});
 return{state:s,moved,intents,changeType:QUEST_CONTAINER_CHANGE_TYPE[type==='place'?'Place':'Grab']};
}
/** Map actual hit-test result to source left/right behavior; no invented fixed HUD buttons. */
export function receiveQuestContainerClick(state,{button='left',area,slot,confirm=false},p={}){
 if(!['left','right'].includes(button))fail('QUEST_CONTAINER_BUTTON_INVALID');
 if(confirm&&button==='left')return cleanupQuestContainerBeforeExit(state,p);
 if(!['player','container'].includes(area))return{state:copy(state),moved:0,intents:[],changeType:QUEST_CONTAINER_CHANGE_TYPE.None};
 const list=area==='player'?state.playerSlots:state.containerSlots,item=list[slot];if(item===undefined)fail('QUEST_CONTAINER_SLOT_INVALID');
 return applyQuestContainerAction(state,{type:area==='player'?'place':'grab',slot,amount:button==='right'?1:item?.count??0},p);
}
export function cleanupQuestContainerBeforeExit(state,{readyToClose=()=>true}={}){
 if(state.closed)return{state:copy(state),moved:0,intents:[]};if(!readyToClose(copy(state)))return{state:copy(state),moved:0,intents:[]};
 return{state:{...copy(state),closed:true},moved:0,intents:[{type:'onConfirm'},{type:'baseCleanupBeforeExit'}]};
}
export function hoverQuestContainer(state,{area,slot},p={}){const s=copy(state),list=area==='container'?s.containerSlots:area==='player'?s.playerSlots:null,item=list?.[slot]??null;return{state:s,item:item===null?null:cloneItemInstance(item),intents:[{type:'baseHover',area,slot},{type:'containerHover',area,slot,heldItem:s.heldItem}],highlighted:item!==null&&(area==='container'||p.highlightItem==null||Boolean(p.highlightItem(cloneItemInstance(item))))};}
/** Render-independent view model. No original sprite sheet/dialogue-box artwork or fake texture. */
export function questContainerView(state,p={}){
 const capacity=state.containerSlots.length,columns=Math.trunc(capacity/state.rows),container=state.containerSlots.map((item,index)=>({index,item:item===null?null:cloneItemInstance(item),highlighted:true,downNeighborId:index>=capacity-columns?index+53910:null}));
 const player=state.playerSlots.map((item,index)=>({index,item:item===null?null:cloneItemInstance(item),id:index+53910,highlighted:item!==null&&(p.highlightItem==null||Boolean(p.highlightItem(cloneItemInstance(item)))),upNeighborId:index<12?capacity-columns:null,donatableAmount:item===null?0:getQuestContainerDonatableAmount(item,p)}));
 return{container,player,rows:state.rows,columns,sourceContainerWidth:64*columns,backdropOpacity:.5,showUpperPortion:false,showDescriptionArea:false,hoverText:state.hoverText,heldItem:state.heldItem===null?null:cloneItemInstance(state.heldItem),descriptionTitle:typeof state.descriptionTitle==='string'&&state.descriptionTitle.length>1?state.descriptionTitle:null,titleOffset:32+(state.heldItem!==null?16:-21),dropButtonId:-500,initialSnappedComponentId:53910,closed:state.closed,rendering:'host-themed-view-model'};
}

export const tryQuestContainerPlace=(state,slot,amount,p={})=>applyQuestContainerAction(state,{type:'place',slot,amount},p);
export const tryQuestContainerGrab=(state,slot,amount,p={})=>applyQuestContainerAction(state,{type:'grab',slot,amount},p);
