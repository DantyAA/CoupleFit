import {createCalendarStore} from '../../calendar.mjs';
import {FISH} from '../../fishing-store.mjs';
import {applyFishPondCommand,createFishPond,fishPondView} from './pond-rules.mjs';
import {createFishPondPanel} from './pond-view.mjs';

const SEASON_NAMES = {spring:'春季',summer:'夏季',autumn:'秋季',winter:'冬季'};

// The adapter is private to this tab and disappears on reload.
const scratch = new Map();
const calendarStore = createCalendarStore({storage:{
  getItem: key => scratch.get(key) ?? null,
  setItem: (key,value) => scratch.set(key,value)
}});
let calendar = calendarStore.load();
let state = {
  pond: createFishPond({id:'preview-pond'}),
  inventory: Object.fromEntries(Object.keys(FISH).map(id => [id,0]))
};
state.inventory.silverMinnow = 3;
state.inventory.goldenCarp = 2;

const previewDate = document.querySelector('#pond-date');
const panel = createFishPondPanel({onAction: ({pondId,expectedRevision,command}) => {
  if (pondId !== state.pond.id) throw Error('没有找到这座鱼塘。');
  state = applyFishPondCommand(state,command,{calendar,expectedRevision});
  return currentView();
}});
document.querySelector('#pond-host').append(panel.element);

function currentView() {
  return {pond:fishPondView(state.pond,{calendar}), inventory:state.inventory};
}

function render() {
  previewDate.textContent = `第 ${calendar.year} 年 · ${SEASON_NAMES[calendar.season]}第 ${calendar.day} 天`;
  panel.render(currentView());
}

document.querySelector('#pond-next-day').addEventListener('click',() => {
  calendar = calendarStore.advanceDay({expectedRevision:calendar.revision});
  render();
});

render();
