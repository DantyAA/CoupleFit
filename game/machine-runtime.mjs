import {createProjectItemRegistry} from './project-item-registry.mjs';
import {planExistingRecipeCountConsumption} from './crafting-recipe-host.mjs';
import {createFlavoredJelly} from './ported/items/flavored-items.mjs';
import {createProjectItemContextTags} from './project-item-context-tags.mjs';
import {applyInstanceBankCommand,createItemInstanceBank} from './item-instance-bank.mjs';
import * as itemInstanceRules from './ported/items/item.mjs';
/** Pure machine transaction plans. The host saves state + existing input
 * inventory + existing workshop.products together; no new wallet/storage. */
import {normalizeMachineData,MachineOutputTrigger,MachineTimeBlockers} from './ported/data/machines/index.mjs';
import {resolveSpawnItem,applySpawnItemFields} from './ported/items/item-query-resolver.mjs';
import {applyQuantityModifiers} from './ported/data/wild-trees/quantity-modifier.mjs';
import {WORKSHOP_RECIPES,WORKSHOP_PRODUCTS} from './workshop-catalog.mjs';
import {createObjectDataRegistry} from './object-data-host.mjs';
import {createBigCraftableDataRegistry} from './big-craftable-data-host.mjs';
const workshopObjects=createObjectDataRegistry(),workshopCraftables=createBigCraftableDataRegistry();
const workshopTags=createProjectItemContextTags({objects:workshopObjects,craftables:workshopCraftables});
const workshopRegistry=createProjectItemRegistry({objects:workshopObjects,craftables:workshopCraftables});
const workshopCatalogQueries=workshopRegistry.queryResolvers;
const clone=x=>structuredClone(x),record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x),integer=x=>Number.isSafeInteger(x)&&x>=0;
export class MachineRuntimeError extends Error{constructor(code){super(code);this.code=code;this.name='MachineRuntimeError';}}
const fail=code=>{throw new MachineRuntimeError(code);};
function roll(c){if(typeof c.rng!=='function')fail('MACHINE_RANDOM_REQUIRED');const n=c.rng();if(!Number.isFinite(n)||n<0||n>=1)fail('INVALID_MACHINE_RANDOM');return n;}
function condition(q,c,inputItem,targetItem=null){if(q===null||q==='')return true;if(typeof c.checkCondition!=='function')fail('MACHINE_CONDITION_REQUIRED');const r=c.checkCondition(q,{inputItem,targetItem,location:c.location??null,player:c.player??null});if(typeof r!=='boolean')fail('INVALID_MACHINE_CONDITION_RESULT');return r;}
const unqual=id=>typeof id==='string'?id.replace(/^\(O\)/,''):id;
function matching(item,id,tags,c){if(id!==null&&(!item||unqual(item.itemId)!==unqual(id)))return false;if(tags?.length){const actual=typeof c.tagsForItem==='function'?c.tagsForItem(item):item?.tags;if(!Array.isArray(actual)||actual.some(t=>typeof t!=='string'))fail('MACHINE_ITEM_TAGS_REQUIRED');if(!tags.every(t=>t.startsWith('!')?!actual.includes(t.slice(1)):actual.includes(t)))return false;}return true;}
function inputInventory(v){if(!record(v)||!Object.values(v).every(integer))fail('INVALID_MACHINE_INVENTORY');return{...v};}
function validState(s){if(!record(s)||s.schemaVersion!==1||!integer(s.revision)||!(s.job===null||record(s.job)))fail('INVALID_MACHINE_STATE');if(s.job&&(!integer(s.job.remainingDays)||!integer(s.job.remainingMinutes)||typeof s.job.ready!=='boolean'||typeof s.job.ruleId!=='string'||!record(s.job.item)||!integer(s.job.item.count)||s.job.item.count<1))fail('INVALID_MACHINE_JOB');return s;}
export function validateMachineState(state){return validState(state);}
export function createMachineState(){return{schemaVersion:1,revision:0,job:null,lastInput:null};}
export function machineCapabilities(raw){const d=normalizeMachineData(raw);return{hasInput:d.HasInput||(d.OutputRules??[]).some(r=>(r.Triggers??[]).some(t=>(t.Trigger&1)===1)),hasOutput:d.HasOutput||Boolean(d.OutputRules?.length)};}
export function machineTimeBlocked(raw,c){const d=normalizeMachineData(raw);for(const b of d.PreventTimePass??[]){if(b===MachineTimeBlockers.Always)return true;if(b===0||b===1){if(typeof c.isOutdoors!=='boolean')fail('MACHINE_LOCATION_REQUIRED');if(c.isOutdoors===(b===0))return true;}else if(b>=2&&b<=5){if(!['spring','summer','autumn','winter'].includes(c.season))fail('MACHINE_SEASON_REQUIRED');if(c.season===['spring','summer','autumn','winter'][b-2])return true;}else if(b===6||b===7){if(typeof c.raining!=='boolean')fail('MACHINE_WEATHER_REQUIRED');if(c.raining===(b===7))return true;}}return false;}
function chooseRule(d,trigger,input,c){let shortage=null;for(const rule of d.OutputRules??[]){for(const t of rule.Triggers??[]){if((t.Trigger&trigger)!==trigger||!condition(t.Condition,c,input))continue;if((trigger&3)!==0){if(!matching(input,t.RequiredItemId,t.RequiredTags,c))continue;if(t.RequiredCount>(input?.count??0)){if(!shortage||shortage.rule.InvalidCountMessage===null&&rule.InvalidCountMessage!==null)shortage={rule,trigger:t};continue;}}return{rule,trigger:t};}}if(shortage)fail('MACHINE_INPUT_COUNT_REQUIRED');return null;}
function selectOutput(rule,input,c){const valid=[];for(const output of rule.OutputItem??[])if(condition(output.Condition,c,input)){if(rule.UseFirstValidOutput)return output;valid.push(output);}return valid.length?valid[Math.floor(roll(c)*valid.length)]:null;}
function formatId(id,input,c){if(typeof id!=='string')return id;return id.split(/\s+/).map(word=>{switch(word){case'DROP_IN_ID':return input?.qualifiedItemId??input?.itemId??'0';case'DROP_IN_PRESERVE':return input?.preserveId??'0';case'DROP_IN_QUALITY':return input?String(input.quality):'';case'NEARBY_FLOWER_ID':if(typeof c.findNearbyFlowerItemId!=='function')fail('MACHINE_NEARBY_FLOWER_REQUIRED');return c.findNearbyFlowerItemId(5)??'-1';default:return word;}}).join(' ');}
function outputItem(output,input,c){if(!output)return null;const q={...c,inputItem:input,formatItemId:id=>formatId(id,input,c),checkCondition:(query,{item,inputItem})=>condition(query,c,inputItem,item)};let item,overrideMinutes=null;
 if(output.OutputMethod!==null){const fn=c.outputMethods?.[output.OutputMethod];if(typeof fn!=='function')fail('MACHINE_OUTPUT_METHOD_REQUIRED');const r=fn({inputItem:clone(input),output:clone(output),probe:c.probe===true,machine:c.machine??null,location:c.location??null,player:c.player??null});if(!r||!Object.hasOwn(r,'item'))fail('INVALID_MACHINE_OUTPUT_METHOD');item=applySpawnItemFields(r.item,output,q);overrideMinutes=r.minutesUntilReady??null;}
 else if(output.ItemId==='DROP_IN')item=input?applySpawnItemFields({...clone(input),count:1},output,q):null;
 else item=resolveSpawnItem(output,q);
 if(item===null)return null;
 if(output.CopyColor&&input?.color!==undefined){if(Object.hasOwn(item,'color'))item.color=clone(input.color);else if(item.objectType!==false){if(typeof c.createColoredObject!=='function')fail('MACHINE_COLORED_OBJECT_FACTORY_REQUIRED');item=applySpawnItemFields(c.createColoredObject(item.itemId,clone(input.color)),output,q);}else fail('MACHINE_COLORED_OBJECT_REQUIRED');}
 if(output.CopyQuality&&input)item.quality=input.quality;
 if(item.objectType!==false){if(output.ObjectInternalName!==null)item.internalName=output.ObjectInternalName.replaceAll('{0}',input?.internalName??input?.name??'');if(output.CopyPrice&&input&&input.objectType!==false){if(!Number.isFinite(input?.price))fail('MACHINE_INPUT_PRICE_REQUIRED');item.price=input.price;}if(output.PriceModifiers?.length){if(!Number.isFinite(item.price))fail('MACHINE_OUTPUT_PRICE_REQUIRED');item.price=Math.trunc(applyQuantityModifiers(item.price,output.PriceModifiers,output.PriceModifierMode,{rng:c.rng,checkCondition:query=>condition(query,c,input,item)}));}if(output.PreserveType){if(!['Jelly','Juice','Pickle','Roe','AgedRoe','Wine'].includes(output.PreserveType))fail('INVALID_MACHINE_PRESERVE_TYPE');item.preserveType=output.PreserveType;}if(output.PreserveId)item.preserveId=output.PreserveId==='DROP_IN'?input?.itemId??null:output.PreserveId;}
 if(!integer(item.count)||item.count<1||!integer(item.quality)||typeof item.itemId!=='string')fail('INVALID_MACHINE_OUTPUT');return{item,overrideMinutes,customData:clone(output.CustomData),spriteOffset:output.IncrementMachineParentSheetIndex};
}
function effects(list,c,input,target){const out=[];for(const e of list??[])if(condition(e.Condition,c,input,target)){out.push({type:'machine-effects',definition:clone(e)});break;}return out;}
function stats(list,c,item){const out=[];for(const s of list??[])if(matching(item,s.RequiredItemId,s.RequiredTags,c)){if(!s.StatName)fail('MACHINE_STAT_NAME_REQUIRED');out.push({type:'machine-stat',name:s.StatName,amount:1});}return out;}
/** load/probe {itemId}; advance {minutes,days,overnight}; collect; fairyDust;
 * trigger {trigger:MachinePutDown|DayUpdate} (no fabricated input consumption).
 * createItem and conditions/query domains are explicit real-data providers. */
