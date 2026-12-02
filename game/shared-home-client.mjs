/** Thin adapter for the undeployed shared-home RPCs. It never uploads local
 * saves or grants inventory. Callers retain a request ID and retry the exact
 * same command after an uncertain response. The server is authoritative. */
export class SharedHomeError extends Error {
  constructor(code,message,cause){super(message,{cause});this.name='SharedHomeError';this.code=code;}
}
const fail=(code,message,cause)=>{throw new SharedHomeError(code,message,cause)};
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const integer=v=>Number.isSafeInteger(v)&&v>=0;
const item=v=>v&&typeof v==='object'&&uuid(v.id)&&['bench','lantern','planter'].includes(v.kind)&&((v.x===null&&v.y===null)||(integer(v.x)&&v.x<=49&&integer(v.y)&&v.y<=36));
function checkSnapshot(value){if(!value||!integer(value.version)||!Array.isArray(value.items)||!value.items.every(item)||new Set(value.items.map(x=>x.id.toLowerCase())).size!==value.items.length)fail('INVALID_RESPONSE','共享家园返回的数据无效。');return {version:value.version,items:value.items.map(({id,kind,x,y})=>({id,kind,x,y}))}}
function checkResult(value){if(!value||!integer(value.version)||!item(value.item))fail('INVALID_RESPONSE','共享家园返回的数据无效。');const {id,kind,x,y}=value.item;return {version:value.version,item:{id,kind,x,y}}}
function validateCommand(command){
 if(!command||typeof command!=='object'||Array.isArray(command)||Object.keys(command).sort().join(',')!=='action,expectedVersion,itemId,requestId,x,y'||!uuid(command.requestId)||!uuid(command.itemId)||!integer(command.expectedVersion)||!['place','move','remove'].includes(command.action))fail('INVALID_COMMAND','共享家园操作无效。');
 if(command.action==='remove'?(command.x!==null||command.y!==null):(!integer(command.x)||command.x>49||!integer(command.y)||command.y>36))fail('INVALID_COMMAND','家具位置无效。');
 if(command.expectedVersion===Number.MAX_SAFE_INTEGER)fail('INVALID_COMMAND','共享家园版本已达上限。');
 return {p_request_id:command.requestId,p_expected_version:command.expectedVersion,p_action:command.action,p_item_id:command.itemId,p_x:command.x,p_y:command.y};
}
export function createSharedHomeClient({client}={}){
 if(!client?.auth||typeof client.auth.getUser!=='function'||typeof client.rpc!=='function')throw new TypeError('Supabase client required');
 async function identity(){let result;try{result=await client.auth.getUser()}catch(cause){fail('AUTH_UNAVAILABLE','无法确认登录状态。',cause)}const id=result?.data?.user?.id;if(result?.error||!uuid(id))fail('NOT_AUTHENTICATED','请先登录。');return id}
 async function invoke(name,args,validate,expectedUserId){
  const before=await identity();let result;
  if(expectedUserId&&before.toLowerCase()!==expectedUserId.toLowerCase())fail('ACCOUNT_CHANGED','当前账号与待确认请求不一致，请切换回原账号。');
  try{result=await client.rpc(name,args)}catch(cause){fail('OUTCOME_UNKNOWN','网络中断，操作结果尚未确认；请使用原请求重试。',cause)}
  let after;try{after=await identity()}catch(cause){fail('OUTCOME_UNKNOWN','登录状态已变化，操作结果尚未确认；请重新登录并使用原请求确认。',cause)}if(before!==after)fail('ACCOUNT_CHANGED','账号已切换；操作可能已提交，请使用原账号和原请求确认。');
  if(result?.error){if(result.error.code==='40001')fail('VERSION_CONFLICT','共享家园已更新，请重新读取后再操作。');if(!/^[0-9A-Z]{5}$/.test(result.error.code||'')||String(result.error.code).startsWith('PGRST'))fail('OUTCOME_UNKNOWN','连接异常，操作结果尚未确认；请使用原请求重试。');fail('REQUEST_FAILED','共享家园操作未完成，请检查连接和权限。')}
  try{return validate(result?.data)}catch(cause){
   // The mutation may already have committed even when its response cannot be
   // decoded. Only the original request can safely confirm that outcome.
   if((name==='cf_home_apply'||name==='cf_home_apply_bound'||name==='cf_home_resolve_bound')&&cause instanceof SharedHomeError&&cause.code==='INVALID_RESPONSE')fail('OUTCOME_UNKNOWN','共享家园响应无效，操作结果尚未确认；请使用原请求重试。',cause);
   throw cause;
  }
 }
 function validateReceipt(value,params){const result=checkResult(value);
  if(result.version!==params.p_expected_version+1||result.item.id.toLowerCase()!==params.p_item_id.toLowerCase()||result.item.x!==params.p_x||result.item.y!==params.p_y)fail('INVALID_RESPONSE','共享家园回执与请求不一致。');return result;
 }
 return Object.freeze({read(){return invoke('cf_home_snapshot',{},checkSnapshot)},async readBound({expectedUserId,expectedCoupleId}={}){
  if(!uuid(expectedUserId)||(expectedCoupleId!==undefined&&!uuid(expectedCoupleId)))fail('INVALID_COMMAND','请求账号或情侣关系无效。');const actor=expectedUserId.toLowerCase(),couple=expectedCoupleId?.toLowerCase()??null;
  return invoke('cf_home_snapshot_bound',{p_expected_actor:actor,p_expected_couple:couple},value=>{
   if(!uuid(value?.actorId)||value.actorId.toLowerCase()!==actor||!uuid(value?.coupleId)||(couple&&value.coupleId.toLowerCase()!==couple))fail('INVALID_RESPONSE','共享家园身份无效。');
   return {...checkSnapshot(value),actorId:actor,coupleId:value.coupleId.toLowerCase()};
  },actor);
 },async apply(command,{expectedUserId}={}){
  const params=validateCommand(command);if(expectedUserId!==undefined&&!uuid(expectedUserId))fail('INVALID_COMMAND','请求账号无效。');
  return invoke('cf_home_apply',params,value=>validateReceipt(value,params),expectedUserId);
 },async resolveBound(command,{expectedUserId,expectedCoupleId}={}){
  const params=validateCommand(command);if(!uuid(expectedUserId)||!uuid(expectedCoupleId))fail('INVALID_COMMAND','请求账号或情侣关系无效。');
  const actor=expectedUserId.toLowerCase(),couple=expectedCoupleId.toLowerCase();
  return invoke('cf_home_resolve_bound',{...params,p_expected_actor:actor,p_expected_couple:couple},value=>{
   if(!uuid(value?.actorId)||!uuid(value?.coupleId)||value.actorId.toLowerCase()!==actor||value.coupleId.toLowerCase()!==couple)fail('INVALID_RESPONSE','共享家园回执身份不一致。');
   if(value.status==='cancelled')return {status:'cancelled'};
   if(value.status==='committed')return {status:'committed',result:validateReceipt(value.result,params)};
   fail('INVALID_RESPONSE','共享家园处理结果无效。');
  },actor);
 },async applyBound(command,{expectedUserId,expectedCoupleId}={}){
  const params=validateCommand(command);if(!uuid(expectedUserId)||!uuid(expectedCoupleId))fail('INVALID_COMMAND','请求账号或情侣关系无效。');
  const actor=expectedUserId.toLowerCase(),couple=expectedCoupleId.toLowerCase();
  return invoke('cf_home_apply_bound',{...params,p_expected_actor:actor,p_expected_couple:couple},value=>{
   if(!uuid(value?.actorId)||!uuid(value?.coupleId)||value.actorId.toLowerCase()!==actor||value.coupleId.toLowerCase()!==couple)fail('INVALID_RESPONSE','共享家园回执身份不一致。');
   return validateReceipt(value,params);
  },actor);
 }});
}
