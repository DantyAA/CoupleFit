# 床与随机盆栽家具批次 01

完整读取本地反编译两源共638行、42个构造/方法，新增 `game/ported/objects/bed-furniture.mjs`、`randomized-plant-furniture.mjs`。复用现有Furniture状态/旋转/碰撞边界/日更/更新/移除/绘制计划，无新钱包、物品表、存储key或原图集。未接正式场景/睡觉过夜/联机锁，不能标记这些实际已完成。来源不是OSS授权。

## 来源证据

路径相对 `../StardewValleyDecompiled/Stardew Valley/StardewValley.Objects/`。

| 源文件 | 行数 | 原字节SHA-256 | 范围 |
| --- | ---: | --- | --- |
| BedFurniture.cs | 510 | `2c5549cea074577184326126171a6d6ea3e3ec0488520c2fa65be6917cd64c3d` | 全文，29构造/方法与所有字段/属性/枚举 |
| RandomizedPlantFurniture.cs | 128 | `70fa8a47365c827e56c214da22aba77bf256ecb5f537409f8cab1fc10ba82b03` | 全文，13构造/方法与3字段 |

继承层复用已交付Furniture模块。本批额外**部分**核查 Furniture.cs:177–198（默认/旋转构造）、1990–2025（碰撞/GetOneNew/GetOneCopyFrom），全文件2025行SHA `a67d31219065554eabab7c296a41d43e5668b760d677868e0042902ec79cacf9`，不重复算一份完整转换。基础Object/Item复制链仍由真实provider负责，不能简单JSON复制便声称源getOne全部完成。

## 状态和统一坐标

沿现Furniture flat shape：itemId/type/tile/bounds/defaultBounds/sourceRect/currentRotation/rotations/drawPosition等。床增加 `subclass:'BedFurniture'`、`bedType:-1`、`bedTileOffset:0`、`alreadyAttemptingRemoval:false`；盆栽增加 `subclass:'RandomizedPlantFurniture'` 与 topIndex/middleIndex/bottomIndex。

源为64×64 canonical像素格。室内实际64×48投影要由正式host转换，不能把屏幕Y直接当source Y。World/Farmer引用为调用方提供可序列化快照；所有返回state/actor/plan都不写输入。源bedType延迟getter由 `resolveBedType` 显式返回 `{state,bedType}`，host应缓存其返回state，避免对未解析Any每次查询都重读目录；纯布尔查询不隐式写原状态。

## Bed全字段/属性

| 源行 | 成员 | 对应/默认 |
| --- | --- | --- |
| 14–20 | BedType | Any=-1/Single0/Double1/Child2 |
| 22/24/26 | 三个静态床ID | BED_SOURCE_IDS:2048/2052/2076，仅来源标识，不创建这些原版目录 |
| 29 | bedTileOffset | int0，本地上下文睡眠格偏移 |
| 32 | _alreadyAttempingRemoval | boolfalse，适配拼写正常化为alreadyAttemptingRemoval |
| 35 | ignoreContextualBedSpotOffset | static false；改为调用范围选项，见IsBedHere，不持久全局可变旗标 |
| 38 | _bedType | NetEnum初始Any，state.bedType；解析缓存 |
| 41 | mutex | NetMutex交宿主真实锁provider/intents，不以假布尔锁替代联机 |
| 44–79 | bedType getter/setter | resolveBedType / setBedType。Any时getFurnitureData返回旧格式字段数组，data[1]空格tokens[1]精确double→Double、child→Child，其余Single；null数据Single。非Any不查data |

## Bed全方法映射

