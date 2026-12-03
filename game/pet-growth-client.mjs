/** Read-only client for the undeployed server-authoritative pet snapshot.
 * This does not import legacy state, grant resources, or cache health records. */
export class PetGrowthError extends Error {
  constructor(code,message,cause){super(message,{cause});this.name='PetGrowthError';this.code=code}
}
const fail=(code,message,cause)=>{throw new PetGrowthError(code,message,cause)};
const uuid=value=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
const count=value=>Number.isSafeInteger(value)&&value>=0;
const date=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;
const species=new Set(['1f430','1f431','1f436','1f43b','1f43c','1f98a','1f427','1f439','1f9a6']);
function snapshot(value){
  if(!value||value.schema_version!==1||!date(value.server_day)||!count(value.coins)||!count(value.food)||!Array.isArray(value.pets)||!value.care||typeof value.care!=='object')fail('INVALID_RESPONSE','宠物成长数据格式无效。');
  const care=value.care;
  if(![care.care_days,care.tokens,care.earned,care.spent].every(count)||care.spent>care.earned||care.tokens!==care.earned-care.spent||!Array.isArray(care.keepsakes)||!care.keepsakes.every(x=>species.has(x))||new Set(care.keepsakes).size!==care.keepsakes.length||care.spent!==care.keepsakes.length)fail('INVALID_RESPONSE','宠物成长数据格式无效。');
  const seen=new Set();const pets=value.pets.map(p=>{
    if(!p||!species.has(p.species)||seen.has(p.species)||!count(p.xp)||!count(p.profile_revision)||!count(p.level)||typeof p.scarf!=='boolean'||typeof p.keepsake!=='boolean'||(p.trip_day!==null&&!date(p.trip_day))||(p.display_name!==null&&(typeof p.display_name!=='string'||[...p.display_name].length<1||[...p.display_name].length>24||/[\x00-\x1f\x7f]/.test(p.display_name)))||typeof p.adopted_at!=='string'||!Number.isFinite(Date.parse(p.adopted_at))||!Array.isArray(p.skills))fail('INVALID_RESPONSE','宠物成长数据格式无效。');
    seen.add(p.species);
    const stage=p.xp>=180?'companion':p.xp>=90?'mature':p.xp>=30?'growing':'young';
    const skills=['basic_care',...(p.xp>=30?['travel']:[]),...(p.xp>=90?['story_collection']:[])];
    if(p.level!==1+Math.floor(p.xp/30)||p.life_stage!==stage||p.skills.length!==skills.length||p.skills.some((x,i)=>x!==skills[i])||p.keepsake!==care.keepsakes.includes(p.species))fail('INVALID_RESPONSE','宠物成长数据不一致。');
    return {species:p.species,name:p.display_name,revision:p.profile_revision,xp:p.xp,level:p.level,stage,skills,scarf:p.scarf,keepsake:p.keepsake,tripDay:p.trip_day,adoptedAt:p.adopted_at};
  });
  if(care.keepsakes.some(id=>!seen.has(id)))fail('INVALID_RESPONSE','宠物成长数据不一致。');
  const kinds={meal:['meal'],activity:['movement','rest'],sleep:['sleep'],measurement:['measurement']};
  const rows=value.daily_credits;
  const dailyCredits=Array.isArray(rows)&&rows.length<=4&&new Set(rows.map(r=>r?.slot)).size===rows.length&&rows.every(r=>r&&Object.hasOwn(kinds,r.slot)&&kinds[r.slot].includes(r.kind)&&(r.species===null||seen.has(r.species)))?rows.map(r=>({slot:r.slot,kind:r.kind,species:r.species})):null;
  const careAvailable=count(value.care_available)&&value.care_available<=Math.floor(care.care_days/7)?value.care_available:null;
  // Stage metadata is optional on older servers. Invalid metadata must hide
  // stage writes without discarding an otherwise verified pet wallet.
  const g=value.stage_goal,ms=86400000,anchor=Date.parse('2026-12-02');
  const start=Date.parse(g?.stage_start),end=Date.parse(g?.stage_end),day=Date.parse(value.server_day);
  const stageGoal=g&&date(g.stage_start)&&date(g.stage_end)&&start>=anchor&&
    (start-anchor)%(14*ms)===0&&end-start===13*ms&&day>=start&&day<=end&&
    count(g.version)&&['observe','maintain','recover'].includes(g.mode)&&
    Number.isInteger(g.target)&&g.target>=1&&g.target<=14?
    {stage_start:g.stage_start,stage_end:g.stage_end,version:g.version,mode:g.mode,target:g.target}:null;
  return {serverDay:value.server_day,coins:value.coins,food:value.food,care:{days:care.care_days,tokens:care.tokens,earned:care.earned,spent:care.spent,available:careAvailable},dailyCredits,pets,stageGoal};
}
export function createPetGrowthClient({client}={}){
  if(!client?.auth||typeof client.auth.getUser!=='function'||typeof client.rpc!=='function')throw new TypeError('Supabase client required');
  async function identity(){let result;try{result=await client.auth.getUser()}catch(cause){fail('AUTH_UNAVAILABLE','无法确认登录状态。',cause)}const id=result?.data?.user?.id;if(result?.error||!uuid(id))fail('NOT_AUTHENTICATED','请先登录。');return id.toLowerCase()}
  return Object.freeze({async read({expectedUserId}={}){
    if(!uuid(expectedUserId))fail('INVALID_REQUEST','需要明确当前账号。');
    const expected=expectedUserId.toLowerCase();const before=await identity();if(before!==expected)fail('ACCOUNT_CHANGED','当前账号已改变，请重新登录。');
    let result;try{result=await client.rpc('cf_game_snapshot_bound',{p_expected_actor:expected})}catch(cause){fail('UNAVAILABLE','宠物成长暂时无法读取。',cause)}
    const after=await identity();if(after!==expected)fail('ACCOUNT_CHANGED','当前账号已改变，请重新读取。');
    if(result?.error)fail('UNAVAILABLE','宠物成长暂时无法读取。',result.error);
    if(!uuid(result?.data?.actor_id)||result.data.actor_id.toLowerCase()!==expected)fail('INVALID_RESPONSE','宠物成长数据的账号不一致。');
    return {userId:expected,...snapshot(result.data.snapshot)};
  }});
}
