/** Current free room finish selector consumes Wallpaper placement flow.
 * This creates only an inventory-forbidden command projection, never an owned
 * roll. The caller still owns home permissions, revisions and persistence. */
import {createProjectRoomFinishItemProvider} from './project-room-finish-item-provider.mjs';
import {createWallpaperFromParsedData,placeWallpaper} from './ported/objects/wallpaper.mjs';
const finishes=createProjectRoomFinishItemProvider();
export function applySourceRoomFinish(room,{type,finish}){
 const wall=type==='wall',kind=wall?'wall':'floor',definition=wall?finishes.wallpaperDefinition:finishes.flooringDefinition;
 if(!['wall','floor'].includes(type))return{ok:false,code:'INVALID_COMMAND'};
 const data=definition.getData(finish+':0');if(!data)return{ok:false,code:'INVALID_FINISH'};
 const getSet=wall?id=>definition.getWallpaperSet(id):id=>definition.getFlooringSet(id),set=getSet(finish);
 if(!set)return{ok:false,code:'INVALID_FINISH'};
 const scope=room.homeId,areaId=scope+':'+kind+':0',providers={getAdditionalWallpaperFlooring:()=>[set]};
 const paper={...createWallpaperFromParsedData(data,providers),inventoryForbidden:true};
 const inRoom=(location,x,y)=>location.homeId===scope&&Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&y>=0&&x<location.width&&y<location.height;
 const apply=(location,request)=>{if(location.homeId!==scope||request.areaId!==areaId||request.designId!==finish+':0')throw Error('ROOM_FINISH_SCOPE_MISMATCH');return{applied:true,location:{...location,[wall?'wallFinish':'floorFinish']:finish}};};
 const result=placeWallpaper(paper,{location:structuredClone(room),x:0,y:0,who:{homeId:scope}},{...providers,isDecoratable:location=>location.homeId===scope,getWallpaperId:(location,x,y)=>wall&&inRoom(location,x,y)?areaId:null,getFloorId:(location,x,y)=>!wall&&inRoom(location,x,y)?areaId:null,applyWallpaper:apply,applyFloor:apply});
 return result.value?{ok:true,next:result.location,effects:result.intents}:{ok:false,code:'INVALID_FINISH'};
}
