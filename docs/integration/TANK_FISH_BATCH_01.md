# TankFish 表现对象第一批

完整读取本地 `Stardew Valley/StardewValley.Objects/TankFish.cs`：709行、20202字节，SHA-256 `88f69869225e47bc4dce0d2c37c81e290b1bc40864a7726a76b6d13b7dd015e2`。**9方法（含构造器）、25字段、8字段索引常量、8值FishType enum** 全映射。仅新增 `game/ported/objects/tank-fish.mjs` 与本文，不改 fishery/main/interior/共享台账，不提交。

状态：可执行纯表现 adapter，待接现室内缸的既有动态层；不是新UI、不是第二个水产账本。既有正式 `fish-tank-scene-layer.mjs` 使用自有独立鱼图与真实缸slot；本模块为它后续替换行为提供源运动/渲染计划，不能宣称原AquariumFish纹理/目录已可用。原资源与数据表未复制；本地反编译参考不是开源素材授权。

## 接口与唯一权威

```js
let fish=createTankFish(tankRef,actualItem,providers);
fish=setTankFishAnimation(fish,fish.idleAnimation);
const next=updateTankFish(fish,{elapsedSeconds:1/60},providers);
fish=next.state; // 内存表现状态
const view=drawTankFishPlan(fish,{
 totalSeconds, totalMilliseconds, alpha:1, layerDepth:.5
},providers);
// view.draws；view.intents仅实际帽子绘制请求
// next.intents仅appendTankBubble，不生成鱼/物品
```

- tankRef是**真实缸**的可structuredClone引用（例如homeId/furnitureId），provider每次读取实际父缸尺寸/目录/持有物。不是在本模块复制slots或新建鱼账户。
- Item的unqualifiedItemId/qualifiedItemId直接复用现Item；item/count/品质不修改。输入fish实例只用于确定表现种类，不能从createTankFish得到新拥有物品。
- 这是内存状态，保留currentAnimation与idle/start/hold/end列表引用身份。`structuredClone`保留同一对象内别名；**不要JSON保存/还原此状态到鱼账本**，否则引用关系会丢失。实际ledger仍只由现fishery权威保存。
- 源运动的position、减速、重力按**每次Update**推进，动画计时/游动计时/气泡计时才用elapsedSeconds；后续宿主应使用固定步，不把源位移又乘dt而改变规则。source0.125秒严格`>`触发帧推进，保持原顺序。

## providers（按分支必需，不缺省造资料）

|provider|契约|
|---|---|
|getAquariumData(tankRef)|实际Map或own-key字典，value为源兼容`index/type/idle/start/hold/end/texture/hatOffset`字符串；只允许宿主明确投影现鱼目录，不假造原表|
|getFishData()|实际Map/字典，源旧Fish字符串；不存在此鱼可返回缺项，非trap至少3字段。没有实际旧表时可明确提供自有投影，不伪装原鱼参数|
|getTankBounds(tankRef)|真实整数{x,y,width,height}、正尺寸；源坐标/像素体系，由现家具显示层映射|
|getTankTilesWide(tankRef)|实际缸宽格数，≤2时dart横速减半|
|getAquariumTexture(tankRef)/loadTexture(name)|实际可structuredClone纹理句柄，draw需要真实width≥24。自定义加载抛错按源errorFish；默认父图仍必须真实可用|
|randomFloat(min,max)|显式已注入RNG，返回有限区间值；支持源ground反向区间(.5,.25)，不擅自交换随机公式|
|nextInt(min,max)/nextDouble()|实际注入RNG，int下含上不含、double [0,1)，顺序保留，无Math.random fallback|
|getFrogVariant(item)|仅真实(TR)FrogEgg时，从实际Trinket/Companion效果读variant；不能猜原青蛙变体|
|getScale(state)|可选源GetScale override，否则fishScale|
|globalToLocal(point)|真实摄像机映射，不假装世界位置即屏幕|
|getShadowTexture()/getFishSortRegion(tankRef)|实际影子图与鱼排序区域，影子depth=X-1e-7|
|getTankFish(tankRef)/isSameFish(candidate,state)|实际缸表现列表与本鱼身份映射，确定前面可戴帽鱼数量；不能仅按同种鱼ID当唯一身份|
|getTankHeldItems(tankRef)/isHat(item)|实际已有帽子顺序，只读，不生成帽子；匹配后输出drawActualHat意图|
|getItemTypeDefinition('(F)')|错误鱼分支原源码使用(F)错误图，需真实definition.getErrorTexture/getErrorSourceRect；不是擅改为(O)鱼图|
|getPrismaticColor()|仅青蛙variant7实际渲染分支|

自有独立鱼图通常不是源24×48格图集，不能把任意纹理直接当原图集。宿主可以消费运动数据后映射合法自有sprite，或明确提供真实合成atlas；本批不生成素材，不把缺图当完成。

## 25字段与常量

