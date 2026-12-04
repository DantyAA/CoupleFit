const test=require('node:test'),assert=require('node:assert/strict');
test('pet observes only committed blooming lawn flowers without consuming plants or inventory',async()=>{
 const {getPetFlowerInterests}=await import('../game/pet-flower-interests.mjs');
 const {createGarden,applyGardenCommand}=await import('../game/garden-rules.mjs');
 const {COTTAGE_LAYOUT}=await import('../game/cottage-layout.mjs');
 const calendar={year:1,season:'spring',day:1};let garden=createGarden(calendar);garden.inventory.gazaniaSeed=1;
 const buildings={objects:[],trees:[],originalTrees:{version:1,removed:[]},removedOriginalTiles:[]};
 const planted=applyGardenCommand(garden,{type:'plant',kind:'gazania',tileId:'tile-58-31'},{calendar,playerPosition:{x:2808,y:1512},buildings,occupiedPlots:[],roadTiles:[],cottageLayout:COTTAGE_LAYOUT});assert.equal(planted.ok,true);garden=planted.next;
 const snapshot={...buildings,garden},raw=JSON.stringify(snapshot);
 assert.deepEqual(getPetFlowerInterests({buildings:snapshot,calendar}),[]);
 assert.deepEqual(getPetFlowerInterests({buildings:snapshot,calendar:{year:2,season:'spring',day:1}}),[{id:'garden:flower-1',kind:'flower',x:2808,y:1512}]);
 assert.equal(JSON.stringify(snapshot),raw);assert.deepEqual(getPetFlowerInterests({buildings:{garden:{bad:true}},calendar}),[]);
});
