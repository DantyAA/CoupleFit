# IndoorPot 第一批：可执行流程与真实家具宿主桥

日期：2026-12-03。根据用户本地 `Stardew Valley/StardewValley.Objects/IndoorPot.cs` 全301行逐方法转译，源SHA-256 `d1a65da88405bba556b3059077747f854ed7e93c2a2cdb463f0a18cc8db38282`；完整分析见已交付method map。本批新增可执行代码，不是另一个预览：

- `game/ported/objects/indoor-pot.mjs`：盆土、作物、水、投放/probe、每日、工具/灌木、优先取物、场景恢复/tick、分层绘制意图。
- `game/indoor-pot-host.mjs`：将现有室内 `planter` 家具ID与盆状态绑定，真实背包扣种、现有三种蔬菜、显式游戏日成长及收获，同一事务计划。

**源文件仍不能标为全部正式接入。** 本批普通蔬菜流程可执行；灌木/肥料/基类Object等依赖有真实调用点，未移植的依赖明确拒绝，不用空函数或固定true装完成。主端尚需把宿主计划接进单一权威存档、室内上下文和Phaser分层图像/动作。

## 开源优先与复用

没有另造引擎、库存、时钟或成长公式。直接复用 `crop-lifecycle.mjs`、`crop-data.mjs` 的GardenPot种植条件、`crop-harvest.mjs`、`soil-water.mjs`、现有Crop目录/季节奖励、world-date及interior-layout。当前仓库没有Bush/完整肥料/通用Object工具生命周期模块，不能假定已有；缺口以明确adapters注入。没有新增来源不明的素材/依赖，不使用来源游戏纹理、音效或文本；可读源码不等于开源许可。

## 纯核心状态和调用

```js
createIndoorPot({id,location:{id:homeId,isOutdoors:false},tile:{x,y}}, {raining:false});
applyIndoorPotCommand(pot, command, context);
// {state,handled,consumed,produced,effects,reason,baseToolRequired}
indoorPotIsPlantableItem(item, context);
indoorPotRenderPlan(pot, context);
```

状态精确顶层：schemaVersion/id/location/tile/soil/bush/bushLoadDirty/heldObject/showNextIndex/readyForHarvest。soil保存state=0/1/2、crop=null或{seedId,lifecycle}、fertilizerId、shakeRotation/maxShake。heldObject为{itemId,quantity,quality}。Bush为外部数据对象，并强制保持inPot=true、locationId、tile；重定位同步这些字段，普通crop只通过pot上下文读取地点。`uninitialized:true`提供无土壤反序列化形态，依赖土壤的操作会明确SOIL_NOT_INITIALIZED，不免费发土或作物。

核心不持有库存、不修改输入、不调用localStorage或网络。`handled=false`也可能有工具、摇摆或灌木副作用；不能用这个布尔判断是否需要提交。`consumed/produced`必须与state同一快照校验并保存，否则不得声明守恒。

| command | 实际执行流程 |
|---|---|
| `relocate {location,tile}` | 复制地点/格坐标，同步Bush引用的Location/Tile/inPot；发土/灌木地点更新意图。 |
| `water` | 底层直接soil.state=1、showNextIndex=true；不假造“成熟不可水”的额外限制，也不重复奖励。 |
| `dropIn {item,actorId,probe}` | actor/item为空或有Bush时不处理；先判断土能种/施肥，805拒绝；probe只返回可用；真实普通种子创建已有Crop lifecycle并产生扣一粒种子的计划；茶苗251在空crop且无Bush时调用createBush，室内发loadSprite/coin。 |
| `dayUpdate` | 可选baseDayUpdate→soilDayUpdate/已复用普通crop日更→设置湿盆帧→仅室外新日雨浇水→heldObject设可取→Bush日更。普通盆明确不走稻田临水加成；旧日水先长作物，之后才补新日雨。 |
| `tool {tool}` | 非空工具先土再Bush；wateringCan复用水态、scythe复用真实采收资格，其余工具需soilToolAction依赖；Bush返回remove可删Bush，随后按源返回false不调用盆基类；无Bush时同步湿盆后baseToolAction或明确baseToolRequired。 |
| `checkForAction {actorId,probe}` | probe只查询crop可收/heldObject/Bush盛开；实际操作优先heldObject，背包能容纳才清槽；否则土use/普通手收；没处理且发芽/未摇摆发摇摆+延迟叶声，再Bush use。移动中发haltAfterCheck=false意图。 |
| `playerEntry` | 基类/土壤入场意图，不额外调用Bush入场；对应源顺序。 |
| `tick {elapsedMs}` | 基类tick意图、土tick、Bush tick，再脏Bush加载意图与清dirty；已有非零摇摆无soilTick则拒绝，防假静止完成。 |

