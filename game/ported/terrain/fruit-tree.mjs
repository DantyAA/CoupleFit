/** FruitTree.cs mechanics with host-owned catalog, items, world and rendering.
 * Network fields/texture loads/audio/particles are intents, never engine globals.
 */
import {normalizeCropData} from '../farming/crop-data.mjs';
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x),integer=(x,min=0)=>Number.isSafeInteger(x)&&x>=min,string=x=>typeof x==='string'&&x.length>0,copy=x=>structuredClone(x);
const fail=m=>{throw new TypeError(m??'Invalid fruit tree input');};
export const FRUIT_TREE_NET_FIELDS=Object.freeze(['growthStage','dataId','daysUntilMature','fruits','struckByLightningCountdown','health','flipped','stump','greenHouseTileTree','shakeLeft','falling','lastPlayerToHit','growthRate']);
export const FRUIT_TREE_CONSTANTS=Object.freeze({DaysUntilMaturity:28,maxFruits:3,startingHealth:10,treeStage:4});
function roll(rng){if(typeof rng!=='function')fail('Fruit tree random provider required');const n=rng();if(!Number.isFinite(n)||n<0||n>=1)fail('Invalid fruit tree random');return n;}
function range(rng,min,max){return min+Math.floor(roll(rng)*(max-min+1));}
function tile(p){if(!object(p)||!integer(p.x)||!integer(p.y))fail('Invalid fruit tree tile');return {x:p.x,y:p.y};}
export function fruitTreeGrowthStageToDays(stage){if(!Number.isSafeInteger(stage))fail();return ({4:0,3:7,2:14,1:21})[Math.min(stage,4)]??28;}
export function fruitTreeDaysToGrowthStage(days){if(!Number.isSafeInteger(days))fail();return days<=0?4:days<=7?3:days<=14?2:days<=21?1:0;}
export function normalizeFruitTreeData(raw){
 if(!object(raw))fail();const d={PlantableLocationRules:null,DisplayName:null,Seasons:[],Fruit:null,Texture:null,TextureSpriteRow:0,CustomFields:null,...copy(raw)};
 if(Object.keys(d).some(k=>!['PlantableLocationRules','DisplayName','Seasons','Fruit','Texture','TextureSpriteRow','CustomFields'].includes(k))||!Array.isArray(d.Seasons)||!d.Seasons.every(s=>['spring','summer','autumn','winter'].includes(s))||!integer(d.TextureSpriteRow)||[d.DisplayName,d.Texture].some(v=>v!==null&&typeof v!=='string'))fail('Invalid fruit tree catalog data');
 if(d.Fruit!==null){if(!Array.isArray(d.Fruit)||d.Fruit.length>256)fail();d.Fruit=d.Fruit.map(entry=>{if(!object(entry))fail();const drop={Chance:1,Condition:null,Season:null,...entry};if(!Number.isFinite(drop.Chance)||drop.Chance<0||drop.Chance>1||drop.Condition!==null&&typeof drop.Condition!=='string'||drop.Season!==null&&!['spring','summer','autumn','winter'].includes(drop.Season))fail('Invalid fruit tree fruit rule');return drop;});}
 if(d.CustomFields!==null&&(!object(d.CustomFields)||!Object.values(d.CustomFields).every(x=>typeof x==='string')))fail();
 if(d.PlantableLocationRules!==null)d.PlantableLocationRules=normalizeCropData({PlantableLocationRules:d.PlantableLocationRules}).PlantableLocationRules;return d;
}
export function fruitTreeData(catalog,id){if(!object(catalog)||id!==null&&typeof id!=='string')fail();return id!==null&&Object.hasOwn(catalog,id)?normalizeFruitTreeData(catalog[id]):null;}
export function fruitTreeDisplayName(data,{parseText}={}){const name=data===null?null:normalizeFruitTreeData(data).DisplayName;if(name===null)return '未知果树';if(parseText===undefined)return name;const result=parseText(name);if(result===null)return '未知果树';if(typeof result!=='string')fail();return result;}
export function fruitTreeTextureIntent(data,previousTextureName=null){const d=data===null?null:normalizeFruitTreeData(data),texture=d?.Texture??'couplefit-fruit-tree-default';return {texture,row:d?.TextureSpriteRow??0,needsLoad:texture!==previousTextureName};}
export function createFruitTree({id,dataId=null,tile:where,growthStage=0,growthRate=1,flipped=false}={}){
 if(!string(id)||dataId!==null&&!string(dataId)||!integer(growthStage)||!integer(growthRate,1)||typeof flipped!=='boolean')fail();
 return {id,dataId,tile:tile(where),growthStage:Math.min(growthStage,4),daysUntilMature:fruitTreeGrowthStageToDays(growthStage),growthRate,fruits:[],struckByLightningCountdown:0,health:10,flipped,stump:false,greenHouseTileTree:false,shakeLeft:false,falling:false,lastPlayerToHit:null,destroy:false,shakeRotation:0,maxShake:0,alpha:1,shakeTimer:0};
}
export function validateFruitTree(s){
 if(!object(s)||!string(s.id)||s.dataId!==null&&!string(s.dataId)||!integer(s.growthStage)||s.growthStage>4||!Number.isSafeInteger(s.daysUntilMature)||!integer(s.growthRate,1)||!Array.isArray(s.fruits)||s.fruits.length>3||s.fruits.some(i=>!object(i)||!string(i.id)||!integer(i.stack,1)||!integer(i.quality))||!integer(s.struckByLightningCountdown)||!Number.isFinite(s.health)||Math.abs(s.health)>Number.MAX_SAFE_INTEGER||['flipped','stump','greenHouseTileTree','shakeLeft','falling','destroy'].some(k=>typeof s[k]!=='boolean')||s.lastPlayerToHit!==null&&!string(s.lastPlayerToHit)||!['shakeRotation','maxShake','alpha','shakeTimer'].every(k=>Number.isFinite(s[k]))||s.maxShake<0||s.alpha<0||s.alpha>1)fail('Invalid fruit tree state');tile(s.tile);return s;
}
function context(ctx){if(!object(ctx)||!['spring','summer','autumn','winter'].includes(ctx.season)||typeof ctx.ignoreSeasons!=='boolean')fail('Invalid fruit tree location');return ctx;}
export function fruitTreeIsInSeason(data,ctx){context(ctx);return ctx.ignoreSeasons||data!==null&&normalizeFruitTreeData(data).Seasons.includes(ctx.season);}
export function fruitTreeIsWinter(ctx){context(ctx);return !ctx.ignoreSeasons&&ctx.season==='winter';}
export function fruitTreeQuality(s){validateFruitTree(s);return s.struckByLightningCountdown>0||s.daysUntilMature>=0?0:[0,1,2,4][Math.min(3,Math.trunc(s.daysUntilMature/-112))];}
export function fruitTreeIsPassable(s){validateFruitTree(s);return s.health<=-99;}
export function fruitTreeBoundingBox(s,{cellSize=64}={}){validateFruitTree(s);if(!Number.isFinite(cellSize)||cellSize<=0)fail();return {x:s.tile.x*cellSize,y:s.tile.y*cellSize,width:cellSize,height:cellSize};}
export function fruitTreeRenderBounds(s,{cellSize=64}={}){const box=fruitTreeBoundingBox(s,{cellSize});return s.stump||s.growthStage<4?{x:box.x,y:box.y-cellSize,width:cellSize,height:cellSize*2}:{x:box.x-cellSize,y:box.y-cellSize*5,width:cellSize*3,height:cellSize*7};}
export function fruitTreeTooClose(where,trees,{fruitTreesOnly=false}={}){const t=tile(where);if(!Array.isArray(trees)||typeof fruitTreesOnly!=='boolean')fail();return trees.some(other=>{if(!object(other)||!['fruit','ordinary'].includes(other.type))fail();const p=tile(other.tile);return (other.type==='fruit'||!fruitTreesOnly)&&Math.abs(t.x-p.x)<=2&&Math.abs(t.y-p.y)<=2;});}
/** Tile occupancy resolver excludes farmers/characters. Empty HoeDirt and
 * source artifact spots do not impede growth, unlike actual planted crops. */
