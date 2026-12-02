import {SceneLoader, AnimatorAvatar, Vector3, Quaternion} from '@babylonjs/core';
import '@babylonjs/loaders/glTF';
import {loadVRMStudy} from './vrm-study-adapter.js';

// Uses Babylon.js AnimatorAvatar (Apache-2.0), including its reference-pose
// matrix compensation and root/ground correction; never copies raw quaternions.
// Reference: https://doc.babylonjs.com/features/featuresDeepDive/animation/animationRetargeting
const HUMANOID = {hips:'hips',spine:'spine',chest:'chest',head:'head',
  'upperarm.l':'leftUpperArm','lowerarm.l':'leftLowerArm','hand.l':'leftHand',
  'upperarm.r':'rightUpperArm','lowerarm.r':'rightLowerArm','hand.r':'rightHand',
  'upperleg.l':'leftUpperLeg','lowerleg.l':'leftLowerLeg','foot.l':'leftFoot','toes.l':'leftToes',
  'upperleg.r':'rightUpperLeg','lowerleg.r':'rightLowerLeg','foot.r':'rightFoot','toes.r':'rightToes'};
export const DEFAULT_HUMAN_ANIMATION_SOURCE = new URL('../assets/third-party/quaternius-ual/AdultLocomotion.glb', import.meta.url).href;
const QUATERNIUS_HUMANOID={pelvis:'hips',spine_01:'spine',spine_02:'chest',spine_03:'upperChest',neck_01:'neck',Head:'head'};
for(const [suffix,side]of [['l','left'],['r','right']]){
  for(const [source,semantic]of Object.entries({clavicle:'Shoulder',upperarm:'UpperArm',lowerarm:'LowerArm',hand:'Hand',thigh:'UpperLeg',calf:'LowerLeg',foot:'Foot',ball:'Toes'}))QUATERNIUS_HUMANOID[source+'_'+suffix]=side+semantic;
  for(const [source,semantic]of [['index','Index'],['middle','Middle'],['ring','Ring'],['pinky','Little'],['thumb','Thumb']]){
    for(const [n,segment]of [[1,'Proximal'],[2,'Intermediate'],[3,'Distal']])QUATERNIUS_HUMANOID[`${source}_0${n}_${suffix}`]=side+semantic+segment;
  }
}

