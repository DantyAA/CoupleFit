const {test}=require('node:test');
const assert=require('node:assert/strict');
test('live furniture and owned tools share registry without duplicating physical ownership',async()=>{
 const [{createProjectItemRegistry},{createProjectFurnitureItemProvider},{createProjectToolItemProvider},{validateItemInstance},{grassScytheTool}]=await Promise.all([
  import('../game/project-item-registry.mjs'),import('../game/project-furniture-item-provider.mjs'),import('../game/project-tool-item-provider.mjs'),import('../game/item-instance-bank.mjs'),import('../game/weapon-data-host.mjs')]);
 const registry=createProjectItemRegistry({typeDefinitions:[createProjectFurnitureItemProvider(),createProjectToolItemProvider({tools:{hoe:2,wateringCan:1,axe:0,pickaxe:0},sourceTools:{wateringCan:{waterLeft:13,isBottomless:false}}})]});
 assert.equal(registry.createItem('(T)hoe').upgradeLevel,2);assert.equal(registry.createItem('(T)wateringCan').waterLeft,13);
 assert.throws(()=>validateItemInstance(registry.createItem('(T)hoe')),{code:'INSTANCE_OWNERSHIP_TRANSFER_REQUIRED'});
 assert.equal(registry.createItem('(F)chair').maxStack,1);assert.equal(registry.getData('(F)chair').getRenderInfo().renderable,false);
 assert.equal(registry.queryResolvers.ALL_ITEMS('@isRandomSale',{rng:()=>.1}).filter(item=>item.typeId==='(F)').length,13);
 assert.equal(grassScytheTool(false),null);assert.deepEqual(grassScytheTool(true),{kind:'melee',weaponType:0,itemId:'47',isScythe:true});
});
