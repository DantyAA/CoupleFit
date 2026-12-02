import {Texture,DynamicTexture,Color3} from '@babylonjs/core';
import {TerrainMaterial} from '@babylonjs/materials/terrain/terrainMaterial.js';
const grassURL=new URL('../assets/third-party/elijahcobden/textures/StylisedGrassDiffuse.png',import.meta.url).href;
const soilURL=new URL('../assets/third-party/elijahcobden/textures/StylisedDirtDiffused.png',import.meta.url).href;
const clamp=x=>Math.max(0,Math.min(1,x));
/** Standard Babylon terrain material: authored tile textures, softly blended paths and shore. */
export function createGardenSurface(scene,pathPoints,coastline){
 const size=256,mask=new DynamicTexture('garden-surface-blend',{width:size,height:size},scene,false);
 const context=mask.getContext(),pixels=context.createImageData(size,size);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const wx=x/(size-1)*32-16,wz=y/(size-1)*32-16;
  let distance=Infinity;
  for(let i=1;i<pathPoints.length;i++){
   const a=pathPoints[i-1],b=pathPoints[i],dx=b.x-a.x,dz=b.z-a.z;
   const t=clamp(((wx-a.x)*dx+(wz-a.z)*dz)/(dx*dx+dz*dz||1));
   distance=Math.min(distance,Math.hypot(wx-a.x-dx*t,wz-a.z-dz*t));
  }
  const radius=Math.hypot(wx,wz),ratio=radius/coastline(Math.atan2(wz,wx));
  const dirt=clamp((.72-distance)/.3),sand=clamp((ratio-.76)/.09),i=(y*size+x)*4;
  pixels.data[i]=255;pixels.data[i+1]=Math.round(dirt*255);pixels.data[i+2]=Math.round(sand*255);pixels.data[i+3]=255;
 }
 context.putImageData(pixels,0,0);mask.update(false);mask.wrapU=mask.wrapV=Texture.CLAMP_ADDRESSMODE;
 const sand=new DynamicTexture('warm-fine-sand',8,scene,false);sand.getContext().fillStyle='#d9cbb5';sand.getContext().fillRect(0,0,8,8);sand.update(false);
 const material=new TerrainMaterial('hand-painted-garden-ground',scene);material.backFaceCulling=false;material.mixTexture=mask;
 material.diffuseTexture1=new Texture(grassURL,scene);material.diffuseTexture1.uScale=material.diffuseTexture1.vScale=14;
 material.diffuseTexture2=new Texture(soilURL,scene);material.diffuseTexture2.uScale=material.diffuseTexture2.vScale=8;
 material.diffuseTexture3=sand;material.diffuseColor=new Color3(.94,.96,.93);material.specularColor=Color3.Black();
 return material;
}
