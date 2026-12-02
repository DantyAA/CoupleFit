/** Local 2D prototype progress, isolated from existing health and world saves.
 * The optimistic revision check detects stale snapshots but localStorage does not
 * provide atomic cross-tab transactions. No cloud sync or rewards are implied.
 */
export const OVERWORLD_SAVE_KEY = 'couplefit-overworld-2d-v1';
export const CROPS = Object.freeze({
  carrot: Object.freeze({name:'胡萝卜', seed:'carrotSeed', produce:'carrot', waters:2, yield:2, bonusSeasons:Object.freeze(['spring','autumn'])}),
  strawberry: Object.freeze({name:'草莓', seed:'strawberrySeed', produce:'strawberry', waters:2, yield:2, regrowDays:1, bonusSeasons:Object.freeze(['spring'])}),
  pumpkin: Object.freeze({name:'南瓜', seed:'pumpkinSeed', produce:'pumpkin', waters:3, yield:2, bonusSeasons:Object.freeze(['autumn'])})
});
const ITEMS = ['carrotSeed','strawberrySeed','pumpkinSeed','carrot','strawberry','pumpkin'];
const clone = value => JSON.parse(JSON.stringify(value));
const integer = value => Number.isSafeInteger(value) && value >= 0;
const exact = (value, keys) => value && typeof value === 'object' && !Array.isArray(value)
  && Object.keys(value).sort().join(',') === [...keys].sort().join(',');
const plotIdValid = value => typeof value === 'string' && /^[a-zA-Z0-9_-]{1,40}$/.test(value) && !['__proto__','constructor','prototype'].includes(value);
export class OverworldError extends Error {
  constructor(code, message, cause) { super(message, {cause}); this.name='OverworldError'; this.code=code; }
}
const fail = (code, message) => { throw new OverworldError(code, message); };
function initial() {
  return {schemaVersion:1, revision:0, inventory:{carrotSeed:6,strawberrySeed:3,pumpkinSeed:2,carrot:0,strawberry:0,pumpkin:0}, plots:{}, pet:{affection:0,interactions:0,lastAction:null}};
}
function validate(state) {
  if (state?.schemaVersion !== 1) fail('UNSUPPORTED_SCHEMA','存档版本不支持，原内容已保留。');
  const valid = exact(state,['schemaVersion','revision','inventory','plots','pet']) && integer(state.revision)
    && exact(state.inventory,ITEMS) && ITEMS.every(item=>integer(state.inventory[item]))
    && state.plots && typeof state.plots === 'object' && !Array.isArray(state.plots)
    && Object.keys(state.plots).length <= 1000
    && Object.entries(state.plots).every(([id,plot])=>plotIdValid(id) && exact(plot,['crop','watered'])
      && Object.hasOwn(CROPS,plot.crop) && integer(plot.watered) && plot.watered<=CROPS[plot.crop].waters)
    && exact(state.pet,['affection','interactions','lastAction']) && integer(state.pet.affection) && state.pet.affection<=100
    && integer(state.pet.interactions) && (state.pet.lastAction===null || ['pet','feed','gift','play'].includes(state.pet.lastAction));
  if (!valid) fail('CORRUPT_SAVE','存档格式异常，原内容已保留。');
  return state;
}
export function createOverworldStore({storage}={}) {
  if (storage===undefined) { try { storage=globalThis.localStorage; } catch (cause) { throw new OverworldError('STORAGE_UNAVAILABLE','本机存档不可用。',cause); } }
  if (!storage || typeof storage.getItem!=='function' || typeof storage.setItem!=='function') fail('STORAGE_UNAVAILABLE','本机存档不可用。');
  const read=()=>{try{return storage.getItem(OVERWORLD_SAVE_KEY);}catch(cause){throw new OverworldError('STORAGE_READ','读取存档失败。',cause);}};
  const decode=raw=>{if(raw===null)return initial();let state;try{state=JSON.parse(raw);}catch(cause){throw new OverworldError('CORRUPT_SAVE','存档无法解析，原内容已保留。',cause);}return validate(state);};
  return Object.freeze({
    load(){return clone(decode(read()));},
    commit(command,{expectedRevision}={}) {
      const raw=read(), state=decode(raw);
      if (expectedRevision!==undefined && (!integer(expectedRevision)||expectedRevision!==state.revision)) fail('REVISION_CONFLICT','存档已更新，请重新读取。');
      if (!command || typeof command!=='object' || Array.isArray(command)) fail('INVALID_COMMAND','未知操作。');
      switch(command.type){
        case 'plant': {
          if(!exact(command,['type','plotId','crop'])||!plotIdValid(command.plotId)||!Object.hasOwn(CROPS,command.crop)) fail('INVALID_COMMAND','种植参数无效。');
          if(Object.hasOwn(state.plots,command.plotId)) fail('PLOT_OCCUPIED','这块地已种植。');
          if(Object.keys(state.plots).length>=1000) fail('PLOT_LIMIT','当前种植地块已满。');
          const def=CROPS[command.crop];
          if(state.inventory[def.seed]<1) fail('INSUFFICIENT_SEEDS','种子不足。');
          state.inventory[def.seed]--;state.plots[command.plotId]={crop:command.crop,watered:0};break;
        }
        case 'water': case 'harvest': {
          if(!exact(command,['type','plotId'])||!plotIdValid(command.plotId)) fail('INVALID_COMMAND','地块参数无效。');
          if(!Object.hasOwn(state.plots,command.plotId)) fail('EMPTY_PLOT','这块地还没有作物。');
          const plot=state.plots[command.plotId], def=CROPS[plot.crop];
          if(command.type==='water') {
            if(plot.watered>=def.waters) fail('CROP_READY','作物已经成熟，可以收获。');
            plot.watered++;
          } else {
            if(plot.watered<def.waters) fail('CROP_NOT_READY','作物还需要浇水，不用着急。');
            state.inventory[def.produce]+=def.yield;state.inventory[def.seed]++;delete state.plots[command.plotId];
          }
          break;
        }
        case 'gift': {
          if(!exact(command,['type'])) fail('INVALID_COMMAND','照护参数无效。');
          const item=['strawberry','carrot','pumpkin'].find(key=>state.inventory[key]>0);
          if(!item) fail('NO_HARVEST','先去菜地收获，再制作一份小礼物。');
          state.inventory[item]--;state.pet.affection=Math.min(100,state.pet.affection+2);state.pet.interactions++;state.pet.lastAction='gift';break;
        }
        case 'pet': case 'feed': case 'play': {
          if(!exact(command,['type'])) fail('INVALID_COMMAND','照护参数无效。');
          // Basic care is always available and never consumes scarce produce.
          state.pet.affection=Math.min(100,state.pet.affection+1);state.pet.interactions++;state.pet.lastAction=command.type;break;
        }
        default:fail('INVALID_COMMAND','未知操作。');
      }
      state.revision++;validate(state);
      if(read()!==raw) fail('REVISION_CONFLICT','存档已更新，请重试。');
      try{storage.setItem(OVERWORLD_SAVE_KEY,JSON.stringify(state));}catch(cause){throw new OverworldError('STORAGE_WRITE','保存失败，操作未保存。',cause);}
      return clone(state);
    }
  });
}
