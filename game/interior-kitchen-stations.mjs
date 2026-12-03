/** Physical workstations share the existing room and material ledger.
 * Processing metadata is consumed by the cooperative kitchen rules; this
 * module never advances jobs, grants ingredients, persists or authenticates.
 */
export const KITCHEN_STATIONS=Object.freeze({
 kitchen_sink:Object.freeze({name:'清洗台',width:1,height:1,input:'raw',output:'washed',durationMs:2000}),
 kitchen_prep:Object.freeze({name:'备菜台',width:2,height:1,input:'washed',output:'chopped',durationMs:3000}),
 kitchen_stove:Object.freeze({name:'炉灶',width:1,height:1,input:'chopped',output:'cooked',durationMs:6000}),
 kitchen_plating:Object.freeze({name:'装盘台',width:1,height:1,input:'cooked',output:'plated',durationMs:2000}),
 kitchen_counter:Object.freeze({name:'传菜台',width:2,height:1,input:null,output:null,durationMs:0})
});
export const KITCHEN_STATION_RECIPES=Object.freeze({
 kitchen_sink:Object.freeze({wood:4,stone:3}),kitchen_prep:Object.freeze({wood:5,stone:1}),
 kitchen_stove:Object.freeze({wood:3,stone:5}),kitchen_plating:Object.freeze({wood:4,stone:1}),kitchen_counter:Object.freeze({wood:4,stone:0})
});
export const isKitchenStationKind=kind=>typeof kind==='string'&&Object.hasOwn(KITCHEN_STATIONS,kind);
/** Caller must validate first. Migration is a copy with zero new resources. */
export function upgradeInteriorKitchenStations(room){
 const next=JSON.parse(JSON.stringify(room));
 if(next.schemaVersion<2){next.decorationInventory={wooden_cup:0,flower_vase:0,fruit_bowl:0};next.surfaceItems=[];}
 if(next.schemaVersion<3){for(const kind of Object.keys(KITCHEN_STATIONS))next.inventory[kind]=0;next.schemaVersion=3;}
 return next;
}
/** Presence and freshness must be established by the caller under its shared
 * farm lock. This only validates the supplied snapshot's shape and identities.
 */
export function validKitchenOccupiedFurnitureIds(ids,room){
 return Array.isArray(ids)&&ids.length<=256&&ids.every(id=>typeof id==='string'&&room.furniture.some(item=>item.id===id&&(isKitchenStationKind(item.kind)||item.kind==='table')))&&new Set(ids).size===ids.length;
}
