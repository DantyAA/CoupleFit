import {questJournalView} from './quest-journal-host.mjs';
import './quest-journal-view.css';
import {createJournalNavigation,navigateJournal,journalNavigationView} from './quest-journal-navigation.mjs';
const el=(tag,className,text)=>{const n=document.createElement(tag);if(className)n.className=className;if(text!==undefined)n.textContent=text;return n;};
const messages={DELIVERY_ITEMS_REQUIRED:'背包内的物品不足，交付没有保存。',QUEST_DELIVERY_UNAVAILABLE:'这份委托已变化，请重新打开手记。',QUEST_ALREADY_ACCEPTED:'已经接下这份委托。',QUEST_REWARD_UNAVAILABLE:'报酬已领取，或委托尚未完成。',COIN_LIMIT:'经营币已达上限，报酬仍保留在手记中。',REVISION_CONFLICT:'农场已变化，请重新打开手记。'};
export function mountQuestJournal({farm,onAction}={}){
 const element=el('section','quest-journal'),notice=el('p','quest-journal__notice');notice.setAttribute('role','status');let current=farm,busy=false,navigation=createJournalNavigation(farm);
 const go=event=>{if(busy)return;navigation=navigateJournal(navigation,event);render();};
 function render(){element.replaceChildren();const rows=questJournalView(current.questJournal,{inventory:current.inventory}),nav=journalNavigationView(navigation),finished=rows.filter(q=>q.completed).length,heading=el('div','quest-journal__heading');heading.append(el('span','','晴屿生活 · 长期委托'),el('small','',`${finished} / ${rows.length} 已完成`));element.append(heading,el('p','quest-journal__intro','按自己的节奏生活。这些委托没有时限。普通收集只记进度；标明“交付”的委托会消耗物品，数量与报酬会提前写清。'));
  if(nav.mode==='list'){
   const list=el('div','quest-journal__list');list.setAttribute('aria-label','委托列表');
   nav.ids.forEach((id,index)=>{const q=rows.find(q=>q.id===id),button=el('button','quest-summary');button.type='button';button.dataset.questId=id;button.dataset.questOpen=id;button.append(el('span','quest-summary__title',q.title),el('small','',q.completed?'可领取报酬':q.readyToReport?'待记入手记':q.accepted?'进行中':'可接取'),el('span','quest-summary__arrow','›'));button.onclick=()=>go({type:'select',index});list.append(button);});
   if(!nav.ids.length)list.append(el('p','quest-journal__empty','当前委托已全部领取。你完成的记录仍保存在农场中，可以安心继续自己的生活。'));
   element.append(list);
   if(nav.pageCount>1){const pages=el('nav','quest-journal__pages');for(const[type,label,disabled]of[['previous','上一页',nav.page===0],['next','下一页',nav.page===nav.pageCount-1]]){const b=el('button','quest-entry__action',label);b.type='button';b.disabled=disabled||busy;b.onclick=()=>go({type});pages.append(b);}pages.insertBefore(el('span','',`${nav.page+1} / ${nav.pageCount}`),pages.lastChild);element.append(pages);}
   element.append(notice);return;
  }
  const back=el('button','quest-journal__back','‹ 返回委托列表');back.type='button';back.disabled=busy;back.onclick=()=>go({type:'back'});element.append(back);
  for(const q of rows.filter(q=>q.id===nav.selectedId)){const row=el('article','quest-entry');row.dataset.questId=q.id;const title=el('h3','quest-entry__title',q.title),status=el('span','quest-entry__status',q.claimed?'已领取':q.completed?'已完成':q.readyToReport?'待记录':q.canDeliver?'可以交付':q.accepted?'进行中':'可接取');title.append(status);row.append(title,el('p','quest-entry__description',q.description));const footer=el('div','quest-entry__footer'),progress=el('span','quest-entry__progress',q.activity==='delivery'?(q.completed?`已交付 ${q.amount} / ${q.amount}`:`背包 ${q.availableCount} · 需 ${q.amount}`):`${q.progress} / ${q.amount}`),reward=el('span','quest-entry__reward',`${q.reward} 经营币`);footer.append(progress,reward);
   const action=q.canDeliver?'deliver':q.readyToReport?'report':q.completed?'claim':'accept',label=q.canDeliver?`交付 ${q.amount} 个${q.itemName}`:q.readyToReport?'记入共同手记':q.completed?'领取报酬':'接下委托',button=el('button','quest-entry__action',label);button.type='button';button.disabled=busy||q.claimed||q.accepted&&!q.completed&&!q.readyToReport&&!q.canDeliver;button.dataset.questAction=action;button.setAttribute('aria-label',label+'：'+q.title);button.onclick=async()=>{if(busy||!element.isConnected)return;const revision=current.revision;busy=true;render();try{const next=await onAction({type:'questAction',action,id:q.id},revision,element);if(!element.isConnected)return;current=next;navigation=createJournalNavigation(current,{selectedId:q.id,page:nav.page});notice.textContent=action==='claim'?'报酬已收入农场经营币。':action==='report'?'这次小小进步已记入共同手记，可以领取报酬。':action==='deliver'?'物品已交付并扣除，可以领取报酬。':'委托已记下，从现在开始累计真实活动。';}catch(error){if(element.isConnected)notice.textContent=messages[error.code]??error.message??'操作没有保存，请重新打开手记。';}finally{busy=false;if(element.isConnected)render();}};if(!q.claimed&&(!q.accepted||q.completed||q.readyToReport||q.canDeliver))footer.append(button);row.append(footer);element.append(row);
  }
  element.append(notice);
 }
 render();return Object.freeze({element});
}
