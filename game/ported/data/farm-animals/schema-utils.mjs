export class FarmAnimalDataError extends TypeError{constructor(field){super('Invalid farm-animal data: '+field);this.code='INVALID_FARM_ANIMAL_DATA';}}
export const fail=f=>{throw new FarmAnimalDataError(f);};
export const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
export const clone=x=>JSON.parse(JSON.stringify(x));
export function object(input,defaults){if(!record(input)||Object.keys(input).some(k=>!Object.hasOwn(defaults,k)))fail('fields');return{...clone(defaults),...clone(input)};}
export function string(x,key){if(x!==null&&typeof x!=='string')fail(key);return x;}
export function integer(x,key){if(!Number.isInteger(x)||x< -2147483648||x>2147483647)fail(key);return x;}
export function number(x,key){if(!Number.isFinite(x))fail(key);return x;}
export function boolean(x,key){if(typeof x!=='boolean')fail(key);return x;}
export function list(x,normalize,key){if(x===null)return null;if(!Array.isArray(x))fail(key);return x.map(normalize);}
export function vector(x,key,{integral=false,rectangle=false}={}){const keys=rectangle?['x','y','width','height']:['x','y'];if(!record(x)||Object.keys(x).sort().join(',')!==[...keys].sort().join(','))fail(key);for(const field of keys)(integral?integer:number)(x[field],key+'.'+field);return clone(x);}
export function enumeration(x,values,key){if(typeof x==='string'&&Object.hasOwn(values,x))return values[x];if(!Number.isInteger(x)||!Object.values(values).includes(x))fail(key);return x;}
