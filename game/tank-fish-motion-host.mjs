/** Source TankFish motion, calibrated to the actual project's small aquarium.
 * All state is presentation-only and discarded with the scene. */
import {createTankFish,updateTankFish,tankFishWorldPosition} from './ported/objects/tank-fish.mjs';
import {FISH} from './fishing-store.mjs';
import {grassHostRandom} from './grass-host.mjs';
export const TANK_MOTION_BOUNDS=Object.freeze({x:0,y:0,width:320,height:192});
const aquarium=Object.fromEntries(Object.keys(FISH).map(id=>[id,`0/${id==='starlightEel'?'eel':'normal'}//////`]));
const fishData=Object.fromEntries(Object.entries(FISH).map(([id,v])=>[id,`${v.name}/${v.difficulty}/${v.difficulty===1?'smooth':v.difficulty===3?'dart':'mixed'}`]));
export function createProjectTankFishMotion({homeId,furnitureId,species,slot,tilesWide=2}){
 if(!Object.hasOwn(FISH,species)||!Number.isInteger(slot)||slot<0||slot>2||![homeId,furnitureId].every(v=>typeof v==='string'&&v))throw Error('INVALID_TANK_FISH_MOTION');
 const random=grassHostRandom(`tank-motion:${homeId}:${furnitureId}:${slot}:${species}`),providers={getAquariumData:()=>aquarium,getFishData:()=>fishData,getTankBounds:()=>TANK_MOTION_BOUNDS,getTankTilesWide:()=>tilesWide,getAquariumTexture:()=>({key:species,width:24,height:48}),nextInt:(a,b)=>a+Math.floor(random()*(b-a)),randomFloat:(a,b)=>a+random()*(b-a),nextDouble:random};
 let state=createTankFish({homeId,furnitureId},{itemId:species,qualifiedItemId:'(O)'+species,count:1,quality:0,objectType:true},providers),remainder=0;
 // Existing slot composition supplies a stable starting spread. Thereafter
 // source velocity, boundaries, dart timing and facing own the motion.
 state.position={x:80+slot*80,y:80+(slot%2)*22};
 return{get state(){return state;},position:()=>tankFishWorldPosition(state,providers),advance(deltaMs){if(!Number.isFinite(deltaMs)||deltaMs<=0)return[];remainder+=Math.min(deltaMs,100);const effects=[];while(remainder+1e-6>=1000/60){const next=updateTankFish(state,{elapsedSeconds:1/60},providers);state=next.state;effects.push(...next.intents);remainder-=1000/60;}return effects;}};
}
