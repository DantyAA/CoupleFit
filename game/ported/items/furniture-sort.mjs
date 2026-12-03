/** Utility.SortAllFurnitures:4248-4281. Unknown source furniture_type is not
 * inferred from an illustration or the project's room dimensions. */
import {qualifiedItemId,unqualifiedItemId} from './item.mjs';
const compare=(a,b)=>a<b?-1:a>b?1:0;
const fail=()=>{const e=new Error('FURNITURE_SOURCE_TYPE_REQUIRED');e.code=e.message;throw e;};
export function sourceSortAllFurnitures(a,b,{compareIds=compare}={}){
 const left=qualifiedItemId(a),right=qualifiedItemId(b);
 if(left!==right){if(['(F)1226','(F)1308'].includes(left))return -1;if(['(F)1226','(F)1308'].includes(right))return 1;}
 if(!Number.isInteger(a.furnitureType)||!Number.isInteger(b.furnitureType))fail();
 if(a.furnitureType!==b.furnitureType)return compare(a.furnitureType,b.furnitureType);
 if(a.furnitureType===12){const x=(a.name??'').startsWith('Floor Divider '),y=(b.name??'').startsWith('Floor Divider ');if(x!==y)return y?-1:1;}
 return compareIds(unqualifiedItemId(a),unqualifiedItemId(b));
}
/** Explicit project-only fallback while raw source furniture categories are
 * unavailable. Keeps the public query usable without inventing source types. */
export function sortProjectFurniture(a,b){
 if(Number.isInteger(a.furnitureType)&&Number.isInteger(b.furnitureType))return sourceSortAllFurnitures(a,b);
 if(!a.projectFurniture||!b.projectFurniture)fail();
 return compare(unqualifiedItemId(a),unqualifiedItemId(b));
}
