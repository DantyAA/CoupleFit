import {createContextActions} from './context-actions.mjs';
import {tileAt,tileFromId} from './farm-grid.mjs';
import {worldSignWorld} from './world-sign-world.mjs';
/** Transient preview only. Original sign and display remain in the farm until
 * the supplied farm-lock/CAS commit succeeds. No localStorage or second ledger. */
export function createWorldSignMoveControls({scene,getFarm,getContext,getVersion,enabled,commit,onMessage=()=>{}}){
 let session=null,ghost=null,footprint=null,busy=false,destroyed=false;
 const clearGhost=()=>{ghost?.destroy();ghost=null;footprint?.destroy();footprint=null;};
 function current(s){const sign=getFarm().worldSigns?.signs.find(i=>i.id===s.id);const origin=tileFromId(s.oldTileId);return !destroyed&&session===s&&enabled()&&getVersion()===s.version&&sign?.tileId===s.oldTileId&&Math.hypot(scene.player.x-origin.x,scene.player.y-origin.y)<=120;}
 function cancel(message){if(!session)return;session=null;clearGhost();actions.close();if(message)onMessage(message);}
 const actions=createContextActions({rootId:'world-sign-move-actions',onAction:async id=>{
  if(id==='cancel-sign-move'){cancel('移动已取消，原标牌保持不变。');return;}
  const s=session;if(busy||!s?.target||!current(s))throw Error('目标或农场已变化，请重新选择标牌。');
  busy=true;try{await commit({type:'move',signId:s.id,tileId:s.target,expectedRevision:s.ledgerRevision},{expectedFarmRevision:s.farmRevision,isCurrent:()=>current(s)});cancel();onMessage('标牌已移动，展示图案和物品保持不变。');}
  catch(error){if(session===s)cancel();onMessage(error.message||'移动未保存，原标牌保持不变。');}
  finally{busy=false;}
 }});
 function show(point,valid=false,description='点击身边的空地选择新位置，确认前原标牌保留。'){
  const rows=[];if(session?.target)rows.push({id:'confirm-sign-move',label:'确认移动到这里',disabled:!valid});rows.push({id:'cancel-sign-move',label:'取消移动'});
  actions.show({title:'移动庭院标牌',description,point,actions:rows});
 }
 function begin(id){
  if(destroyed||!enabled()||busy)return false;cancel();const farm=getFarm(),sign=farm.worldSigns?.signs.find(s=>s.id===id),origin=sign&&tileFromId(sign.tileId);
  if(!origin||Math.hypot(scene.player.x-origin.x,scene.player.y-origin.y)>120){onMessage('请先走到标牌旁，再选择移动。');return false;}
  session={id,oldTileId:sign.tileId,farmRevision:farm.revision,ledgerRevision:farm.worldSigns.revision,version:getVersion(),target:null};
  show({x:scene.scale.width-20,y:80});onMessage('移动模式：点击身边空地预览，再确认位置。');return true;
 }
 function choose(pointer){
  if(!session||busy)return false;const s=session;if(!current(s)){cancel('农场或位置已变化，移动已取消。');return false;}
  const p=tileAt(pointer.worldX,pointer.worldY);if(!p)return false;clearGhost();const farm=getFarm(),sign=farm.worldSigns.signs.find(i=>i.id===s.id);let valid=false;
  try{valid=p.id!==s.oldTileId&&worldSignWorld(farm,getContext()).canPlace({type:'move',tileId:p.id,sign,ledger:farm.worldSigns});}catch{valid=false;}
  s.target=p.id;ghost=scene.worldSignLayer.preview(sign,p.id,valid);footprint=scene.add.graphics().setDepth(p.y+.08);footprint.lineStyle(2,valid?0x75975b:0xbd7661,.9).strokeRoundedRect(p.x-23,p.y-23,46,46,6);
  show({x:pointer.x,y:pointer.y},valid,valid?'确认后只改变位置，展示图案与库存保持不变。':'这里太远或被道路、物品、角色占用，请选择身边另一块空地。');return true;
 }
 const tick=()=>{if(session&&!busy&&!current(session))cancel('农场或位置已变化，移动已取消。');};
 const hidden=()=>{if(document.hidden)cancel();},blur=()=>cancel(),key=e=>{if(e.key==='Escape')cancel();};
 scene.events.on('update',tick);scene.events.on('sleep',blur);document.addEventListener('visibilitychange',hidden);document.addEventListener('keydown',key);window.addEventListener('blur',blur);
 function destroy(){if(destroyed)return;cancel();destroyed=true;actions.destroy();scene.events.off('update',tick);scene.events.off('sleep',blur);document.removeEventListener('visibilitychange',hidden);document.removeEventListener('keydown',key);window.removeEventListener('blur',blur);}
 scene.events.once('shutdown',destroy);return{begin,choose,cancel,destroy,get active(){return session!==null;}};
}
