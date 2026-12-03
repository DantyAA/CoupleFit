export const MachineTimeBlockers=Object.freeze({Outside:0,Inside:1,Spring:2,Summer:3,Fall:4,Winter:5,Sun:6,Rain:7,Always:8});
export function normalizeMachineTimeBlocker(v){if(typeof v==='string'&&Object.hasOwn(MachineTimeBlockers,v))return MachineTimeBlockers[v];if(Number.isInteger(v)&&v>=0&&v<=8)return v;throw TypeError('Invalid MachineTimeBlockers');}
