/** Formal local Workbench transaction adapter. The existing farm write lock owns all authority.
 * No source NetMutex is simulated and no storage I/O or second inventory is created here. */
import {findWorkbenchAdjacentChests} from './ported/objects/workbench.mjs';
import {createChest} from './ported/objects/chest.mjs';
import {createRecipeDefinition} from './ported/crafting/crafting-recipe.mjs';
import * as itemRules from './ported/items/item.mjs';
import {validateItemInstance,validateItemInstanceBank,applyInstanceBankCommand} from './item-instance-bank.mjs';
import {validateStorageChestLedger} from './storage-chest-host.mjs';
import {FARM_CELL,tileFromId} from './farm-grid.mjs';
import {createCraftingPage,craftCraftingPageRecipe} from './ported/crafting/crafting-page.mjs';
const copy=v=>structuredClone(v),integer=v=>Number.isSafeInteger(v)&&v>=0;
export class WorkbenchHostError extends Error{constructor(code){super(code);this.name='WorkbenchHostError';this.code=code;}}
const fail=code=>{throw new WorkbenchHostError(code);};
function tile(id){const p=tileFromId(id);if(!p||p.id!==id)fail('INVALID_WORKBENCH_TILE');return p;}
function validateInputs({ledger,bank}){validateStorageChestLedger(ledger);validateItemInstanceBank(bank);for(const item of bank.slots)if(item!==null&&item.count>itemRules.maxItemStack(item))fail('INVALID_WORKBENCH_BANK_STACK');}
function bench(buildingId,{buildingSnapshot,actorPosition}){if(!buildingSnapshot||!integer(buildingSnapshot.revision)||!Array.isArray(buildingSnapshot.objects)||typeof buildingId!=='string')fail('WORKBENCH_BUILDING_SNAPSHOT_REQUIRED');const candidates=buildingSnapshot.objects.filter(item=>item?.id===buildingId&&item.kind==='workbench');if(candidates.length!==1)fail('WORKBENCH_NOT_FOUND');const object=candidates[0],p=tile(object.tileId);if(!Number.isFinite(actorPosition?.x)||!Number.isFinite(actorPosition?.y))fail('WORKBENCH_ACTOR_POSITION_REQUIRED');if(Math.hypot(actorPosition.x-p.x,actorPosition.y-p.y)>FARM_CELL*2)fail('WORKBENCH_TOO_FAR');return{object,point:p,tile:{x:Math.floor(p.x/FARM_CELL),y:Math.floor(p.y/FARM_CELL)}};}
function nearbySources(ledger,chosen){const chestObjects=new Map(ledger.chests.map(chest=>{const p=tile(chest.tileId),source=createChest({instanceId:chest.id});return[`${Math.floor(p.x/FARM_CELL)},${Math.floor(p.y/FARM_CELL)}`,source];}));const found=findWorkbenchAdjacentChests({tileLocation:chosen.tile},{id:'farm'},{getFridgePosition:()=>null,getFridge:()=>null,getObjectAt:(_location,p)=>chestObjects.get(`${p.x},${p.y}`)??null,isChest:item=>chestObjects.size>0&&typeof item.instanceId==='string'});const ids=[];for(const source of found)if(!ids.includes(source.instanceId))ids.push(source.instanceId);return ids.map(id=>ledger.chests.find(chest=>chest.id===id));}
export function getWorkbenchMaterialView(snapshots,buildingId,context={}){validateInputs(snapshots);const chosen=bench(buildingId,context),nearby=nearbySources(snapshots.ledger,chosen);return{buildingId,buildingRevision:context.buildingSnapshot.revision,ledgerRevision:snapshots.ledger.revision,bankRevision:snapshots.bank.revision,nearbyChestIds:nearby.map(chest=>chest.id),nearbyChests:nearby.map(chest=>({id:chest.id,tileId:chest.tileId,itemStacks:chest.items.filter(Boolean).length})),authorityMode:'local-farm-atomic'};}
function selectedRecipe(id,catalog){if(typeof id!=='string'||!Array.isArray(catalog))fail('WORKBENCH_RECIPE_CATALOG_REQUIRED');const ids=new Set();for(const entry of catalog){if(!entry||typeof entry.id!=='string'||!entry.id||ids.has(entry.id))fail('INVALID_WORKBENCH_RECIPE_CATALOG');ids.add(entry.id);}const entry=catalog.find(entry=>entry.id===id);if(!entry?.recipe)fail('WORKBENCH_RECIPE_NOT_ALLOWED');const r=entry.recipe,recipe=createRecipeDefinition({name:r.name,displayName:r.DisplayName,description:r.description,ingredients:r.recipeList,outputs:r.itemToProduce,numberProducedPerCraft:r.numberProducedPerCraft,bigCraftable:r.bigCraftable,isCookingRecipe:r.isCookingRecipe,timesCrafted:r.timesCrafted});if(recipe.isCookingRecipe)fail('WORKBENCH_CRAFTING_ONLY');if(recipe.itemToProduce.length!==1)fail('WORKBENCH_SINGLE_OUTPUT_REQUIRED');const expected=recipe.bigCraftable?'(BC)':'(O)',output=recipe.itemToProduce[0],match=/^(\([^()]+\))/.exec(output);if(match&&match[1]!==expected)fail('WORKBENCH_OUTPUT_TYPE_MISMATCH');if(match)recipe.itemToProduce=[output.slice(expected.length)];return recipe;}
function registryAdapter(registry){if(!registry||typeof registry.getData!=='function'||typeof registry.createItem!=='function')fail('WORKBENCH_ITEM_REGISTRY_REQUIRED');return{getItemData:id=>{const data=registry.getData(id);return data===null||data===undefined||data.isErrorItem?null:data;},createItem:(id,count)=>registry.createItem(id,count,0)};}
/** command carries only IDs and CAS expectations; recipe definitions/registry come from trusted project code. */
export function applyWorkbenchCraft(snapshots,command,context={}){
 if(context.lockHeld!==true)fail('WORKBENCH_FARM_WRITE_LOCK_REQUIRED');validateInputs(snapshots);
 const fields=['buildingId','recipeId','expectedLedgerRevision','expectedBankRevision','expectedBuildingRevision'];if(!command||typeof command!=='object'||Object.keys(command).some(key=>!fields.includes(key))||fields.some(key=>!Object.hasOwn(command,key)))fail('INVALID_WORKBENCH_CRAFT_COMMAND');
 const {ledger,bank}=snapshots;for(const [expected,actual]of [[command.expectedLedgerRevision,ledger.revision],[command.expectedBankRevision,bank.revision],[command.expectedBuildingRevision,context.buildingSnapshot?.revision]])if(!integer(expected)||expected!==actual)fail('WORKBENCH_REVISION_CONFLICT');
 const chosen=bench(command.buildingId,context),nearby=nearbySources(ledger,chosen),recipe=selectedRecipe(command.recipeId,context.recipeCatalog),registry=registryAdapter(context.registry);
 // Deterministic single-output project recipes need no random choice; original multi-output recipes are rejected above.
 const sourcePage=createCraftingPage({x:0,y:0,width:880,height:680,playerItems:bank.slots,maxItems:bank.capacity,capacity:bank.capacity,rows:bank.capacity%3===0?3:1,recipeDefinitions:[recipe],materialContainers:nearby.map(chest=>chest.items),standaloneMenu:true}).state;
 const crafted=craftCraftingPageRecipe(sourcePage,recipe.name,{playSound:false},{recipeContext:{...registry,rng:()=>0}});
 if(!crafted.crafted||crafted.state.heldItem===null)fail('CRAFTING_INGREDIENTS_INSUFFICIENT');
 const output=crafted.state.heldItem;validateItemInstance(output);
 if(output.count!==recipe.numberProducedPerCraft)fail('WORKBENCH_OUTPUT_COUNT_MISMATCH');
 const plan={backpack:crafted.state.inventory.actualInventory,additional:crafted.state.materialContainers,consumed:crafted.consumed};
 const nextLedger=copy(ledger);let chestChanged=false;
 for(let i=0;i<nearby.length;i++)if(plan.consumed.some(entry=>entry.inventory===i+1)){nextLedger.chests.find(chest=>chest.id===nearby[i].id).items=plan.additional[i];chestChanged=true;}
 if(chestChanged){if(nextLedger.revision===Number.MAX_SAFE_INTEGER)fail('CHEST_REVISION_LIMIT');nextLedger.revision++;}
 const working={...copy(bank),slots:plan.backpack};let ticks;
 const clockTicks=()=>{if(ticks===undefined){if(typeof context.clockTicks!=='function')fail('INSTANCE_CLOCK_REQUIRED');ticks=context.clockTicks();if(typeof ticks!=='string'||!/^\d+$/.test(ticks))fail('INSTANCE_TICKS_REQUIRED');}return ticks;};
 const added=applyInstanceBankCommand(working,{type:'add',item:output},{itemRules,clockTicks});
 const removedBankSlot=bank.slots.some((item,index)=>item!==null&&(plan.backpack[index]===null||plan.backpack[index]===undefined));if(removedBankSlot)added.bank.lastTickSlotChanged=clockTicks();
 validateStorageChestLedger(nextLedger);validateItemInstanceBank(added.bank);
 return{ledger:nextLedger,bank:added.bank,output:itemRules.cloneItemInstance(output),consumed:plan.consumed.map(entry=>({source:entry.inventory===0?'bank':'chest',chestId:entry.inventory===0?null:nearby[entry.inventory-1].id,slot:entry.slot,item:itemRules.cloneItemInstance(entry.item)}))};
}