export function fruitTreeGrowthBlocked(where,occupancyAt){const p=tile(where);if(typeof occupancyAt!=='function')fail('Fruit tree occupancy resolver required');for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;const o=occupancyAt(p.x+dx,p.y+dy);if(!object(o)||typeof o.occupied!=='boolean'||typeof o.emptyHoeDirt!=='boolean'||o.itemId!==null&&typeof o.itemId!=='string')fail('Unresolved fruit tree occupancy');if(o.occupied&&!o.emptyHoeDirt&&o.itemId!=='(O)590')return true;}return false;}
function produceFruit(s,drop,{ctx,rng,checkCondition,resolveItem}){
 if(roll(rng)>=drop.Chance)return null;
 if(drop.Condition!==null){if(typeof checkCondition!=='function')fail('Fruit tree condition resolver required');const result=checkCondition(drop.Condition,{ignoreSeasonQueries:ctx.ignoreSeasons,location:copy(ctx)});if(typeof result!=='boolean')fail('Unresolved fruit tree condition');if(!result)return null;}
 if(drop.Season!==null&&!ctx.ignoreSeasons&&drop.Season!==ctx.season)return null;
 if(typeof resolveItem!=='function')fail('Fruit tree item resolver required');const item=resolveItem(copy(drop),{location:copy(ctx),rng});if(item===null)return null;if(!object(item)||!string(item.id)||!integer(item.stack,1))fail('Invalid fruit tree produced item');return {...copy(item),quality:fruitTreeQuality(s)};
}
export function tryAddFruitTreeFruit(input,data,options){validateFruitTree(input);const ctx=context(options.ctx),s=copy(input),d=data===null?null:normalizeFruitTreeData(data);if(!s.stump&&s.growthStage>=4&&(fruitTreeIsInSeason(d,ctx)||s.struckByLightningCountdown>0&&!fruitTreeIsWinter(ctx))&&s.fruits.length<3){for(const drop of d?.Fruit??[]){const item=produceFruit(s,drop,options);if(item!==null){s.fruits.push(item);return {state:s,added:true};}}}return {state:s,added:false};}
export function fruitTreeDayUpdate(input,data,{ctx,growthBlocked=false,rng,checkCondition,resolveItem}={}){
 validateFruitTree(input);context(ctx);if(typeof growthBlocked!=='boolean')fail();const s=copy(input),effects=[];if(s.health<=-99)s.destroy=true;
 if(s.struckByLightningCountdown>0&&--s.struckByLightningCountdown===0)s.fruits=[];
 if(!growthBlocked||s.daysUntilMature<=0){if(s.daysUntilMature>28)s.daysUntilMature=28;if(!Number.isSafeInteger(s.daysUntilMature-s.growthRate))fail('Fruit tree age limit');s.daysUntilMature-=s.growthRate;s.growthStage=fruitTreeDaysToGrowthStage(s.daysUntilMature);}
 else if(s.growthStage!==4)effects.push({type:'growth-warning',id:s.id});
 if(s.stump)s.fruits=[];else {const produced=tryAddFruitTreeFruit(s,data,{ctx,rng,checkCondition,resolveItem});s.fruits=produced.state.fruits;}return {state:s,effects};
}
export function fruitTreeSeasonUpdate(input,data,{ctx,onLoad=false}={}){validateFruitTree(input);if(typeof onLoad!=='boolean')fail();const s=copy(input);if(!fruitTreeIsInSeason(data,ctx)&&!onLoad)s.fruits=[];return {state:s,removed:false};}
function outcome(s){return {state:copy(s),removed:false,drops:[],effects:[],reason:null};}
function fruitDrop(item,reason){return {itemId:item.id,count:item.stack,item:copy(item),reason};}
function dropFruits(out){const s=out.state,q=fruitTreeQuality(s);for(const item of s.fruits)out.drops.push(fruitDrop(s.struckByLightningCountdown>0?{id:'coal',stack:1,quality:q}:{...item,quality:q},'shake'));s.fruits=[];}
export function shakeFruitTree(input,{ctx,playerX,playerTileX,force=false,rng,stillPresent=true}={}){
 validateFruitTree(input);context(ctx);if(!Number.isFinite(playerX)||!Number.isSafeInteger(playerTileX)||typeof force!=='boolean'||typeof stillPresent!=='boolean')fail();const out=outcome(input),s=out.state;if(s.destroy){out.removed=true;out.reason='already-destroyed';return out;}
 if((s.maxShake===0||force)&&s.growthStage>=3&&!s.stump){s.shakeLeft=playerX>(s.tile.x+.5)||playerTileX===s.tile.x&&roll(rng)<.5;s.maxShake=s.growthStage>=4?Math.PI/128:Math.PI/64;out.effects.push({type:'shake',id:s.id});
  if(s.growthStage>=4){if(roll(rng)<.66&&!fruitTreeIsWinter(ctx))out.effects.push({type:'leaves',count:range(rng,1,5)});if(!stillPresent)return out;dropFruits(out);}
  else if(roll(rng)<.66&&!fruitTreeIsWinter(ctx))out.effects.push({type:'leaves',count:range(rng,1,2)});
 }else if(s.stump)s.shakeTimer=100;return out;
}
/** playerX is in tile-space, not pixels. Host must convert its actor centre. */
export function fruitTreeUseAction(input,options){const out=shakeFruitTree(input,options);if(input.maxShake===0&&!input.stump&&input.growthStage>=3&&!fruitTreeIsWinter(options.ctx))out.effects.unshift({type:'sound',id:'leafrustle'});out.handled=true;return out;}
/** Completes the landing reward once; host persists falling=false together with
 * wood/sap. The renderer calls this only at its falling-animation terminal edge. */
