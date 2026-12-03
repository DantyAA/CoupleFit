/** Durable, account-bound pending shared-home mutations. This module is not
 * connected to the game UI. All writers must use the same Web Lock; localStorage
 * alone does not provide transactions or protect against non-cooperating code. */
const KEY = 'couplefit.shared-home.pending.v1';
const LOCK = 'couplefit.shared-home.pending.v1';
const uuid = value => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
const uint = value => Number.isSafeInteger(value) && value >= 0;
const validCommand = c => c && typeof c === 'object' && !Array.isArray(c) && Object.keys(c).sort().join(',') === 'action,expectedVersion,itemId,requestId,x,y' && uuid(c.requestId) && uuid(c.itemId) && uint(c.expectedVersion) && c.expectedVersion < Number.MAX_SAFE_INTEGER && ['place','move','remove'].includes(c.action) && (c.action === 'remove' ? c.x === null && c.y === null : uint(c.x) && c.x <= 49 && uint(c.y) && c.y <= 36);
class PendingError extends Error { constructor(code,message,cause) { super(message,{cause}); this.name='PendingHomeError'; this.code=code; } }
const fail=(code,message,cause)=>{throw new PendingError(code,message,cause)};
const copyCommand=c=>({requestId:c.requestId,expectedVersion:c.expectedVersion,action:c.action,itemId:c.itemId,x:c.x,y:c.y});

/** home.applyBound MUST enforce expectedUserId and expectedCoupleId immediately before its RPC and check
 * identity afterwards. The lock prevents cooperating tabs from racing; it does
 * not protect against storage eviction, browser crashes, or external writers. */
