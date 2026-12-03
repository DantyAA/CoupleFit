/** CoupleFit's existing three species expressed through the real source schema.
 * No original textures, progression, private health data, or new persistence. */
import {normalizeFarmAnimalData} from './ported/data/farm-animals/farm-animal-data.mjs';
const fail=code=>{const e=new Error(code);e.code=code;throw e;};
export const FARM_ANIMAL_DATA_CATALOG=Object.freeze(Object.fromEntries([
 ['hen','小母鸡','coop','egg',1,'DropOvernight',null],
 ['cow','奶牛','barn','milk',2,'HarvestWithTool','MilkPail'],
 ['sheep','绵羊','barn','wool',3,'HarvestWithTool','Shears'],
].map(([id,DisplayName,House,ItemId,DaysToProduce,HarvestType,HarvestTool])=>[id,Object.freeze(normalizeFarmAnimalData({DisplayName,House,DaysToProduce,DaysToMature:0,HarvestType,HarvestTool,ProduceItemIds:[{ItemId}],CustomFields:{'CoupleFit.FeedItemId':'hay'}}))])));
/** Thin legacy-view adapter. Single fixed product preserves current saved
 * stored-count format; multiple/conditional/deluxe items need instance storage. */
export function farmAnimalCareRules(species,{catalog=FARM_ANIMAL_DATA_CATALOG}={}){
 if(!Object.hasOwn(catalog,species))fail('UNKNOWN_FARM_ANIMAL_DATA');const d=normalizeFarmAnimalData(catalog[species]),produce=d.ProduceItemIds;
 if(d.DaysToProduce<1||!produce||produce.length!==1||produce[0].Condition!==null||produce[0].MinimumFriendship>0||!produce[0].ItemId||d.DeluxeProduceItemIds?.length)fail('ANIMAL_PRODUCE_INSTANCE_STORAGE_REQUIRED');
 const feed=d.CustomFields?.['CoupleFit.FeedItemId'];if(typeof feed!=='string'||!feed)fail('ANIMAL_FEED_MAPPING_REQUIRED');
 return Object.freeze({name:d.DisplayName,home:d.House,feed,product:produce[0].ItemId,days:d.DaysToProduce});
}
export const FARM_ANIMAL_CARE_CATALOG=Object.freeze(Object.fromEntries(Object.keys(FARM_ANIMAL_DATA_CATALOG).map(id=>[id,farmAnimalCareRules(id)])));
/** FarmAnimal.GetProduceID (source 880–922), independently usable by a future
 * instance-aware host. Data schema contains conditions, not an eval interpreter. */
export function selectFarmAnimalProduce(raw,{deluxe=false,friendship=0,rng,checkCondition}={}){
 const data=normalizeFarmAnimalData(raw),pool=(deluxe?data.DeluxeProduceItemIds:data.ProduceItemIds)??[];
 const available=pool.filter(e=>{if(e.MinimumFriendship>0&&friendship<e.MinimumFriendship)return false;if(e.Condition!==null){if(typeof checkCondition!=='function')fail('ANIMAL_PRODUCE_CONDITION_REQUIRED');const result=checkCondition(e.Condition,{rng});if(typeof result!=='boolean')fail('INVALID_ANIMAL_PRODUCE_CONDITION');return result;}return true;});
 if(!available.length)return null;if(typeof rng!=='function')fail('ANIMAL_PRODUCE_RANDOM_REQUIRED');const r=rng();if(!Number.isFinite(r)||r<0||r>=1)fail('INVALID_ANIMAL_PRODUCE_RANDOM');return available[Math.floor(r*available.length)].ItemId;
}