export function finishFruitTreeFall(input,{lumberjack=false}={}){validateFruitTree(input);if(typeof lumberjack!=='boolean')fail();const out=outcome(input),s=out.state;if(s.destroy){out.removed=true;out.reason='already-destroyed';return out;}if(!s.falling){out.reason='not-falling';return out;}s.falling=false;s.maxShake=0;if(s.health<=0)s.health=-100;out.drops.push(fruitDrop({id:'wood',stack:lumberjack?15:12,quality:0},'fallen-tree'),fruitDrop({id:'sap',stack:10,quality:0},'fallen-tree'));out.effects.push({type:'sound',id:'treethud'},{type:'leaves',min:90,max:119});return out;}
export function fruitTreeToolAction(input,{tool=null,explosion=0,ctx,playerX,playerTileX,rng,foragingLevel=0,lumberjack=false}={}){
 validateFruitTree(input);context(ctx);if(!Number.isSafeInteger(explosion)||!integer(foragingLevel)||typeof lumberjack!=='boolean')fail();const out=outcome(input),s=out.state;
 if(s.destroy){out.removed=true;out.reason='already-destroyed';return out;}
 if(s.health<=-99||tool?.type==='melee'){out.reason='invalid-target-or-tool';return out;}
 if(tool!==null&&(!object(tool)||!['axe','pickaxe','hoe','other'].includes(tool.type)||!integer(tool.level)||!string(tool.ownerId)||typeof tool.shaving!=='boolean'))fail('Invalid fruit tree tool');
 const level=tool?.level??0,baseName=tool?.baseName??({axe:'Axe',pickaxe:'Pickaxe',hoe:'Hoe',other:'Other'})[tool?.type]??'';if(typeof baseName!=='string')fail();
 const saplingDrop=()=>{if(s.dataId!==null)out.drops.push(fruitDrop({id:`sapling:${s.dataId}`,stack:1,quality:fruitTreeQuality(s)},'uprooted'));};
 if(s.growthStage>=4){if(tool?.type!=='axe'&&explosion<=0){out.reason='axe-required';return out;}if(tool?.type==='axe'){s.lastPlayerToHit=tool.ownerId;dropFruits(out);out.effects.push({type:'sound',id:'axchop'});}
  const shaken=shakeFruitTree(s,{ctx,playerX,playerTileX,force:true,rng});Object.assign(s,shaken.state);out.drops.push(...shaken.drops);out.effects.push(...shaken.effects);
  const damage=explosion>0?explosion:([1,1.25,1.67,2.5,5][level]??level+1);s.health-=damage;
  if(tool?.type==='axe'&&tool.shaving&&roll(rng)<=damage/5)out.drops.push(fruitDrop({id:'wood',stack:1,quality:0},'shaving'));
  if(s.health<=0){if(!s.stump){s.stump=true;s.health=5;s.falling=true;s.shakeLeft=tool===null||playerX>s.tile.x+.5;out.effects.push({type:'fall',id:s.id});}else{s.health=-100;saplingDrop();out.drops.push(fruitDrop({id:'sap',stack:tool===null?2:1,quality:0},'stump'));if(tool!==null)out.drops.push(fruitDrop({id:'wood',stack:ctx.multiplayer?(lumberjack?5:4):(lumberjack?6:5),quality:0},'stump'));out.effects.push({type:'stump-break'});}}
 }else if(s.growthStage>=3){if(!baseName.includes('Ax')&&explosion<=0){out.reason='axe-required';return out;}const damage=explosion>0?explosion:([2,2.5,3.34,5,10][level]??1);let debris=0;while(tool!==null&&roll(rng)<damage*.08+foragingLevel/200){if(++debris>4096)throw new RangeError('Fruit tree debris random stream limit');}if(debris)out.drops.push(fruitDrop({id:'wood',stack:debris,quality:0},'chop'));s.health-=damage;out.effects.push({type:'sound',id:'axchop'},{type:'shake',id:s.id});if(s.health<=0){saplingDrop();s.destroy=true;out.removed=true;}}
 else if(s.growthStage>=1){if(explosion>0){s.destroy=true;out.removed=true;}else if(['axe','pickaxe','hoe'].includes(tool?.type)){if(baseName.includes('Axe')&&roll(rng)<foragingLevel/10)out.drops.push(fruitDrop({id:'wood',stack:1,quality:0},'uprooted'));saplingDrop();s.destroy=true;out.removed=true;out.effects.push({type:'uproot'});}}
 else if(explosion>0||['Axe','Pick','Hoe'].some(name=>baseName.includes(name))){if(explosion<=0)saplingDrop();s.destroy=true;out.removed=true;out.effects.push({type:'uproot'});}
 return out;
}
/** One fixed visual tick; leaf physics/smoke are renderer intents. A landing
 * outcome must be committed by host once, never awarded by a tween callback twice. */