export function applyMachineCommand(state,inventory,workshopProducts,command,{data,...c}){
 const d=normalizeMachineData(data),s=clone(validState(state)),inputs=inputInventory(inventory),products=inputInventory(workshopProducts),out={state:s,farmInventory:inputs,workshopProducts:products,effects:[],consumed:[],produced:[],handled:false};
 function begin(trigger,input,consume){if(consume)for(const extra of d.AdditionalConsumedItems??[]){if(!extra.ItemId||!integer(extra.RequiredCount))fail('INVALID_MACHINE_ADDITIONAL_INPUT');if((inputs[unqual(extra.ItemId)]??0)<extra.RequiredCount)fail('MACHINE_ADDITIONAL_INPUT_REQUIRED');}if(s.job&&!d.AllowLoadWhenFull)fail('MACHINE_BUSY');const found=chooseRule(d,trigger,input,c);if(!found)return false;const {rule}=found,output=selectOutput(rule,input,c),result=outputItem(output,input,{...c,probe:command.type==='probe'});if(!result)return false;if(typeof rule.Id!=='string'||!rule.Id)fail('MACHINE_RULE_ID_REQUIRED');
  let days=Math.max(0,rule.DaysUntilReady),minutes=rule.DaysUntilReady>=0?0:Math.max(0,rule.MinutesUntilReady);if(result.overrideMinutes!==null){if(!integer(result.overrideMinutes))fail('INVALID_MACHINE_READY_TIME');minutes=result.overrideMinutes;days=0;}
  if(d.ReadyTimeModifiers?.length){if(days>0){if(typeof c.calculateMinutesUntilMorning!=='function')fail('MACHINE_DAY_TIME_CONVERTER_REQUIRED');minutes=c.calculateMinutesUntilMorning(days);days=0;}minutes=Math.max(0,Math.trunc(applyQuantityModifiers(minutes,d.ReadyTimeModifiers,d.ReadyTimeModifierMode,{rng:c.rng,checkCondition:q=>condition(q,c,input,result.item)})));}
  if(!integer(days)||!integer(minutes))fail('INVALID_MACHINE_READY_TIME');
  if(consume){const need=new Map();need.set(input.itemId,Math.max(0,found.trigger.RequiredCount));for(const extra of d.AdditionalConsumedItems??[]){if(!extra.ItemId||!integer(extra.RequiredCount))fail('INVALID_MACHINE_ADDITIONAL_INPUT');const key=unqual(extra.ItemId);need.set(key,(need.get(key)??0)+extra.RequiredCount);}for(const[id,count]of need)if((inputs[id]??0)<count)fail('MACHINE_ADDITIONAL_INPUT_REQUIRED');if(command.type!=='probe'){
   if(c.projectRecipeId){
    const recipe=WORKSHOP_RECIPES[c.projectRecipeId];if(!recipe||input.itemId!==recipe.ingredient||found.trigger.RequiredCount!==recipe.amount)fail('MACHINE_RECIPE_MATERIAL_MISMATCH');
    const plan=planExistingRecipeCountConsumption('workshop',c.projectRecipeId,inputs);Object.assign(inputs,plan.counts);
    for(const[id,count]of need){const extra=count-(id===recipe.ingredient?recipe.amount:0);inputs[id]-=extra;out.consumed.push({itemId:id,count});}
   }else for(const[id,count]of need){inputs[id]-=count;out.consumed.push({itemId:id,count});}
  }}
  if(command.type==='probe')return true;
  s.job={ruleId:rule.Id,item:result.item,remainingDays:days,remainingMinutes:minutes,ready:days===0&&minutes===0,customData:result.customData,spriteOffset:result.spriteOffset};s.lastInput=clone(input);out.effects.push(...effects(d.LoadEffects,c,input,result.item),...stats(d.StatsToIncrementWhenLoaded,c,input));if(d.IsIncubator)out.effects.push({type:'machine-incubator-reset-building-full-message'});return true;}
 switch(command.type){
  case'load':case'probe':{if(typeof command.itemId!=='string'||!integer(inputs[command.itemId]))fail('INVALID_MACHINE_INPUT');if(typeof c.createItem!=='function')fail('MACHINE_ITEM_REGISTRY_REQUIRED');const item=c.createItem(command.itemId);if(!item)fail('MACHINE_INPUT_NOT_REGISTERED');out.handled=begin(1,{...item,count:inputs[command.itemId]},true);break;}
  case'trigger':if(![4,8].includes(command.trigger))fail('INVALID_MACHINE_TRIGGER');if(s.job)break;out.handled=begin(command.trigger,null,false);break;
  case'advance':{if(!integer(command.minutes)||!integer(command.days)||typeof command.overnight!=='boolean')fail('INVALID_MACHINE_TIME');if(command.overnight&&d.ClearContentsOvernightCondition!==null&&condition(d.ClearContentsOvernightCondition,c,s.lastInput,s.job?.item)){s.job=null;out.handled=true;break;}if(!s.job)break;if(!machineTimeBlocked(d,c)){s.job.remainingDays=Math.max(0,s.job.remainingDays-command.days);s.job.remainingMinutes=Math.max(0,s.job.remainingMinutes-command.minutes);s.job.ready=s.job.remainingDays===0&&s.job.remainingMinutes===0&&(!d.OnlyCompleteOvernight||command.overnight);if(!s.job.ready&&d.WorkingEffects?.length&&roll(c)<d.WorkingEffectChance)out.effects.push(...effects(d.WorkingEffects,c,s.lastInput,s.job.item));}out.handled=true;break;}
  case'collect':{if(!s.job?.ready)fail('MACHINE_NOT_READY');let item=s.job.item;const rule=d.OutputRules?.find(r=>r.Id===s.job.ruleId);if(!rule)fail('MACHINE_RULE_NOT_FOUND');if(rule.RecalculateOnCollect){const replacement=outputItem(selectOutput(rule,s.lastInput,c),s.lastInput,c);if(replacement)item=replacement.item;}
   const bigCraftable=item.bigCraftable||item.typeId==='(BC)'||item.itemId.startsWith('(BC)');
   const base=c.createItem?.(item.itemId),simpleKeys=new Set(['itemId','count','quality','objectType','maxStack','qualifiedItemId','name','displayName','price','typeId','edibility']);
   const needsInstance=bigCraftable||item.quality!==0||Object.keys(item).some(k=>!simpleKeys.has(k))||['name','displayName','price','typeId','qualifiedItemId','maxStack','objectType','edibility'].some(k=>Object.hasOwn(item,k)&&item[k]!==base?.[k]);
   if(needsInstance){
    if(c.supportsItemInstances!==true)fail(bigCraftable?'MACHINE_BIG_CRAFTABLE_INVENTORY_REQUIRED':'MACHINE_INSTANCE_INVENTORY_REQUIRED');
    const stored=itemInstanceRules.serializeItemInstance(item);
    const result=applyInstanceBankCommand(c.itemInstances??createItemInstanceBank(24),{type:'add',item:stored},{itemRules:itemInstanceRules,clockTicks:c.clockTicks});
    out.itemInstances=result.bank;out.produced.push({itemId:item.itemId,count:item.count,destination:'itemInstances'});
   }else{
    if(!Object.hasOwn(products,item.itemId))fail('MACHINE_PRODUCT_NOT_REGISTERED');if(products[item.itemId]>Number.MAX_SAFE_INTEGER-item.count)fail('MACHINE_INVENTORY_LIMIT');products[item.itemId]+=item.count;out.produced.push({itemId:item.itemId,count:item.count});
   }out.effects.push(...stats(d.StatsToIncrementWhenHarvested,c,item));if(d.ExperienceGainOnHarvest!==null)out.effects.push({type:'machine-experience',specification:d.ExperienceGainOnHarvest});s.job=null;out.handled=true;begin(2,{...clone(item),count:1},false);break;}
  case'fairyDust':if(!d.AllowFairyDust)fail('MACHINE_FAIRY_DUST_DISABLED');fail('MACHINE_FAIRY_DUST_REAL_ITEM_REQUIRED');
  case'interact':if(d.InteractMethod!==null)fail('MACHINE_INTERACT_METHOD_REQUIRED');break;
  default:fail('INVALID_MACHINE_COMMAND');
 }
 if(command.type==='probe')return{...out,state:clone(state),farmInventory:{...inventory},workshopProducts:{...workshopProducts},effects:[],consumed:[],produced:[]};
 if(out.handled){out.effects.push({type:'machine-presentation',working:Boolean(s.job&&!s.job.ready),ready:Boolean(s.job?.ready),wobble:d.WobbleWhileWorking,light:s.job&&!s.job.ready?clone(d.LightWhileWorking):null,nextIndex:s.job?(s.job.ready?d.ShowNextIndexWhenReady:d.ShowNextIndexWhileWorking):false,spriteOffset:s.job?.spriteOffset??0});if(s.revision===Number.MAX_SAFE_INTEGER)fail('MACHINE_REVISION_LIMIT');s.revision++;}validState(s);return out;
}
/** Convert only actual project recipes; this is source-shaped configuration,
 * not a second recipe catalog or new inventory. Caller persists returned plans. */
