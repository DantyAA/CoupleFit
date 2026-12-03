import {aquacultureSaveRules} from './ported/fishing/aquaculture-save-rules.mjs';
import {fishPondView} from './ported/fishing/pond-rules.mjs';
import {pondProductionView,createPondProduction} from './ported/fishing/pond-production.mjs';
import {FISH_PRODUCE_CATALOG,canAddProduce,fisherySnapshot,pondCapacityFor} from './fish-facility-host.mjs';
import {tileFromId} from './farm-grid.mjs';
export function fishPondSceneViews(buildings,farm,ledger){return buildings.objects.filter(o=>o.kind==='fish_pond').map(object=>{const tile=tileFromId(object.tileId),width=144,height=144*427/768,pond=aquacultureSaveRules.read(fisherySnapshot(ledger),{kind:'pond',pondId:object.id}),water={x:tile.x-width/2+width*.31,y:tile.y-height/2+height*.41,width:width*.30,height:height*.24};const state=ledger.production.find(p=>p.pondId===object.id)??createPondProduction({pondId:object.id});return{pond:fishPondView(pond,{calendar:farm.calendar,capacity:pondCapacityFor(ledger,pond.id)}),water,depth:tile.y+.1,production:pondProductionView({state,pond,catalog:FISH_PRODUCE_CATALOG,inventory:ledger.produce,inventoryRevision:ledger.revision,canAdd:canAddProduce},{calendar:farm.calendar})};});}
export function fishPondApproachPoints(object){const p=tileFromId(object.tileId);return[{x:p.x,y:p.y+70},{x:p.x-98,y:p.y},{x:p.x+98,y:p.y},{x:p.x,y:p.y-70}];}
