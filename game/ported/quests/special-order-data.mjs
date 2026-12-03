/** Field adapters for seven locally supplied decompiled data sources; no game data or world effects. */
import {shape} from '../data/machines/schema-helpers.mjs';
import {enumValue, nullableList} from '../data/wild-trees/schema-utils.mjs';

export const QuestDuration = Object.freeze({Week:0,Month:1,TwoWeeks:2,TwoDays:3,ThreeDays:4,OneDay:5});
export function normalizeQuestDuration(value=QuestDuration.Week) {
  return enumValue(value,QuestDuration,'Duration');
}

export function normalizeMonsterSlayerQuestData(input={},options={}) {
  return shape(input,{
    DisplayName:null,Targets:null,Count:0,RewardItemId:null,RewardItemPrice:-1,
    RewardDialogue:null,RewardDialogueFlag:null,RewardFlag:null,RewardFlagAll:null,
    RewardMail:null,RewardMailAll:null,CustomFields:null,
  },{
    DisplayName:'string',Targets:'strings',Count:'int',RewardItemId:'string',RewardItemPrice:'int',
    RewardDialogue:'string',RewardDialogueFlag:'string',RewardFlag:'string',RewardFlagAll:'string',
    RewardMail:'string',RewardMailAll:'string',CustomFields:'map',
  },options);
}

export function normalizeSpecialOrderObjectiveData(input={},options={}) {
  // RequiredCount remains text: its value can contain randomized-element tokens.
  return shape(input,{Type:null,Text:null,RequiredCount:null,Data:null},
    {Type:'string',Text:'string',RequiredCount:'string',Data:'map'},options);
}

export function normalizeSpecialOrderRewardData(input={},options={}) {
  return shape(input,{Type:null,Data:null},{Type:'string',Data:'map'},options);
}

export function normalizeRandomizedElementItem(input={},options={}) {
  return shape(input,{RequiredTags:'',Value:''},{RequiredTags:'string',Value:'string'},options);
}

export function normalizeRandomizedElement(input={},options={}) {
  const result=shape(input,{Name:null,Values:null},{Name:'string'},options);
  result.Values=nullableList(result.Values,value=>normalizeRandomizedElementItem(value),'Values');
  return result;
}

export function normalizeSpecialOrderData(input={},options={}) {
  const result=shape(input,{
    Name:null,Requester:null,Duration:QuestDuration.Week,Repeatable:false,
    RequiredTags:'',Condition:'',OrderType:'',SpecialRule:'',Text:null,
    ItemToRemoveOnEnd:null,MailToRemoveOnEnd:null,RandomizedElements:null,
    Objectives:null,Rewards:null,CustomFields:null,
  },{
    Name:'string',Requester:'string',Repeatable:'bool',RequiredTags:'string',Condition:'string',
    OrderType:'string',SpecialRule:'string',Text:'string',ItemToRemoveOnEnd:'string',
    MailToRemoveOnEnd:'string',CustomFields:'map',
  },options);
  result.Duration=normalizeQuestDuration(result.Duration);
  result.Objectives=nullableList(result.Objectives,normalizeSpecialOrderObjectiveData,'Objectives');
  result.Rewards=nullableList(result.Rewards,normalizeSpecialOrderRewardData,'Rewards');
  result.RandomizedElements=nullableList(result.RandomizedElements,element=>{
    const normalize=options.normalizeRandomizedElement??normalizeRandomizedElement;
    if(typeof normalize!=='function')throw new TypeError('normalizeRandomizedElement must be a function');
    const normalized=normalize(element);
    // A provider must return a persistable data record, not claim success with a boolean.
    if(normalized===null||typeof normalized!=='object'||Array.isArray(normalized)) {
      throw new TypeError('normalizeRandomizedElement must return a data record');
    }
    return structuredClone(normalized);
  },'RandomizedElements');
  return result;
}
