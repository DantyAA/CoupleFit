/** ResourceClump.cs mechanical adapter. No storage, engine globals or health
 * records. Host commits returned state and resolved drops in one transaction.
 * Visual effects are intents; their random particle layout stays in the engine.
 */
export const RESOURCE_CLUMP_TYPES = Object.freeze({stump:600,hollowLog:602,meteorite:622,boulder:672,mineRock1:752,mineRock2:754,mineRock3:756,mineRock4:758,quarryBoulder:148});
const supported = new Set([...Object.values(RESOURCE_CLUMP_TYPES),44,46]);
const stone = new Set([148,672,752,754,756,758]);
const mine = new Set([752,754,756,758]);
const types = new Set(['axe','pickaxe','hoe','wateringCan','melee','other']);
const integer = n => Number.isSafeInteger(n) && n >= 0;
const record = o => o !== null && typeof o === 'object' && !Array.isArray(o);
const invalid = message => {throw new TypeError(message);};
function position(tile){if(!record(tile)||!Number.isSafeInteger(tile.x)||!Number.isSafeInteger(tile.y))invalid('Invalid resource clump tile');}
function footprint(s){if(!record(s)||!Number.isSafeInteger(s.width)||s.width<1||!Number.isSafeInteger(s.height)||s.height<1)invalid('Invalid resource clump size');position(s.tile);}
export function resourceClumpDefaultHealth(parentSheetIndex){
 if(!Number.isSafeInteger(parentSheetIndex))invalid('Invalid resource clump type');
 if(parentSheetIndex===600||parentSheetIndex===672)return 10;
 if(parentSheetIndex===148||parentSheetIndex===602||parentSheetIndex===622)return 20;
 if(mine.has(parentSheetIndex))return 8;
 return 1;
}
export function validateResourceClump(s){
 footprint(s);
 if(!supported.has(s.parentSheetIndex)||!Number.isFinite(s.health)||!(s.textureName===null||typeof s.textureName==='string')||!integer(s.lastToolHitTicker)||!Number.isFinite(s.shakeTimer)||typeof s.needsUpdate!=='boolean'||typeof s.destroyed!=='boolean')invalid('Invalid resource clump state');
 return s;
}
export function createResourceClump({parentSheetIndex,width,height,tile,health=null,textureName=null}={}){
 return validateResourceClump({parentSheetIndex,width,height,tile:{...tile},textureName,health:health??resourceClumpDefaultHealth(parentSheetIndex),lastToolHitTicker:0,shakeTimer:0,needsUpdate:true,destroyed:false});
}
/** Structural footprint helpers also accept derived GiantCrop host records. */
export function resourceClumpBoundingBox(s,{tileSize=64}={}){
 footprint(s);if(!Number.isFinite(tileSize)||tileSize<=0)invalid('Invalid tile size');
 const box={x:s.tile.x*tileSize,y:s.tile.y*tileSize,width:s.width*tileSize,height:s.height*tileSize};
 if(!Object.values(box).every(Number.isFinite))throw new RangeError('Resource clump bounds overflow');return box;
}
export function resourceClumpOccupiesTile(s,x,y){footprint(s);if(!Number.isSafeInteger(x)||!Number.isSafeInteger(y))invalid('Invalid target tile');return x>=s.tile.x&&x-s.tile.x<s.width&&y>=s.tile.y&&y-s.tile.y<s.height;}
export function resourceClumpIsPassable(){return false;}
export function resourceClumpTexture(s){validateResourceClump(s);return s.textureName??'objectSpriteSheet';}
export function resourceClumpDrawState(s){
 validateResourceClump(s);return {tile:{...s.tile},width:s.width,height:s.height,parentSheetIndex:s.parentSheetIndex,textureName:s.textureName,offsetX:s.shakeTimer>0?Math.sin(Math.PI*2/s.shakeTimer)*4:0,depth:(s.tile.y+1)*64/10000+s.tile.x/100000,visible:!s.destroyed};
}
export function resourceClumpUseAction(s,{justRightClicked=false}={}){
 validateResourceClump(s);if(typeof justRightClicked!=='boolean')invalid('Invalid resource clump input');
 if(s.destroyed)return {handled:false,haltAfterCheck:false,description:null};
 if(!justRightClicked)return {handled:false,haltAfterCheck:false,description:null};
 const description=({602:'hollow-log',672:'boulder',622:'meteorite'})[s.parentSheetIndex]??null;
 return {handled:description!==null,haltAfterCheck:null,description};
}
export function tickResourceClump(s,elapsedMilliseconds){
 validateResourceClump(s);if(!Number.isFinite(elapsedMilliseconds)||elapsedMilliseconds<0)invalid('Invalid resource clump elapsed time');
 const state={...s,tile:{...s.tile}};
 // Source checks the timer before decrementing; update stops on the next tick.
 if(state.shakeTimer>0)state.shakeTimer-=elapsedMilliseconds;else state.needsUpdate=false;
 return validateResourceClump(state);
}
function toolContext(tool){
 if(tool===null)return;
 if(!record(tool)||!types.has(tool.type)||!integer(tool.level)||!integer(tool.swingTicker)||!(typeof tool.ownerId==='string'&&tool.ownerId.length>0)||tool.professions!==undefined&&(!Array.isArray(tool.professions)||!tool.professions.every(integer))||tool.shaving!==undefined&&typeof tool.shaving!=='boolean')invalid('Invalid resource clump tool');
}
function roll(fn,name){if(typeof fn!=='function')invalid(`Missing ${name} random provider`);const v=fn();if(!Number.isFinite(v)||v<0||v>=1)invalid(`Invalid ${name} random value`);return v;}
function options(c){
 const o={multiplayer:false,isLocalPlayer:true,secretNotesUnlocked:false,qiBeanRule:false,...c};
 for(const key of ['multiplayer','isLocalPlayer','secretNotesUnlocked','qiBeanRule'])if(typeof o[key]!=='boolean')invalid(`Invalid ${key}`);
 return o;
}
function result(s){return {state:{...s,tile:{...s.tile}},removed:false,drops:[],experience:[],stats:[],effects:[],reason:null};}
function addDrop(out,c,itemId,count,ownerId=null){
 if(typeof c.resolveItem!=='function')invalid('Missing resource clump item resolver');
 const item=c.resolveItem(itemId,count);if(!record(item))invalid(`Unresolved resource clump item ${itemId}`);
 out.drops.push({itemId,count,ownerId,item});
}
function appendDestroy(out,tool,c){
 const s=out.state,id=s.parentSheetIndex,ownerId=tool?.ownerId??null;
 if(tool&&c.secretNotesUnlocked&&roll(c.rng,'gameplay')<.05){
  if(typeof c.createSecretNote!=='function')invalid('Missing secret note provider');
  const note=c.createSecretNote({ownerId,tile:{...s.tile}});
  if(note!==null){if(!record(note))invalid('Invalid secret note');out.drops.push({itemId:null,count:1,ownerId,item:note});}
 }
 if(id===600||id===602){
  if(tool===null){out.reason='tool-required';return out;}
  if(c.isLocalPlayer)out.stats.push({key:'StumpsChopped',amount:1,ownerId});
  out.experience.push({skill:'foraging',amount:25,ownerId});
  let amount=id===602?8:2;
  if(tool.professions?.includes(12)){if(amount===8)amount=10;else if(roll(c.seededRng,'seeded')<.5)amount++;}
  addDrop(out,c,'(O)709',amount,ownerId);
  out.effects.push({type:'sound',key:'stumpCrack'},{type:'stump-break'},{type:'radial-debris',debrisType:34,min:4,maxExclusive:9,resource:false});
  if(roll(c.seededRng,'seeded')<.1)addDrop(out,c,'(O)292',1,ownerId);
  if(roll(c.rng,'gameplay')<=.25&&c.qiBeanRule)addDrop(out,c,'(O)890',1,ownerId);
 }else if(stone.has(id)){
  if(tool===null){out.reason='tool-required';return out;}
  addDrop(out,c,'(O)390',id===672?15:10,ownerId);
  out.effects.push({type:'sound',key:'boulderBreak'},{type:'radial-debris',debrisType:32,min:6,maxExclusive:12,resource:false},{type:'stone-break',color:({752:[188,119,98],754:[168,120,95],756:[67,189,238],758:[67,189,238]})[id]??[255,255,255]});
 }else if(id===622){
  if(tool===null){out.reason='tool-required';return out;}
  addDrop(out,c,'(O)386',10,ownerId);addDrop(out,c,'(O)390',8,ownerId);addDrop(out,c,'(O)749',2,ownerId);
  if(roll(c.meteoriteRng,'meteorite')<.25)addDrop(out,c,'(O)74',1,ownerId);
  out.effects.push({type:'sound',key:'boulderBreak'},{type:'radial-debris',debrisType:32,min:6,maxExclusive:12,resource:false},{type:'meteorite-break',cells:[[0,0],[1,0],[1,1],[0,1]],center:true});
 }else if(id===44||id===46){
  if(tool)out.experience.push({skill:'foraging',amount:15,ownerId});
  addDrop(out,c,'(O)Moss',2+Math.floor(roll(c.seededRng,'seeded')*2),ownerId);
  addDrop(out,c,'(O)771',2+Math.floor(roll(c.seededRng,'seeded')*2),ownerId);
  if(roll(c.seededRng,'seeded')<.05)addDrop(out,c,'(O)MossySeed',1,ownerId);
  out.effects.push({type:'moss-break',cells:[[0,0],[0,1],[1,0],[1,1]],color:[0,128,0]});
 }
 out.state.destroyed=true;out.removed=true;out.reason='destroyed';return out;
}
/** Direct source destroy adapter. Host must still remove the map entry only
 * after committing these drops; destroyed state makes retries produce no items. */