export function createSharedHomePending({storage,locks,client,home}={}) {
 if (!storage || typeof storage.getItem !== 'function' || typeof storage.setItem !== 'function' || typeof storage.removeItem !== 'function' || typeof locks?.request !== 'function' || typeof client?.auth?.getUser !== 'function' || typeof home?.applyBound !== 'function') throw new TypeError('Storage, Web Locks, authenticated client and bound home client required');
 async function identity() {
  let response; try { response=await client.auth.getUser(); } catch (cause) { fail('AUTH_UNAVAILABLE','无法确认登录状态。',cause); }
  const id=response?.data?.user?.id;
  if(response?.error || !uuid(id)) fail('NOT_AUTHENTICATED','请先登录。');
  return id.toLowerCase();
 }
 function read() {
  let raw; try {raw=storage.getItem(KEY);} catch(cause) {fail('STORAGE_UNAVAILABLE','无法读取待确认操作。',cause);}
  if(raw===null) return null;
  let value; try {value=JSON.parse(raw);} catch(cause) {fail('STORAGE_CORRUPT','待确认操作损坏，已保留原始数据。',cause);}
  if(!value || typeof value!=='object' || Array.isArray(value) || !uuid(value.accountId) || !validCommand(value.command)) fail('STORAGE_CORRUPT','待确认操作损坏，已保留原始数据。');
  const keys=Object.keys(value).sort().join(',');
  if(value.schemaVersion===1 && keys==='accountId,command,schemaVersion') return {accountId:value.accountId.toLowerCase(),command:copyCommand(value.command),legacy:true};
  if(value.schemaVersion!==2 || keys!=='accountId,command,coupleId,schemaVersion' || !uuid(value.coupleId)) fail('STORAGE_CORRUPT','待确认操作损坏，已保留原始数据。');
  return {accountId:value.accountId.toLowerCase(),coupleId:value.coupleId.toLowerCase(),command:copyCommand(value.command)};
 }
 function write(value) {try {storage.setItem(KEY,JSON.stringify({schemaVersion:2,...value}));} catch(cause) {fail('STORAGE_UNAVAILABLE','无法保存待确认操作，未发送请求。',cause);}}
 function owned(value,id) {if(value && value.accountId!==id) fail('ACCOUNT_MISMATCH','请切回原账号确认之前的操作。');return value;}
 const locked=fn=>locks.request(LOCK,{mode:'exclusive'},fn);
 function checkExpected(options, id, value) {
  const {expectedUserId, expectedCoupleId}=options;
  if(expectedUserId!==undefined && !uuid(expectedUserId)) fail('INVALID_ACCOUNT','账号无效。');
  if(expectedCoupleId!==undefined && !uuid(expectedCoupleId)) fail('INVALID_COUPLE','情侣关系无效。');
  if(expectedUserId && id!==expectedUserId.toLowerCase()) fail('ACCOUNT_CHANGED','账号已切换，请重新打开共享家园。');
  if(value && expectedCoupleId && !value.legacy && value.coupleId!==expectedCoupleId.toLowerCase()) fail('COUPLE_MISMATCH','待确认操作属于另一段情侣关系，请在原关系下处理。');
 }

 async function run(value,id) {
  // Bound apply is responsible for confirming the authenticated principal used
  // by the RPC itself; checking here alone would leave an account-switch race.
  const result=await home.applyBound(copyCommand(value.command),{expectedUserId:id,expectedCoupleId:value.coupleId});
  let after; try {after=await identity();} catch(cause) {fail('OUTCOME_UNKNOWN','结果已返回，但无法确认账号；请用原账号重试。',cause);}
  if(after!==id) fail('ACCOUNT_CHANGED','账号已切换，请用原账号确认操作。');
  // Do not erase unexpected edits by non-cooperating code.
  let current; try {current=read();} catch {return {result,pendingCleared:false};}
  if(!current || current.accountId!==id || current.coupleId!==value.coupleId || JSON.stringify(current.command)!==JSON.stringify(value.command)) return {result,pendingCleared:false};
  try {storage.removeItem(KEY);} catch {return {result,pendingCleared:false};}
  return {result,pendingCleared:true};
 }
 return Object.freeze({
  async read() {return locked(async()=>{const id=await identity();const value=owned(read(),id);return value?copyCommand(value.command):null;});},
  async submit(command,{coupleId,expectedUserId}={}) {if(!uuid(coupleId)) fail('INVALID_COUPLE','情侣关系无效。');if(expectedUserId!==undefined&&!uuid(expectedUserId)) fail('INVALID_ACCOUNT','账号无效。');if(!validCommand(command)) fail('INVALID_COMMAND','共享家园操作无效。');const snapshot=copyCommand(command);return locked(async()=>{const id=await identity();if(expectedUserId&&id!==expectedUserId.toLowerCase())fail('ACCOUNT_CHANGED','账号已切换，请重新打开共享家园。');if(owned(read(),id)) fail('PENDING_EXISTS','请先确认之前的操作。');const value={accountId:id,coupleId:coupleId.toLowerCase(),command:snapshot};write(value);return run(value,id);});},
  async resolve(options={}) {return locked(async()=>{
   const id=await identity();const value=owned(read(),id);checkExpected(options,id,value);
   if(!value) fail('NO_PENDING','没有待确认的操作。');
   if(value.legacy) fail('LEGACY_UNBOUND','旧操作未绑定情侣关系，已保留，不能自动处理。');
   if(typeof home.resolveBound!=='function') fail('RESOLUTION_UNAVAILABLE','当前服务不支持安全处理待确认操作。');
   const result=await home.resolveBound(copyCommand(value.command),{expectedUserId:id,expectedCoupleId:value.coupleId});
   if(!result || !['cancelled','committed'].includes(result.status)) fail('OUTCOME_UNKNOWN','操作结果尚未确认，请重试。');
   let after;try{after=await identity()}catch(cause){fail('OUTCOME_UNKNOWN','无法确认账号，请用原账号重试。',cause)}
   if(after!==id) fail('ACCOUNT_CHANGED','账号已切换，请用原账号确认操作。');
   let current;try{current=read()}catch{return {result,pendingCleared:false}}
   if(!current||current.accountId!==id||current.coupleId!==value.coupleId||JSON.stringify(current.command)!==JSON.stringify(value.command))return {result,pendingCleared:false};
   try{storage.removeItem(KEY)}catch{return {result,pendingCleared:false}}
   return {result,pendingCleared:true};
  });},
  async retry(options={}) {return locked(async()=>{const id=await identity();const value=owned(read(),id);checkExpected(options,id,value);if(!value) fail('NO_PENDING','没有待确认的操作。');if(value.legacy) fail('LEGACY_UNBOUND','旧操作未绑定情侣关系，已保留，不能自动重试。');return run(value,id);});}
 });
}