源48..96每两行字段一项：`_tank`、`position`、`zPosition`、`facingLeft`、`velocity`、`_texture`、`nextSwim`、`fishItemId`、`fishIndex`、`currentFrame`、`hatPosition`、`frogVariant`、`numberOfDarts`、`fishType`、`minimumVelocity`、`fishScale`、`currentAnimation`、`idleAnimation`、`dartStartAnimation`、`dartHoldAnimation`、`dartEndAnimation`、`currentAnimationFrame`、`currentFrameTime`、`nextBubble`、`isErrorFish`逐个snapshot保留，默认值与源一致。

`AQUARIUM_FISH_FIELDS`保留8个索引：0图index、1运动型、2idle、3dartStart、4dartHold、5dartEnd、6自定义纹理、7帽偏移。`TANK_FISH_TYPE`保留Normal/Eel/Cephalopod/Float/Ground/Crawl/Hop/Static的0..7，不将front_crawl当第9类型（源仍Crawl、z=3）。

## 全方法与分支

|源行/方法|可执行映射|
|---|---|
|98 TankFish(FishTankFurniture,Item)|createTankFish。实际AquariumData缺项用源`0/float`并errorFish；可选纹理失败标error，仍取父图；帽偏移非法按源null。源frame索引严格整数解析；z随机4..10，scale=.75；Fish非trap初速.25..35，smooth另随机.5..6，dart归0。eel类型强制minimumVelocity=clamp(fishScale,.3,.4)=.4；cephalopod/ground/crawl归0，groundz4/front_crawlz3。解析idle/start/hold/end，idle初设当前动画；随机本地缸内两坐标、两计时器与朝向，再初速；FrogEgg改Hop、实际companions图、真实variant、清error；地面型Y0，最后约束|
|264 SetAnimation(List<int>)|setTankFishAnimation；Hop不变；只有**不同列表引用**才重置帧/时间，有非空帧才改currentFrame；不把相同内容不同引用误作同动画。内部animate直接在clone状态中保别名|
|279 Draw(...)|drawTankFishPlan。正常3个8宽切片，Eel6个4宽切片；朝向翻转offset/切片方向；bob正弦、Eel归0、ground/crawl/static归0。frame列=texture.width/24、行高48；error使用真实(F)错误图。ground/crawl/static整24图；Hop按上升速度/近游动时间切6/5/1/2/3帧，variant7棱彩；Float/Ceph倾角clamp(vx,-.5,.5)；其他切片按速度、距离、时间扭动，帽子Y跟末片。源shadow缩放(4scale,1)、alpha顺序乘.75、排序下1e-7。实际前序可戴帽鱼决定第几个现帽子，翻转偏移、源旋转公式、实际direction与depth+1e-8，输出drawActualHat（源alpha固定1）|
|443 CanWearHat()|tankFishCanWearHat，仅hatPosition有值|
|448 GetWorldPosition()|tankFishWorldPosition：tank.x+pos.x、tank.bottom-pos.y-z×4，不把缸内Y当屏幕Y|
|453 ConstrainToTank()|constrainTankFish；局部缸origin0，依次左/顶/右重求bounds，地面四型另按posY与bottom分支，其余用bounds.bottom。保留源地面`posY -= bottom-posY`反直觉公式，不自作修正|
|487 GetScale()|tankFishScale，默认fishScale、可显式override|
|492 GetBounds()|tankFishBounds，24×18乘4×scale；地面四型顶边height-posY-fullHeight，其他halfHeight；源向零截断Rectangle整数|
|503 Update(GameTime)|updateTankFish：先动画循环/start→hold或idle/hold循环/end→idle；再非static位移、Crawl横速±.5、撞左右约束/反向/翻朝向、上下约束后vy0；长度大于minimum时源Lerp减速(.03地面/爬/Hop、其余.015)，normalize后回乘；hold速度降至min+.5切end/idle。游动倒计时：无剩dart时随机1..3、6..12秒(Ceph另2..5)、Hopdart数0、.3概率翻转；余dart时.1..5秒、次数--、.05翻转。start优先hold动画，横1.5、窄缸减半、按朝向反号；Ceph上浮.5..75、ground横再半/纵.5..25、Hop纵.35..65、其他-.5..5、Crawlvy0。落体Ceph/ground/crawl/static/Hop每步.2(Static.6)。气泡计时重设1..10，Normal/Eel/Ground嘴偏移32×scale按朝向，append源Vector4(x,y+z,z,.25)意图；末尾约束|

忠实边界：源帽子旋转第二行使用**已更新的offset.X**而不是原X，本适配保留；戴帽alpha固定1未随鱼alpha缩减；地面约束异常公式与每步重力均未“顺手修正”。计划中的纹理/帽子/气泡仍需真实现渲染层消费，非已经显示或产生库存。

## 唯一必要生命周期证明

`node /tmp/couplefit-tank-fish-proof.mjs` PASS：合成真实缸引用/Item与注入目录/RNG，idle列表别名保持、idle→dartStart→hold、每步位移与实际bounds约束、仅气泡意图、3切片+影子和实际帽意图（alpha1），原输入表现state与Item不变。未写任何slot/鱼ery/健康资源。

`node --check game/ported/objects/tank-fish.mjs`通过。没有大矩阵、未改现缸UI或动物/鱼账本，后续主端可在原鱼缸场景按真实slots重建此临时表现并固定步更新；不能把本纯proof当正式视觉验收或原素材已接入。
