/** Experimental authored-animation retargeting. Not production-approved: see local study report. */
import {AnimatorAvatar} from '@babylonjs/core/Animations/animatorAvatar.js';
export const BEAGLE_MAPS = {
 smooth: new Map(Object.entries({root:'beagle Pelvis',body:'beagle Spine',head:'beagle Head',ear_L:'beagle Ear L',ear_R:'beagle EarR',leg_FL:'beagle L UpperArm',paw_FL:'beagle L Forearm',leg_FR:'beagle R UpperArm',paw_FR:'beagle R Forearm',leg_BL:'beagle L Thigh',paw_BL:'beagle L Calf',leg_BR:'beagle R Thigh',paw_BR:'beagle R Calf',tail:'beagle Tail',tail2:'beagle Tail1',tail3:'beagle Tail2'})),
 shiba: new Map(Object.entries({Body:'beagle Pelvis',Back:'beagle Spine',Torso:'beagle Spine1',Torso2:'beagle Spine2',Torso3:'beagle Neck',Neck1:'beagle Neck1',Neck2:'beagle Neck2',Head:'beagle Head','Ear1.L':'beagle Ear L','Ear1.R':'beagle EarR','FrontShoulder.L':'beagle L Clavicle','FrontUpperLeg.L':'beagle L UpperArm','FrontLowerLeg.L':'beagle L Forearm','FrontShoulder.R':'beagle R Clavicle','FrontUpperLeg.R':'beagle R UpperArm','FrontLowerLeg.R':'beagle R Forearm','BackShoulder.L':'beagle L Thigh','BackLeg.L':'beagle L Calf','BackUpperLeg.L':'beagle L Foot','BackLowerLeg.L':'beagle L Toe0','BackShoulder.R':'beagle R Thigh','BackLeg.R':'beagle R Calf','BackUpperLeg.R':'beagle R Foot','BackLowerLeg.R':'beagle R Toe0',Tail1:'beagle Tail',Tail2:'beagle Tail1',Tail3:'beagle Tail2'}))
};
/** Source GLB keyframes and official rest-space conversion; never procedural leg oscillation. */
export function retargetBeagle(targetRoot, sourceGroups, {donor='shiba',groundCorrection=false}={}) {
 const avatar=new AnimatorAvatar('beagle-retarget-study',targetRoot,false,false);avatar.showWarnings=false;
 const map=BEAGLE_MAPS[donor];if(!map)throw new Error('Unknown donor');
 const groups=sourceGroups.map(source=>{
   const group=avatar.retargetAnimationGroup(source,{mapNodeNames:map,fixAnimations:true,checkHierarchy:false,retargetAnimationKeys:true,fixRootPosition:groundCorrection,fixGroundReference:groundCorrection,fixGroundReferenceDynamicRefNode:groundCorrection,rootNodeName:donor==='shiba'?'Body':'root',groundReferenceNodeName:donor==='shiba'?'FrontLowerLeg.L':'paw_FL',groundReferenceVerticalAxis:'Y'});
   // Translating each segment would copy donor bone lengths onto the target anatomy.
   for(const ta of [...group.targetedAnimations]) if(ta.animation.targetProperty!=='rotationQuaternion' && ta.target.name!=='beagle Pelvis') group.removeTargetedAnimation(ta.animation);
   return group;
 });
 let active=null;
 return {avatar,groups,play(name,loop=true){active?.stop();for(const skeleton of avatar.skeletons)skeleton.returnToRest();active=groups.find(g=>g.name.split('|').at(-1).toLowerCase()===name.toLowerCase());if(!active)throw new Error('Missing authored clip: '+name);active.start(loop);return active;},dispose(){groups.forEach(g=>g.dispose());avatar.dispose();}};
}
