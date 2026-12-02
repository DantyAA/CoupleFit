/** Explicit relationship operations. Invitation secrets remain in memory only. */
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
export function createCoupleClient({client}={}){
 if(!client?.auth?.getUser||typeof client.rpc!=='function')throw new TypeError('Authenticated client required');
 async function identity(){const result=await client.auth.getUser();const id=result?.data?.user?.id;if(result?.error||!uuid(id))throw Error('无法确认登录账号。');return id.toLowerCase()}
 async function invoke(name,args,expected,validate){
  if(!uuid(expected))throw Error('账号无效。');const actor=expected.toLowerCase();if(await identity()!==actor)throw Error('账号已变化，请重新登录。');
  let result;try{result=await client.rpc(name,{p_expected_actor:actor,...args})}catch{throw Error('连接中断，结果未确认；请先刷新家庭状态。')}
  let after;try{after=await identity()}catch{throw Error('登录状态无法确认；请先刷新家庭状态。')}
  if(after!==actor)throw Error('账号已变化；请切回原账号并刷新状态。');
  if(result?.error)throw Error('操作未确认；请刷新家庭状态后再试。');
  const data=result?.data;if(!data||!uuid(data.actorId)||data.actorId.toLowerCase()!==actor||!validate(data))throw Error('服务返回异常；请刷新家庭状态。');return data;
 }
 return Object.freeze({
  status(expected){return invoke('cf_couple_status_bound',{},expected,d=>(d.coupleId===null&&d.slot===null&&d.paired===false)||(uuid(d.coupleId)&&[1,2].includes(d.slot)&&typeof d.paired==='boolean'))},
  create(expected){return invoke('cf_create_couple_bound',{},expected,d=>uuid(d.coupleId))},
  invite(expected,couple){if(!uuid(couple))throw Error('家庭信息无效。');return invoke('cf_create_couple_invite_bound',{p_expected_couple:couple},expected,d=>uuid(d.coupleId)&&d.coupleId.toLowerCase()===couple.toLowerCase()&&typeof d.invite==='string'&&/^[0-9a-f]{64}$/.test(d.invite))},
  join(expected,token){if(typeof token!=='string'||!/^[0-9a-f]{64}$/.test(token))throw Error('邀请码格式无效。');return invoke('cf_join_couple_bound',{p_token:token},expected,d=>uuid(d.coupleId))}
 });
}
