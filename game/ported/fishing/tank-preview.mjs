import {FISH} from '../../fishing-store.mjs';
import {applyFishTankCommand,createFishTank,fishTankView} from './fish-tank-rules.mjs';
import {createFishTankPanel} from './tank-view.mjs';

let snapshot = {
  tank: createFishTank({homeId:'preview-home',furnitureId:'preview-aquarium'}),
  inventory: Object.fromEntries(Object.keys(FISH).map(id => [id,1])),
  inventoryRevision: 0
};

function readView() {
  const {tank,inventory,inventoryRevision} = snapshot;
  return {tank:fishTankView(tank),inventory,inventoryRevision};
}

const panel = createFishTankPanel({onAction: ({command,...conditions}) => {
  const result = applyFishTankCommand(snapshot,command,conditions);
  snapshot = {...result,inventoryRevision:snapshot.inventoryRevision + 1};
  return readView();
}});
document.querySelector('#tank-host').append(panel.element);
panel.render(readView());
