/** Seven OrderReward source classes: local pure state and ordered world-effect intents. */
import {cloneItemInstance} from '../items/item.mjs';
import {sourceInteger,nullableString} from '../data/wild-trees/schema-utils.mjs';
const copy=value=>structuredClone(value);
const fail=code=>{const error=new Error(code);error.code=code;throw error;};
const provider=(context,key)=>typeof context[key]==='function'?context[key]:fail('ORDER_REWARD_PROVIDER_REQUIRED:'+key);
const defaults={Order:{},Money:{amount:0,multiplier:1},Gems:{amount:0},Object:{itemKey:'',amount:0,objectInstance:null},Friendship:{targetName:null,amount:0},Mail:{noLetter:true,grantedMails:[],host:false},ResetEvent:{resetEvents:[]}};
export const ORDER_REWARD_TYPES=Object.freeze(Object.keys(defaults));
export const ORDER_REWARD_NET_FIELDS=Object.freeze({Order:[],Money:['amount','multiplier'],Gems:['amount'],Object:['itemKey','amount'],Friendship:['targetName','amount'],Mail:['noLetter','grantedMails','host'],ResetEvent:['resetEvents']});
function kind(type){if(typeof type!=='string')fail('ORDER_REWARD_TYPE_REQUIRED');type=type.replace(/Reward$/,'');if(!Object.hasOwn(defaults,type))fail('ORDER_REWARD_TYPE_UNSUPPORTED:'+type);return type;}
function valid(state){const type=kind(state.type);if(state.type!==type)fail('ORDER_REWARD_CANONICAL_TYPE_REQUIRED');if(Object.hasOwn(state,'amount'))sourceInteger(state.amount,'amount');if(type==='Money'&&(!Number.isFinite(state.multiplier)||Math.fround(state.multiplier)!==state.multiplier))fail('ORDER_REWARD_FLOAT32_REQUIRED');if(type==='Object'){nullableString(state.itemKey,'itemKey');if(state.objectInstance!==null)cloneItemInstance(state.objectInstance);}if(type==='Friendship')nullableString(state.targetName,'targetName');if(type==='Mail'){if(typeof state.noLetter!=='boolean'||typeof state.host!=='boolean')fail('ORDER_REWARD_BOOLEAN_REQUIRED');}for(const key of ['grantedMails','resetEvents'])if(Object.hasOwn(state,key)&&(!Array.isArray(state[key])||state[key].some(value=>typeof value!=='string')))fail('ORDER_REWARD_STRING_LIST_REQUIRED:'+key);return state;}
export function createOrderReward(type='Order',fields={}){type=kind(type);if(!fields||typeof fields!=='object'||Array.isArray(fields)||Object.keys(fields).some(key=>!Object.hasOwn(defaults[type],key)))fail('ORDER_REWARD_FIELD_UNSUPPORTED');const state={type,...copy(defaults[type]),...copy(fields)};if(type==='Money')state.multiplier=Math.fround(state.multiplier);return valid(state);}
export function getOrderRewardNetFields(state){return{owner:'OrderReward',fields:[...ORDER_REWARD_NET_FIELDS[valid(state).type]],isNetworked:false};}
function int(value){if(typeof value!=='string'||!/^\s*[+-]?\d+\s*$/.test(value))fail('ORDER_REWARD_INT_PARSE');return sourceInteger(Number(value),'amount');}
function float(value,context){const result=context.parseFloat?provider(context,'parseFloat')(value):typeof value==='string'&&/^\s*[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?\s*$/.test(value)?Number(value):NaN;if(!Number.isFinite(result)||!Number.isFinite(Math.fround(result)))fail('ORDER_REWARD_FLOAT_PARSE');return Math.fround(result);}
function boolean(value){if(value===null)return false;if(typeof value!=='string'||!/^\s*(true|false)\s*$/i.test(value))fail('ORDER_REWARD_BOOL_PARSE');return value.trim().toLowerCase()==='true';}
const split=value=>value===null?[]:typeof value==='string'?value.split(' ').filter(value=>value!==''):fail('ORDER_REWARD_SPLIT_STRING_REQUIRED');
function parse(order,value,context){let result;if(context.parse)result=provider(context,'parse')(value,order);else if(typeof order?.Parse==='function')result=order.Parse(value);else if(typeof order?.parse==='function')result=order.parse(value);else return fail('ORDER_REWARD_PROVIDER_REQUIRED:parse');if(result!==null&&typeof result!=='string')fail('ORDER_REWARD_PARSE_STRING_REQUIRED');return result;}
/** Load returns a new state. Lists append on repeat Load exactly like NetStringList.AddRange. */
export function loadOrderReward(state,order,data,context={}){
  const next=copy(valid(state));
  const required=key=>{if(!data||!Object.hasOwn(data,key))fail('ORDER_REWARD_DATA_REQUIRED:'+key);return parse(order,data[key],context);};
  switch(next.type){
    case'Money':next.amount=int(required('Amount'));if(Object.hasOwn(data,'Multiplier'))next.multiplier=float(required('Multiplier'),context);break;
    case'Gems':next.amount=int(required('Amount'));break;
    case'Object':next.itemKey=required('Item');next.amount=int(required('Amount'));next.objectInstance=cloneItemInstance(provider(context,'createObject')(next.itemKey,next.amount));break;
    case'Friendship':next.targetName=parse(order,Object.hasOwn(data,'TargetName')?data.TargetName:order?.requester??fail('ORDER_REWARD_REQUESTER_REQUIRED'),context);next.amount=int(parse(order,Object.hasOwn(data,'Amount')?data.Amount:'250',context));break;
    case'Mail':next.grantedMails.push(...split(required('MailReceived')));if(Object.hasOwn(data,'NoLetter'))next.noLetter=boolean(required('NoLetter'));if(Object.hasOwn(data,'Host'))next.host=boolean(required('Host'));break;
    case'ResetEvent':next.resetEvents.push(...split(required('ResetEvents')));break;
  }
  return valid(next);
}
/** Source MoneyReward does not override Grant; money is claimed through SpecialOrder separately. */
export function getRewardMoneyAmount(state){valid(state);if(state.type!=='Money')fail('ORDER_REWARD_NOT_MONEY');const amount=Math.trunc(Math.fround(Math.fround(state.amount)*state.multiplier));if(!Number.isFinite(amount)||amount< -2147483648||amount>2147483647)fail('ORDER_REWARD_MONEY_CAST_OUT_OF_RANGE');return amount;}
export function grantOrderReward(state,context={}){
  const next=copy(valid(state)),intents=[];
  switch(next.type){
    case'Gems':intents.push({type:'addQiGems',amount:next.amount});break;
    case'Object':{const item=cloneItemInstance(provider(context,'createObject')(next.itemKey,next.amount));intents.push({type:'addItemByMenuIfNecessary',item});break;}
    case'Friendship':{const npc=provider(context,'getCharacterFromName')(next.targetName);if(npc!==null&&npc!==undefined)intents.push({type:'changeFriendship',targetName:next.targetName,amount:next.amount});break;}
    case'Mail':{
      if(next.grantedMails.length===0)break;
      if(next.host&&typeof context.isMasterGame!=='boolean')fail('ORDER_REWARD_MASTER_GAME_REQUIRED');
      if(next.host&&!context.isMasterGame)break;
      if(typeof context.newDaySyncHasInstance!=='boolean')fail('ORDER_REWARD_NEW_DAY_SYNC_REQUIRED');
      let received;
      for(const mail of next.grantedMails){
        if(context.newDaySyncHasInstance){intents.push({type:'addMail',mail,noLetter:next.noLetter,sendToEveryone:true});continue;}
        let actualMail=mail;
        if(mail==='ClintReward'){
          if(received===undefined){if(!Array.isArray(context.mailReceived)&&!(context.mailReceived instanceof Set))fail('ORDER_REWARD_MAIL_RECEIVED_REQUIRED');received=new Set(context.mailReceived);}
          if(received.has('ClintReward')){received.delete('ClintReward2');intents.push({type:'removeMailReceived',mail:'ClintReward2'});actualMail='ClintReward2';}
        }
        intents.push({type:'addMailForTomorrow',mail:actualMail,noLetter:next.noLetter,sendToEveryone:true});
      }
      break;
    }
    case'ResetEvent':for(const eventId of next.resetEvents)intents.push({type:'removeEventSeen',eventId});break;
  }
  return{state:next,intents};
}
