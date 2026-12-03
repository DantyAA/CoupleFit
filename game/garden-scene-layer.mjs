import {GARDEN_ASSET_URLS,GARDEN_ART_FRAMES} from './garden-art.mjs';
import {GARDEN_SEED_SOURCE,gardenPlantPresentation,validateGarden} from './garden-rules.mjs';
import {tileFromId} from './farm-grid.mjs';

const FLOWER_TEXTURES=Object.freeze({gazania:'garden-gazania',heliophila:'garden-heliophila'});
function registerFrames(scene){
  for(const [kind,key] of [...Object.entries(FLOWER_TEXTURES),['emptyPlanter','garden-emptyPlanter']]){
    if(!scene.textures.exists(key))continue;
    const texture=scene.textures.get(key),frame=GARDEN_ART_FRAMES[kind];
    if(!texture.has('content'))texture.add('content',0,frame.x,frame.y,frame.width,frame.height);
  }
}
export function preloadGardenAssets(scene){
  registerFrames(scene);scene.load.once('complete',()=>registerFrames(scene));
  for(const [kind,key] of [...Object.entries(FLOWER_TEXTURES),['emptyPlanter','garden-emptyPlanter']]){
    if(GARDEN_ASSET_URLS[kind]&&!scene.textures.exists(key))scene.load.image(key,GARDEN_ASSET_URLS[kind]);
  }
}

/** A presentation-only layer. The caller owns the calendar, occupancy and ledger. */
export function createGardenLayer(scene,{getBuildings,getCalendar}){
  registerFrames(scene);
  let previousKey=null,destroyed=false,nodes=[];
  const has=key=>scene.textures.exists(key);
  function clear(){for(const node of nodes)node.destroy();nodes=[];}
  function image(x,y,key,width,height,depth){
    if(!has(key))return null;
    const texture=scene.textures.get(key),frame=texture.has('content')?'content':undefined;
    if(frame){const art=Object.entries(FLOWER_TEXTURES).find(([,value])=>value===key)?.[0];if(art)height=width*GARDEN_ART_FRAMES[art].height/GARDEN_ART_FRAMES[art].width;}
    const sprite=scene.add.image(x,y,key,frame).setOrigin(.5,1).setDisplaySize(width,height).setDepth(depth);
    nodes.push(sprite);return sprite;
  }
  function shadow(x,y,width,depth){
    const graphic=scene.add.graphics().setDepth(depth);
    graphic.fillStyle(0x354229,.15).fillEllipse(x,y,width,7);nodes.push(graphic);
  }
  function plantAt(plant,point,calendar,inPlanter){
    let presentation;try{presentation=gardenPlantPresentation(plant,calendar)}catch{return}
    const baseY=point.y-(inPlanter?14:0),depth=point.y+.05;
    if(!inPlanter)shadow(point.x,point.y,27,point.y-.03);
    let sprite;
    if(presentation.stage==='bloom')sprite=image(point.x,baseY,FLOWER_TEXTURES[plant.kind],inPlanter?43:44,45,depth);
    else {
      const size=presentation.stage==='growing'?30:22;
      sprite=image(point.x,baseY,'seedling',size,size*.84,depth);
    }
    sprite?.setData({flowerId:plant.id,gardenStage:presentation.stage,planterId:plant.planterId??null});
    const marker=presentation.ready?'crop-ready':!presentation.wateredToday?'crop-thirsty':null;
    if(marker)image(point.x+15,baseY-37,marker,15,15,point.y+.1);
  }
  function render(){
    if(destroyed)return;
    const buildings=getBuildings?.(),calendar=getCalendar?.(),garden=buildings?.garden;
    const planters=(buildings?.objects??[]).filter(item=>item.kind==='planter');
    // Include planter coordinates: moving a container must move its attached plant,
    // even when the inner garden revision stays unchanged.
    const key=JSON.stringify([garden??null,calendar??null,planters.map(p=>[p.id,p.tileId]),Object.values(FLOWER_TEXTURES).map(has),has('seedling'),has('crop-ready'),has('crop-thirsty')]);
    if(key===previousKey)return;previousKey=key;clear();
    // Real source flowers are independent of the player's seedlings and never
    // stand in for an unwatered or still-growing planted flower.
    for(const [index,kind] of Object.keys(FLOWER_TEXTURES).entries()){
      const x=GARDEN_SEED_SOURCE.x+(index===0?-17:17),y=GARDEN_SEED_SOURCE.y+(index===0?0:4);
      shadow(x,y,32,y-.03);image(x,y,FLOWER_TEXTURES[kind],48,49,y+.05);
    }
    if(garden===undefined||!validateGarden(garden).ok)return;
    const planterMap=new Map(planters.map(p=>[p.id,p]));
    for(const plant of garden.plants){
      const container=plant.planterId?planterMap.get(plant.planterId):null;
      if(plant.planterId&&(!container||!garden.planterBeds.includes(plant.planterId)))continue;
      const point=tileFromId(plant.tileId??container?.tileId);if(!point)continue;
      plantAt(plant,point,calendar,Boolean(container));
    }
  }
  function destroy(){if(destroyed)return;destroyed=true;clear();scene.events.off('shutdown',destroy);}
  scene.events.once('shutdown',destroy);
  return Object.freeze({render,destroy});
}
