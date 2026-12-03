import {applySourceRoomFinish} from './interior-finish-source.mjs';
import {INTERIOR_WALL_FINISHES,INTERIOR_FLOOR_FINISHES} from './interior-finishes.mjs';
export {INTERIOR_WALL_FINISHES,INTERIOR_FLOOR_FINISHES} from './interior-finishes.mjs';
import {roomBedAccessChangeAllowed} from './bed-access-host.mjs';
/** Pure room-decoration rules; the caller owns rendering, storage, inventory
 * authority and multiplayer permissions.
 * The caller must authenticate home membership, reload owned inventory and all
 * actor positions, and commit the returned snapshot together under one lock.
 * actors: [] is permitted for editor previews only; it proves nobody's safety.
 * Actor coordinates are passable floor tiles (stand up before rearranging).
 * Kitchen edits additionally require fresh occupied furniture IDs from the
 * food ledger; the adapter must gather them under the same shared write lock.
 */
import {validFishTankOccupiedFurnitureIds} from './interior-fish-tanks.mjs';
import {KITCHEN_STATIONS,isKitchenStationKind,validKitchenOccupiedFurnitureIds} from './interior-kitchen-stations.mjs';
import {INTERACTION_CAPABILITIES} from './furniture-interactions.mjs';
import {INTERIOR_DECORATIONS,upgradeInteriorDecorations} from './interior-decorations.mjs';
import {planRoomSurfaceTransfer} from './furniture-source-host.mjs';
const definition=(kind,width,height,layer='solid')=>Object.freeze({width,height,layer,...(INTERACTION_CAPABILITIES[kind]??{seats:0,slots:0})});
export const INTERIOR_CATALOG=Object.freeze({bench:definition('bench',2,1),chair:definition('chair',1,1),table:definition('table',2,2),bed:definition('bed',2,3),planter:definition('planter',1,1),lantern:definition('lantern',1,1),rug:definition('rug',3,2,'rug'),fish_tank:definition('fish_tank',2,1),...Object.fromEntries(Object.entries(KITCHEN_STATIONS).map(([kind,spec])=>[kind,definition(kind,spec.width,spec.height)]))});
const kinds=Object.keys(INTERIOR_CATALOG),kitchenKinds=kinds.filter(kind=>kind!=='fish_tank'),legacyKinds=kitchenKinds.filter(kind=>!isKitchenStationKind(kind)),rotations=[0,90,180,270],maxItems=256,maxInventory=999,maxId=999999999;
const object=o=>!!o&&typeof o==='object'&&!Array.isArray(o);
const exact=(o,keys)=>object(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const homeId=id=>typeof id==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,119}$/.test(id);
const error=code=>({ok:false,code});
const copy=o=>JSON.parse(JSON.stringify(o));
const point=(p,s)=>exact(p,['x','y'])&&integer(p.x)&&integer(p.y)&&p.x<s.width&&p.y<s.height;
function cells(item){const spec=INTERIOR_CATALOG[item.kind],turned=item.rotation%180!==0,w=turned?spec.height:spec.width,h=turned?spec.width:spec.height,result=[];for(let y=item.y;y<item.y+h;y++)for(let x=item.x;x<item.x+w;x++)result.push({x,y});return result;}
const key=p=>`${p.x},${p.y}`;
function geometry(s){
 const layers={solid:new Set(),rug:new Set()},door=key(s.doorway);
 for(const item of s.furniture){const layer=layers[INTERIOR_CATALOG[item.kind].layer];for(const p of cells(item)){
  if(p.x>=s.width||p.y>=s.height)return 'OUT_OF_BOUNDS';
  if(key(p)===door)return 'DOORWAY_BLOCKED';
  if(layer.has(key(p)))return 'OVERLAP';layer.add(key(p));
 }}
 const reached=new Set([door]),queue=[s.doorway];
 for(let i=0;i<queue.length;i++){const p=queue[i];for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const n={x:p.x+dx,y:p.y+dy},id=key(n);if(n.x<0||n.y<0||n.x>=s.width||n.y>=s.height||layers.solid.has(id)||reached.has(id))continue;reached.add(id);queue.push(n)}}
 if(reached.size!==s.width*s.height-layers.solid.size)return 'ROOM_PARTITIONED';
 return {solid:layers.solid,reached};
}
function validate(s){
 const fields=['schemaVersion','homeId','revision','nextId','width','height','doorway','inventory','furniture','wallFinish','floorFinish'];
 if(!s||![1,2,3,4].includes(s.schemaVersion)||!exact(s,s.schemaVersion>=2?[...fields,'decorationInventory','surfaceItems']:fields)||!homeId(s.homeId)||!integer(s.revision)||!integer(s.nextId)||s.nextId<1||s.nextId>maxId||!integer(s.width)||!integer(s.height)||s.width<4||s.height<4||s.width>32||s.height>32||!point(s.doorway,s)||![0,s.width-1].includes(s.doorway.x)&&![0,s.height-1].includes(s.doorway.y)||!exact(s.inventory,s.schemaVersion>=4?kinds:s.schemaVersion>=3?kitchenKinds:legacyKinds)||!Object.values(s.inventory).every(n=>integer(n)&&n<=maxInventory)||!Array.isArray(s.furniture)||s.furniture.length>maxItems||!INTERIOR_WALL_FINISHES.includes(s.wallFinish)||!INTERIOR_FLOOR_FINISHES.includes(s.floorFinish))return 'INVALID_STATE';
 const ids=new Set();
 for(const f of s.furniture){if(!exact(f,['id','kind','x','y','rotation'])||typeof f.id!=='string'||!/^interior-[1-9]\d{0,8}$/.test(f.id)||Number(f.id.slice(9))>=s.nextId||ids.has(f.id)||!Object.hasOwn(INTERIOR_CATALOG,f.kind)||s.schemaVersion<3&&isKitchenStationKind(f.kind)||s.schemaVersion<4&&f.kind==='fish_tank'||!integer(f.x)||!integer(f.y)||!rotations.includes(f.rotation))return 'INVALID_STATE';ids.add(f.id)}
 if(s.schemaVersion>=2){
  if(!exact(s.decorationInventory,Object.keys(INTERIOR_DECORATIONS))||!Object.values(s.decorationInventory).every(n=>integer(n)&&n<=maxInventory)||!Array.isArray(s.surfaceItems)||s.surfaceItems.length>maxItems*4)return 'INVALID_STATE';
  const slots=new Set();for(const item of s.surfaceItems){const id=`${item?.furnitureId}:${item?.slot}`;if(!exact(item,['furnitureId','slot','kind'])||!Object.hasOwn(INTERIOR_DECORATIONS,item.kind)||!integer(item.slot)||item.slot>3||slots.has(id)||!s.furniture.some(f=>f.id===item.furnitureId&&f.kind==='table'))return 'INVALID_STATE';slots.add(id);}
 }
 return geometry(s);
}
export function validateInteriorActors(snapshot,actors,{requireNonempty=true}={}){
 const valid=validate(snapshot);if(typeof valid==='string')return error('INVALID_STATE');
 if(!Array.isArray(actors)||requireNonempty&&!actors.length||actors.length>32||actors.some(a=>!exact(a,['id','x','y'])||!homeId(a.id)||!point({x:a.x,y:a.y},snapshot)||valid.solid.has(key(a)))||new Set(actors.map(a=>a.id)).size!==actors.length)return error('INVALID_ACTORS');
 return {ok:true};
}
/** Read-only structural and geometry validation for a transaction adapter.
 * This never simulates a command or changes the supplied room. */
