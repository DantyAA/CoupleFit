/** Read-only placement guidance for the local construction prototype.
 *
 * Supply freshly loaded building and farm snapshots, plus all three actor body
 * centres in world pixels. A preview is advisory: re-read and revalidate at
 * commit time because the snapshots and actors can move independently.
 *
 * previewBuildPlacement({
 *   command:{type:'place', kind:'bench', tileId:'tile-20-20'},
 *   buildings:buildingStore.load(), occupiedPlots:allPlots(),
 *   actors:{player:{x:100,y:100,radius:20},
 *           partner:{x:200,y:100,radius:20}, cat:{x:300,y:100,radius:20}}
 * });
 * To preview a move use {type:'move', id:'object-1', tileId:'tile-20-20'}.
 */
import {BUILDINGS, checkBuildingPlacement} from './building-store.mjs';
import {furnitureObstacles, furnitureOverlapsActor, validFurnitureOrientation} from './furniture-collision.mjs';
import {treeObstacles} from './tree-planting.mjs';
import {cottageLayoutFromBuilding} from './cottage-building-transition.mjs';

const fail=(code,message)=>({ok:false,code,message});
const validNumber=n=>Number.isSafeInteger(n)&&n>=0;
const validActor=a=>a&&Number.isFinite(a.x)&&Number.isFinite(a.y)&&Number.isFinite(a.radius)&&a.radius>=0;
const validObjectId=id=>typeof id==='string'&&/^object-[1-9]\d{0,8}$/.test(id);

export function previewBuildPlacement({command,buildings,occupiedPlots,actors,removedOriginalTiles}={}){
  if(!command||typeof command!=='object'||!['place','move','rotate'].includes(command.type))
    return fail('INVALID_COMMAND','未知建造操作。');
  if(!buildings||!Array.isArray(buildings.objects)||!buildings.materials||
     !validNumber(buildings.materials.wood)||!validNumber(buildings.materials.stone)||
     !validNumber(buildings.revision)||!validNumber(buildings.nextId)||buildings.nextId<1||
     !Array.isArray(occupiedPlots)||!actors||
     !['player','partner','cat'].every(name=>validActor(actors[name])))
    return fail('INVALID_OCCUPANCY','无法确认当前土地、材料或角色位置。');
  const objects=buildings.objects;
  if(objects.length>1000||objects.some(o=>!o||!validObjectId(o.id)||Number(o.id.slice(7))>=buildings.nextId||!Object.hasOwn(BUILDINGS,o.kind))||
     new Set(objects.map(o=>o.id)).size!==objects.length||new Set(objects.map(o=>o.tileId)).size!==objects.length)
    return fail('INVALID_OCCUPANCY','无法确认当前家具状态。');
  try{furnitureObstacles(objects);}catch{return fail('INVALID_OCCUPANCY','无法确认当前家具状态。');}
  let kind,ignoreId,orientation,tileId=command.tileId;
  if(command.type==='place'){
    if(typeof command.kind!=='string'||!Object.hasOwn(BUILDINGS,command.kind))return fail('INVALID_COMMAND','家具类型无效。');
    kind=command.kind;orientation=command.orientation;
  }else{
    if(!validObjectId(command.id))return fail('INVALID_COMMAND','家具参数无效。');
    const source=objects.find(o=>o.id===command.id);
    if(!source)return fail('NOT_FOUND','家具不存在。');
    kind=source.kind;ignoreId=source.id;
    if(command.type==='rotate'){
      if(kind!=='bench')return fail('INVALID_COMMAND','这个家具暂不支持旋转。');
      tileId=source.tileId;orientation=source.orientation==='side'?'normal':'side';
    }else orientation=command.orientation??source.orientation;
  }
  if(!validFurnitureOrientation(kind,orientation))return fail('INVALID_COMMAND','家具方向无效。');
  let cottageLayout;
  try { if(buildings.schemaVersion===6)cottageLayout=cottageLayoutFromBuilding(buildings); }
  catch { return fail('INVALID_OCCUPANCY','无法确认主屋位置。'); }
  const placement=checkBuildingPlacement(tileId,{kind,orientation,objects,occupiedPlots,ignoreId,originalTrees:buildings.originalTrees,removedOriginalTiles,cottageLayout});
  if(!placement.ok)return placement;
  const candidate={id:ignoreId??'preview',kind,tileId,orientation};
  try {
    const [footprint]=furnitureObstacles([candidate]);
    if (treeObstacles(buildings.trees??[]).some(r=>footprint.x<=r.x+r.width&&footprint.x+footprint.width>=r.x&&footprint.y<=r.y+r.height&&footprint.y+footprint.height>=r.y))
      return fail('OCCUPIED','这里靠近种植的树木。');
  } catch { return fail('INVALID_OCCUPANCY','无法确认树木位置。'); }
  if(['player','partner','cat'].some(name=>furnitureOverlapsActor([candidate],actors[name],actors[name].radius)))
    return fail('ACTOR_OCCUPIED','先让人物和团团离开家具位置。');
  if(command.type==='place'){
    if(objects.length>=1000||buildings.nextId>=999999999)return fail('OBJECT_LIMIT','家具数量已达上限。');
    const cost=BUILDINGS[kind].cost;
    if(buildings.materials.wood<cost.wood||buildings.materials.stone<cost.stone)
      return fail('INSUFFICIENT_MATERIALS','材料不足。');
  }
  if(buildings.revision===Number.MAX_SAFE_INTEGER)return fail('REVISION_LIMIT','建造存档版本已达上限。');
  return {ok:true,code:'OK',message:'可以放在这里。',tile:placement.tile,kind,orientation:orientation??'normal'};
}