| 源行 | 签名 | 可执行对应与行为 |
| --- | --- | --- |
| 81 | BedFurniture() | createBedFurniture(null,{createDefaultFurniture})；不编造缺目录的默认尺寸 |
| 85 | BedFurniture(itemId,tile,initialRotations) | createBedFurniture(options含initialRotations)，复用furnitureRotate循环，isOn=false |
| 90 | BedFurniture(itemId,tile) | createBedFurniture(真实catalog投影options)，type15 |
| 96 | initNetFields | getBedNetFields：baseFurniture+_bedType/mutex.NetFields，isNetworked:false |
| 102 | IsBeingSleptIn | bedIsBeingSleptIn：Location=null先false；否则真实isMutexLocked或任一location.farmers边框交床边框 |
| 124 | DayUpdate | bedDayUpdate：复用furnitureDayUpdate，再releaseBedMutex intent |
| 130 | ReserveForNPC | reserveBedForNpc：requestBedMutex，无假回成功 |
| 135 | AttemptRemoval(Action) | beginBedRemoval + completeBedRemoval，见锁段 |
| 157 | GetBedAtTile | getBedAtTile：null地点→null；有序扫描furniture与64tile交叠且subclass床 |
| 173 | ApplyWakeUpPosition | applyBedWakeUpPosition，断线恢复/上次睡点/住房回退，见下节 |
| 204 | ShiftPositionForBed | shiftPositionForBed，单/双床侧边位置、配偶位与朝向，最后Y+32并cancelInterpolation |
| 257 | CanModifyBed | bedCanModify：who/当前地点null拒；FarmHouse只owner或owner的玩家配偶可改 |
| 275 | GetAdditionalFurniturePlacementStatus | bedAdditionalPlacementStatus：Double左侧(-1)必空；其它床左或右(getTilesWide)有一空；检查y+1、x/y像素整数除64；失败-1，否则真实baseAdditionalPlacementStatus |
| 297 | placementAction | placeBedFurniture：先清重入标记/setLocation intent，再CanModify；Child需house upgrade≥2、Double≥1；通过才basePlacementAction |
| 314 | performRemoveAction | removeBedAction：清标志，再复用furnitureRemoveAction |
| 320 | hoverAction | bedHoverAction：本玩家边框交床则不执行baseHoverAction |
| 328 | canBeRemoved | bedCanBeRemoved：地点/权限/实际sleep检查；拒绝时仅本玩家不在床范围才红字 |
| 354 | GetOneNew | getOneNewBed：getFurnitureOptions真实目录，重新构造无initialRotations |
| 360 | GetOneCopyFrom | copyBedFrom：真实copyBaseFurnitureFrom；source为床再解析复制bedType |
| 369 | GetBedSpot | getBedSpot：trunc(tile.x)+1,trunc(tile.y)+1；不使用bedTileOffset |
| 375 | actionOnPlayerEntryOrPlacement | bedPlayerEntryOrPlacement：真实base，再UpdateBedTile(false) |
| 381 | UpdateBedTile | updateBedTile：Double强制offset1；其它在!checkBounds或玩家不交床时按player.x>床中心→0，否则1 |
| 401 | updateWhenCurrentLocation | tickBedFurniture：Location非null先mutex.Update(onlineFarmers)intent/UpdateBedTile(true)，再furnitureTick |
| 411 | draw | bedDrawPlan：不可见无图；locationfurniture模式两层同纹理相邻sourceRect，后层Top+1/10000，前层Bottom−1/10000，两个摇动独立抽样；非此模式委托base plan |
| 431 | AllowPlacementOnThisTile | bedAllowsPlacementOnTile：Child且y=tile.y+1就true（源没有再限制x），其余basefalse |
| 440 | IntersectsForCollision | bedIntersectsForCollision：头64px和从y+128起的脚部碰撞，中间64px可进入 |
| 459 | GetAdditionalTilePropertyRadius | bedAdditionalTilePropertyRadius=1 |
| 464 | IsBedHere | isBedHere：真实doesTileHaveProperty(...,"Bed","Back",{ignoreContextualBedSpotOffset:true})；只非null字符串算有床 |
| 480 | DoesTileHaveProperty | bedTileProperty：Double左邻/行+1 NoFurniture=T；床宽内行+1 Back层Bed=T；非Child上下文spot TouchAction=Sleep；其它handledfalse |

### 锁与移除契约

`beginBedRemoval(state)` 首次将标志设true并给requestBedMutex；重入时直接将其设false并不再请求，保留源实际行为。真实宿主异步锁结果后调用 `completeBedRemoval(state,{acquired,hasRemovalAction})`：无论成功失败都清标志；成功且callback非null才依次invokeBedRemovalAction、releaseBedMutex；成功但callback为null**源不释放锁**，本批保留并说明，不悄悄“修复”。这些intents必须按顺序真实执行，不能把requested当锁已拿到。

### 醒来与配偶站位

