import {questDeliveryBasketView} from './quest-delivery-basket-host.mjs';
const carrotImage=new URL('../assets/2d/inventory-carrot.webp',import.meta.url).href;
const el=(tag,cls,text)=>{const n=document.createElement(tag);n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const errors={DELIVERY_ITEMS_REQUIRED:'背包里没有可放入的胡萝卜。',QUEST_BASKET_INCOMPLETE:'先放齐 3 个胡萝卜，再确认交付。',QUEST_BASKET_NO_CHANGE:'补给篮已满，物品没有移动。',QUEST_BASKET_UNAVAILABLE:'委托状态已变化，请返回手记。',REVISION_CONFLICT:'农场已变化，请重新打开手记。',STORAGE_WRITE:'保存失败，物品与补给篮均未改变。'};
const icon=()=>{const img=el('img','quest-basket__icon');img.src=carrotImage;img.alt='';return img;};
export function mountQuestDeliveryBasket({farm,onAction}={}){const element=el('section','quest-basket'),notice=el('p','quest-journal__notice');notice.setAttribute('role','status');let current=farm,busy=false;
 async function act(command){if(busy||!element.isConnected)return;const revision=current.revision;busy=true;render();try{const next=await onAction({type:'questBasketAction',id:'pantry_delivery',...command},revision,element);if(!element.isConnected)return;current=next;notice.textContent=command.action==='confirm'?'补给已正式交付。返回委托详情即可领取报酬。':command.action==='withdraw'?'物品已取回背包。':'物品已保存到补给篮，确认前可以随时取回。';}catch(e){if(element.isConnected)notice.textContent=errors[e.code]??e.message??'操作没有保存。';}finally{busy=false;if(element.isConnected)render();}}
 function render(){const q=questDeliveryBasketView(current.questDeliveryBasket,current.questJournal,current.inventory);element.replaceChildren();element.append(el('h3','quest-entry__title','小岛的一篮新鲜蔬菜'),el('p','quest-entry__description',q.completed?'这份补给已经交付，篮子已清空。返回详情领取一次报酬。':'先把胡萝卜放入补给篮。不合适就点篮中的物品取回；确认后才消耗这 3 个胡萝卜。'));
  const backpack=el('div','quest-basket__backpack');backpack.append(icon(),el('span','',`背包里的胡萝卜`),el('strong','',String(q.available)));element.append(backpack);
  const heading=el('div','quest-basket__heading');heading.append(el('span','','补给篮'),el('span','',`${q.count} / ${q.required}`));element.append(heading);
  const grid=el('div','quest-basket__grid');grid.setAttribute('aria-label','补给篮物品');for(const slot of q.slots){const button=el('button','quest-basket__slot');button.type='button';button.dataset.basketSlot=String(slot.slot);button.disabled=busy||!slot.count||q.completed;if(slot.count){button.append(icon(),el('span','quest-basket__quantity',String(slot.count)));button.setAttribute('aria-label',`取回 1 个胡萝卜，当前 ${slot.count} 个`);button.onclick=()=>act({action:'withdraw',slot:slot.slot,amount:1});button.oncontextmenu=e=>{e.preventDefault();act({action:'withdraw',slot:slot.slot,amount:slot.count});};}else button.setAttribute('aria-label','空格');grid.append(button);}element.append(grid);
  if(!q.completed){const actions=el('div','quest-basket__actions'),remaining=q.required-q.count;for(const[amount,label]of[[1,'放入 1 个'],[Math.min(q.available,remaining),'放到所需数量']]){const b=el('button','quest-entry__action',label);b.type='button';b.disabled=busy||q.available<1||remaining<1;b.dataset.basketDeposit=String(amount);b.onclick=()=>act({action:'deposit',amount});actions.append(b);}element.append(actions,el('p','quest-journal__intro','关闭或切换页面会保留篮中物品。点击物品取回 1 个；右键可取回整叠。'));
   const confirm=el('button','quest-entry__action quest-basket__confirm',`确认交付 ${q.required} 个胡萝卜`);confirm.type='button';confirm.dataset.basketConfirm='true';confirm.disabled=busy||!q.canConfirm;confirm.onclick=()=>act({action:'confirm'});element.append(confirm);
  }
  element.append(notice);
 }
 render();return{element};
}
