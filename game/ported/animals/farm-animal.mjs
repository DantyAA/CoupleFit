/** FarmAnimal.cs production/maturity slice. Source overnight losses are an
 * explicit host policy exclusion; there are no hidden timers, I/O or rewards. */
import {normalizeFarmAnimalData} from '../data/farm-animals/farm-animal-data.mjs';
import {selectFarmAnimalProduce} from '../../farm-animal-data-host.mjs';
const copy=x=>JSON.parse(JSON.stringify(x));
const fail=code=>{const e=new Error(code);e.code=code;throw e;};
const integer=(n,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
function roll(rng){if(typeof rng!=='function')fail('FARM_ANIMAL_RANDOM_REQUIRED');const r=rng();if(!Number.isFinite(r)||r<0||r>=1)fail('INVALID_FARM_ANIMAL_RANDOM');return r;}
export function createFarmAnimalState({age=0,daysOwned=0,daysSinceLastLay=0,friendship=0,happiness=255,fullness=255,produceQuality=0,hasEatenAnimalCracker=false}={}){return validateFarmAnimalState({age,daysOwned,daysSinceLastLay,friendship,happiness,fullness,produceQuality,hasEatenAnimalCracker,currentProduce:null});}
export function validateFarmAnimalState(s){if(!s||Object.keys(s).sort().join(',')!==['age','daysOwned','daysSinceLastLay','friendship','happiness','fullness','produceQuality','hasEatenAnimalCracker','currentProduce'].sort().join(',')||!['age','daysOwned','daysSinceLastLay'].every(k=>integer(s[k]))||!integer(s.friendship,0,1000)||!integer(s.happiness,0,255)||!integer(s.fullness,0,255)||![0,1,2,4].includes(s.produceQuality)||typeof s.hasEatenAnimalCracker!=='boolean'||!(s.currentProduce===null||typeof s.currentProduce==='string'))fail('INVALID_FARM_ANIMAL_LIFECYCLE');return s;}
export const farmAnimalIsAdult=(s,raw)=>raw==null||s.age>=normalizeFarmAnimalData(raw).DaysToMature;
export const farmAnimalIsBaby=(s,raw)=>raw!=null&&s.age<normalizeFarmAnimalData(raw).DaysToMature;
export function farmAnimalCanGetProduceWithTool(raw,tool){return tool!==null&&tool!==undefined&&tool.baseName!==null&&tool.baseName!==undefined&&normalizeFarmAnimalData(raw).HarvestTool===tool.baseName;}
export const farmAnimalHarvestType=raw=>raw==null?null:normalizeFarmAnimalData(raw).HarvestType;
export const farmAnimalCanHavePregnancy=raw=>raw==null?false:normalizeFarmAnimalData(raw).CanGetPregnant;
export const farmAnimalSellPrice=(s,raw)=>Math.trunc((raw==null?0:normalizeFarmAnimalData(raw).SellPrice)*(s.friendship/1000+.3));
export function farmAnimalIsMale(raw,id){const gender=raw==null?null:normalizeFarmAnimalData(raw).Gender;return gender===0?false:gender===1?true:BigInt(id)%2n===0n;}
export function farmAnimalGrowFully(input,raw,{rng,checkCondition}={}){const state=copy(validateFarmAnimalState(input)),d=normalizeFarmAnimalData(raw);if(state.age<=d.DaysToMature){state.age=d.DaysToMature;if(d.ProduceOnMature)state.currentProduce=selectFarmAnimalProduce(d,{friendship:state.friendship,rng,checkCondition});state.daysSinceLastLay=99;}return state;}
/** Source quality roll order: iridium threshold+roll; gold roll; silver roll. */
export function farmAnimalProduceQuality(state,raw,{rng,professions=[]}={}){const d=normalizeFarmAnimalData(raw);let chance=state.friendship/1000-(1-state.happiness/225);if(d.ProfessionForQualityBoost>=0&&professions.includes(d.ProfessionForQualityBoost))chance+=.33;if(chance>=.95&&roll(rng)<chance/2)return 4;if(roll(rng)<chance/2)return 2;if(roll(rng)<chance)return 1;return 0;}
/** Production branch of dayUpdate. A host-ineligible/missed day is paused, with
 * no starvation, friendship loss or missed-play penalty. Source map relocation,
 * hay object scanning, nightly losses and physical drop placement are not faked. */
export function farmAnimalDayUpdate(input,raw,{rng,professions=[],dailyLuck=0,checkCondition,eligible=true}={}){
 let state=copy(validateFarmAnimalState(input));const d=normalizeFarmAnimalData(raw),out={state,produce:[],effects:[],stats:[],handled:false};if(!eligible)return out;
 if([state.daysOwned,state.daysSinceLastLay,state.age].some(n=>n===Number.MAX_SAFE_INTEGER))fail('FARM_ANIMAL_DAY_LIMIT');state.daysOwned++;state.daysSinceLastLay++;
 if(state.fullness>200||roll(rng)<(state.fullness-30)/170){if(state.age===d.DaysToMature-1){state=farmAnimalGrowFully(state,d,{rng,checkCondition});out.state=state;out.effects.push({type:'mature'});}else state.age++;state.happiness=Math.max(0,Math.min(255,state.happiness+d.HappinessDrain*2));}
 let speed=d.FriendshipForFasterProduce>=0&&state.friendship>=d.FriendshipForFasterProduce?1:0;if(d.ProfessionForFasterProduce>=0&&professions.includes(d.ProfessionForFasterProduce))speed++;
 const produceToday=state.daysSinceLastLay>=d.DaysToProduce-speed&&roll(rng)<state.fullness/200&&roll(rng)<state.happiness/70;let which=null;
 if(produceToday&&!farmAnimalIsBaby(state,d)){which=selectFarmAnimalProduce(d,{friendship:state.friendship,rng,checkCondition});if(roll(rng)<state.happiness/150){const modifier=state.happiness>200?state.happiness*1.5:state.happiness<=100?state.happiness-100:0,deluxe=selectFarmAnimalProduce(d,{deluxe:true,friendship:state.friendship,rng,checkCondition});if(d.DeluxeProduceCareDivisor>=0&&deluxe!==null&&state.friendship>=d.DeluxeProduceMinimumFriendship&&roll(rng)<(state.friendship+modifier)/d.DeluxeProduceCareDivisor+dailyLuck*d.DeluxeProduceLuckMultiplier)which=deluxe;state.daysSinceLastLay=0;state.produceQuality=farmAnimalProduceQuality(state,d,{rng,professions});}}
 if(d.HarvestType!==0&&produceToday){state.currentProduce=which;which=null;}
 if(which!==null)out.produce.push({itemId:which,quality:state.produceQuality,count:state.hasEatenAnimalCracker?2:1,harvestType:0});
 if(state.currentProduce!==null&&produceToday&&d.HarvestType!==0)out.produce.push({itemId:state.currentProduce,quality:state.produceQuality,count:1,harvestType:d.HarvestType});
 if(out.produce.length&&d.StatToIncrementOnProduce?.length)out.stats.push({type:'produce-stat-plan',rules:copy(d.StatToIncrementOnProduce),produce:copy(out.produce)});
 out.handled=true;return out;
}
