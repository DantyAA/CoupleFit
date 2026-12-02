import {SceneLoader,TransformNode,Vector3} from '@babylonjs/core';
import '@babylonjs/loaders/glTF';

const models={
 soil:new URL('../assets/third-party/quaternius/farm/Soil.glb',import.meta.url).href,
 seedling:new URL('../assets/third-party/quaternius/farm/BushBerries_1.glb',import.meta.url).href,
 growing:new URL('../assets/third-party/quaternius/farm/BushBerries_2.glb',import.meta.url).href,
 ripe:new URL('../assets/third-party/quaternius/farm/BushBerries_4.glb',import.meta.url).href,
 fence:new URL('../assets/third-party/quaternius/farm/Fence.glb',import.meta.url).href,
 shovel:new URL('../assets/third-party/quaternius/farm/Shovel.glb',import.meta.url).href
};

/** Physical, pickable farm plots. Save commands remain in the shell/domain. */
export async function createFarm(scene,{shadows,interactables}){
 const containers=new Map();
 await Promise.all(Object.entries(models).map(async([key,url])=>{
  const slash=url.lastIndexOf('/');containers.set(key,await SceneLoader.LoadAssetContainerAsync(url.slice(0,slash+1),url.slice(slash+1),scene));
 }));
 function instance(kind,id,position,{height,width,depth,rotationY=0}={}){
  const result=containers.get(kind).instantiateModelsToScene(name=>id+':'+name,false);
  const root=new TransformNode(id,scene);const visual=new TransformNode(id+':visual',scene);visual.parent=root;
  result.rootNodes.forEach(node=>node.parent=visual);
  scene.incrementRenderId();visual.getChildMeshes().forEach(mesh=>mesh.computeWorldMatrix(true));
  const b=visual.getHierarchyBoundingVectors(true),size=b.max.subtract(b.min);
  const uniform=height?height/Math.max(.001,size.y):width/Math.max(.001,size.x);
  visual.scaling=new Vector3(width?width/Math.max(.001,size.x):uniform,height?height/Math.max(.001,size.y):uniform,depth?depth/Math.max(.001,size.z):uniform);
  visual.position.set(-(b.min.x+b.max.x)/2*visual.scaling.x,-b.min.y*visual.scaling.y,-(b.min.z+b.max.z)/2*visual.scaling.z);
  visual.rotation.y=rotationY;root.position.copyFrom(Vector3.FromArray(position));
  root.getChildMeshes().forEach(mesh=>{mesh.receiveShadows=true;shadows.addShadowCaster(mesh);});return root;
 }
 const plots=[1,2,3].map((n,i)=>{
  const id='plot-'+n,position=[-4,0,-1.7+i*1.65];
  const soil=instance('soil',id,position,{height:.18,width:1.3,depth:1.3});
  soil.metadata={interactionId:id};interactables.push({root:soil,id,type:'plot',label:'月莓花圃 '+n,reach:2.1,blockRadius:.55});
  const plants={};for(const [stage,height] of [['seedling',.28],['growing',.52],['ripe',.8]]){
   const plant=instance(stage,id+':'+stage,[position[0],.17,position[2]],{height});plant.metadata={interactionId:id};plant.setEnabled(false);plants[stage]=plant;
  }
  return {id,soil,plants,stage:'empty'};
 });
 for(const [i,x,z,rotationY] of [[0,-5,-1,0],[1,-5,1.2,0],[2,-4.1,3.2,Math.PI/2]])instance('fence','garden-fence-'+i,[x,0,z],{height:.65,rotationY});
 instance('shovel','garden-shovel',[-5,.02,2.9],{height:.8,rotationY:.8});
 let signature='';
 return {
  applyState(saved){
   const stages=plots.map(plot=>{const crop=saved.plots.find(row=>row.id===plot.id)?.crop;if(!crop)return 'empty';const age=Date.now()-crop.plantedAt;return Date.now()>=crop.readyAt?'ripe':age>=(crop.readyAt-crop.plantedAt)/2?'growing':'seedling';});
   const next=stages.join('|');if(next===signature)return;signature=next;
   plots.forEach((plot,i)=>{plot.stage=stages[i];for(const [stage,plant] of Object.entries(plot.plants))plant.setEnabled(stage===plot.stage);});
  },
  getState:()=>plots.map(plot=>({id:plot.id,stage:plot.stage,position:plot.soil.position.asArray()}))
 };
}
