import {createMapPage,dispatchMapPage,getMapPageView} from './ported/world-map/map-page.mjs';
import {createFarmMapRuntime} from './farm-map-runtime.mjs';
/** Read-only image from actual placed world objects. One small render target;
 * the live camera, actor positions, inventory and storage are never modified. */
export function snapshotFarmMap(scene,bounds){
 const width=900,height=Math.round(width*bounds.height/bounds.width),scale=width/bounds.width;
 return new Promise((resolve,reject)=>{let target;try{scene.children.depthSort();target=scene.make.renderTexture({width,height,add:false});target.camera.setOrigin(0,0).setScroll(0,0).setZoom(scale);target.draw(scene.children.list.filter(object=>object.visible&&object.scrollFactorX!==0&&object.depth<99990&&object.type!=='Zone'));target.snapshot(image=>{target.destroy();if(image?.src)resolve({src:image.src,width,height});else reject(Error('地图画面暂未准备好，请稍后重试。'));});}catch(error){target?.destroy();reject(error);}});
}
export function createFarmMapView({image,bounds,player,landmarks,avatarUrl,onClose,season,getTicks}){
 const {local,providers}=createFarmMapRuntime({image,bounds,player,landmarks,season,getTicks});
 let state=createMapPage({x:0,y:0,width:image.width,height:image.height,player:local},providers).state;
 const root=document.createElement('section');root.className='farm-map-view';const frame=document.createElement('div');frame.className='farm-map-frame';frame.style.aspectRatio=`${image.width}/${image.height}`;
 const view=getMapPageView(state,providers).view,art=document.createElement('img');art.className='farm-map-image';art.src=view.map.layers[0].textureDependency;art.alt='当前农场、道路、植物与玩家已摆放建筑的全景';frame.append(art);
 for(const point of view.points){const button=document.createElement('button');button.type='button';button.className='farm-map-landmark';button.setAttribute('aria-label',point.label);Object.assign(button.style,{left:`${point.bounds.x/image.width*100}%`,top:`${point.bounds.y/image.height*100}%`,width:`${point.bounds.width/image.width*100}%`,height:`${point.bounds.height/image.height*100}%`});const reveal=()=>{state=dispatchMapPage(state,{type:'hover',x:point.bounds.x+1,y:point.bounds.y+1},providers).state;status.textContent=getMapPageView(state,providers).view.tooltip?.text??'';};button.onclick=()=>{state=dispatchMapPage(state,{type:'leftClick',x:point.bounds.x+1,y:point.bounds.y+1},providers).state;reveal();};button.onpointerenter=reveal;button.onfocus=reveal;frame.append(button);}
 for(const marker of view.portraits){const portrait=document.createElement('span');portrait.className='farm-map-player';portrait.setAttribute('role','img');portrait.setAttribute('aria-label','你当前的位置');portrait.style.left=`${(marker.position.x+32)/image.width*100}%`;portrait.style.top=`${(marker.position.y+32)/image.height*100}%`;const icon=document.createElement('img');icon.src=avatarUrl;icon.alt='';portrait.append(icon);frame.append(portrait);}
 const status=document.createElement('p');status.className='farm-map-caption';status.setAttribute('role','status');status.textContent=view.scroll.text;const help=document.createElement('p');help.className='farm-map-help';help.textContent='查看家与池塘的位置；这是当前农场概览。关闭后继续走动，不会传送或修改农场。';root.append(frame,status,help);
 root.tabIndex=-1;root.onkeydown=event=>{state=dispatchMapPage(state,{type:'key',key:event.key},providers).state;if(state.closed){event.preventDefault();onClose();}};
 return root;
}
