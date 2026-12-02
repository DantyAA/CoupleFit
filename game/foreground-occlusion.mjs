import {Ray,Vector3} from '@babylonjs/core';

/** Explicitly opt environment roots into this effect; never pass the entire scene.
 * getTargets(): [{root, point: Vector3}] (world-space head/torso/focus point).
 * getProtectedRoots(): every human and pet root, including off-screen actors.
 * A caller must replace the old focusHiddenMeshes system, not run both systems.
 * visibility is owned by this controller until restored. Materials, isVisible,
 * enabled state, pickability and collision/shadow settings are never mutated.
 * Mesh-level alpha blending is a functional effect, not a solution for a single
 * combined terrain/building mesh: split and audit those meshes before opting in.
 */
export function createForegroundOcclusion({scene,camera,getTargets,getOccluderRoots,getProtectedRoots,fadeTo=.18,fadeOutMs=180,restoreMs=260,probeRadius=.12,endpointMargin=.08,autoUpdate=true}={}){
  if(!scene?.multiPickWithRay||!camera||![getTargets,getOccluderRoots,getProtectedRoots].every(fn=>typeof fn==='function'))throw new TypeError('Scene, camera and target/environment/protected-root getters are required');
  if(!Number.isFinite(fadeTo)||fadeTo<0||fadeTo>=1||![fadeOutMs,restoreMs,probeRadius,endpointMargin].every(n=>Number.isFinite(n)&&n>=0))throw new RangeError('Invalid occlusion configuration');
  const records=new Map();let disposed=false;
  const live=node=>node&&!node.isDisposed?.();
  const under=(node,roots)=>{for(let n=node;n;n=n.parent)if(roots.has(n))return true;return false;};
  const forbidden=mesh=>{for(let n=mesh;n;n=n.parent)if(n.metadata?.ground||n.metadata?.companion||n.metadata?.partner||n.metadata?.human||n.metadata?.player||n.metadata?.noOcclusionFade)return true;return !!mesh.skeleton;};
  const restore=mesh=>{const r=records.get(mesh);if(r&&live(mesh))mesh.visibility=r.original;records.delete(mesh);};
  function update(deltaMs=scene.getEngine().getDeltaTime()){
    if(disposed)return 0;
    if(!Number.isFinite(deltaMs)||deltaMs<0)throw new RangeError('deltaMs must be a finite nonnegative number');
    const targets=getTargets()||[],protectedRoots=new Set((getProtectedRoots()||[]).filter(live));
    for(const target of targets)if(target?.root)protectedRoots.add(target.root);
    const candidates=new Set();
    for(const root of getOccluderRoots()||[]){
      if(!live(root))continue;
      for(const mesh of [root,...(root.getChildMeshes?.()||[])]){
        if(live(mesh)&&typeof mesh.getTotalVertices==='function'&&mesh.getTotalVertices()>0&&!under(mesh,protectedRoots)&&!forbidden(mesh))candidates.add(mesh);
      }
    }
    // Immediate release if a mesh becomes a protected actor, even mid-fade.
    for(const mesh of records.keys())if(!live(mesh)||under(mesh,protectedRoots)||forbidden(mesh))restore(mesh);
    camera.getViewMatrix?.(true);
    const origin=camera.globalPosition||camera.position,blocked=new Set();
    if(origin&&[origin.x,origin.y,origin.z].every(Number.isFinite)){
      for(const target of targets){
        const point=target?.point;if(!live(target?.root)||!point||![point.x,point.y,point.z].every(Number.isFinite))continue;
        const forward=point.subtract(origin);if(forward.length()<=endpointMargin)continue;
        forward.normalize();let side=Vector3.Cross(forward,Vector3.Up());
        if(side.lengthSquared()<1e-8)side=Vector3.Right();else side.normalize();
        const up=Vector3.Cross(side,forward).normalize();
        const offsets=probeRadius?[Vector3.Zero(),side.scale(probeRadius),side.scale(-probeRadius),up.scale(probeRadius),up.scale(-probeRadius)]:[Vector3.Zero()];
        for(const offset of offsets){
          const direction=point.add(offset).subtract(origin),distance=direction.length();
          const ray=new Ray(origin,direction.scale(1/distance),Math.max(0,distance-endpointMargin));
          const hits=scene.multiPickWithRay(ray,mesh=>candidates.has(mesh)&&mesh.isVisible&&mesh.isEnabled()&&(mesh.visibility>0||records.has(mesh)));
          for(const hit of hits||[])if(hit.hit&&hit.pickedMesh&&hit.distance<=ray.length)blocked.add(hit.pickedMesh);
        }
      }
    }
    for(const mesh of blocked)if(!records.has(mesh))records.set(mesh,{original:mesh.visibility});
    for(const [mesh,record]of records){
      const hiding=blocked.has(mesh),target=hiding?record.original*fadeTo:record.original;
      const duration=hiding?fadeOutMs:restoreMs;
      const step=duration?record.original*(1-fadeTo)*deltaMs/duration:Infinity;
      mesh.visibility=Math.abs(mesh.visibility-target)<=step?target:mesh.visibility+Math.sign(target-mesh.visibility)*step;
      if(!hiding&&mesh.visibility===record.original)records.delete(mesh);
    }
    return blocked.size;
  }
  const observer=autoUpdate?scene.onBeforeRenderObservable.add(()=>update()):null;
  const onDispose=scene.onDisposeObservable.add(()=>dispose());
  function dispose(){
    if(disposed)return;disposed=true;
    if(observer)scene.onBeforeRenderObservable.remove(observer);
    scene.onDisposeObservable.remove(onDispose);
    for(const mesh of [...records.keys()])restore(mesh);
  }
  return Object.freeze({update,dispose,getState:()=>({disposed,meshes:[...records].map(([mesh,r])=>({name:mesh.name,originalVisibility:r.original,visibility:mesh.visibility}))})});
}
