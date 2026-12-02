import {Ray,Vector3,TransformNode,SceneLoader} from '@babylonjs/core';
import '@babylonjs/loaders/glTF';
import {classifyEnglishCottageMeshes,prepareCourtyardPicking} from './courtyard-navigation.mjs';

export const COTTAGE_ASSET_URL=new URL('../assets/third-party/english-cottage/cottage.glb',import.meta.url).href;
export const COTTAGE_ATTRIBUTION=Object.freeze({
  title:'1GGP03 Tom Pauwaert - English Cottage Diorama',author:'Tom Pauwaert',
  source:'https://sketchfab.com/3d-models/1ggp03-tom-pauwaert-english-cottage-diorama-36d26d2446be49e28e3ecabe7d9a690e',
  license:'CC BY 4.0',licenseUrl:'https://creativecommons.org/licenses/by/4.0/',
  changes:'CoupleFit: 37 embedded diffuse textures converted to WebP quality 95 with alpha quality 100; other buffer bytes preserved. Runtime uniform scaling and mesh metadata classification. Original materials retained.',
});

/** Owns only this import. No replacement ground, lighting, camera or character.
 * Requires an active camera: loading includes one initialization render before
 * returning so imported picking is usable immediately. Root bottom is anchored
 * at position.y; height includes the diorama base, not only the house walls.
 */
export async function loadCourtyardScene(scene,{url=COTTAGE_ASSET_URL,height=10,position=Vector3.Zero(),name='english-courtyard',shadowGenerator=null}={}){
  if(!scene?.activeCamera)throw new Error('An active camera is required before loading the courtyard');
  if(!Number.isFinite(height)||height<=0||!position||![position.x,position.y,position.z].every(Number.isFinite))throw new RangeError('Finite position and positive courtyard height required');
  if(typeof url!=='string'||!url.length)throw new TypeError('A courtyard GLB URL is required');
  let container=null,root=null,observer=null,disposed=false,meshes=[],worldBounds=null;
  const shadowCasters=[];
  function dispose(){
    if(disposed)return;disposed=true;
    if(observer)scene.onDisposeObservable.remove(observer);
    for(const mesh of shadowCasters)shadowGenerator?.removeShadowCaster(mesh);
    container?.dispose();root?.dispose();
  }
  try{
    const slash=url.lastIndexOf('/');
    container=await SceneLoader.LoadAssetContainerAsync(url.slice(0,slash+1),url.slice(slash+1),scene);
    if(scene.isDisposed)throw new Error('Scene disposed while loading courtyard');
    root=new TransformNode(name,scene);root.metadata={courtyard:true,attribution:COTTAGE_ATTRIBUTION};
    container.populateRootNodes();for(const node of container.rootNodes)node.parent=root;
    container.addAllToScene();
    meshes=root.getChildMeshes().filter(mesh=>mesh.getTotalVertices()>0);
    for(const mesh of meshes)mesh.computeWorldMatrix(true);
    const sourceBounds=root.getHierarchyBoundingVectors(true),sourceHeight=sourceBounds.max.y-sourceBounds.min.y;
    if(!Number.isFinite(sourceHeight)||sourceHeight<=0)throw new Error('Courtyard asset has no measurable geometry');
    const scale=height/sourceHeight;root.scaling.setAll(scale);root.position.set(position.x,position.y-sourceBounds.min.y*scale,position.z);
    // One-time initialization, not a per-frame forced-matrix traversal.
    root.computeWorldMatrix(true);for(const node of root.getDescendants())node.computeWorldMatrix?.(true);
    worldBounds=root.getHierarchyBoundingVectors(true);
    const {groundMeshes,obstacleMeshes}=classifyEnglishCottageMeshes(root);
    if(!groundMeshes.length)throw new Error('Expected audited cottage ground meshes are missing');
    const groundSet=new Set(groundMeshes),obstacles=new Set(obstacleMeshes);
    // Source GLB has nine separately named tree meshes; each combines foliage
    // and trunk, but never terrain/house/humans. These may fade as a whole tree.
    const occluderRoots=meshes.filter(mesh=>/^(AppleTree|SphericalTree|BigTree)_\d+_geo\d*_M_Flora2_sh_0$/.test(mesh.name.split(':').at(-1)));
    const occluders=new Set(occluderRoots);
    for(const mesh of meshes){
      const category=groundSet.has(mesh)?'ground':obstacles.has(mesh)?'obstacle':occluders.has(mesh)?'tree':'decoration';
      mesh.metadata={...mesh.metadata,courtyard:true,courtyardCategory:category,...(category==='ground'?{ground:true}:{}),...(category==='tree'?{}:{noOcclusionFade:true})};
      mesh.receiveShadows=true;
      // isPickable is required for caller pointer ground picking. Predicate
      // selection still needs groundSet, not the first visible environment hit.
      mesh.isPickable=true;
      if(shadowGenerator){shadowGenerator.addShadowCaster(mesh,false);shadowCasters.push(mesh);}
    }
    await prepareCourtyardPicking(scene);
    if(scene.isDisposed)throw new Error('Scene disposed while preparing courtyard picking');
    observer=scene.onDisposeObservable.add(dispose);
    const ready=()=>{if(disposed)throw new Error('Courtyard has been disposed');};
    function groundHit(x,z){
      ready();if(![x,z].every(Number.isFinite))throw new RangeError('Ground coordinates must be finite');
      const top=worldBounds.max.y+1,bottom=worldBounds.min.y-1;
      const hit=scene.pickWithRay(new Ray(new Vector3(x,top,z),Vector3.Down(),top-bottom),mesh=>groundSet.has(mesh)&&mesh.isEnabled()&&mesh.isVisible,false);
      return hit?.hit?{point:hit.pickedPoint.clone(),normal:hit.getNormal(true,true)?.clone()||null,mesh:hit.pickedMesh}:null;
    }
    function projectToGround(point,{offsetY=0}={}){
      if(!point||!Number.isFinite(offsetY))throw new RangeError('A world position and finite offsetY are required');
      const hit=groundHit(point.x,point.z);if(!hit)return null;hit.point.y+=offsetY;return hit.point;
    }
    // Explicit refresh for callers intentionally moving/scaling the courtyard.
    // Ordinary ground probes reuse initialized matrices and cached world bounds.
    function refreshBounds(){ready();root.computeWorldMatrix(true);for(const node of root.getDescendants())node.computeWorldMatrix?.(true);worldBounds=root.getHierarchyBoundingVectors(true);return{min:worldBounds.min.clone(),max:worldBounds.max.clone()};}
    return Object.freeze({root,meshes:Object.freeze([...meshes]),groundMeshes:Object.freeze([...groundMeshes]),obstacleMeshes:Object.freeze([...obstacleMeshes]),occluderRoots:Object.freeze([...occluderRoots]),attribution:COTTAGE_ATTRIBUTION,
      groundHit,groundAt:(x,z)=>groundHit(x,z)?.point.y??null,projectToGround,refreshBounds,dispose,
      getBounds:()=>({min:worldBounds.min.clone(),max:worldBounds.max.clone()}),
      report:Object.freeze({sourceHeight,height,scale,meshCount:meshes.length,groundCount:groundMeshes.length,obstacleCount:obstacleMeshes.length,treeCount:occluderRoots.length,materialsPreserved:true,
        limitations:Object.freeze(['Point projection is not walkability or collision validation.','Trees combine trunk and foliage; no exact trunk collision proxies.','Shadow and transparency performance and final art require real phone validation.'])}),
    });
  }catch(error){dispose();throw error;}
}
