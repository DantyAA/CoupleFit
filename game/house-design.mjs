import {houseRenovationArea} from './home-renovation-data-host.mjs';
/** Pure house plans. Existing homes use the legacy plan without a read migration.
 * Material costs are local construction resources, never health points. */
export const HOUSE_ROOFS=Object.freeze(['terracotta','sage','slate']);
export const HOUSE_WALLS=Object.freeze(['cream','sage','blush']);
const plan=(width,depth)=>Object.freeze({schemaVersion:1,width,depth,roof:'terracotta',wall:'cream'});
export const DEFAULT_HOUSE_DESIGN=plan(10,8);
export const HOUSE_TEMPLATES=Object.freeze({legacy:DEFAULT_HOUSE_DESIGN,snug:plan(8,6),family:plan(12,10)});
/** Boolean validation, including exact own fields. Invalid plans never normalize. */
export function validateHouseDesign(design){
 const keys=['schemaVersion','width','depth','roof','wall'];
 return Boolean(design&&typeof design==='object'&&!Array.isArray(design)&&Object.keys(design).length===keys.length&&keys.every(key=>Object.hasOwn(design,key))&&design.schemaVersion===1&&Number.isInteger(design.width)&&design.width>=6&&design.width<=16&&Number.isInteger(design.depth)&&design.depth>=6&&design.depth<=12&&HOUSE_ROOFS.includes(design.roof)&&HOUSE_WALLS.includes(design.wall));
}
/** Positive area additions cost 1 wood/4 tiles + 1 stone/8 tiles, rounded up.
 * Roof changes cost 3 wood/2 stone; wall changes cost 2 wood/1 stone. Shrinking
 * never returns materials. previous=null constructs a new home from no area.
 */
export function houseConstructionCost(previous,next){
 if(!validateHouseDesign(next)||previous!==null&&!validateHouseDesign(previous))throw new TypeError('Invalid house design');
 const delta=Math.max(0,houseRenovationArea(next)-(previous?houseRenovationArea(previous):0));
 const roof=previous!==null&&previous.roof!==next.roof,wall=previous!==null&&previous.wall!==next.wall;
 return {wood:Math.ceil(delta/4)+(roof?3:0)+(wall?2:0),stone:Math.ceil(delta/8)+(roof?2:0)+(wall?1:0)};
}
