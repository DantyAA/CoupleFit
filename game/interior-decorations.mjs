/** Tabletop objects share the room snapshot and the farm material ledger. */
export const INTERIOR_DECORATIONS=Object.freeze({wooden_cup:Object.freeze({name:'木杯'}),flower_vase:Object.freeze({name:'花瓶'}),fruit_bowl:Object.freeze({name:'果盘'})});
export const INTERIOR_DECORATION_RECIPES=Object.freeze({wooden_cup:Object.freeze({wood:2,stone:0}),flower_vase:Object.freeze({wood:0,stone:3,bouquet:1}),fruit_bowl:Object.freeze({wood:3,stone:0})});
export function upgradeInteriorDecorations(room){const next=JSON.parse(JSON.stringify(room));if(next.schemaVersion===1){next.schemaVersion=2;next.decorationInventory=Object.fromEntries(Object.keys(INTERIOR_DECORATIONS).map(kind=>[kind,0]));next.surfaceItems=[];}return next;}
/** Absolute room tile coordinates; slot identities rotate with their table. */
export function getInteriorSurfaceSlots(table){
 if(!table||table.kind!=='table'||![0,90,180,270].includes(table.rotation)||!Number.isSafeInteger(table.x)||!Number.isSafeInteger(table.y))return [];
 return [[.5,.5],[1.5,.5],[.5,1.5],[1.5,1.5]].map(([x,y],slot)=>{for(let turn=0;turn<table.rotation/90;turn++)[x,y]=[2-y,x];return {slot,x:table.x+x,y:table.y+y};});
}
