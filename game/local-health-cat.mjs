/** Explicit, read-only view of the local health diary's adopted cat.
 * Never changes the diary, the farm save, resources or cloud data. */
export const LOCAL_HEALTH_CAT_LINK_KEY='couplefit-health-cat-view-v1';
export const LOCAL_HEALTH_PET_KEY='cf-love-pet-v2';
export class LocalHealthCatError extends Error{constructor(code,message,cause){super(message,{cause});this.name='LocalHealthCatError';this.code=code}}
const fail=(code,message,cause)=>{throw new LocalHealthCatError(code,message,cause)};
export function createLocalHealthCatView({storage}={}){
 if(storage===undefined){try{storage=globalThis.localStorage}catch(cause){fail('STORAGE_UNAVAILABLE','本机存储不可用。',cause)}}
 if(!storage||typeof storage.getItem!=='function'||typeof storage.setItem!=='function')fail('STORAGE_UNAVAILABLE','本机存储不可用。');
 function read(key){try{return storage.getItem(key)}catch(cause){fail('STORAGE_READ','本机成长资料无法读取。',cause)}}
 function preference(){const raw=read(LOCAL_HEALTH_CAT_LINK_KEY);if(raw===null)return false;let v;try{v=JSON.parse(raw)}catch(cause){fail('INVALID_LINK','成长显示设置异常，原内容已保留。',cause)}
  if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).sort().join(',')!=='enabled,schemaVersion'||v.schemaVersion!==1||typeof v.enabled!=='boolean')fail('INVALID_LINK','成长显示设置异常，原内容已保留。');return v.enabled;
 }
 function cat(){const raw=read(LOCAL_HEALTH_PET_KEY);if(raw===null)return null;let v;try{v=JSON.parse(raw)}catch(cause){fail('INVALID_SOURCE','健康手帐的宠物资料无法读取，原内容已保留。',cause)}
  if(!v||typeof v!=='object'||Array.isArray(v)||!v.owned||typeof v.owned!=='object'||Array.isArray(v.owned))fail('INVALID_SOURCE','健康手帐的宠物资料无法读取，原内容已保留。');
  if(!Object.hasOwn(v.owned,'1f431'))return null;const p=v.owned['1f431'];
  if(!p||typeof p!=='object'||Array.isArray(p)||typeof p.name!=='string'||!p.name.trim()||[...p.name].length>24||/[\x00-\x1f\x7f]/.test(p.name)||!Number.isSafeInteger(p.xp)||p.xp<0)fail('INVALID_SOURCE','健康手帐的猫咪资料异常，原内容已保留。');
  return {name:p.name,xp:p.xp,level:1+Math.floor(p.xp/30)};
 }
 return Object.freeze({readEnabled:preference,read(){const enabled=preference();const profile=cat();return {enabled,profile}},setEnabled(enabled){if(typeof enabled!=='boolean')fail('INVALID_REQUEST','成长显示设置无效。');preference();const profile=enabled?cat():null;if(enabled&&!profile)fail('MISSING_CAT','请先在本机健康手帐领养小猫。');
  try{storage.setItem(LOCAL_HEALTH_CAT_LINK_KEY,JSON.stringify({schemaVersion:1,enabled}))}catch(cause){fail('STORAGE_WRITE','成长显示设置未保存。',cause)}return {enabled,profile};}});
}
