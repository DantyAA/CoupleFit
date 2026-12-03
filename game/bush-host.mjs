/** Own item names/art contract; no storage. Apply inventory and bush state plans
 * together inside the authoritative farm transaction. */
import {BUSH_ITEMS,createBush,validateBush,bushInBloom,bushRenderPlan,applyBushCommand,BushError} from './ported/terrain/bush.mjs';
export const BUSH_ITEM_CATALOG=Object.freeze({
 teaSapling:Object.freeze({name:'茶苗',sourceId:'(O)251',stackable:true}),
 teaLeaf:Object.freeze({name:'鲜茶叶',sourceId:'(O)815',stackable:true}),
 springBerry:Object.freeze({name:'春莓',sourceId:'(O)296',stackable:true}),
 fallBerry:Object.freeze({name:'秋莓',sourceId:'(O)410',stackable:true}),
 goldenWalnut:Object.freeze({name:'金色坚果',sourceId:'(O)73',stackable:true}),
 forestKeepsake:Object.freeze({name:'森林纪念玩偶',sourceId:'(F)1733',stackable:false})
});
export const TEA_SAPLING_ITEM=Object.freeze({itemId:'teaSapling',qualifiedItemId:'(O)251',category:-74,typeObject:true});
const clone=x=>JSON.parse(JSON.stringify(x)),integer=x=>Number.isSafeInteger(x)&&x>=0;
/** Adapters receive the IndoorPot core's current calendar on every call, so
 * catch-up uses the simulated day, never a captured wall-clock date.
 * getContext can supply location season exceptions, skills and unique claims.
 * No fertilizer/crop adapter is replaced by this factory. */
export function createIndoorPotBushAdapters({getContext=()=>({})}={}){
 if(typeof getContext!=='function')throw TypeError('getContext must be a function');
 const context=(b,c)=>{const extra=getContext(b,c);return{...extra,calendar:c.calendar,rng:c.rng??extra.rng,items:BUSH_ITEMS,isOutdoors:c.location?.isOutdoors??c.isOutdoors??extra.isOutdoors??false};};
 function run(b,command,c){return applyBushCommand(b,command,context(b,c));}
 return Object.freeze({
  createBush:(spec,c)=>createBush(spec,{...context(null,c),isOutdoors:spec.location.isOutdoors}),
  bushInBloom:(b,c)=>bushInBloom(b,context(b,c)),
  bushDayUpdate:(b,c)=>run(b,{type:'dayUpdate'},c),
  // Saved growth is authoritative; shake timers are presentation-only. Each
  // fresh contextual tap begins a new visual action, never a new fruit.
  bushUseAction:(b,c)=>run({...b,maxShake:0,shakeRotation:0,shakeTimer:0},{type:'use'},c),
  bushToolAction:(b,tool,c)=>{const normalized=typeof tool==='string'?{kind:tool,upgradeLevel:0}:{...tool,kind:tool.kind??tool.type,upgradeLevel:tool.upgradeLevel??0};const result=run(b,{type:'tool',tool:normalized,explosion:normalized?.explosion??0},c);if(result.claims.length)throw new BushError('UNIQUE_CLAIM_HOST_REQUIRED','核桃唯一奖励需要宿主同事务记录。');return result;},
  bushTick:(b,elapsedMs,c)=>run(b,{type:'tick',elapsedMs},c),
  bushLoadSprite:(b,c)=>run(b,{type:'loadSprite'},c),
  bushRender:(b,c)=>bushRenderPlan(b,context(b,c))
 });
}
/** This ordinary inventory helper intentionally rejects quality-bearing berry
 * output: the host must provide a quality-aware inventory instead of dropping
 * its quality or falsely declaring botanist rewards fully integrated. */
export function applyBushHostCommand(bush,inventory,command,context={}){
 if(!inventory||typeof inventory!=='object'||Array.isArray(inventory)||!Object.values(inventory).every(integer))throw new BushError('INVALID_BUSH_INVENTORY');
 const result=applyBushCommand(bush,command,{...context,items:BUSH_ITEMS}),next={...inventory};
 for(const p of result.produced){if(!Object.hasOwn(BUSH_ITEM_CATALOG,p.itemId))throw new BushError('UNKNOWN_BUSH_PRODUCT');if(p.quality!==0)throw new BushError('QUALITY_INVENTORY_REQUIRED');const n=next[p.itemId]??0;if(n>Number.MAX_SAFE_INTEGER-p.quantity)throw new BushError('INVENTORY_LIMIT');next[p.itemId]=n+p.quantity;}
 return{...result,inventory:next,collectedUnique:[...(context.collectedUnique??[]),...result.claims]};
}
export function indoorPotBushOccupied(b){validateBush(b);return !b.destroyed;}