applyBedWakeUpPosition需masterDaysPlayed/newDaySyncHasInstance/localPlayerId及角色完整source字段。先查上次睡地点是否可达；若disconnectDay等于masterDaysPlayed且不在newDaySync：恢复disconnectLocation/Position，不执行床侧移。否则上次地点存在且Bed属性/临时床/IslandFarmHouse/AllowWakeUpWithoutBed任一成立：恢复lastSleepPoint×64并Shift。否则requireFarmHouse(homeLocation)，getPlayerBedSpot×64再Shift；上次地点失效时输出源verbose说明。仅本玩家另发setCurrentGameLocation。

Shift先按角色当前64格找床。有床则移到GetBedSpot×64：单/Child床查询左侧tile−1,y+1，不能放物则朝3，不移动X；可放则X−64朝1。Double在有owner的FarmHouse里，若自己为owner的玩家配偶，或非owner且owner未婚/无室友，则X+64朝3；其余X−64朝1。无论是否找到床，最后都Y+32并输出cancelFarmerInterpolation。

若单床地点map=null：输出reloadMap intent，同时必须 `getReloadedLocation` 提供已加载地图的纯查询快照，用它查侧边通行，不在模块内真实reload或以undefined冒充可通行。世界/地图/NPC婚姻/玩家归属/断线信息均需真实provider。

## RandomizedPlant全字段/方法

