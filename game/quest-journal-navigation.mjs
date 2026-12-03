/** DOM host for the source QuestLog pagination/selection lifecycle.
 * Only navigation is consumed here. Source creditMoney plans are intentionally
 * never dispatched; reward ownership stays in the single farm transaction. */
import {createQuestLogMenu,dispatchQuestLogMenu} from './ported/quests/quest-log-menu.mjs';
import {questJournalMenuQuests} from './quest-journal-host.mjs';
export function createJournalNavigation(farm,{selectedId=null,page=0}={}){
 let state=createQuestLogMenu({questLog:questJournalMenuQuests(farm.questJournal,{inventory:farm.inventory}),specialOrders:[],viewport:{width:832,height:640},language:'zh'}).state;
 for(let i=0;i<Math.min(Math.max(0,page),state.pages.length-1);i++)state=dispatchQuestLogMenu(state,{type:'next'}).state;
 if(selectedId){const key=state.regular.find(e=>e.quest.id===selectedId)?.key,p=state.pages.findIndex(keys=>keys.includes(key));if(p>=0){while(state.currentPage<p)state=dispatchQuestLogMenu(state,{type:'next'}).state;while(state.currentPage>p)state=dispatchQuestLogMenu(state,{type:'previous'}).state;state=dispatchQuestLogMenu(state,{type:'select',index:state.pages[p].indexOf(key)}).state;}}
 return state;
}
export function navigateJournal(state,event){if(!['select','back','next','previous'].includes(event.type))throw new Error('JOURNAL_NAVIGATION_ONLY');return dispatchQuestLogMenu(state,event).state;}
export function journalNavigationView(state){const lookup=key=>state.regular.find(e=>e.key===key)?.quest?.id??null;return{mode:state.questPage===-1?'list':'detail',ids:state.pages[state.currentPage].map(lookup).filter(Boolean),selectedId:state.questPage===-1?null:lookup(state.shownKey),page:state.currentPage,pageCount:state.pages.length};}