export async function loadAnimatedVRM(scene, url, {name='vrm-adult',height=1.7,position=[0,0,0],sourceUrl=DEFAULT_HUMAN_ANIMATION_SOURCE,clips=['Idle','Walking_B']}={}) {
  const response=await fetch(url);if(!response.ok)throw new Error('VRM unavailable');
  const bytes=await response.arrayBuffer();const view=new DataView(bytes);
  const json=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,view.getUint32(12,true))));
  const study=await loadVRMStudy(scene,url,{name,height,position});
  // VRM 0.x faces -Z; the animation rigs face +Z. Align world reference
  // frames before AnimatorAvatar samples the rest matrices.
  study.root.rotationQuaternion=Quaternion.RotationAxis(Vector3.Up(),Math.PI);
  // The audited female asset stores the two outer + inner cat-ear shells as
  // exactly six independent glTF primitives, before all real hair strands.
  // Fingerprint gate prevents applying these component IDs to a different model.
  const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
  const removedAccessories=[];
  if(sha==='adfd242317aaabc773f31f7fff7b013979fbb5baa47e97427a78913d9cb4e979'){
    for(let i=0;i<6;i++){const mesh=study.root.getChildMeshes().find(m=>m.name===`Hair001_primitive${i}`);if(mesh){mesh.setEnabled(false);removedAccessories.push(mesh.name);}}
  }

  const sourceBytes=await(await fetch(sourceUrl)).arrayBuffer();
  const sourceView=new DataView(sourceBytes);
  const sourceJSON=JSON.parse(new TextDecoder().decode(new Uint8Array(sourceBytes,20,sourceView.getUint32(12,true))));
  const sourceRest=new Map(sourceJSON.nodes.filter(node=>node.name).map(node=>[node.name,node]));
  const universalRig=sourceRest.has('pelvis')&&sourceRest.has('spine_03');
  const semantics=universalRig?QUATERNIUS_HUMANOID:HUMANOID;
  const clipAliases=universalRig?{Idle:'Idle_Loop',Walking_B:'Walk_Loop'}:{};
  const rootName=universalRig?'pelvis':'hips';
  const groundName=universalRig?'ball_l':'toes.l';
  const slash=sourceUrl.lastIndexOf('/');
  const source=await SceneLoader.LoadAssetContainerAsync(sourceUrl.slice(0,slash+1),sourceUrl.slice(slash+1),scene);
  source.addAllToScene();source.meshes.forEach(mesh=>mesh.isVisible=false);
  source.animationGroups.forEach(group=>group.stop());
  const resetSource=()=>{for(const node of source.transformNodes){const pose=sourceRest.get(node.name);if(!pose)continue;node.position.copyFromFloats(...(pose.translation||[0,0,0]));node.rotationQuaternion=Quaternion.FromArray(pose.rotation||[0,0,0,1]);node.scaling.copyFromFloats(...(pose.scale||[1,1,1]));}source.transformNodes.forEach(node=>node.computeWorldMatrix(true));};
  resetSource();
  const avatar=new AnimatorAvatar(name+'-humanoid',study.root,false,false);
  const map=new Map(Object.entries(semantics).filter(([,semantic])=>study.bones[semantic]).map(([sourceName,semantic])=>[sourceName,study.bones[semantic].name]));
  const groups=new Map();
  for(const clip of clips){
    resetSource();
    const sourceClip=clipAliases[clip]||clip;
    const original=source.animationGroups.find(g=>g.name.split(/[|:]/).pop().toLowerCase()===sourceClip.toLowerCase());
    if(!original)throw new Error('Source animation missing: '+clip);
    const filtered=original.clone(name+'-source-'+clip);
    for(const targeted of [...filtered.targetedAnimations]){
      const prop=targeted.animation.targetProperty;
      // Keep target bind translations/scales and adult limb lengths. Only root
      // translation and semantic joint rotations are eligible for retargeting.
      if(!map.has(targeted.target.name)||(prop!=='rotationQuaternion'&&!(targeted.target.name===rootName&&prop==='position')))filtered.removeTargetedAnimation(targeted.animation);
    }
    const result=avatar.retargetAnimationGroup(filtered,{animationGroupName:name+'-'+clip,
      mapNodeNames:map,retargetAnimationKeys:true,fixAnimations:true,checkHierarchy:false,
      fixRootPosition:true,fixGroundReference:true,fixGroundReferenceDynamicRefNode:true,
      rootNodeName:rootName,groundReferenceNodeName:groundName,groundReferenceVerticalAxis:'Y'});
    result.targetedAnimations.forEach(({animation})=>{animation.enableBlending=true;animation.blendingSpeed=.2;});
    groups.set(clip,result);filtered.dispose();
  }
  const blendGroups=json.extensions?.VRM?.blendShapeMaster?.blendShapeGroups||[];
  const blink=blendGroups.find(g=>g.presetName==='blink');
  const blinkTargets=[];
  for(const binding of blink?.binds||[]){
    const meshName=json.nodes.find(n=>n.mesh===binding.mesh)?.name;
    for(const mesh of study.root.getChildMeshes())if(mesh.name===meshName||mesh.name.startsWith(meshName+'_')){
      const target=mesh.morphTargetManager?.getTarget(binding.index);if(target)blinkTargets.push({target,weight:binding.weight/100});
    }
  }
  let current=null,elapsed=0,blinkAt=2.8,blinkAge=-1;
  const eyeRest=new Map(['leftEye','rightEye'].map(key=>study.bones[key]).filter(Boolean).map(node=>[node,node.rotationQuaternion?.clone()||Quaternion.Identity()]));
  const api={...study,groups,avatar,source,forwardOffset:Math.PI,report:{sourceProvider:universalRig?'Quaternius Universal Animation Library Standard v3 (CC0)':'Legacy KayKit source',sourceUrl,mappedBones:map.size,clips:[...groups].map(([clip,g])=>({clip,sourceClip:clipAliases[clip]||clip,tracks:g.targetedAnimations.length})),blinkTargets:blinkTargets.length,
    removedAccessories,accessoryRemoval:removedAccessories.length?'Audited cat-ear shell primitives only; all hair strands preserved.':'No matching audited accessory component; no meshes hidden.'},
    play(clip='Idle',speed=1){
      const next=groups.get(clip);if(!next)throw new Error('Unretargeted clip: '+clip);
      if(current!==next){
        const firstPose=current===null;current?.stop();
        // Enter the authored initial pose immediately, rather than displaying
        // the VRM bind T-pose while startup blending converges over many frames.
        const blending=next.targetedAnimations.map(({animation})=>animation.enableBlending);
        if(firstPose)next.targetedAnimations.forEach(({animation})=>animation.enableBlending=false);
        next.start(true,speed);
        if(firstPose){next.goToFrame(next.from);next.targetedAnimations.forEach(({animation},i)=>animation.enableBlending=blending[i]);}
        current=next;
      }else next.speedRatio=speed;
      return next;
    },
    update(dt,{lookAt=null}={}){
      elapsed+=Math.min(.1,Math.max(0,dt));
      if(elapsed>=blinkAt&&blinkAge<0)blinkAge=0;
      if(blinkAge>=0){blinkAge+=dt;const weight=Math.max(0,1-Math.abs(blinkAge-.085)/.085);blinkTargets.forEach(({target,weight:w})=>target.influence=weight*w);if(blinkAge>.17){blinkAge=-1;blinkAt=elapsed+3.5;}}
      if(lookAt&&study.bones.head){const head=study.bones.head;head.computeWorldMatrix(true);const local=Vector3.TransformCoordinates(Vector3.FromArray(lookAt),head.getWorldMatrix().clone().invert());const yaw=Math.max(-.18,Math.min(.18,Math.atan2(local.x,Math.abs(local.z))));const pitch=Math.max(-.1,Math.min(.1,-Math.atan2(local.y,Math.abs(local.z))));for(const[node,rest]of eyeRest)node.rotationQuaternion=rest.multiply(Quaternion.RotationYawPitchRoll(yaw,pitch,0));}
    },
    dispose(){for(const g of groups.values())g.dispose();source.dispose();study.dispose();}
  };
  api.play(clips[0]);return api;
}
