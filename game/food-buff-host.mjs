/** Own all-game-day food effects using source Buff ENDLESS / BuffManager.
 * Food, effect and calendar commit in one farm snapshot; no frame writes.
 * No real nutrition/weight effects, health points or shared account authority. */
import {createBuff,BUFF_ENDLESS} from './ported/buffs/buff.mjs';
import {createBuffManager,applyManagerBuff,clearManagerBuffs,getBuffManagerValues,updateBuffManager} from './ported/buffs/buff-manager.mjs';
import {normalizeBuffData} from './ported/data/buffs/buff-data.mjs';
import {totalDays} from './ported/world-date.mjs';
export const FOOD_EFFECTS=Object.freeze({
 carrot_soup:Object.freeze({name:'暖暖胡萝卜汤',description:'今天屋外行走轻快 8%，睡觉换日时结束。'}),
 strawberry_jam:Object.freeze({name:'草莓小甜点',description:'今天屋外行走轻快 8%，睡觉换日时结束。'})
});
const copy=x=>structuredClone(x),fail=code=>{const e=new Error(code);e.code=code;throw e;};
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const actor='local-farm-avatar';
// No equipment or stamina gameplay exists yet. Empty equipment is real;
// zero stamina is an explicit inert projection and its clamp intent is ignored.
// Only the supported Speed value is wired, never a fabricated stamina meter.
const context={shouldTimePass:true,getEquippedItems:()=>[],getPlayerStaminaState:()=>({stamina:0,maxStamina:0})};
export function createFoodBuffLedger(){return{schemaVersion:1,revision:0,food:null};}
export function validateFoodBuffLedger(s,date){if(!exact(s,['schemaVersion','revision','food'])||s.schemaVersion!==1||!Number.isSafeInteger(s.revision)||s.revision<0)fail('INVALID_FOOD_BUFFS');if(s.food!==null&&(!exact(s.food,['recipe','day'])||!Object.hasOwn(FOOD_EFFECTS,s.food.recipe)||!Number.isSafeInteger(s.food.day)||s.food.day<0||date&&s.food.day!==totalDays(date)))fail('INVALID_FOOD_BUFFS');return s;}
function buff(recipe){const d=FOOD_EFFECTS[recipe],data=normalizeBuffData({DisplayName:d.name,Description:d.description,Duration:BUFF_ENDLESS,IconTexture:'couplefit-food-icon',Effects:{Speed:1}});return createBuff({id:'food',source:recipe,displaySource:d.name},{getBuffData:id=>id==='food'?data:null,parseTokenText:x=>x,loadTexture:texture=>texture});}
function sourceManager(s){let manager=createBuffManager({ownerId:actor,localPlayerId:actor});if(s.food)manager=applyManagerBuff(manager,buff(s.food.recipe),context).state;return getBuffManagerValues(manager,context);}
function bumped(s){if(s.revision===Number.MAX_SAFE_INTEGER)fail('FOOD_BUFF_REVISION_LIMIT');s.revision++;return validateFoodBuffLedger(s);}
export function consumeFarmDish(input,dishes,recipe,date){validateFoodBuffLedger(input,date);if(!Object.hasOwn(FOOD_EFFECTS,recipe)||!Number.isSafeInteger(dishes?.[recipe])||dishes[recipe]<1)fail('DISH_REQUIRED');const current=sourceManager(input).state,applied=applyManagerBuff(current,buff(recipe),context);if(!applied.applied)fail('FOOD_BUFF_NOT_APPLIED');const projected=getBuffManagerValues(applied.state,context);if(projected.values.Speed!==1||projected.state.appliedBuffs.length!==1)fail('FOOD_BUFF_STACKING_INVALID');const next=copy(input);next.food={recipe,day:totalDays(date)};return{ledger:bumped(next),dishes:{...dishes,[recipe]:dishes[recipe]-1}};}
export function clearFoodBuffsOnNewDay(input,date){validateFoodBuffLedger(input);if(!input.food||input.food.day===totalDays(date))return input;let manager=sourceManager(input).state;manager=updateBuffManager(manager,{elapsedMilliseconds:0},context).state;manager=clearManagerBuffs(manager,context).state;const projected=getBuffManagerValues(manager,context);if(projected.values.Speed!==0||projected.state.appliedBuffs.length!==0)fail('FOOD_BUFF_CLEAR_INCOMPLETE');const next=copy(input);next.food=null;return bumped(next);}
export function foodBuffView(input=createFoodBuffLedger()){validateFoodBuffLedger(input);if(!input.food)return null;const {values}=sourceManager(input);return{recipe:input.food.recipe,name:FOOD_EFFECTS[input.food.recipe].name,description:FOOD_EFFECTS[input.food.recipe].description,speedFactor:1+Math.max(0,Math.min(1,values.Speed))*.08,label:'今日轻快 8%'};}