| 源行 | 成员 | 可执行对应与行为 |
| --- | --- | --- |
| 10/12/14 | topIndex/middleIndex/bottomIndex | NetInt默认0，纯同名字段 |
| 16 | initNetFields | getRandomPlantNetFields：baseFurniture与3字段描述，不伪造网络传输 |
| 23 | GetOneNew | getOneNewRandomPlant：真实getFurnitureOptions再走无seed构造，仍消耗全局seed，随后复制才覆盖index |
| 29 | GetOneCopyFrom | copyRandomPlantFrom：真实base复制，source为随机盆栽再复制3 index |
| 40 | RandomizedPlantFurniture(which,tile) | createRandomizedPlantFurniture无randomSeed→nextGlobalSeed→有seed构造 |
| 45 | RandomizedPlantFurniture(which,tile,random_seed) | 显式Int32 seed→createRandom(seed)真实源兼容RNG→nextInt(0,24)、(0,24)、(0,16)，不以Math.random改种子 |
| 54 | RandomizedPlantFurniture() | createRandomizedPlantFurniture(null)需真实defaultFurniture，三index0且不抽样 |
| 58 | getScaleSize | randomizedPlantScale=1.5 |
| 63 | drawInMenu | randomizedPlantMenuPlan：location+32/32，origin8/0，scale1.5×scaleSize；按真实StackDrawType条件/stack!=intmax绘tinyDigits，实际digit宽度provider |
| 73 | IsHeldOverHead | randomizedPlantHeldOverHead=true |
| 78 | drawWhenHeld | randomizedPlantHeldPlan：origin0/scale4/**alpha4**，depth=(StandingPixel.Y+3)/10000，保留源传参 |
| 83 | draw | randomizedPlantWorldPlan：不可见无图；locationfurniture时用drawPosition截断，否则x/y×64；摇动x/y各一次[-1,2)，相机provider，depth=(bounds.Bottom−8)/10000 |
| 106 | drawAtNonTileSpot | randomizedPlantNonTilePlan：源忽略调用alpha，固定1/scale4，location不转换 |
| 111 | DrawFurniture | drawRandomizedPlantFurniture：三段真实sourceRect/offset/深度，见下表 |

| 段 | sourceRect x/y | 绘制偏移（乘scale） | 深度 |
| --- | --- | --- | --- |
| bottom | (index%8×16,96+trunc(index/8)×16)，16×16 | 0,0 | baseSortY |
| middle | (index%8×16,48+trunc(index/8)×16)，16×16 | −1,−8 | baseSortY+1e−5 |
| top | (index%8×16,trunc(index/8)×16)，16×16 | −1,−24 | baseSortY+1e−5 |

三段共用texture/origin/scale/flipped/alpha。`getFurnitureTexture(itemId)`须映射项目合法三段图集，未提供时明确拒绝，无原图集回退。与床分层一样，只给绘制计划，不宣称已有合格美术或动画。

## 关键provider与剩余

基础constructor输入必须由现家具catalog给真实尺寸/旋转/素材；不造原版床/盆栽目录。未在基础Furniture核心交付的继承流程以实际base provider续行：copyBaseFurnitureFrom、basePlacementAction、baseAdditionalPlacementStatus、baseHoverAction、basePlayerEntryOrPlacement；缺provider抛明确错误，不返回true假完成。World依赖包括getFurnitureData、isMutexLocked/getFarmerBounds、getSpouse/isMarriedOrRoommates、canItemBePlacedHere、地图属性与可达性查询、地点/住房查找、getPlayerBedSpot、getOnlineFarmers。纹理/相机/抖动与RNG均注入，不能把代码返回plan算正式渲染完成。

CanModify按当前actor.currentLocation而非传入放置location检查，遵循source；host不可用显示面板地点替代真实角色地点。IsBedHere把源static临时旗标改为调用范围参数，避免异步宿主全局旗标泄漏；正常行为相同，未模拟源异常导致旗标遗留。bedTileProperty handled=false时value=null仅为结果占位，宿主不能写回覆盖原ref值。

正式64×48室内投影、材料/装修权限、资产bank、真实过夜推进、锁在断线时的维护、源Net/XML、既有房屋与床可移动后的门/导航更新仍由主端接线。没有新增私人健康/减脂数据读写，也没有将游戏睡觉冒充现实睡眠记录。

## 唯一必要证明

一次Node纯检查通过：`PASS bed sleep geometry/mutex/wake + seeded plant composition; no world writes`。验证Double左侧NoFurniture/Sleep属性、床头脚碰撞与中段通行、移除锁请求重入/空callback不release、玩家配偶起床X+64/Y+32/朝3且原actor不变、放置侧边阻塞/睡中拒移；显式seed9依次24/24/16抽样、三段sourceRect和Y偏移、nonTile固定alpha1以及JSON往返。未接真实睡眠/网络锁或运行矩阵。

## 当前正式室内最小接线建议（只读调查，未改共享文件）

- `interior-layout.mjs:16` 的bed确为2×3；`:25–38` geometry当前把整片家具当solid；`:47–50` actor验证也拒绝在整床格内站立；`:126–127` 命令完成再检查全solid。`interior-scene.mjs:25–30` 则是64×48格、ORIGIN96/210，所有bed目前不属于interactive，`:169–174`整家具footprint collider/nav、`:200`点床拒走，`:72`重新读取也拒角色在床内。不能只在scene去掉中段collider就算接了source，会被布局actor校验/导航/重载判为非法。
- 最小可立即真实消费的是**放置可达性和移除保护**：在现build store锁内拿fresh room/真实actor时，将item投影type15、tile={x,y}、bounds={x*64,y*64,width128,height192}，明确这是项目2×3床；不伪称原双人床。首批可沿项目“共同使用床”映射Single语义（需主端明确决定）并调用bedAdditionalPlacementStatus检查左/右侧可进入、bedCanBeRemoved拒真实actor覆盖/实际睡锁占用；只允许现home成员权限，不凭空复制NPC婚姻。当前building-store.mjs:337的applyInteriorLayout锁内入口最适合前置守卫，复用已带的interiorActors，不建第二存档。
- 真正“走进床中段”下一片需统一拆出床头/脚两条障碍，同一helper同时给layout.geometry/actor validation、scene.physics/nav、scene重载站位校验使用；2×3 source床中排开放。屏幕canonical变换为x=sceneX−96、y=(sceneY−210)/48×64。只有这些共享后，才能将bedTileProperty的TouchAction=Sleep接成走入触发与现统一过夜事务，避免加常驻按钮。
- 现家具rotation允许0/90/180/270，但source Bed规则固定y+1/head-foot沿Y，不能直接拿未变换规则处理90/270的3×2床。先限定首批source消费在orientation0，或先做显式旋转坐标adapter；现旧朝向保留原行为，不能无声改存档。
- 现场景床仅`FRAMES.bed=[3,0]`单贴图（scene:26、:101），未发现源draw所需“同图集右侧front layer”资源。不要把下个atlas格当床前层；缺图仍用旧渲染，功能接入不宣称睡姿/被子遮挡完成。也没有可据此确认的bed-sleep人物动作，本批不合成躺姿或把站立图平移冒充睡眠动画。