export function validateInteriorLayout(snapshot){
 const result=validate(snapshot);return typeof result==='string'?error(result):{ok:true};
}
/** Creates an empty room; never grants items. Counts supplied by the adapter
 * must come from its actual owned inventory. Invalid creation throws TypeError. */
export function createInteriorLayout({homeId,width=10,height=8,doorway,inventory={}}={}){
 if(!object(inventory)||Object.keys(inventory).some(k=>!legacyKinds.includes(k)))throw new TypeError('Invalid interior inventory');
 const s={schemaVersion:1,homeId,revision:0,nextId:1,width,height,doorway:copy(doorway===undefined?{x:Math.floor(width/2),y:height-1}:doorway),inventory:Object.fromEntries(legacyKinds.map(k=>[k,Object.hasOwn(inventory,k)?inventory[k]:0])),furniture:[],wallFinish:'cream',floorFinish:'oak'};
 if(typeof validate(s)==='string')throw new TypeError('Invalid interior layout');return s;
}
/** Commands: place {kind,x,y,rotation}; move {id,x,y}; rotate {id,rotation};
 * reclaim {id}; wall/floor {finish}. homeId is an explicit scope check, not auth.
 * Pure failures and discarded previews cannot write or consume external items.
 */
export function applyInteriorLayout(snapshot,command,{homeId:scope,expectedRevision,actors,kitchenOccupiedFurnitureIds,occupiedFishTankFurnitureIds}={}){
 const valid=validate(snapshot);if(typeof valid==='string')return error('INVALID_STATE');
 if(scope!==snapshot.homeId)return error('HOME_MISMATCH');
 if(!integer(expectedRevision)||expectedRevision!==snapshot.revision)return error('REVISION_CONFLICT');
 if(snapshot.revision===Number.MAX_SAFE_INTEGER)return error('REVISION_LIMIT');
 if(!object(command))return error('INVALID_COMMAND');
 const fields={place:['type','kind','x','y','rotation'],move:['type','id','x','y'],rotate:['type','id','rotation'],reclaim:['type','id'],wall:['type','finish'],floor:['type','finish'],surfacePlace:['type','furnitureId','slot','kind'],surfaceTake:['type','furnitureId','slot']};
 if(!Object.hasOwn(fields,command.type)||!exact(command,fields[command.type]))return error('INVALID_COMMAND');
 const surface=['surfacePlace','surfaceTake'].includes(command.type),furnishing=surface||['place','move','rotate','reclaim'].includes(command.type);
 if(surface&&!validateInteriorActors(snapshot,actors).ok)return error('INVALID_ACTORS');
 if(furnishing&&(!Array.isArray(actors)||actors.length>32||actors.some(a=>!exact(a,['id','x','y'])||!homeId(a.id)||!point({x:a.x,y:a.y},snapshot))||new Set(actors.map(a=>a.id)).size!==actors.length))return error('INVALID_ACTORS');
 if(furnishing&&actors.some(a=>valid.solid.has(key(a))))return error('INVALID_ACTORS');
 const next=surface?upgradeInteriorDecorations(snapshot):copy(snapshot);
 if(surface){
  const table=next.furniture.find(f=>f.id===command.furnitureId&&f.kind==='table');if(!table)return error('NOT_FOUND');
  // Food and decoration share a physical tabletop. Without per-slot kitchen
  // context, conservatively reserve the whole table while food is present.
  if(command.type==='surfacePlace'&&(next.schemaVersion>=3||kitchenOccupiedFurnitureIds!==undefined)){
   if(!validKitchenOccupiedFurnitureIds(kitchenOccupiedFurnitureIds,snapshot))return error('INVALID_KITCHEN_OCCUPANCY');
   if(kitchenOccupiedFurnitureIds.includes(table.id))return error('KITCHEN_OCCUPIED');
  }
  if(!integer(command.slot)||command.slot>3)return error('INVALID_COMMAND');
  if(!actors.some(a=>Math.max(table.x-a.x,0,a.x-(table.x+1))+Math.max(table.y-a.y,0,a.y-(table.y+1))===1))return error('TOO_FAR');
  const index=next.surfaceItems.findIndex(item=>item.furnitureId===table.id&&item.slot===command.slot);
  if(command.type==='surfacePlace'){
   if(!Object.hasOwn(INTERIOR_DECORATIONS,command.kind))return error('INVALID_COMMAND');if(index>=0)return error('OCCUPIED');if(next.decorationInventory[command.kind]<1)return error('ITEM_UNAVAILABLE');
   const transfer=planRoomSurfaceTransfer({table,slot:command.slot,incomingKind:command.kind,ownedCount:next.decorationInventory[command.kind],maxInventory});if(!transfer.ok)return error(transfer.code);
   next.decorationInventory[command.kind]=transfer.inventoryCount;next.surfaceItems.push({furnitureId:table.id,slot:command.slot,kind:transfer.heldKind});
  }else{if(index<0)return error('NOT_FOUND');const item=next.surfaceItems[index],transfer=planRoomSurfaceTransfer({table,slot:command.slot,existingKind:item.kind,ownedCount:next.decorationInventory[item.kind],maxInventory});if(!transfer.ok)return error(transfer.code);next.decorationInventory[item.kind]=transfer.inventoryCount;next.surfaceItems.splice(index,1);}
 }else if(command.type==='wall'||command.type==='floor'){
  const result=applySourceRoomFinish(next,command);if(!result.ok)return error(result.code);next.wallFinish=result.next.wallFinish;next.floorFinish=result.next.floorFinish;
 }else if(command.type==='place'){
  if(!Object.hasOwn(INTERIOR_CATALOG,command.kind)||next.schemaVersion<3&&isKitchenStationKind(command.kind)||next.schemaVersion<4&&command.kind==='fish_tank'||!integer(command.x)||!integer(command.y)||!rotations.includes(command.rotation))return error('INVALID_COMMAND');
  if(next.furniture.length>=maxItems||next.nextId===maxId)return error('ITEM_LIMIT');
  if(next.inventory[command.kind]<1)return error('ITEM_UNAVAILABLE');
  next.inventory[command.kind]--;next.furniture.push({id:`interior-${next.nextId++}`,kind:command.kind,x:command.x,y:command.y,rotation:command.rotation});
 }else{
  const i=next.furniture.findIndex(f=>f.id===command.id);if(i<0)return error('NOT_FOUND');const item=next.furniture[i];
  if(isKitchenStationKind(item.kind)||item.kind==='table'&&(next.schemaVersion>=3||kitchenOccupiedFurnitureIds!==undefined)){
   if(!validKitchenOccupiedFurnitureIds(kitchenOccupiedFurnitureIds,snapshot))return error('INVALID_KITCHEN_OCCUPANCY');
   if(kitchenOccupiedFurnitureIds.includes(item.id))return error('KITCHEN_OCCUPIED');
  }
  if(command.type==='reclaim'&&item.kind==='fish_tank'){if(!validFishTankOccupiedFurnitureIds(occupiedFishTankFurnitureIds,snapshot))return error('INVALID_FISH_TANK_OCCUPANCY');if(occupiedFishTankFurnitureIds.includes(item.id))return error('FISH_TANK_OCCUPIED');}
  if(command.type==='reclaim'){if(next.inventory[item.kind]===maxInventory)return error('INVENTORY_LIMIT');if(next.schemaVersion>=2){const returned=next.surfaceItems.filter(surface=>surface.furnitureId===item.id);for(const kind of Object.keys(INTERIOR_DECORATIONS)){const count=returned.filter(surface=>surface.kind===kind).length;if(next.decorationInventory[kind]+count>maxInventory)return error('INVENTORY_LIMIT');next.decorationInventory[kind]+=count;}next.surfaceItems=next.surfaceItems.filter(surface=>surface.furnitureId!==item.id);}next.inventory[item.kind]++;next.furniture.splice(i,1)}
  else if(command.type==='move'){if(!integer(command.x)||!integer(command.y))return error('INVALID_COMMAND');item.x=command.x;item.y=command.y}
  else{if(!rotations.includes(command.rotation))return error('INVALID_COMMAND');item.rotation=command.rotation}
 }
 const result=geometry(next);if(typeof result==='string')return error(result);
 if(furnishing&&!roomBedAccessChangeAllowed(snapshot,next,valid.solid,result.solid))return error('BED_SIDE_BLOCKED');
 if(furnishing&&actors.some(a=>result.solid.has(key(a))||!result.reached.has(key(a))))return error('ACTOR_BLOCKED');
 next.revision++;return {ok:true,next};
}