`item`需要 {itemId,qualifiedItemId,typeObject,category}，都是可信物品目录数据，不由UI自报种子类型。`indoorPotIsPlantableItem`不查占用，与源独立查询一致：非Object false、499/805排除、肥料或有效ResolveSeedId或茶苗可用；dropIn不额外假定与该筛选完全相同。

### 明确依赖，缺少时拒绝

context必须在需要时提供getCropData、真实calendar/raining、可选resolveSeedId/conditions、rng、canAddProducts；元数据GardenPot条件未解析时返回依赖错误，不eval条件字符串。收获核心使用已有数量/品质规则，缺rng不自行用Math.random，更不从真实健康数据取随机种子。

`adapters`具有以下实际调用点：

- `canApplyFertilizer(soil,item,context)` → boolean；`applyFertilizer(soil,item,context)` → {soil,effects?,produced?}。
- `soilDayUpdate(soil,context)`、`soilToolAction(soil,tool,context)`、`soilUseAction(soil,context)`、`soilTick(soil,elapsedMs,context)` → {soil,handled?,effects?,produced?}。已施肥土未提供soilDayUpdate会拒绝，不能忽略保水/加速后继续普通日更。
- `createBush({tile,location,size:3,inPot:true},context)` → Bush状态；`bushDayUpdate/bushToolAction/bushUseAction/bushTick` → {bush,remove?,effects?,produced?}；`bushInBloom(bush,context)` → boolean。方法签名的tool/elapsedMs在context前传入。所有结果必须是真实状态，create/day/tool/use/tick缺失会DEPENDENCY_REQUIRED，绝不假装茶苗已实现。
- `baseDayUpdate(pot,context)`、`baseToolAction(pot,tool,context)`、可选`harvestCrop(crop,data,context)`。基类工具缺失时结果显式baseToolRequired，宿主不能静默丢弃。

渲染意图含盆干湿帧、肥料13px裁剪层、crop及湿幼苗非支架紫色种子色、土摇角和(32,8)偏移、heldObject抬高48且alpha固定1、Bush抬高24；按tileSize/64适配，深度顺序保留。不是把所有层统一乘alpha。纹理/声音仅语义key，不能据此使用原资源。基类getScale/随机盆抖动与真实SpriteBatch资源尚待宿主替代。

## 正式室内家具/厨房宿主契约

```js
applyIndoorPotHostCommand(ledgerOrNull, farmInventory, command, {
  room, expectedRevision, calendar,
  actorPosition:{x:floorTileX,y:floorTileY}, rng, adapters
});
// {ledger,inventory,consumed,produced,effects,handled,reason}
```

ledger = {schemaVersion:1,homeId,revision,lastDay,pots:{[realFurnitureId]:pot}}，与房间数据分开传入，**不能分开写盘**。room必须通过现有interior-layout校验，家具必须真实是该房间已摆放的`planter`。不修改现有room家具字段、不伪造新的花盆家具、不免费给配方。原装饰planter只有在玩家register后才成为种植容器，既有桌面flower_vase和室外花箱不算IndoorPot。

宿主命令：register/plant/water/harvest/inspect/tool带furnitureId，plant另带seedItemId；advanceDay作用全部登记盆。登记需走近真实家具，普通操作在房间格坐标曼哈顿距离<=2；身份/伴侣权限、可达性、占用以及动画中断仍需主端实际检查。家具移动后状态重定位，带作物/灌木/肥料/待取产物的盆不可被偷偷回收删除；`occupiedIndoorPotFurnitureIds`供主端在真正回收前校验。

host直接接现有carrotSeed/strawberrySeed/pumpkinSeed和currentCropData；扣真实种子，按已有数量和季节丰收计算，**沿用当前项目普通背包quality=0政策**，非宣称原品质背包已完整接入。高级品质/肥料/茶苗不由该桥伪造或丢失。核心可生成带品质产物；桥拒绝不支持品质库存而非无声降级。土盆新日按world-date显式catch-up，不按系统时钟；读取无写，inspect返回原ledger/revision和库存不变；超过4096游戏日差明确要求分批处理，防UI卡死。

