# 正式南岸投竿演出最小补丁

补丁基于农场主端 `b19ca6c28281d0fa36842a01db1fddd4de41c60b`。先确保 [Phaser 投竿演出层](../../../game/ported/fishing/cast-scene-layer.mjs) 已合入。该文件在钓鱼端已有真实 Canvas 验收，主端基线本身尚无这个模块。

## 固定落点的依据

- [正式农场](../../../game/main.js) 的 `FarmScene.create()` 以 `(1480,475)` 为池塘图中心，显示尺寸 510 × 340 世界像素。`drawTrees()` 在冬季替换池塘纹理，显示尺寸维持不变。正式钓位继续沿用 `pond-fishing` 的 `(1480,630)` 及原有 105 像素范围检查。
- 两张批准的 [普通水塘](../../../assets/2d/farm-pond.webp) 和 [冬季水塘](../../../assets/2d/farm-pond-winter.webp) 都是 768 × 427。只读核对两图，源坐标 `(384,236)` 在中部开阔水面，离岸线、荷叶和透明边界均有余量。图像居中显示时，世界落点是 `x = 1480`、`y = 475 + 340 × (236 / 427 − 0.5) ≈ 493`。起始线用当前人物上身的近似坐标。该点只用于现有两张纹理上的固定演出。

## 事务和时钟

`command('cast')` 继续在原写锁内写一次，并立刻按原调用 `attach(result.next)`。只有这一条已成功提交且当前对话框仍有效的抛竿才播放弧线。未传 `onLand`，入水只是表现，既不启动也不推迟候钩，不提交鱼获。收线流程、手动重试、取消和遗留待定竿照旧。纹理未准备好或演出启动失败时，已保存的玩法流程继续。原弹窗失效或关闭时取消该场景的演出。

## 建议补丁

