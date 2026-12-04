import {PLACEABLE_KIT_COSTS} from './placeable-kit-costs.mjs';
import {applyInstanceBankCommand} from './item-instance-bank.mjs';
import * as itemRules from './ported/items/item.mjs';
/** World signs live in the existing farm snapshot. Display ghosts never become owned inventory. */
import {createSign,checkSignForAction} from './ported/objects/sign.mjs';
import {assertItemInstance,serializeItemInstance,getOneItemInstance,qualifiedItemId} from './ported/items/item.mjs';
import {validateItemInstanceBank} from './item-instance-bank.mjs';
import {tileFromId,FARM_CELL} from './farm-grid.mjs';
import {EXPLORATION_ITEMS} from './exploration-rules.mjs';
const clone=v=>structuredClone(v),integer=v=>Number.isSafeInteger(v)&&v>=0;
const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&(Object.getPrototypeOf(v)===Object.prototype||Object.getPrototypeOf(v)===null);
const exact=(v,keys)=>record(v)&&Object.keys(v).sort().join(',')===[...keys].sort().join(',');
export class WorldSignError extends Error{constructor(code){super(code);this.name='WorldSignError';this.code=code;}}
const fail=code=>{throw new WorldSignError(code);};
export const WORLD_SIGN_COST=PLACEABLE_KIT_COSTS.world_sign;
function tile(id){const p=tileFromId(id);if(!p||p.id!==id)fail('INVALID_WORLD_SIGN_TILE');return p;}
function display(item,type){if(item===null){if(type!==0)fail('INVALID_WORLD_SIGN_DISPLAY_TYPE');return;}assertItemInstance(item);if(item.inventoryForbidden!==true||item.count!==1||![1,2,3,4,5].includes(type))fail('INVALID_WORLD_SIGN_DISPLAY');const serialized=serializeItemInstance(item);if(Object.keys(serialized).length!==Object.keys(item).length)fail('INVALID_WORLD_SIGN_TRANSIENT_METADATA');}
export function createWorldSignLedger(){return{schemaVersion:1,revision:0,nextId:1,signs:[]};}
export function validateWorldSignLedger(ledger){if(!exact(ledger,['schemaVersion','revision','nextId','signs'])||ledger.schemaVersion!==1||!integer(ledger.revision)||!integer(ledger.nextId)||ledger.nextId<1||!Array.isArray(ledger.signs)||ledger.signs.length>1000)fail('INVALID_WORLD_SIGN_LEDGER');const ids=new Set(),tiles=new Set();for(const sign of ledger.signs){const match=typeof sign?.id==='string'&&/^sign-([1-9]\d*)$/.exec(sign.id);if(!exact(sign,['id','tileId','displayItem','displayType'])||!match||!integer(Number(match[1]))||Number(match[1])>=ledger.nextId||ids.has(sign.id)||tiles.has(sign.tileId))fail('INVALID_WORLD_SIGN');tile(sign.tileId);display(sign.displayItem,sign.displayType);ids.add(sign.id);tiles.add(sign.tileId);}return ledger;}
function materials(value){if(!record(value)||Object.entries(value).some(([id,count])=>!Object.hasOwn(EXPLORATION_ITEMS,id)||!integer(count)))fail('INVALID_WORLD_SIGN_MATERIALS');}
function commandShape(command,keys){if(!exact(command,[...keys,...(Object.hasOwn(command,'expectedRevision')?['expectedRevision']:[])]))fail('INVALID_WORLD_SIGN_COMMAND');}
function placeAllowed(kind,tileId,sign,ledger,c){tile(tileId);if(typeof c.canPlace!=='function')fail('WORLD_SIGN_PLACEMENT_AUTHORITY_REQUIRED');if(c.canPlace({type:kind,tileId,sign:clone(sign),ledger:clone(ledger)})!==true)fail('WORLD_SIGN_PLACEMENT_REJECTED');if(ledger.signs.some(other=>other.id!==sign?.id&&other.tileId===tileId))fail('WORLD_SIGN_TILE_OCCUPIED');}
function nearby(sign,c){if(typeof c.near!=='function')fail('WORLD_SIGN_PROXIMITY_AUTHORITY_REQUIRED');if(c.near(sign.tileId)!==true)fail('WORLD_SIGN_TOO_FAR');}
function sourceSign(sign,c){if(typeof c.createSignBaseObject!=='function')fail('WORLD_SIGN_PROJECT_FACTORY_REQUIRED');const p=tile(sign.tileId),state=createSign({tile:{x:Math.floor(p.x/FARM_CELL),y:Math.floor(p.y/FARM_CELL)},itemId:'world_sign'},{createBaseObject:c.createSignBaseObject});assertItemInstance(state);if(qualifiedItemId(state)!=='(BC)world_sign')fail('WORLD_SIGN_PROJECT_FACTORY_MISMATCH');state.displayItem=clone(sign.displayItem);state.displayType=sign.displayType;return state;}
/** Throws on any failure; the caller commits returned snapshots together under the farm lock/CAS. */
export function applyWorldSignAction({ledger,bank,materials:owned},command,c={}){
 validateWorldSignLedger(ledger);validateItemInstanceBank(bank);materials(owned);if(!record(command))fail('INVALID_WORLD_SIGN_COMMAND');if(Object.hasOwn(command,'expectedRevision')&&(!integer(command.expectedRevision)||command.expectedRevision!==ledger.revision))fail('WORLD_SIGN_REVISION_CONFLICT');if(ledger.revision===Number.MAX_SAFE_INTEGER)fail('WORLD_SIGN_REVISION_LIMIT');const l=clone(ledger),m=clone(owned);let b=clone(bank),outcome;
 if(command.type==='create'){
  commandShape(command,['type','tileId']);if(l.signs.length>=1000||l.nextId===Number.MAX_SAFE_INTEGER)fail('WORLD_SIGN_CAPACITY_LIMIT');placeAllowed('create',command.tileId,null,l,c);const kitSlot=b.slots.findIndex(item=>item!==null&&qualifiedItemId(item)==='(BC)world_sign');if(kitSlot<0&&(m.driftwood??0)<WORLD_SIGN_COST.driftwood)fail('INSUFFICIENT_WORLD_SIGN_MATERIALS');const sign={id:'sign-'+l.nextId++,tileId:command.tileId,displayItem:null,displayType:0};sourceSign(sign,c);if(kitSlot>=0)b=applyInstanceBankCommand(b,{type:'take',slot:kitSlot,count:1},{itemRules,clockTicks:c.clockTicks}).bank;else m.driftwood-=WORLD_SIGN_COST.driftwood;l.signs.push(sign);outcome={type:'create',signId:sign.id,tileId:sign.tileId,cost:kitSlot>=0?{world_sign:1}:clone(WORLD_SIGN_COST)};
 }else{
  const keys={move:['type','signId','tileId'],reclaim:['type','signId'],setDisplay:['type','signId','bankSlot'],setDisplayMaterial:['type','signId','itemId'],clearDisplay:['type','signId']}[command.type];if(!keys)fail('INVALID_WORLD_SIGN_COMMAND');commandShape(command,keys);const index=l.signs.findIndex(sign=>sign.id===command.signId);if(index<0)fail('WORLD_SIGN_NOT_FOUND');const sign=l.signs[index];nearby(sign,c);
  if(command.type==='move'){placeAllowed('move',command.tileId,sign,l,c);sign.tileId=command.tileId;outcome={type:'move',signId:sign.id,tileId:sign.tileId};}
  else if(command.type==='reclaim'){if((m.driftwood??0)>Number.MAX_SAFE_INTEGER-WORLD_SIGN_COST.driftwood)fail('WORLD_SIGN_MATERIAL_LIMIT');m.driftwood=(m.driftwood??0)+WORLD_SIGN_COST.driftwood;l.signs.splice(index,1);outcome={type:'reclaim',signId:sign.id,refund:clone(WORLD_SIGN_COST)};}
  else if(command.type==='clearDisplay'){sign.displayItem=null;sign.displayType=0;outcome={type:'clearDisplay',signId:sign.id};}
  else{
   let item;
   if(command.type==='setDisplayMaterial'){
    if(typeof command.itemId!=='string'||!Object.hasOwn(EXPLORATION_ITEMS,command.itemId)||(m[command.itemId]??0)<1)fail('WORLD_SIGN_OWNED_MATERIAL_REQUIRED');
    if(typeof c.createMaterialItem!=='function')fail('WORLD_SIGN_MATERIAL_FACTORY_REQUIRED');
    item=c.createMaterialItem(command.itemId,1);assertItemInstance(item);
    if(qualifiedItemId(item)!=='(O)'+command.itemId||item.count!==1||item.inventoryForbidden===true)fail('WORLD_SIGN_MATERIAL_FACTORY_MISMATCH');
   }else{
    if(!integer(command.bankSlot)||command.bankSlot>=b.slots.length||b.slots[command.bankSlot]===null)fail('WORLD_SIGN_BANK_SLOT_REQUIRED');item=b.slots[command.bankSlot];
   }
   const source=sourceSign(sign,c),result=checkSignForAction(source,{currentItem:item,isMoving:c.actorIsMoving??false},{getOne:getOneItemInstance});
   if(!result.handled||result.consumed!==0||result.state.displayItem===null)fail('WORLD_SIGN_DISPLAY_REJECTED');
   sign.displayItem={...serializeItemInstance(result.state.displayItem),inventoryForbidden:true};sign.displayType=result.state.displayType;display(sign.displayItem,sign.displayType);
   outcome={type:command.type,signId:sign.id,...(command.type==='setDisplayMaterial'?{materialId:command.itemId}:{bankSlot:command.bankSlot}),displayType:sign.displayType,itemId:qualifiedItemId(sign.displayItem),consumed:0,effects:result.intents};
  }
 }
 l.revision++;validateWorldSignLedger(l);validateItemInstanceBank(b);materials(m);return{ledger:l,bank:b,materials:m,outcome};
}