export function workshopRecipeMachineData(recipeId,{supportsItemInstances=false}={}){const r=WORKSHOP_RECIPES[recipeId];if(!r)fail('UNKNOWN_WORKSHOP_RECIPE');return normalizeMachineData({OutputRules:[{Id:recipeId,UseFirstValidOutput:true,Triggers:[{RequiredItemId:r.ingredient,RequiredCount:r.amount}],OutputItem:[{ItemId:r.product,MinStack:r.output,MaxStack:r.output,...(recipeId==='strawberry_preserve'&&supportsItemInstances?{OutputMethod:'CoupleFit.FruitJelly'}:{})}],DaysUntilReady:r.days}]});}
export function workshopMachineContext(recipeId,context={}){const r=WORKSHOP_RECIPES[recipeId];if(!r)fail('UNKNOWN_WORKSHOP_RECIPE');return{...context,projectRecipeId:recipeId,data:workshopRecipeMachineData(recipeId,context),tagsForItem:item=>[...workshopTags.tagsForItem(item)],outputMethods:{'CoupleFit.FruitJelly':({inputItem})=>({item:createFlavoredJelly(inputItem,{...workshopTags,createItem:workshopRegistry.createItem,itemIds:{Jelly:'strawberry_preserve'},displayNameForItem:()=>WORKSHOP_PRODUCTS.strawberry_preserve.name})}),...context.outputMethods},queryResolvers:{...workshopCatalogQueries,...context.queryResolvers},createItem:id=>{const registered=workshopRegistry.createItem(id);if(registered)return registered;if(id===r.ingredient||Object.hasOwn(WORKSHOP_PRODUCTS,id))return{itemId:id,count:1,quality:0,objectType:true,maxStack:999};return context.createItem?.(id)??null;}};}
