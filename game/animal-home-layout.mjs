/**
 * Geometry and local placement records for animal homes.  This module does not
 * persist, charge materials, create homes or authorize multiplayer changes.
 * A caller must load fresh world state, supply all blockers, verify doorway
 * reachability, and commit layout, animal state and costs atomically.
 */
import {ANIMAL_HOMES, validateAnimalCare} from './animal-care.mjs';
import {PLANNED_FARM_BOUNDS} from './world-expansion.mjs';

// Provisional world-pixel geometry; replace alongside final in-world art.
// Anchors are the centre of the footprint, not the sprite's top-left corner.
export const ANIMAL_HOME_GEOMETRY = Object.freeze({
  coop:Object.freeze({width:192,height:144,doorOffset:96}),
  barn:Object.freeze({width:240,height:192,doorOffset:120})
});

const isRecord=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const isId=value=>typeof value==='string'&&/^[a-zA-Z0-9_-]{1,40}$/.test(value)&&
  !['__proto__','prototype','constructor'].includes(value);
const isRect=r=>isRecord(r)&&[r.x,r.y,r.width,r.height].every(Number.isFinite)&&r.width>0&&r.height>0;
const overlap=(a,b)=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;
const inside=(a,b)=>a.x>=b.x&&a.y>=b.y&&a.x+a.width<=b.x+b.width&&a.y+a.height<=b.y+b.height;
const invalid=(code,message)=>({ok:false,code,message});

export function animalHomeLayoutAt(type,x,y) {
  if (!Object.hasOwn(ANIMAL_HOME_GEOMETRY,type)||!Number.isSafeInteger(x)||!Number.isSafeInteger(y))
    throw new TypeError('动物住所位置无效。');
  const g=ANIMAL_HOME_GEOMETRY[type];
  return {footprint:{x:x-g.width/2,y:y-g.height/2,width:g.width,height:g.height},
    approach:{x,y:y+g.doorOffset}};
}

/** Legacy animal-care v1 snapshots contain no location; they stay unchanged.
 * Locations are a separate map and may be missing for existing homes. */
export function validateAnimalHomePositions(positions,animalCare) {
  validateAnimalCare(animalCare);
  if (!isRecord(positions)||Object.keys(positions).length>Object.keys(animalCare.homes).length)
    throw new TypeError('动物住所位置记录无效。');
  for (const [homeId,p] of Object.entries(positions)) {
    if (!isId(homeId)||!Object.hasOwn(animalCare.homes,homeId)||!isRecord(p)||
        Object.keys(p).sort().join(',')!=='x,y'||!Number.isSafeInteger(p.x)||!Number.isSafeInteger(p.y))
      throw new TypeError('动物住所位置记录无效。');
    const layout=animalHomeLayoutAt(animalCare.homes[homeId].type,p.x,p.y);
    if (!inside(layout.footprint,PLANNED_FARM_BOUNDS)) throw new TypeError('动物住所超出农场。');
  }
  return positions;
}

/** Advisory only. obstacles are world-space rectangles including all other
 * homes, structures, terrain, trees, roads, resources and actors. A doorway
 * clearance check cannot establish that the character can actually reach it. */
export function previewAnimalHomePlacement({homeType,x,y,obstacles,bounds=PLANNED_FARM_BOUNDS}) {
  if (!Object.hasOwn(ANIMAL_HOMES,homeType)||!Number.isSafeInteger(x)||!Number.isSafeInteger(y)||
      !isRect(bounds)||!Array.isArray(obstacles)||!obstacles.every(isRect))
    return invalid('INVALID_OCCUPANCY','无法确认住所位置或周边占用。');
  const layout=animalHomeLayoutAt(homeType,x,y),door={x:layout.approach.x-20,y:layout.approach.y-20,width:40,height:40};
  if (!inside(layout.footprint,bounds)||!inside(door,bounds)) return invalid('OUT_OF_BOUNDS','住所和门前空间须在农场内。');
  if (obstacles.some(o=>overlap(layout.footprint,o))) return invalid('OCCUPIED','住所位置已有物品或地形。');
  if (obstacles.some(o=>overlap(door,o))) return invalid('ENTRANCE_OCCUPIED','请为住所门前留出空间。');
  return {ok:true,code:'PREVIEW_OK',message:'还需确认入口通行、材料与存档。',layout};
}

/** Initialize an absent sidecar without changing the legacy animal snapshot.
 * Invalid or newer sidecars are rejected rather than silently reset. */
export function migrateAnimalHomeLayout(raw, animalCare) {
  validateAnimalCare(animalCare);
  if (raw===undefined) return {schemaVersion:1,positions:{}};
  if (!isRecord(raw)||Object.keys(raw).sort().join(',')!=='positions,schemaVersion'||raw.schemaVersion!==1)
    throw new TypeError('动物住所布局版本无效。');
  validateAnimalHomePositions(raw.positions,animalCare);
  return {schemaVersion:1,positions:Object.fromEntries(Object.entries(raw.positions).map(([key,p])=>[key,{x:p.x,y:p.y}]))};
}

/** Prepare a local position change without mutating either input. All supplied
 * obstacles must be from the same fresh snapshot; existing placed animal homes
 * and their doorway clearances are included automatically. This result is not
 * authorization to save: callers must also validate pathfinding, ownership,
 * concurrent world changes and, when constructing, charge costs atomically. */
export function planAnimalHomeMove({layoutState,animalCare,homeId,x,y,obstacles,bounds=PLANNED_FARM_BOUNDS}) {
  const state=migrateAnimalHomeLayout(layoutState,animalCare);
  if (!isId(homeId)||!Object.hasOwn(animalCare.homes,homeId))
    return invalid('HOME_NOT_FOUND','找不到这座住所。');
  if (!Array.isArray(obstacles)||!isRect(bounds)||!inside(bounds,PLANNED_FARM_BOUNDS))
    return invalid('INVALID_OCCUPANCY','无法确认周边占用。');
  const otherHomes=[];
  for (const [key,p] of Object.entries(state.positions)) {
    if (key===homeId) continue;
    const other=animalHomeLayoutAt(animalCare.homes[key].type,p.x,p.y);
    otherHomes.push(other.footprint,{x:other.approach.x-20,y:other.approach.y-20,width:40,height:40});
  }
  const preview=previewAnimalHomePlacement({homeType:animalCare.homes[homeId].type,x,y,obstacles:[...obstacles,...otherHomes],bounds});
  if (!preview.ok) return preview;
  state.positions[homeId]={x,y};
  return {ok:true,code:'MOVE_PLANNED',layoutState:state,layout:preview.layout};
}

/** Remove a position only after the corresponding home was removed through
 * the animal-care rules (which reject removal while occupied). Both snapshots
 * must be validated and committed together by the caller. */
export function reconcileRemovedAnimalHome({layoutState,previousCare,nextCare,homeId}) {
  const state=migrateAnimalHomeLayout(layoutState,previousCare);
  validateAnimalCare(nextCare);
  if (!isId(homeId)||!Object.hasOwn(previousCare.homes,homeId)||Object.hasOwn(nextCare.homes,homeId))
    throw new TypeError('无法确认动物住所已移除。');
  delete state.positions[homeId];
  validateAnimalHomePositions(state.positions,nextCare);
  return state;
}
