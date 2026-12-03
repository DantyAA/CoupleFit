import {record,sourceInteger,sourceFloat,reject} from '../wild-trees/schema-utils.mjs';
export function geometry(v,type,name){const keys=type==='Rectangle'?['x','y','width','height']:['x','y'];if(!record(v)||Object.keys(v).sort().join(',')!==keys.sort().join(','))reject(name);for(const key of keys)(type==='Vector2'?sourceFloat:sourceInteger)(v[key],`${name}.${key}`);return structuredClone(v);}