export function tickFruitTree(input,{elapsedMilliseconds=16,playerBehind=false,lumberjack=false,leavesRemaining=0}={}){
 validateFruitTree(input);if(!Number.isFinite(elapsedMilliseconds)||elapsedMilliseconds<0||typeof playerBehind!=='boolean'||!integer(leavesRemaining))fail();let out=outcome(input),s=out.state;if(s.destroy){out.removed=true;return out;}s.alpha=Math.min(1,s.alpha+.05);if(s.shakeTimer>0)s.shakeTimer-=elapsedMilliseconds;
 if(s.growthStage>=4&&!s.falling&&!s.stump&&playerBehind)s.alpha=Math.max(.4,s.alpha-.09);
 if(s.falling){s.shakeRotation+=(s.shakeLeft?-1:1)*s.maxShake*s.maxShake;s.maxShake+=.0015339808;if(Math.abs(s.shakeRotation)>Math.PI/2){const finished=finishFruitTreeFall(s,{lumberjack});out=finished;s=out.state;}}
 else if(s.maxShake>0){const speed=s.growthStage>=4?.005235988:Math.PI/200;s.shakeRotation+=(s.shakeLeft?-1:1)*speed;if(s.shakeRotation<=-s.maxShake)s.shakeLeft=false;else if(s.shakeRotation>=s.maxShake)s.shakeLeft=true;s.maxShake=Math.max(0,s.maxShake-(s.growthStage>=4?.0010226539:.0030679617));}
 if(s.struckByLightningCountdown>0)out.effects.push({type:'lightning-smoke',chance:.01});if(s.health<=-99&&!s.falling&&leavesRemaining===0){s.destroy=true;out.removed=true;}return out;
}
export function fruitTreeDrawIntent(s,data,{ctx,cellSize=64,menu=false}={}){validateFruitTree(s);context(ctx);return {id:s.id,dataId:s.dataId,...fruitTreeTextureIntent(data),stage:s.growthStage,season:ctx.ignoreSeasons?'summer':ctx.season,flipped:s.flipped,stump:s.stump,falling:s.falling,rotation:s.shakeRotation,alpha:s.alpha,grey:s.struckByLightningCountdown>0,greenHouseStone:s.greenHouseTileTree,bounds:fruitTreeBoundingBox(s,{cellSize}),renderBounds:fruitTreeRenderBounds(s,{cellSize}),depth:(s.tile.y+1)*cellSize,menu,fruits:s.fruits.map((i,index)=>{const r=cellSize/64,x=s.tile.x,y=s.tile.y,positions=[{x:x*cellSize-cellSize+(x*200%64)/2*r,y:y*cellSize-3*cellSize-(x%64)/3*r},{x:x*cellSize+cellSize/2,y:y*cellSize-4*cellSize+(x*232%64)/3*r},{x:x*cellSize+(x*200%64)/3*r,y:y*cellSize-2.5*cellSize+(x*200%64)/3*r}];return {itemId:s.struckByLightningCountdown>0?'coal':i.id,index,quality:fruitTreeQuality(s),position:positions[index]};})};}

export function fruitTreeIsActionable(){return true;}
export function tryGetFruitTreeData(catalog,id){const data=fruitTreeData(catalog,id);return {found:data!==null,data};}
export function setFruitTreeGreenHouseTile(input,value){validateFruitTree(input);if(typeof value!=='boolean')fail();return {...copy(input),greenHouseTileTree:value};}
export function strikeFruitTreeLightning(input,days=4){validateFruitTree(input);if(!integer(days,1))fail();return {...copy(input),struckByLightningCountdown:days,fruits:[]};}