export function destroyResourceClump(s,tool=null,context={}){
 validateResourceClump(s);toolContext(tool);const out=result(s);if(s.destroyed){out.reason='already-destroyed';return out;}
 return appendDestroy(out,tool,options(context));
}
export function performResourceClumpToolAction(s,tool=null,context={}){
 validateResourceClump(s);toolContext(tool);const out=result(s),c=options(context),id=s.parentSheetIndex;
 if(s.destroyed){out.reason='already-destroyed';return out;}
 if(tool===null){out.reason='no-tool';return out;}
 if(s.lastToolHitTicker===tool.swingTicker){out.reason='duplicate-swing';return out;}
 out.state.lastToolHitTicker=tool.swingTicker;
 let requiredType=null,minLevel=0,radialDebris=12;
 if(id===600){requiredType='axe';minLevel=1;}
 else if(id===602){requiredType='axe';minLevel=2;}
 else if(id===148||id===622){requiredType='pickaxe';minLevel=3;radialDebris=14;}
 else if(id===672){requiredType='pickaxe';minLevel=2;radialDebris=14;}
 else if(mine.has(id)){requiredType='pickaxe';radialDebris=14;}
 else if(id===44||id===46){radialDebris=36;}
 if(requiredType&&tool.type!==requiredType){out.reason='wrong-tool';return out;}
 if(tool.level<minLevel){
  out.reason='tool-level';out.effects.push({type:'tool-warning',requiredType,minLevel},{type:'sound',key:requiredType==='axe'?'axe':'clubhit'});
  if(requiredType==='pickaxe')out.effects.push({type:'sound',key:'clank'});
  out.effects.push({type:'player-jitter',strength:1});return out;
 }
 if(mine.has(id)){out.state.shakeTimer=500;out.state.needsUpdate=true;}
 else if(id===44||id===46)out.state.shakeTimer=500;
 const power=Math.max(1,(tool.level+1)*.75);if(!Number.isFinite(power))throw new RangeError('Resource clump damage overflow');
 out.state.health-=power;
 out.effects.push({type:'sound',key:id===44||id===46?(out.state.health<=0?'cut':'weed_cut'):requiredType==='axe'?'axchop':'hammer'});
 if(tool.type==='axe'&&tool.shaving&&(id===600||id===602)&&roll(c.rng,'gameplay')<=power/12)addDrop(out,c,'(O)709',1,tool.ownerId);
 out.effects.push({type:'radial-debris',debrisType:radialDebris,min:4,maxExclusive:9,resource:false});
 if(out.state.health<=0)return appendDestroy(out,tool,c);
 out.state.shakeTimer=100;out.state.needsUpdate=true;out.reason='damaged';return out;
}