```diff
diff --git a/game/main.js b/game/main.js
index 1066bc9..f5f180a 100644
--- a/game/main.js
+++ b/game/main.js
@@ -60,4 +60,5 @@ import {exportLocalFarm} from './farm-export.mjs';
 import {createFishingView} from './fishing-view.mjs';
 import {createFishingAttempt} from './fishing-attempt.mjs';
+import {preloadFishingCastSceneAssets,createFishingCastSceneLayer} from './ported/fishing/cast-scene-layer.mjs';
 import {createAnimalView} from './animal-view.mjs';
 import {EXPLORATION_ITEMS, EXPLORATION_NODES} from './exploration-rules.mjs';
@@ -368,5 +369,5 @@ function commit(command){
 class FarmScene extends Phaser.Scene{
  constructor(){super('farm');this.dirs={}}
- preload(){preloadGardenAssets(this);this.load.spritesheet('male-rig-interact',maleRigInteractUrl,{frameWidth:543,frameHeight:724});this.load.spritesheet('male-rig-idle',maleRigIdleUrl,{frameWidth:543,frameHeight:724});this.load.spritesheet('female-rig-idle',femaleRigIdleUrl,{frameWidth:543,frameHeight:724});this.load.image('pond',pondUrl);this.load.image('pond-winter',winterPondUrl);this.load.image('cat',catUrl);this.load.spritesheet('cat-blink',catSheetUrl,{frameWidth:543,frameHeight:724});this.load.image('cottage',cottageUrl);this.load.image('cottage-winter',winterCottageUrl);this.load.image('cherry',treeUrl);this.load.image('tree-autumn',autumnTreeUrl);this.load.image('tree-summer',summerTreeUrl);this.load.image('tree-winter',winterTreeUrl);this.load.image('male',maleUrl);this.load.image('male-idle-back',maleIdleBackUrl);this.load.image('male-idle-side',maleIdleSideUrl);this.load.spritesheet('male-hoe',maleHoeUrl,{frameWidth:543,frameHeight:724});this.load.spritesheet('male-plant',malePlantUrl,{frameWidth:543,frameHeight:724});this.load.spritesheet('male-water',maleWaterUrl,{frameWidth:543,frameHeight:724});this.load.spritesheet('male-harvest',maleHarvestUrl,{frameWidth:543,frameHeight:724});this.load.spritesheet('male-build',maleBuildUrl,{frameWidth:543,frameHeight:724});this.load.spritesheet('male-adjust',maleAdjustUrl,{frameWidth:543,frameHeight:724});this.load.spritesheet('male-walk',maleWalkUrl,{frameWidth:543,frameHeight:724});this.load.spritesheet('male-walk-back',maleWalkBackUrl,{frameWidth:543,frameHeight:724});this.load.spritesheet('male-walk-front',maleWalkFrontUrl,{frameWidth:543,frameHeight:724});this.load.image('female',femaleUrl);this.load.image('female-idle-back',femaleIdleBackUrl);this.load.image('female-idle-side',femaleIdleSideUrl);this.load.spritesheet('female-walk',femaleWalkUrl,{frameWidth:543,frameHeight:724});this.load.spritesheet('female-walk-back',femaleWalkBackUrl,{frameWidth:543,frameHeight:724});this.load.spritesheet('female-walk-front',femaleWalkFrontUrl,{frameWidth:543,frameHeight:724});this.load.image('grass',grassUrl);this.load.image('grass-autumn',autumnGrassUrl);this.load.image('grass-summer',summerGrassUrl);this.load.image('grass-winter',winterGrassUrl);this.load.image('cobble',cobbleUrl);this.load.image('soil',soilUrl);this.load.image('crop-thirsty',thirstyUrl);this.load.image('crop-ready',readyUrl);this.load.image('strawberry',strawberryUrl);this.load.image('carrot',carrotUrl);this.load.image('pumpkin',pumpkinUrl);this.load.image('seedling',seedlingUrl);this.load.image('carrot-young',carrotYoungUrl);this.load.image('strawberry-young',strawberryYoungUrl);this.load.image('pumpkin-young',pumpkinYoungUrl);this.load.image('bench',benchUrl);this.load.image('bench-side',benchSideUrl);this.load.image('resource-stones',stoneUrl);this.load.image('lantern',lanternUrl);this.load.image('planter',planterUrl)}
+ preload(){preloadFishingCastSceneAssets(this);preloadGardenAssets(this);this.load.spritesheet('male-rig-interact',maleRigInteractUrl,{frameWidth:543,frameHeight:724});this.load.spritesheet('male-rig-idle',maleRigIdleUrl,{frameWidth:543,frameHeight:724});this.load.spritesheet('female-rig-idle',femaleRigIdleUrl,{frameWidth:543,frameHeight:724});this.load.image('pond',pondUrl);this.load.image('pond-winter',winterPondUrl);this.load.image('cat',catUrl);this.load.spritesheet('cat-blink',catSheetUrl,{frameWidth:543,frameHeight:724});this.load.image('cottage',cottageUrl);this.load.image('cottage-winter',winterCottageUrl);this.load.image('cherry',treeUrl);this.load.image('tree-autumn',autumnTreeUrl);this.load.image('tree-summer',summerTreeUrl);this.load.image('tree-winter',winterTreeUrl);this.load.image('male',maleUrl);this.load.image('male-idle-back',maleIdleBackUrl);this.load.image('male-idle-side',maleIdleSideUrl);this.load.spritesheet('male-hoe',maleHoeUrl,{frameWidth:543,frameHeight:724});this.load.spritesheet('male-plant',malePlantUrl,{frameWidth:543,frameHeight:724});this.load.spritesheet('male-water',maleWaterUrl,{frameWidth:543,frameHeight:724});this.load.spritesheet('male-harvest',maleHarvestUrl,{frameWidth:543,frameHeight:724});this.load.spritesheet('male-build',maleBuildUrl,{frameWidth:543,frameHeight:724});this.load.spritesheet('male-adjust',maleAdjustUrl,{frameWidth:543,frameHeight:724});this.load.spritesheet('male-walk',maleWalkUrl,{frameWidth:543,frameHeight:724});this.load.spritesheet('male-walk-back',maleWalkBackUrl,{frameWidth:543,frameHeight:724});this.load.spritesheet('male-walk-front',maleWalkFrontUrl,{frameWidth:543,frameHeight:724});this.load.image('female',femaleUrl);this.load.image('female-idle-back',femaleIdleBackUrl);this.load.image('female-idle-side',femaleIdleSideUrl);this.load.spritesheet('female-walk',femaleWalkUrl,{frameWidth:543,frameHeight:724});this.load.spritesheet('female-walk-back',femaleWalkBackUrl,{frameWidth:543,frameHeight:724});this.load.spritesheet('female-walk-front',femaleWalkFrontUrl,{frameWidth:543,frameHeight:724});this.load.image('grass',grassUrl);this.load.image('grass-autumn',autumnGrassUrl);this.load.image('grass-summer',summerGrassUrl);this.load.image('grass-winter',winterGrassUrl);this.load.image('cobble',cobbleUrl);this.load.image('soil',soilUrl);this.load.image('crop-thirsty',thirstyUrl);this.load.image('crop-ready',readyUrl);this.load.image('strawberry',strawberryUrl);this.load.image('carrot',carrotUrl);this.load.image('pumpkin',pumpkinUrl);this.load.image('seedling',seedlingUrl);this.load.image('carrot-young',carrotYoungUrl);this.load.image('strawberry-young',strawberryYoungUrl);this.load.image('pumpkin-young',pumpkinYoungUrl);this.load.image('bench',benchUrl);this.load.image('bench-side',benchSideUrl);this.load.image('resource-stones',stoneUrl);this.load.image('lantern',lanternUrl);this.load.image('planter',planterUrl)}
  create(){world=this;const {width:W,height:H}=PLANNED_FARM_BOUNDS;this.physics.world.setBounds(0,0,W,H);this.cameras.main.setBounds(0,0,W,H);// Repeating ground textures and independent objects let the world stay explorable.
  this.seasonGraphics=this.add.graphics().setScrollFactor(0).setDepth(100000);
@@ -376,4 +377,5 @@ class FarmScene extends Phaser.Scene{
  this.outdoorLife=createOutdoorLife(this);this.events.once('shutdown',()=>{this.outdoorLife.destroy();this.outdoorMaterials.destroy()});
  this.pondSprite=this.add.image(1480,475,'pond').setDisplaySize(510,340).setDepth(-1);
+ this.fishingCastLayer=createFishingCastSceneLayer(this);
  this.add.text(1480,635,'池塘 · 走近钓鱼',{fontFamily:'sans-serif',fontSize:'13px',color:'#65452f',backgroundColor:'#f6e4c6',padding:{x:7,y:4}}).setOrigin(.5).setDepth(636);
  this.pathRenderer=createPlayerPathRenderer(this,PLANNED_FARM_BOUNDS);this.events.once('shutdown',()=>this.pathRenderer?.destroy());this.plantedTreeSprites=new Map();this.lastPlantedTreeRender=null;this.resourceSprites=new Map();this.plotGraphics=this.add.graphics().setDepth(2);this.createConnectedSoilTextures();this.soilSprites=new Map();this.plotSprites=new Map();this.cropIndicators=new Map();this.buildingSprites=new Map();
@@ -1206,5 +1208,15 @@ $('fish').onclick=()=>{
  let fishing;try{fishing=createFishingStore();fishing.load()}catch(e){toast(e.message);return}
  let message='',catchName='',busy=false,attempt=null,assisted=false,claimFailed=false,closed=false;let view,timer;
- const invalidate=()=>{attempt?.invalidate();assisted=false;};
+ const fishingScene=world;
+ const invalidate=()=>{attempt?.invalidate();assisted=false;fishingScene.fishingCastLayer?.cancel();};
+ function playSavedCast(generation,anchor){
+  if(closed||document.hidden||!document.hasFocus()||generation!==modalWriteGeneration||!$('dialog').open||!anchor.isConnected||world!==fishingScene)return;
+  const {player,pondSprite,fishingCastLayer}=fishingScene;
+  if(!player||!['pond','pond-winter'].includes(pondSprite?.texture.key))return;
+  const origin={x:player.x,y:player.y-42};
+  const target={x:pondSprite.x,y:pondSprite.y+pondSprite.displayHeight*(236/427-.5)};
+  try{fishingCastLayer?.launch({origin,target,depth:player.y+1});}
+  catch(error){console.warn('Fishing cast was saved; world animation could not start.',error);}
+ }
  function attach(state){attempt=createFishingAttempt({snapshot:state,wallNow:Date.now(),now:performance.now()});assisted=false;claimFailed=false;}
  function interact(type){if(closed||busy||!attempt)return;try{attempt.dispatch({type,now:performance.now()});render();}catch(e){invalidate();message=e.message;render();}}
@@ -1237,5 +1249,5 @@ $('fish').onclick=()=>{
    });
    catchName=type==='reel'?result.name:'';message=type==='reel'?`钓到了${result.name}，已放入鱼篓。`:type==='release'?`一条${result.name}游回池塘了。`:type==='cancel'?'鱼竿收好了，随时可以再来。':'';
-   if(type==='cast')attach(result.next);else if(type!=='release'){invalidate();attempt=null;assisted=false;claimFailed=false;}
+   if(type==='cast'){attach(result.next);playSavedCast(generation,anchor);}else if(type!=='release'){invalidate();attempt=null;assisted=false;claimFailed=false;}
   }catch(e){message=e.message;if(type==='reel')claimFailed=true;}
   finally{busy=false;if(!closed&&anchor.isConnected&&$('dialog').open){if(generation!==modalWriteGeneration){invalidate();message='钓鱼操作已取消，请重试。';}render();}}
```

