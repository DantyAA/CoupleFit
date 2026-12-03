/** Quest.cs base behavior. Pure snapshots; world effects are ordered intents, never global writes. */
export const QUEST_TYPES = Object.freeze({ basic: 1, crafting: 2, itemDelivery: 3, monster: 4, socialize: 5, location: 6, fishing: 7, building: 8, harvest: 9, resource: 10, weeding: 11 });
export const QUEST_NET_FIELDS = Object.freeze(['rewardDescription','completionString','accepted','completed','dailyQuest','showNew','canBeCancelled','destroy','id','moneyReward','questType','daysLeft','nextQuests','dayQuestAccepted','modData']);
const copy = value => structuredClone(value);
const dependency = name => { throw new Error(`QUEST_DEPENDENCY_REQUIRED: ${name}`); };
const requireProvider = (p, name) => typeof p[name] === 'function' ? p[name] : dependency(name);
export function createQuestState(fields = {}) {
  return copy({ _currentObjective: '', _questDescription: '', _questTitle: '', rewardDescription: null, completionString: null,
    accepted: false, completed: false, dailyQuest: false, showNew: false, canBeCancelled: false, destroy: false,
    id: null, moneyReward: 0, questType: 0, daysLeft: 0, dayQuestAccepted: -1, nextQuests: [], modData: {},
    _loadedDescription: false, _loadedTitle: false, ...fields });
}
export function getRawQuestFields(id, providers = {}) {
  if (id == null) return null;
  const data = typeof providers.getQuestData === 'function' ? providers.getQuestData() : providers.questData;
  if (data == null) return null;
  const raw = data instanceof Map ? data.get(id) : Object.hasOwn(data, id) ? data[id] : undefined;
  return raw === undefined ? null : String(raw).split('/');
}
const field = (fields, index, fallback, allowBlank = true) => fields && index < fields.length && (allowBlank || String(fields[index] ?? '').trim()) ? fields[index] : fallback;
export function getQuestTitle(state, providers = {}) {
  const next = copy(state);
  if (!next._loadedTitle) {
    const kind = next.subclass;
    const text = (key, ...args) => requireProvider(providers, 'loadString')(key, ...args);
    const titles = {3:['ItemDeliveryQuest','target','ItemDeliveryQuestTitle','ItemDeliveryQuest.cs.13285'],4:['SlayMonsterQuest','monsterName','MonsterQuestTitle','SlayMonsterQuest.cs.13696'],7:['FishingQuest','ItemId','FishingQuestTitle','FishingQuest.cs.13227'],10:['ResourceCollectionQuest','ItemId','ResourceQuestTitle','ResourceCollectionQuest.cs.13640']};
    const spec = titles[next.questType];
    if (spec) {
      if (kind === spec[0] && next[spec[1]] != null) {
        let name;
        if (next.questType === 3) name = requireProvider(providers, 'npcDisplayName')(next.target);
        else if (next.questType === 4) name = requireProvider(providers, 'monsterDisplayName')(next.monsterName);
        else { const item = requireProvider(providers, 'getItemDataOrError')(next.ItemId); name = (item.isErrorItem ?? item.IsErrorItem) ? '???' : (item.displayName ?? item.DisplayName); }
        next._questTitle = text(`Strings\\1_6_Strings:${spec[2]}`, name);
      } else next._questTitle = text(`Strings\\StringsFromCSFiles:${spec[3]}`);
    } else if (next.questType === 5) next._questTitle = text('Strings\\StringsFromCSFiles:SocializeQuest.cs.13785');
    next._questTitle = field(getRawQuestFields(next.id, providers), 1, next._questTitle);
    next._loadedTitle = true;
  }
  next._questTitle ??= '';
  return { state: next, value: next._questTitle };
}
export function reloadQuestObjective(state, providers = {}) { return providers.reloadObjective ? providers.reloadObjective(copy(state)) : copy(state); }
export function reloadQuestDescription(state, providers = {}) { return providers.reloadDescription ? providers.reloadDescription(copy(state)) : copy(state); }
export function adjustQuestGameLocation(state, location, providers = {}) { return providers.adjustGameLocation ? providers.adjustGameLocation(copy(state), location) : { state: copy(state), intents: [] }; }
export function getQuestDescription(state, providers = {}) {
  let next = copy(state);
  if (!next._loadedDescription) { next = reloadQuestDescription(next, providers); next._questDescription = field(getRawQuestFields(next.id, providers), 2, next._questDescription); next._loadedDescription = true; }
  next._questDescription ??= '';
  return { state: next, value: next._questDescription };
}
export function getQuestObjective(state, providers = {}) {
  let next = copy(state); next._currentObjective = field(getRawQuestFields(next.id, providers), 3, next._currentObjective, false);
  next = reloadQuestObjective(next, providers); next._currentObjective ??= '';
  return { state: next, value: next._currentObjective };
}
export const acceptQuest = state => ({ ...copy(state), accepted: true });
export const hasQuestReward = state => state.moneyReward > 0 || (state.rewardDescription?.length ?? 0) > 2;
export const hasMoneyReward = state => state.completed && state.moneyReward > 0;
export const hasReward = state => hasMoneyReward(state) || (state.rewardDescription?.length ?? 0) > 2;
export const getMoneyReward = state => state.moneyReward;
export const isSecretQuest = (state, providers = {}) => providers.isSecretQuest ? Boolean(providers.isSecretQuest(state)) : false;
export const isHidden = isSecretQuest;
export const canBeCancelled = state => state.canBeCancelled;
export const markQuestAsViewed = state => ({ ...copy(state), showNew: false });
export const shouldDisplayAsNew = state => state.showNew;
export const shouldDisplayAsComplete = (state, providers) => state.completed && !isHidden(state, providers);
export const isTimedQuest = state => state.dailyQuest || state.daysLeft > 0;
export const getDaysLeft = state => state.daysLeft;
export const onMoneyRewardClaimed = state => ({ ...copy(state), moneyReward: 0, destroy: true });
export const isValidQuestId = (id, context = {}) => id === '7' ? context.modFarmId !== 'MeadowlandsFarm' : id != null && id !== '-1' && id !== '0';
export const hasQuestId = (state, context) => isValidQuestId(state.id, context);
export function onLeaveQuestPage(state) {
  const next = copy(state); if (next.completed && next.moneyReward <= 0) next.destroy = true;
  return { state: next, removed: next.destroy, intents: next.destroy ? [{type:'removeQuest',id:next.id}] : [] };
}
export function questComplete(state, context = {}) {
  const next = copy(state), intents = [];
  if (next.completed) return { state: next, intents };
  const emit = (type, fields = {}) => intents.push({type,...fields});
  if (next.dailyQuest) {
    const before = context.billboardQuestsDone;
    if (!Number.isSafeInteger(before) || before < 0) dependency('billboardQuestsDone (authoritative nonnegative integer)');
    if (!Array.isArray(context.mailReceived) && !(context.mailReceived instanceof Set)) dependency('mailReceived');
    const mail = new Set(context.mailReceived), total = before + 1;
    emit('incrementStat',{name:'BillboardQuestsDone',amount:1});
    if (!mail.has('completedFirstBillboardQuest')) emit('addMail',{id:'completedFirstBillboardQuest'});
    if (total % 3 === 0) {
      emit('awardItemOrDebris',{itemId:'(O)PrizeTicket',count:1,overflowDirection:2,positionSource:'playerStandingPosition'});
      if (total >= 6 && !mail.has('gotFirstBillboardPrizeTicket')) emit('addMail',{id:'gotFirstBillboardPrizeTicket'});
    }
  }
  if (next.dailyQuest || next.questType === 7) emit('incrementStat',{name:'QuestsCompleted',amount:1});
  next.completed = true;
  emit('customQuestCompleteBehavior',{id:next.id,optionalLocation:true});
  const hud = () => emit('hudMessage',{stringKey:'Strings\\StringsFromCSFiles:Quest.cs.13636',messageType:2});
  if (next.nextQuests.length) { for (const id of next.nextQuests) if (isValidQuestId(id,context)) emit('addQuest',{id}); hud(); }
  if (!hasQuestReward(next)) emit('removeQuest',{id:next.id}); else hud();
  emit('playSound',{cue:'questcomplete'});
  if (next.id === '126') { emit('addMail',{id:'emilyFiber'}); emit('addActiveDialogueEvent',{id:'emilyFiber',days:2,duplicatePolicy:'throw'}); }
  emit('markQuestsDirty'); emit('autoGenerateActiveDialogueEvent',{id:`questComplete_${next.id ?? ''}`});
  return { state: next, intents };
}
export function checkIfQuestComplete(state, event = {}, context = {}) {
  const matched = state.completionString != null && event.str != null && event.str === state.completionString;
  return { ...(matched && !event.probe ? questComplete(state,context) : {state:copy(state),intents:[]}), matched };
}
export function tryParseQuestConditions(fields, allowBlank = false) {
  const raw = field(fields,4,null,allowBlank);
  return raw == null ? {success:false,conditions:null,error:'conditions field (index 4) missing or blank'} : {success:true,conditions:String(raw).split(' ').filter(Boolean),error:null};
}
export function logQuestParseError(id, error, providers = {}) { providers.logError?.(`Failed to parse data for quest '${id}': ${error}`); return null; }
export function logQuestConditionsParseError(id, error, providers = {}) { providers.logError?.(`Failed to parse for quest '${id}': conditions field (index 4) is invalid: ${error}`); return null; }
/** Subclass factories must implement their actual constructors/loadQuestInfo; this parser never fakes them. */
export function getQuestFromId(id, providers = {}) {
  const fields = getRawQuestFields(id,providers); if (fields == null) return null;
  let inConditions = false;
  const read = (list,i,optional = false,fallback = null,allowBlank = false) => { if (i >= list.length || (optional && !allowBlank && list[i] === '')) { if (optional) return fallback; throw new Error(`missing field ${i}`); } const v = list[i]; if (!allowBlank && !v.trim()) throw new Error(`blank field ${i}`); return v; };
  const int = (list,i,optional = false,fallback = 0) => { const v = optional && list[i] === '' ? String(fallback) : read(list,i,optional,String(fallback),true); if (!/^[+-]?\d+$/.test(v.trim()) || Number(v) < -2147483648 || Number(v) > 2147483647) throw new Error(`invalid integer field ${i}`); return Number(v); };
  const bool = (list,i) => { const v=(list[i] === '' ? 'false' : read(list,i,true,'false',true)).trim().toLowerCase(); if(v!=='true'&&v!=='false') throw new Error(`invalid boolean field ${i}`); return v==='true'; };
  let spec, title, description, objective, rawNext, moneyReward, rewardDescription, cancel;
  try {
    const type=read(fields,0); title=read(fields,1);description=read(fields,2);objective=read(fields,3,true);rawNext=read(fields,5,true);moneyReward=int(fields,6);rewardDescription=read(fields,7,true);cancel=bool(fields,8);
    let c;
    if (!['Basic','Social'].includes(type)) { const parsed=tryParseQuestConditions(fields); if(!parsed.success) throw new Error(parsed.error); c=parsed.conditions; inConditions=true; }
    switch(type) {
      case 'Basic': spec={type,questType:1,args:{}};break;
      case 'Building': spec={type,questType:8,args:{completionString:read(c,0)}};break;
      case 'Crafting': { let itemId=read(c,0); const big=c.length>1?bool(c,1):null; if(!requireProvider(providers,'isQualifiedItemId')(itemId)) itemId=big==null ? requireProvider(providers,'qualifyItemId')(itemId)??itemId : `${big?'(BC)':'(O)'}${itemId}`; spec={type,questType:2,args:{itemId}};break; }
      case 'Location':spec={type,questType:6,args:{locationName:read(c,0)}};break;
      case 'ItemDelivery': { inConditions=false; const targetMessage=read(fields,9);inConditions=true;spec={type,questType:3,args:{npcName:read(c,0),itemId:read(c,1),numberRequired:int(c,2,true,1),targetMessage}};break; }
      case 'Monster':spec={type,questType:4,args:{monsterName:read(c,0).replaceAll('_',' '),numberToKill:int(c,1),targetNpc:read(c,2,true,null,true)??'null',loadQuestInfo:true}};break;
      case 'Social':spec={type,args:{loadQuestInfo:true}};break;
      case 'ItemHarvest':spec={type,args:{itemId:read(c,0),numberRequired:int(c,1,true,1)}};break;
      case 'LostItem':spec={type,args:{npcName:read(c,0),itemId:read(c,1),locationOfItem:read(c,2),tileX:int(c,3),tileY:int(c,4)}};break;
      case 'SecretLostItem':spec={type,args:{npcName:read(c,0),itemId:read(c,1),friendshipReward:int(c,2),exclusiveQuestId:read(c,3,true)}};break;
      default: throw new Error(`quest type '${type}' doesn't match a known type.`);
    }
  } catch(error) { if(error.message.startsWith('QUEST_DEPENDENCY_REQUIRED')) throw error; return (inConditions?logQuestConditionsParseError:logQuestParseError)(id,error.message,providers); }
  let state;
  if(spec.type==='Basic'||spec.type==='Building') state=createQuestState(spec.args);
  else { const factory=providers.subclassFactories?.[spec.type]; if(typeof factory!=='function') dependency(`subclassFactories.${spec.type}`); state=createQuestState(factory(copy(spec.args))); }
  if(spec.questType!=null) state.questType=spec.questType;
  state.id=id;state._questTitle=title;state._questDescription=description;state._currentObjective=objective;
  for(let next of (rawNext??'').split(' ').filter(Boolean)) { if(next.startsWith('h')) { if(typeof providers.isMasterGame!=='boolean') dependency('isMasterGame'); if(!providers.isMasterGame) continue; next=next.slice(1); } state.nextQuests.push(next); }
  state.showNew=true;state.moneyReward=moneyReward;state.rewardDescription=moneyReward===-1?null:rewardDescription;state.canBeCancelled=cancel;
  return state;
}
/** IQuest facade: read methods return {state,value} when source lazy properties update caches. */
export function createQuestInterface(providers = {}) {
  return Object.freeze({GetName:s=>getQuestTitle(s,providers),GetDescription:s=>getQuestDescription(s,providers),GetObjectiveDescriptions:s=>{const r=getQuestObjective(s,providers);return {...r,value:[r.value]};},CanBeCancelled:canBeCancelled,MarkAsViewed:markQuestAsViewed,ShouldDisplayAsNew:shouldDisplayAsNew,ShouldDisplayAsComplete:s=>shouldDisplayAsComplete(s,providers),IsTimedQuest:isTimedQuest,GetDaysLeft:getDaysLeft,IsHidden:s=>isHidden(s,providers),HasReward:hasReward,HasMoneyReward:hasMoneyReward,GetMoneyReward:getMoneyReward,OnMoneyRewardClaimed:onMoneyRewardClaimed,OnLeaveQuestPage:onLeaveQuestPage});
}

export const setQuestTitle = (state,value) => ({...copy(state),_questTitle:value});
export const setQuestDescription = (state,value) => ({...copy(state),_questDescription:value});
export const setQuestObjective = (state,value) => ({...copy(state),_currentObjective:value});
export const getQuestModDataForSerialization = state => copy(state.modData);
export const setQuestModDataForSerialization = (state,value) => ({...copy(state),modData:copy(value ?? {})});
