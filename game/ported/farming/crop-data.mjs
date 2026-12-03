/** Portable adaptation of the user-provided CropData/HarvestMethod/PlantableRule
 * definitions. No engine objects, source texture paths or arbitrary expressions
 * are evaluated. Runtime location queries remain an explicit caller dependency. */
import {seasonName} from './season.mjs';
export const HarvestMethod=Object.freeze({Grab:0,Scythe:1});
export const PlantableResult=Object.freeze({Default:0,Allow:1,Deny:2});
export const PlantableRuleContext=Object.freeze({Ground:1,GardenPot:2,Any:3});
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const integer=x=>Number.isSafeInteger(x)&&x>=0;
const fail=()=>{throw new TypeError('Invalid portable crop data')};
const defaults=Object.freeze({Seasons:[],DaysInPhase:[],RegrowDays:-1,IsRaised:false,IsPaddyCrop:false,NeedsWatering:true,PlantableLocationRules:null,HarvestItemId:null,HarvestMinStack:1,HarvestMaxStack:1,HarvestMaxIncreasePerFarmingLevel:0,ExtraHarvestChance:0,HarvestMethod:0,HarvestMinQuality:0,HarvestMaxQuality:null,TintColors:[],Texture:null,SpriteIndex:0,CountForMonoculture:false,CountForPolyculture:false,CustomFields:null});
export function plantableRuleApplies(rule,isGardenPot){
 if(!object(rule)||typeof isGardenPot!=='boolean'||![1,2,3].includes(rule.PlantedIn??3))fail();
 return Boolean((rule.PlantedIn??3)&(isGardenPot?2:1));
}
function normalizeRule(rule){
 if(!object(rule)||Object.keys(rule).some(k=>!['Id','Condition','PlantedIn','Result','DeniedMessage'].includes(k))||typeof rule.Id!=='string'||!rule.Id||!/^[a-zA-Z0-9_.]+$/.test(rule.Id)||![0,1,2].includes(Object.hasOwn(rule,'Result')?rule.Result:0))fail();
 const next={Id:rule.Id,Condition:rule.Condition??null,PlantedIn:rule.PlantedIn??3,Result:Object.hasOwn(rule,'Result')?rule.Result:0,DeniedMessage:rule.DeniedMessage??null};
 if(![1,2,3].includes(next.PlantedIn)||[next.Condition,next.DeniedMessage].some(v=>v!==null&&typeof v!=='string'))fail();
 return Object.freeze(next);
}
export function normalizeCropData(input){
 if(!object(input)||Object.keys(input).some(k=>!Object.hasOwn(defaults,k)))fail();
 const data={...defaults,...input};
 if(!Array.isArray(data.Seasons)||!Array.isArray(data.DaysInPhase)||data.DaysInPhase.length>256||!data.DaysInPhase.every(integer)||!Number.isSafeInteger(data.DaysInPhase.reduce((n,d)=>n+d,0)))fail();
 data.Seasons=Object.freeze(data.Seasons.map(seasonName));data.DaysInPhase=Object.freeze([...data.DaysInPhase]);
 if(!Number.isSafeInteger(data.RegrowDays)||data.RegrowDays< -1||!['IsRaised','IsPaddyCrop','NeedsWatering','CountForMonoculture','CountForPolyculture'].every(k=>typeof data[k]==='boolean'))fail();
 if(!integer(data.HarvestMinStack)||!integer(data.HarvestMaxStack)||data.HarvestMaxStack<data.HarvestMinStack||!Number.isFinite(data.HarvestMaxIncreasePerFarmingLevel)||data.HarvestMaxIncreasePerFarmingLevel<0||!Number.isFinite(data.ExtraHarvestChance)||data.ExtraHarvestChance<0||data.ExtraHarvestChance>.9||![0,1].includes(data.HarvestMethod)||!integer(data.HarvestMinQuality)||data.HarvestMaxQuality!==null&&(!integer(data.HarvestMaxQuality)||data.HarvestMaxQuality<data.HarvestMinQuality)||!integer(data.SpriteIndex))fail();
 for(const key of ['HarvestItemId','Texture'])if(data[key]!==null&&typeof data[key]!=='string')fail();
 if(!Array.isArray(data.TintColors)||!data.TintColors.every(v=>typeof v==='string'))fail();data.TintColors=Object.freeze([...data.TintColors]);
 if(data.PlantableLocationRules!==null){if(!Array.isArray(data.PlantableLocationRules))fail();data.PlantableLocationRules=Object.freeze(data.PlantableLocationRules.map(normalizeRule));if(new Set(data.PlantableLocationRules.map(r=>r.Id)).size!==data.PlantableLocationRules.length)fail();}
 if(data.CustomFields!==null){if(!object(data.CustomFields)||!Object.values(data.CustomFields).every(v=>typeof v==='string'))fail();data.CustomFields=Object.freeze(Object.fromEntries(Object.entries(data.CustomFields)));}
 return Object.freeze(data);
}
export function customTextureName(data,defaultName){
 const texture=data.Texture;return typeof texture==='string'&&texture.trim()&&texture!==defaultName?texture:null;
}
/** Resolve pure condition results supplied by the host, never eval source strings.
 * Intrinsic soil/building/collision constraints must be checked before this call. */
export function resolvePlantableRules(rules,{isGardenPot,conditions,defaultAllowed}){
 if(typeof defaultAllowed!=='boolean'||typeof isGardenPot!=='boolean'||!object(conditions))fail();
 for(const raw of rules??[]){const rule=normalizeRule(raw);if(!plantableRuleApplies(rule,isGardenPot))continue;
  if(rule.Condition!==null){if(!Object.hasOwn(conditions,rule.Condition)||typeof conditions[rule.Condition]!=='boolean')return {allowed:false,unresolved:rule.Condition};if(!conditions[rule.Condition])continue;}
  const allowed=rule.Result===1||rule.Result===0&&defaultAllowed;return {allowed,message:allowed?null:rule.DeniedMessage};
 }
 return {allowed:defaultAllowed,message:null};
}
