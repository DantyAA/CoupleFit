/** Shared scalar validation. Source data is user-supplied, not a license grant. */
export class WildTreeDataError extends TypeError{constructor(field){super(`Invalid wild-tree data: ${field}`);this.code='INVALID_WILD_TREE_DATA';this.field=field;}}
export const reject=field=>{throw new WildTreeDataError(field);};
export const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
export const clone=x=>JSON.parse(JSON.stringify(x));
export function sourceObject(input,defaults,{extraFields=[],preserveUnknown=false}={}){if(!record(input))reject('object');if(!preserveUnknown&&Object.keys(input).some(k=>!Object.hasOwn(defaults,k)&&!extraFields.includes(k)))reject('unknown field');return{...clone(defaults),...clone(input)};}
export function nullableString(value,field){if(value!==null&&typeof value!=='string')reject(field);return value;}
export function sourceBoolean(value,field){if(typeof value!=='boolean')reject(field);return value;}
export function sourceInteger(value,field){if(!Number.isInteger(value)||value< -2147483648||value>2147483647)reject(field);return value;}
export function sourceFloat(value,field){if(!Number.isFinite(value))reject(field);return value;}
export function nullableList(value,normalize,field){if(value===null)return null;if(!Array.isArray(value))reject(field);return value.map(normalize);}
export function nullableStringMap(value,field){if(value===null)return null;if(!record(value)||Object.values(value).some(v=>v!==null&&typeof v!=='string'))reject(field);return clone(value);}
export function enumValue(value,values,field){if(typeof value==='string'&&Object.hasOwn(values,value))return values[value];if(Number.isInteger(value)&&Object.values(values).includes(value))return value;reject(field);}
