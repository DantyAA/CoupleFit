# Grass 第一批：全单格规则、扩散与真实动物/筒仓事务计划

2026-12-03。完整读取用户Grass.cs，539行，SHA-256 `ab2f295e25f82429271662722218f24f5fa4185849b18a15c634938366461d43`；23个显式成员的源审计见GRASS_SOURCE_METHOD_MAP.md。本批立即实现，不再只写解析：

- `game/ported/terrain/grass.mjs`：完整单格机械分支、碰撞/动画/绘制意图、GameLocation真实扩散算法。
- `game/grass-host.mjs`：草、筒仓、真实动物照护、库存的纯事务计划。
- 本报告：正式接入契约、实际守恒证明与引擎缺口。

只新增这三个文件；没有改冻结中的main/building/farm存储，没有提交。**核心代码和宿主计划已实现，正式地图/动物实体/筒仓建筑/素材与联机尚未接入，不标整文件完成。** 草背景贴图、原纤维→干草配方仍是原功能，不能据本批代码存在称它们已替换为可镰割草簇。

## 直接供主端接线的API

核心：`createGrass` / `validateGrass` / `grassSourceOffset` / `grassBoundingBox` / `grassRenderBounds` / `grassIsPassable` / `grassDestroyColor` / `grassDrawPlan` / `applyGrassCommand` / `spreadGrass`。

```js
const patch = createGrass({
 id:'grass-1',tile:{x:17,y:18},grassType:1,numberOfWeeds:4,
},{season:'spring',isOutdoors:true});
const plan = applyGrassCommand(patch,{
 type:'tool',tool:{kind:'melee',weaponType:0,itemId:'66',isScythe:true},
},{season:'spring',rng,seededRng,visualRng});
// plan: state, removed, hayRequested, drops, effects, speedBuff,
// sourceRemoveRequest. hayRequested还不等于已经获得hay！
```

核心命令：load、added、entry、randomize、day、season、reduce、tool、burn、tryDrops、collision、shake、tick。无独立存档写入，效果只返回意图，不用纯函数假装已播放动画/音效。

宿主：

```js
const grassLedger = createGrassLedger(calendar,{silos:actualBuiltSilos});
const result = applyGrassHostCommand(grassLedger,farm.animalCare,
 {type:'cut',id:'grass-1'},
 {calendar,inventory:farm.animalCare.inventory,playerPosition,
  tool:actualTool,locationId:'Farm'});
// 一次提交 result.grassLedger + result.animalCare + result.inventory。
```

grassLedger：`{schemaVersion:1,revision,nextId,lastDay,patches,silos,inventory,grazing,lastOutcome}`。

- patches为核心Grass状态，保留numberOfWeeds、蓝草grassBladeHealth、类型/季节行、真实摇摆和4叶视觉状态。
- silos为`[{id,locationId,hasBuildings,capacity,hay}]`，必须来自真实建造记录；缺省空数组，没有免费筒仓和虚拟无穷容量。
- inventory为本草层洞穴稀有掉落的真实计数`{sap,rareArtifact,mineral4}`；114/92/碎屑类型4目前只明确映射源键，不伪造原物品用途、售价或配方。
- grazing存本批接入的`{animalId:{fullness:255,happiness,friendship}}`。既有animalCare本身不接受这些额外字段，因此分开记录，不修改其严格存档形状。
- grassOccupiedPlots返回真实草格中心，供播种/建造占用；grassIsPassable始终true，不把草格加入硬碰撞。角色可走入草再减速，镰割/动物消耗后释放地块。

宿主命令与必要上下文：

| 命令 | 已实现行为与上下文 |
|---|---|
| `plant {tileId,grassType:1或7}` | 需真实grassStarter/blueGrassStarter库存（可由宿主明确指定seedItem）；复用checkTreePlacement检查现有合法草地、物件、树、土、路，扣1份对应草种并建4株草格。需当前buildings、occupiedPlots、roadTiles、cottageLayout、playerPosition。草种取得/制作属于后续物品/商店模块，本批不发免费种子。 |
| `cut {id}` | 从宿主传入真实tool，而非命令随意声明镰刀；距草<100，按源武器/爆炸/密度/概率处理；割尽才产候选hay，实际容量入仓、剩余不重复回退背包。 |
| `burn {id,explosion?}` | 明确宿主爆炸适配，默认50，只按Grass.performToolAction(null,explosion)执行；没有编造Grass.cs不存在的点火/火势蔓延方法。 |
| `graze {id,animalId}` | 真实动物必须在该草格，复用既有animal-care的每日feed资格/生产标记；Grass.reduceBy实际扣草、不调用cut掉落、不扣筒仓或背包hay；返回animalCare和草状态供同次提交。需animalPositions，grassEatAmount默认源2。 |
| `day` | 只允许lastDay+1，季节变化才跑seasonUpdate；每格dayUpdate，再调用真实GameLocation扩散规则。必须给canSpreadTo权威地图回调，或显式spreadEnabled:false并记录当前场景未开扩散；不静默伪造成功。 |
| `withdrawHay {siloId,count}` | 从真实仓存转到指定现有inventory.hay，精确减仓加背包，拒绝不足/溢出。是连接当前animal-care喂食界面的项目转运接口，不声称Grass.cs自带取草菜单。实际筒仓位置/权限/距离需主端再校验。 |

正常主端应把草账本放在与animalCare相同的farm快照，或采用真正统一的世界事务；不能分别写两个key后叫原子。所有接口不读写健康记录、评分、真实体重或数据库。

## 对23源成员的执行映射