## 以后两步接上蓄力与任意落点

1. 正式公共池塘可以使用 `createFarmPondCastWater(world.pondSprite)` 获取水面查询，宿主另提供允许水中终点的投线查询。接入 `createFishingCastCharge` 时用宿主实际鱼竿参数，从本次有效松手取得一次 `maxDistance`。用 `resolveFishingCastTarget` 验证选择的世界点，并和该次释放结果一起作临时意图。没有这些正式查询的场景继续使用固定南岸。 [蓄力及落点合同](fishing-cast-mount.md#a-接入蓄力和地图落点) · [两季共通水面](../../../game/ported/fishing/farm-pond-cast-water.mjs)
2. 将同一个已释放竿距和世界点带到既有写锁。在 `fishing.commit` 前用当前角色位置、当前地图查询和原上下文重验。成功提交后，表现使用同一个已验证落点，仍沿用已保存的候钩时间。图层不决定是否允许投竿，也不决定鱼获。

## 最小验收

统一 diff 已通过 `git apply --check`，将建议代码放到仓库外后通过 `node --check`。本次未应用到工作树，也未运行应用或测试。

接线后在现有开发入口走南岸真实交互，检查一次抛竿只生成一条待定记录、候钩开始时间仍按原行为、收线一次入账。再核对关闭或失焦后无残留图层。正式 HTML 弹窗处于 Canvas 之上，窄屏仍需看飞行和落水是否被遮挡，不能把隔离 Canvas 图层通过算作正式手机可见性通过。本补丁不改变弹窗布局。 [正式钓鱼单例](../../../tests/fishing.spec.cjs#L4)
