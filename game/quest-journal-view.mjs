import {questJournalView} from './quest-journal-host.mjs';
import './quest-journal-view.css';
const el=(tag,className,text)=>{const n=document.createElement(tag);if(className)n.className=className;if(text!==undefined)n.textContent=text;return n;};
const messages={QUEST_ALREADY_ACCEPTED:'已经接下这份委托。',QUEST_REWARD_UNAVAILABLE:'报酬已领取，或委托尚未完成。',COIN_LIMIT:'经营币已达上限，报酬仍保留在手记中。',REVISION_CONFLICT:'农场已变化，请重新打开手记。'};
export function mountQuestJournal({farm,onAction}={}){
 const element=el('section','quest-journal'),notice=el('p','quest-journal__notice');notice.setAttribute('role','status');let current=farm,busy=false;
 function render(){element.replaceChildren();const rows=questJournalView(current.questJournal),finished=rows.filter(q=>q.completed).length,heading=el('div','quest-journal__heading');heading.append(el('span','','晴屿生活 · 长期委托'),el('small','',`${finished} / ${rows.length} 已完成`));element.append(heading,el('p','quest-journal__intro','按自己的节奏生活。这些委托没有时限，作物和作品都留在你的背包；报酬可用于种子和农场经营。'));
  for(const q of rows){const row=el('article','quest-entry');row.dataset.questId=q.id;const title=el('h3','quest-entry__title',q.title),status=el('span','quest-entry__status',q.claimed?'已领取':q.completed?'已完成':q.accepted?'进行中':'可接取');title.append(status);row.append(title,el('p','quest-entry__description',q.description));const footer=el('div','quest-entry__footer'),progress=el('span','quest-entry__progress',`${q.progress} / ${q.amount}`),reward=el('span','quest-entry__reward',`${q.reward} 经营币`);footer.append(progress,reward);
   const button=el('button','quest-entry__action',q.claimed?'已领取':q.completed?'领取报酬':q.accepted?'继续生活':'接下委托');button.type='button';button.disabled=busy||q.claimed||q.accepted&&!q.completed;button.dataset.questAction=q.completed?'claim':'accept';button.setAttribute('aria-label',(q.completed?'领取报酬：':'接下委托：')+q.title);button.onclick=async()=>{if(busy||!element.isConnected)return;const revision=current.revision;busy=true;render();try{const next=await onAction({type:'questAction',action:q.completed?'claim':'accept',id:q.id},revision,element);if(!element.isConnected)return;current=next;notice.textContent=q.completed?'报酬已收入农场经营币。':'委托已记下，从现在开始累计真实收获和制作。';}catch(error){if(element.isConnected)notice.textContent=messages[error.code]??error.message??'操作没有保存，请重新打开手记。';}finally{busy=false;if(element.isConnected)render();}};if(!q.claimed&&(!q.accepted||q.completed))footer.append(button);row.append(footer);element.append(row);
  }
  element.append(notice);
 }
 render();return Object.freeze({element});
}