1–2 构造器→createGrass；原默认蓝草叶生命仍1，日更才设2。
3 initNetFields→仅保留对应数据字段，Netcode权威同步仍宿主依赖，未假装实现。
4 PlayGrassSound→collision传grassSoundPlaying、输出sharedCue草声；实际跨格单音频句柄由Phaser音效层提供。
5 textureName→渲染的grass-blade-atlas素材角色，原贴图路径不拷贝。
6 isPassable→grassIsPassable恒true。
7 loadSprite→grassSourceOffset全类型/季节/室内冬分支，load命令。
8 OnAddedToLocation→added命令刷新源行。
9–10 bounding/render bounds→核心两个几何函数，可用48px宿主格缩放。
11 doCollisionAction→currentLocation、速度/范围、animal声音排除、屏幕/共享cue、快跑摇幅、特殊武器走切、Book_Grass/蛛网速度buff。
12 reduceBy→reduce命令原整数/余数和早return；不产hay。
13 shake→shake命令真实状态。
14 entry→随机外观未初始化才生成，不增物。
15 tick→原逐tick左右摆/衰减/有符号收尾比较；实际帧率归一化宿主负责。
16 dayUpdate→type1增密/冬属性、蓝草叶生命2，其余1。
17 setUpRandom→四叶变体/偏移/flip/shakeRandom，由注入visualRng可重放；hasLocation决定-7，未把Front索引返回值脑补成布尔条件。
18 seasonUpdate→明确冬存活属性值以f开头且非onLoad才删除普通/蓝草；其他类型不变。
19 performToolAction→真实近战类型/爆炸门槛、53/66覆盖扣株、蛛网50%不扣、摇动与最终掉落。
20 createDestroySprites→类型/季节真实色、粒子意图；引擎播放/广播未实现。
21 TryDropItemsOnCut→割尽才掉；非普通/蓝草顺序0.5%/1%/2%独立roll；镰50/75/100%，冬×.33，蓝草双hay；实际筒仓容量由宿主履行。
22–23 drawInMenu/draw→grassDrawPlan四叶源偏移/变体/镜像/逐叶旋转/深度；实际菜单屏幕坐标专用随机及画布绘制仍引擎适配，不把数组计划叫视觉验收。

## 真实读取的外部边界

为避免编造“每天传播”，额外读取GameLocation.cs的growWeedGrass（约4738行）：每轮对原快照草格65%处理，未满4株则+rand0..2；满格按Utility真实顺序左/右/下/上四邻，对地图合法/可挖/无占用/非NoSpawn且25%roll，新增1或2株同类草。本批spreadGrass直接实现该过程，后轮可处理上轮新草；同计划内新占用防重复。地图属性、地形/树房路/耕地/花/栏门等占用由canSpreadTo负责，不把原源的地图数据硬套当前图。

读取StoreHayInAnySilo/tryToAddHay（约16279行）：先当前地点，再Farm，再有建筑的其他地点；返回未入仓余量。本宿主storeGrassHay按此顺序真正分配，部分入仓不回滚重发，只有全存完才发完整获得提示；仓满/无仓时草照样被割除，不给背包补偿。

读取FarmAnimal.Eat（约1424行）：reduceBy后按返回值删格、fullness255；非特殊mood5/6且非雨时happiness255、亲密普通+8蓝草+16上限1000。本宿主同时输出这些元数据；现有animal-care仍使用fedDay/caredDay生产循环，未假称已经替换全部FarmAnimal寻路、草地预约和心情系统。

实际复用applyAnimalCareCommand处理每日feed合法性：临时纯计算上下文只提供由已消耗草表示的1份饲喂资格；这份资格从不返回或写入真实hay库存。返回animalCare.inventory保持原数。这样保留当前生产资格规则，真实资源损耗只有草；不会因为复用feed而暗扣一份hay或凭空在玩家背包生成干草。该适配是当前产品规则（每日已喂则拒再次放牧），不声称FarmAnimal原有所有行为已完成。

## 明确保留的源怪异行为和安全差异

- 蓝草reduceBy扣后叶生命>0，源直接true，FarmAnimal据此删格。核心保持sourceRemoveRequest=true并删格，不悄悄改false。C#整数除法用Math.trunc，余数保持负号；初始1和每日2的区别真实保留。
- weapon.performToolAction直接减密度，不走蓝草叶生命，53/66即使爆炸仍覆盖扣株；蛛网可能0扣但仍摇动/碎屑。
- 源draw数组4但允许密度超4，i4会越界；本批构造拒绝>4，内部切后可负密度且removed，持久化host不保留已销毁草格。
- 原Grass无燃烧方法、无草种制作、无筒仓建造/容量定义、无动物找草/预约/放牧门控制。宿主burn只是外部爆炸→草工具处理的明确桥，不能标火系统完成。
- 项目PRNG不是Utility.CreateRandom逐次仿真；视觉/规则随机分开注入，DaysPlayed/28保留浮点参数含义，没有伪称原随机字节序列等价。
- 图集原offset是来源规则，不是素材授权。草簇/镰刀动作/hay与筒仓图标未生成，原背景图不算替换完成。

## 唯一必要合成守恒证明

按用户要求不新增穷举矩阵/重复浏览器回归，仅执行一条组合Node守恒脚本，实际通过：

- 蓝草4株用66镰割尽，候选2hay；真实筒仓只剩1容量→仅入1、余1不复制，原背包hay3不变。
- 从筒仓取1后背包hay4、仓存0，转运守恒。
- 真实鸡照护状态吃普通草2株，fedDay置今日，草4→2；已有hay4不变，不额外产hay；亲密记录+8。
- 同日第二次放牧按现animal-care规则拒ALREADY_FED，原输入对象未被修改。

代码语法检查通过；没有实际地图/动物实体/声音/素材/联机验收，也没有运行原游戏引擎。下一步是主端把草账本写入真正农场事务并接地图上下文、物理草簇和真实筒仓建筑，不再重复写一遍解析。
