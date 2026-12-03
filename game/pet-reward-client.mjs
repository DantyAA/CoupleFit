/** Bound reward calls. A failure after dispatch may still have committed on the server. */
export class PetRewardError extends Error {
  constructor(code,message,cause){super(message,{cause});this.name='PetRewardError';this.code=code}
}
const fail=(code,message,cause)=>{throw new PetRewardError(code,message,cause)};
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const count=v=>Number.isSafeInteger(v)&&v>=0;
const species=new Set(['1f430','1f431','1f436','1f43b','1f43c','1f98a','1f427','1f439','1f9a6']);
const kinds=new Set(['measurement','meal','movement','rest','sleep']);
const slot=k=>k==='movement'||k==='rest'?'activity':k;
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const sameId=(a,b)=>uuid(a)&&a.toLowerCase()===b;
const invalid=()=>fail('INVALID_RESPONSE','服务器返回的数据不一致，请重新读取最新状态。');
function credit(v,{expected,kind,pet,day}){
  if(!object(v)||typeof v.inserted!=='boolean'||!object(v.event)||!object(v.assignment))invalid();
  const e=v.event,a=v.assignment;
  if(!sameId(e.user_id,expected)||!sameId(a.user_id,expected)||e.day!==day||a.day!==day||!kinds.has(e.kind)||e.slot!==slot(kind)||e.slot!==slot(e.kind)||a.slot!==e.slot||!species.has(a.species)||e.coins!==1||e.food!==(e.kind==='measurement'||e.kind==='meal'?1:0)||e.xp!==(e.kind==='measurement'?5:2)||(v.inserted&&e.kind!==kind))invalid();
  // An existing credit may have been assigned to another owned pet, even if the
  // credit itself was just created through the older public daily-credit RPC.
  return {inserted:v.inserted,kind:e.kind,day:e.day,slot:e.slot,pet:a.species,coins:e.coins,food:e.food,xp:e.xp,requestedPet:pet};
}
function milestones(v){
  if(!object(v)||![v.care_days,v.new_tokens,v.earned_tiers].every(count)||v.earned_tiers!==Math.floor(v.care_days/7)||v.new_tokens>v.earned_tiers)invalid();
  return {careDays:v.care_days,newTokens:v.new_tokens,earnedTiers:v.earned_tiers};
}
function keepsake(v,pet){
  if(!object(v)||typeof v.inserted!=='boolean'||v.keepsake!==true||v.species!==pet)invalid();
  return {inserted:v.inserted,pet:v.species,keepsake:true};
}
function spend(v,{expected,requestId,pet,item,day}){
  if(!object(v)||typeof v.inserted!=='boolean'||!object(v.spend))invalid();
  const s=v.spend;
  if(!sameId(s.user_id,expected)||!sameId(s.request_id,requestId)||s.species!==pet||s.item!==item||s.day!==day||s.coins!==(item==='scarf'?3:2)||s.food!==0)invalid();
  return {inserted:v.inserted,requestId,pet,item,day,coins:s.coins,food:s.food};
}
export function createPetRewardClient({client}={}){
  if(!client?.auth||typeof client.auth.getUser!=='function'||typeof client.rpc!=='function')throw new TypeError('Supabase client required');
  async function identity(){let r;try{r=await client.auth.getUser()}catch(cause){fail('AUTH_UNAVAILABLE','无法确认登录状态。',cause)}const id=r?.data?.user?.id;if(r?.error||!uuid(id))fail('NOT_AUTHENTICATED','请先登录。');return id.toLowerCase()}
  async function invoke(expectedUserId,name,args,validate){
    if(!uuid(expectedUserId))fail('INVALID_REQUEST','需要明确当前账号。');
    const expected=expectedUserId.toLowerCase();
    if(await identity()!==expected)fail('ACCOUNT_CHANGED','当前账号已改变，请重新读取。');
    let response;try{response=await client.rpc(name,{p_expected_actor:expected,...args})}catch(cause){fail('OUTCOME_UNKNOWN','结果暂时无法确认，请重新读取最新状态。',cause)}
    let after;try{after=await identity()}catch(cause){fail('OUTCOME_UNKNOWN','结果暂时无法确认，请重新读取最新状态。',cause)}
    if(after!==expected)fail('ACCOUNT_CHANGED','账号已改变，请重新读取最新状态。');
    if(response?.error)fail('OUTCOME_UNKNOWN','结果暂时无法确认，请重新读取最新状态。',response.error);
    if(!object(response?.data)||!sameId(response.data.actor_id,expected))invalid();
    return validate(response.data.result,expected);
  }
  return Object.freeze({
    claimCredit({expectedUserId,kind,pet,day}={}){
      if(!kinds.has(kind)||!species.has(pet)||!date(day))fail('INVALID_REQUEST','请选择有效的健康任务、宠物和日期。');
      return invoke(expectedUserId,'cf_claim_pet_credit_bound',{p_kind:kind,p_species:pet,p_day:day},(r,expected)=>credit(r,{expected,kind,pet,day}));
    },
    claimMilestones({expectedUserId}={}){return invoke(expectedUserId,'cf_claim_care_milestones_bound',{},milestones)},
    redeemKeepsake({expectedUserId,pet}={}){
      if(!species.has(pet))fail('INVALID_REQUEST','请选择有效的宠物。');
      return invoke(expectedUserId,'cf_redeem_care_keepsake_bound',{p_species:pet},r=>keepsake(r,pet));
    },
    spendItem({expectedUserId,requestId,pet,item,day}={}){
      if(!uuid(requestId)||!species.has(pet)||!['scarf','trip'].includes(item)||!date(day))fail('INVALID_REQUEST','请选择有效的宠物、道具及日期。');
      const request=requestId.toLowerCase();
      return invoke(expectedUserId,'cf_spend_game_resource_bound',{p_request:request,p_species:pet,p_item:item,p_day:day},(r,expected)=>spend(r,{expected,requestId:request,pet,item,day}));
    }
  });
}
