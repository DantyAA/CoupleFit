import { Ray, Vector3 } from '@babylonjs/core';

/** Conservative static-scene study, not a physics capsule or a navigation mesh.
 * Callers explicitly classify land and solid obstacles; decorative leaves are separate.
 */
export function createCourtyardNavigation(scene, {
  groundMeshes, obstacleMeshes = [], radius = .25, height = 1.72,
  maxSlopeDegrees = 35, maxStep = .22, sampleDistance = .18,
  rayTop = 20, rayBottom = -2, groundTolerance = .18,
} = {}) {
  if (!groundMeshes?.length) throw new Error('Explicit ground meshes required');
  if (!(radius > 0 && height > radius * 2 && sampleDistance > 0 && sampleDistance <= radius)) throw new Error('Invalid dimensions or sampling distance');
  const ground = new Set(groundMeshes), minNormal = Math.cos(maxSlopeDegrees * Math.PI / 180);
  const offsets = [[0,0], ...Array.from({length:8},(_,i)=>[Math.cos(i*Math.PI/4)*radius,Math.sin(i*Math.PI/4)*radius])];
  function refreshTransforms() {
    const synced=new Set();
    const sync=node=>{if(!node||synced.has(node))return;sync(node.parent);node.computeWorldMatrix(true);synced.add(node);};
    for(const mesh of [...groundMeshes,...obstacleMeshes]) sync(mesh);
  }
  refreshTransforms();
  function landAt(x,z) {
    const hit=scene.pickWithRay(new Ray(new Vector3(x,rayTop,z),Vector3.Down(),rayTop-rayBottom),m=>ground.has(m)&&m.isEnabled(),false);
    if(!hit?.hit) return {ok:false,reason:'NO_GROUND'};
    const normal=hit.getNormal(true,true);
    if(!normal || normal.y<minNormal) return {ok:false,reason:'SLOPE',normalY:normal?.y};
    return {ok:true,y:hit.pickedPoint.y,mesh:hit.pickedMesh.name};
  }
  function obstacleAt(p) {
    for(const mesh of obstacleMeshes) {
      if(!mesh.isEnabled()) continue;
      const {minimumWorld:min,maximumWorld:max}=mesh.getBoundingInfo().boundingBox;
      // Expanded AABB against the actor foot position: deliberately conservative.
      // Do not describe this as exact mesh/capsule collision.
      if(p.x+radius>min.x && p.x-radius<max.x && p.z+radius>min.z && p.z-radius<max.z && p.y+height>min.y+.02 && p.y+.03<max.y)
        return {ok:false,reason:'OBSTACLE_BOUNDS',mesh:mesh.name};
    }
    return {ok:true};
  }
  function probe(x,z,{previousY=null}={}) {
    const center=landAt(x,z);if(!center.ok)return center;
    if(previousY!==null && Math.abs(center.y-previousY)>maxStep)return {ok:false,reason:'STEP',y:center.y};
    for(const [dx,dz]of offsets.slice(1)) {
      const edge=landAt(x+dx,z+dz);
      if(!edge.ok)return {ok:false,reason:'FOOTPRINT_'+edge.reason};
      if(Math.abs(edge.y-center.y)>groundTolerance)return {ok:false,reason:'UNEVEN_FOOTPRINT',y:center.y};
    }
    const position={x,y:center.y,z},block=obstacleAt(position);
    return block.ok?{ok:true,position,ground: center.mesh}: {...block,position};
  }
  function traceMove(from,to) {
    const start=probe(from.x,from.z);
    if(!start.ok)return {ok:false,reason:'INVALID_START',detail:start,points:[]};
    const points=[start.position],distance=Math.hypot(to.x-from.x,to.z-from.z),steps=Math.max(1,Math.ceil(distance/sampleDistance));
    for(let i=1;i<=steps;i++) {
      const t=i/steps,hit=probe(from.x+(to.x-from.x)*t,from.z+(to.z-from.z)*t,{previousY:points.at(-1).y});
      if(!hit.ok)return {ok:false,reason:hit.reason,detail:hit,lastSafe:points.at(-1),points};
      points.push(hit.position);
    }
    return {ok:true,points,lastSafe:points.at(-1)};
  }
  return {probe,traceMove,landAt,refreshTransforms,configuration:{radius,height,maxSlopeDegrees,maxStep,sampleDistance,groundTolerance},
    limitations:['Expanded obstacle AABBs can reject empty space under roofs or between disconnected geometry.','Nine foot rays are a conservative sample, not continuous foot support.','Direct segments only; no route search, capsule physics, sliding, dynamic-actor resolution or camera occlusion handling.']};
}

/** Initialize imported glTF bounds after scene startup. Call before the first query. */
export async function prepareCourtyardPicking(scene) {
  await scene.whenReadyAsync();
  if(!scene.activeCamera) throw new Error('An active camera is required to initialize imported-scene picking');
  scene.render();
}

/** Asset-specific names audited against Tom Pauwaert's original Cottage GLB.
 * Pass the cottage root only, so characters/other scenery cannot enter this set.
 * Prefixes added by Babylon instantiateModelsToScene are accepted.
 */
export function classifyEnglishCottageMeshes(root) {
  const meshes=root.getChildMeshes().filter(m=>m.getTotalVertices()>0);
  const name=mesh=>mesh.name.split(':').at(-1);
  return {
    groundMeshes:meshes.filter(m=>/GroundPlane_01_geo_M_GroundPlane_(AutumnGrass|Pathway)/.test(name(m))||/^MainStairs_/.test(name(m))),
    obstacleMeshes:meshes.filter(m=>/^StoneWall_|^Building_House_.*(?:Walls|Unique|Roof)|^PottingShed_.*(?:Walls|Unique|Roof)|^Building_Pergola_.*(?:Unique|Trims)|^Prop_WoodenWagon_|^Rock_|^WaterPump_/.test(name(m))),
    unsupported:['Tree trunk collision proxies','Dynamic avatar/pet avoidance','Navigation route search','Camera occlusion'],
  };
}
