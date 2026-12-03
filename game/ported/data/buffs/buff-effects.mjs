/** BuffEffects.cs local field arithmetic. No player stats, timer, wallet or networking writes. */
import {shape} from '../machines/schema-helpers.mjs';
import {BUFF_ATTRIBUTES_DEFAULTS,normalizeBuffAttributesData} from '../objects/buff-attributes-data.mjs';
export const BUFF_ADDITIVE_FIELDS=Object.freeze([...Object.keys(BUFF_ATTRIBUTES_DEFAULTS),'CombatLevel','Immunity']);
export const BUFF_MULTIPLICATIVE_FIELDS=Object.freeze(['AttackMultiplier','KnockbackMultiplier','WeaponSpeedMultiplier','CriticalChanceMultiplier','CriticalPowerMultiplier','WeaponPrecisionMultiplier']);
export const BUFF_EFFECT_FIELDS=Object.freeze([...BUFF_ADDITIVE_FIELDS,...BUFF_MULTIPLICATIVE_FIELDS]);
const defaults=Object.freeze(Object.fromEntries(BUFF_EFFECT_FIELDS.map(key=>[key,0])));
const types=Object.fromEntries(BUFF_EFFECT_FIELDS.map(key=>[key,'float']));
function float(value){const result=Math.fround(value);if(!Number.isFinite(result))throw new RangeError('BUFF_FLOAT32_OUT_OF_RANGE');return result;}
export function normalizeBuffEffects(input={}){const data=shape(input,defaults,types);for(const key of BUFF_EFFECT_FIELDS)data[key]=float(data[key]);return data;}
/** Both source constructors: default all zero, optional raw ten-field attributes constructor. */
export function createBuffEffects(data=null){return applyBuffAttributeData({...defaults},data);}
export function getBuffEffectsNetFields(){return{owner:'BuffEffects',fields:[...BUFF_EFFECT_FIELDS],isNetworked:false};}
/** Source Add(BuffEffects): both additive and multiplier fields are summed, never multiplied here. */
export function addBuffEffects(state,other){const result=normalizeBuffEffects(state);if(other!==null){const incoming=normalizeBuffEffects(other);for(const key of BUFF_EFFECT_FIELDS)result[key]=float(result[key]+incoming[key]);}return result;}
/** Source Add(BuffAttributesData) actually assigns ten fields, preserving Combat/Immunity/multipliers. */
export function applyBuffAttributeData(state,data){const result=normalizeBuffEffects(state);if(data!==null){const incoming=normalizeBuffAttributesData(data);for(const key of Object.keys(BUFF_ATTRIBUTES_DEFAULTS))result[key]=float(incoming[key]);}return result;}
export function buffEffectsHasAnyValue(state){const data=normalizeBuffEffects(state);return BUFF_EFFECT_FIELDS.some(key=>data[key]!==0);}
export function clearBuffEffects(state){normalizeBuffEffects(state);return{...defaults};}
function integerString(value){const n=Math.trunc(value);if(n< -2147483648||n>2147483647)throw new RangeError('BUFF_LEGACY_INT_OUT_OF_RANGE');return String(n===0?0:n);}
/** Decimal speed needs a real source-culture formatter; integral speeds are invariant across decimal separators. */
export function buffEffectsToLegacyAttributeFormat(state,{formatFloat}={}){
  const d=normalizeBuffEffects(state);let speed;
  if(formatFloat!==undefined){if(typeof formatFloat!=='function')throw new TypeError('BUFF_FLOAT_FORMATTER_REQUIRED');speed=formatFloat(d.Speed);if(typeof speed!=='string')throw new TypeError('BUFF_FLOAT_FORMAT_STRING_REQUIRED');}
  else if(Number.isInteger(d.Speed))speed=String(d.Speed);
  else throw new TypeError('BUFF_FLOAT_FORMATTER_REQUIRED');
  return[integerString(d.FarmingLevel),integerString(d.FishingLevel),integerString(d.MiningLevel),'0',integerString(d.LuckLevel),integerString(d.ForagingLevel),'0',integerString(d.MaxStamina),integerString(d.MagneticRadius),speed,integerString(d.Defense),integerString(d.Attack),''];
}
