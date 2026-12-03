import {islandOrderView,ISLAND_ORDER_ID} from './special-order-host.mjs';
const el=(tag,cls,text)=>{const n=document.createElement(tag);n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const errors={ORDER_ALREADY_ACCEPTED:'已经接下这份订单。',ORDER_REWARD_UNAVAILABLE:'订单尚未完成，或报酬已经领取。',REVISION_CONFLICT:'农场已变化，请重新打开手记。',COIN_LIMIT:'经营币已达上限，报酬仍保留。'};
export function mountIslandOrder({farm,onAction}={}){const element=el('section','island-order'),notice=el('p','quest-journal__notice');notice.setAttribute('role','status');let current=farm,busy=false;
 function render(){const q=islandOrderView(current.islandOrders,current.calendar);element.replaceChildren();element.append(el('div','island-order__eyebrow','小岛筹备 · 自愿参与'),el('h3','quest-entry__title',q.title),el('p','quest-entry__description',q.description));
  const status={available:'本周可接取',active:`剩余 ${q.daysLeft} 个游戏日`,complete:'全部备齐，等待领取报酬',claimed:'筹备完成，报酬已收入农场',expired:'上次筹备已结束，可以重新接取'};element.append(el('p','quest-entry__progress',status[q.status]));
  const list=el('ul','island-order__objectives');for(const o of q.objectives){const row=el('li','');row.append(el('span','',o.text),el('strong','',`${o.count} / ${o.required}`));if(o.count===o.required)row.dataset.complete='true';list.append(row);}element.append(list,el('p','quest-journal__intro','截止到本游戏周末；只有你推进游戏日才会计时。过期不扣物、不罚币，可重新接取。不是现实健康任务，不计减脂评分。'));
  const footer=el('div','quest-entry__footer');footer.append(el('span','quest-entry__reward',`${q.reward} 经营币`));
  if(['available','expired','complete'].includes(q.status)){const action=q.status==='complete'?'claim':'accept',button=el('button','quest-entry__action',action==='claim'?'领取筹备报酬':q.status==='expired'?'重新开始筹备':'接下共同筹备');button.type='button';button.dataset.islandOrderAction=action;button.disabled=busy;button.onclick=async()=>{if(busy||!element.isConnected)return;busy=true;render();try{const next=await onAction({type:'islandOrderAction',action,id:ISLAND_ORDER_ID},current.revision,element);if(!element.isConnected)return;current=next;notice.textContent=action==='claim'?'60 经营币已收入农场。':'筹备已开始，从现在起记录实际收获、采集和鱼获。';}catch(e){if(element.isConnected)notice.textContent=errors[e.code]??e.message??'操作未保存。';}finally{busy=false;if(element.isConnected)render();}};footer.append(button);}element.append(footer,notice);
 }
 render();return{element};
}
