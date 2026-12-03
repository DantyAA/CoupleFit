/** Source frame models hosted by the existing Phaser scene. No save/account writes. */
import {seasonalAtmosphere} from './season-visuals.mjs';
import {createWeatherDebris,updateWeatherDebris,weatherDebrisDrawPlan} from './ported/world/weather-debris.mjs';
import {createLightSource,drawLightSource,LightContext} from './ported/world/light-source.mjs';
export function createSourceSeasonAtmosphere(){
 let key='',states=[],styles=[],previous=null,remainder=0,seed=91;
 const nextDouble=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const random={nextDouble,nextInt:(min,max)=>min+Math.floor(nextDouble()*(max-min))};
 return options=>{
  const {season,weather,width,height,timeMs,reducedMotion}=options;
  const fallback=seasonalAtmosphere(options);
  if(reducedMotion||weather==='rain'||height<64){previous=timeMs;remainder=0;return fallback;}
  const nextKey=[season,weather,width,height].join(':');
  if(key!==nextKey){key=nextKey;seed=91;styles=fallback;const which={spring:0,summer:1,autumn:2,winter:3}[season];states=styles.map(p=>createWeatherDebris({position:{x:p.x,y:p.y},which,dx:-.05,dy:-.15},random));previous=timeMs;remainder=0;}
  remainder+=Math.min(100,Math.max(0,timeMs-(previous??timeMs)));previous=timeMs;
  while(remainder>=1000/60){states=states.map(s=>updateWeatherDebris(s,{elapsedMilliseconds:1000/60,viewport:{width:Math.round(width),height:Math.round(height)},fadeToBlack:false,fadeToBlackAlpha:0,season:season==='autumn'?'fall':season},random).state);remainder-=1000/60;}
  return states.map((state,i)=>{const plan=weatherDebrisDrawPlan(state);return{...styles[i],x:plan.position.x,y:plan.position.y,size:styles[i].size*(state.which===3?1:.6+.4*Math.abs(Math.cos(state.animationIndex*Math.PI/10)))};});
 };
}
/** Existing placed lanterns only; Phaser supplies camera transforms and additive
 * compositing. A project-generated radial texture replaces the original atlas. */
export function createSourceLanternLayer(scene){
 const texture='couplefit-source-lantern-glow';
 if(!scene.textures.exists(texture)){const canvas=scene.textures.createCanvas(texture,128,128),ctx=canvas.getContext(),gradient=ctx.createRadialGradient(64,64,0,64,64,64);gradient.addColorStop(0,'rgba(255,224,162,.65)');gradient.addColorStop(.3,'rgba(255,207,130,.24)');gradient.addColorStop(1,'rgba(255,196,111,0)');ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128);canvas.refresh();}
 const sprites=new Map(),providers={getTexture:()=>texture,getTextureBounds:()=>({width:128,height:128}),lightingQuality:2,globalToLocal:p=>p,isOnScreen:(p,margin)=>{const v=scene.cameras.main.worldView;return p.x>=v.x-margin&&p.x<=v.right+margin&&p.y>=v.y-margin&&p.y<=v.bottom+margin;}};
 return {tick({objects,tileForId,minute,hidden}){const alive=new Set(),strength=Math.min(.8,Math.max(0,(minute-1020)/180));
  for(const object of objects){if(object.kind!=='lantern')continue;const tile=tileForId(object.tileId);if(!tile)continue;alive.add(object.id);let entry=sprites.get(object.id);if(!entry){entry={sprite:scene.add.image(tile.x,tile.y-38,texture).setBlendMode('ADD').setDepth(99990),state:createLightSource({textureIndex:1,position:{x:tile.x,y:tile.y-38},radius:.8,color:[255,224,162,255],lightContext:LightContext.MapLight},providers)};sprites.set(object.id,entry);}entry.state.position={x:tile.x,y:tile.y-38};const result=drawLightSource(entry.state,{location:'couplefit.farm',lightMultiplier:strength},providers);entry.state=result.state;const plan=result.draws[0];entry.sprite.setVisible(!hidden&&Boolean(plan)&&strength>0);if(plan)entry.sprite.setPosition(plan.position.x,plan.position.y).setScale(plan.scale).setAlpha(plan.tint.multiplier*plan.tint.color[3]/255);}
  for(const [id,entry] of sprites)if(!alive.has(id)){entry.sprite.destroy();sprites.delete(id);}
 },destroy(){for(const entry of sprites.values())entry.sprite.destroy();sprites.clear();}};
}