重要集成边界：现有farmInventory在农场快照，房间/材料在building快照。主端必须选择真正统一权威事务或明确的共享快照方案；**不能先存building的盆再扣farm种子**。厨房也应从同一真实库存取花盆产物，并沿用已有清洗/切配/烹煮流程，不创建“盆里有菜但厨房不能用”的第二套免费库存。该桥仅提供可执行事务计划，尚未修改building-store/main或部署多人权威。

## 源成员覆盖及仍待接入

| 源成员 | 本批对应 | 状态 |
|---|---|---|
| 70 initNetFields | JSON状态与Bush重绑定/注入依赖 | 数据编排已实现；Netcode、事件冲突和权威联网未接。 |
| 84/88 两构造 | createIndoorPot的uninitialized/正常创建与室外雨设湿 | 可执行；不恢复原Object实例/序列化器。 |
| 99 DayUpdate | dayUpdate完整顺序，复用crop/soil，Bush/肥料/基类注入 | 普通作物可运行；依赖分支未提供时明确拒绝。 |
| 117 Water | water及水工具 | 可执行设湿；无重复奖励。 |
| 125 IsPlantableItem | indoorPotIsPlantableItem | 可执行分类，目录/混合种子解析依赖宿主。 |
| 152 performObjectDropInAction | dropIn/probe/805拒绝/普通种子/施肥/茶苗 | 普通种子接真实库存计划；施肥与Bush需实际适配器。 |
| 192 performToolAction | tool土→Bush→基类，保留false可变状态 | 水/镰规则可执行；完整斧/锄/镐/基类拾取仍需对应依赖。 |
| 214 checkForAction | probe/held优先/容量/土收获/摇摆/Bush use | 普通采收可执行；Bush/真实动画/通用背包完整品质待接。 |
| 261 actionOnPlayerEntry | playerEntry意图 | 编排已实现，Phaser宿主消费意图未接。 |
| 267 updateWhenCurrentLocation | tick/dirty清除与加载意图 | 编排可执行；运动依赖缺失明确拒绝。 |
| 282 draw | indoorPotRenderPlan | 层级/干湿/偏移/颜色意图可执行；真实资产/透视/效果待接。 |
| TypeDefinitionId、Location、TileLocation三属性 | RenderPlan返回BC、relocate同步pot/土上下文/Bush | 数据层对应；未复制引擎类型对象。 |

因此“全部源成员都有明确代码入口/缺口”不等于全部依赖、素材和正式场景都完成；总台账应仍为部分实现/待正式接入，不得升完整。

## 必要的一条守恒证明

仅运行一条合成手动Node脚本，使用真实 `createInteriorLayout` 造合成住宅及一个已摆放planter：register→真实库存1粒carrotSeed→plant扣到0→3次water/advanceDay→harvest获得3个胡萝卜、crop清空→重复harvest不增加任何物品。输出 `PASS one synthetic register→consume seed→water/day→harvest exactly once conservation flow`。未运行长测试矩阵、未使用私人健康数据、未写任何存档。这里只证明已列普通链条，不冒称茶苗/施肥/网络/手机像素已验收。

## 正式接线（本批滚动交付）

已接农场schema6和supportsIndoorPots。盆栽ledger与种子/产物共用farm inventory，同次保存，过日同次推进全部已登记住宅中的作物；房间布局从建筑原始存储核对，写前再次检查。种着植物的花盆回收被拒绝，移动/旋转保留绑定并在后续同步位置。正式室内点击花盆会自动靠近并显示上下文操作，作物层复用既有2D纹理，不增加常驻按钮。

只做一条必要真实操作检查：独立Chromium合成房间进门、点击花盆、整理盆土、种胡萝卜和浇水全部通过。种子2→1、schema6、湿土及苗覆盖已保存，健康哨兵不变，页面无异常；日志 `/tmp/couplefit-indoor-pot-live.log`，截图 `/tmp/couplefit-indoor-pot-live.png`。角色当前站位可能遮住盆主体，未标为最终美术验收。茶苗/高级肥料/品质背包依赖仍未接入，不标整文件完成。
