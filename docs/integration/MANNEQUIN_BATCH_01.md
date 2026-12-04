# Mannequin 可执行转译：批次 01

完整读取 `Stardew Valley/StardewValley.Objects/Mannequin.cs`：567 行、16330 bytes，SHA-256 `4901a602364f1eb3ba4384ad8015a09aae62acfeff33b28fb0f945da8084f0e5`。覆盖2构造器、20方法与1个嵌套CreateInstance、12字段、1属性。来源为本地反编译项目，不称开源。只新增 `game/ported/objects/mannequin.mjs` 和本文，无共享文件/台账/提交。

辅助读取：

- 完整 `StardewValley.GameData/StardewValley.GameData/MannequinData.cs`，27行/526bytes，SHA `640b3d81fb0a0ebadb7cf442f7a0a43d4db5f885e9b57690bc4696ac09bb0a8e`。同模块`normalizeMannequinData`实现全部9字段，未生成原款式目录。
- 仅 `Stardew Valley/StardewValley/Farmer.cs` 的6968–7024 Equip重载及周边，非全文；全文件9286行/261856bytes，SHA `675f50863e1488fc0edb3eb2e23db0d17422eecde5db78c023a0b750b899630c`。确认旧物/新物detach、onUnequip/onEquip、HasBeenInInventory、装备buff dirty职责，未伪装完整Farmer已适配。

没有复制原人物图集、款式表、皮肤纹理、壁纸资源或台词。

## 全成员映射

| 源行 / 成员 | 可执行对应 |
| --- | --- |
| 18–40 十二字段 | `_description/_data/displayNameOverride` null；hat/shirt/pants/boots null；facing0；swappedWithFarmerTonight false；renderCache null；eyeTimer0；changeMutex为真实宿主锁依赖，不造假NetMutex对象 |
| 42 TypeDefinitionId | `mannequinTypeDefinitionId()` / instance `(M)` |
| 45–62 两构造器 | `createMannequin(null,p)` / id：真实defaultObject；id设置/内部名/实际ParsedItemData spriteIndex，bigCraftable/canBeSetDown/indoor/outdoor true、interactive、facing2 |
| 64–76 initNetFields | `getMannequinNetFields`描述changeMutex、四槽、facing、nightflag及四槽可见变更事件；isNetworked:false |
| 78–81 OnMannequinUpdated | `onMannequinUpdated`清renderCache，所有实际slot写也清缓存 |
| 83–90 GetMannequinData | `getMannequinData→{state,data}`，cache null才真实查询，未找到仍null下次重试；需要真实data的分支明确拒绝缺依赖 |
| 92–100 loadDisplayName | `mannequinDisplayName`：null override才返回真实registry DisplayName，空字符串override保留 |
| 102–110 getDescription | `mannequinDescription`：null缓存时真实Description→TokenParser→smallFont/descriptionWidth排版，结果缓存 |
| 112–115 isPlaceable | `mannequinIsPlaceable()` true |
| 118–125 ForEachItem | `forEachMannequinItem`：base→hat→shirt→pants→boots，实际helper provider保留shortcircuit/replacement/removal，不自造递归遍历规则 |
| 127–134 placementAction | `planMannequinPlacement`：真实GetOne链、像素除64向零取整tile、location.Add与woodyStep意图。项目加所有权守卫，见下 |
| 136–150 emitGhost | `emitMannequinGhost`：实际data.Texture、源两sprite起点概率、source tile64位置、motion/acceleration/4帧99循环80ms/scale4/depth1、cursed声意图，均为真实VM依赖 |
| 152–182 minutesElapsed | `mannequinMinutesElapsed`先抽.001再查Cursed；夜晚time>trulyDark且.1发ghost；否则.66内再.5朝地点每个Farmer转向（最后一个胜出）或eye2500；否则声+shake500..3999；最后baseMinutesElapsed意图，结果宿主提供 |
| 184–191 actionOnPlayerEntry | `mannequinPlayerEntry`先.001再Cursed，shake500..999，之后base动作 |
| 193–344 DayUpdate | `mannequinDayUpdateAfterBase`完整转换所有分支，见下；明确宿主先调用真实base.DayUpdate，再调用本continuation |
| 346–354 updateWhenCurrentLocation | `updateMannequin`有序baseupdate、真实changeMutex.Update意图；eyeTimer>0减elapsed整数，可越到负值，不错误clamp0 |
| 356–396 performToolAction | `planMannequinToolAction`：null无操作；非Melee且heavy才处理；有装备按hat/shirt/pants/boots首项经过真实specialItemGrabReplacement后drop、清槽、hammer/shake100；空架remove/drop真实新Mannequin；源始终返回false，额外removed标实际事务意图 |
| 398–431 checkForAction | `checkMannequinForAction`先判持有Hat/Clothing/Boots直接false；probe true；空架旋转、清缓存、shwip；非空架请求真实锁/complete callback+coin；之后Cursed .001发ghost，不把异步交换冒充同步完成 |
| 同方法锁内lambda | `completeMannequinEquipmentSwap`：fresh实际四槽与实际双revision校验，锁内四槽原子对换；返回真实装备hooks与release意图，不伪造网络锁 |
| 434–474 performObjectDropInAction | `planMannequinDropIn`：Hat/Clothing/Boots分类（shirt type0，其余clothing pants）；probe不写；实际旧装备drop、新装count1；源true/dirtyHit；以单计划同时返回held消耗1，避免源外层caller漏扣造成复制 |
| 476–516 draw | `mannequinDrawPlan→{state,plans}`：base→眼睛动画偏移与27帧/width2或5→缓存Farmer位置/性别高度/摇动→真实FarmerRenderer→frame.armOffset>0时源armrect偏移与Arms/ArmsUp层，详见provider |
| 519–522 GetOneNew | `getOneMannequinNew`真实new(id)；`getOneMannequin`复用公共sourceItemGetOne与明确baseObjectGetOneCopyFrom |
| 524–531 DropItem | `mannequinDropItem` null为空，否则实际物品debris+tile中心(×64)，作为所有权转移意图，不建立新背包 |
| 533–566 GetFarmerForRendering + CreateInstance | `getMannequinFarmerForRendering`lazycache；真实gender/facing、透明头发、skin recolor−12345、四装备、shirt/pants存在则样式−1、boots实际色、data.FarmerTexture、PauseForSingleAnimation/currentEyes0描述传真实FarmerRenderer provider |

## DayUpdate 全分支

只有master调用诅咒分支，真实data.Cursed且地点FarmHouse/IslandFarmHouse/Shed：

1. .05：真实`planSpawnObjectAround`当前位置，搬移时移除旧tile。
2. 否则若nightflag true，只清nightflag，本源没有凭空设置此flag或交换玩家夜间服装；其设置属于其他世界流程。
3. 否则.005：地点无Farmer直接返回；只取第一个Farmer，用mostRecentBed像素/64向零取整；真实spawn成功后朝Farmer、清cache、eye2000，随后返回。
4. 否则.001：真实floorID及从当前y向上找到首非nullwallpaperID；输出MoreFloors:6/MoreWalls:21装饰请求，shake10000。纹理缺失必须由真实catalog拒绝，未复制壁纸。
5. 否则.02：实际第一地图layer尺寸与open/placeable/notWall/notOccupied查询；.33分支最多30次随机x，扫描y1..height−1找到首空位并朝2；另一分支先随机x扫描方向，再最多30次随机y、逐x扫描，朝1或3；未找到无位移。不能把方块没有图片当成空位。

不进入上述诅咒地点分支时，master且真实SeedShop且tile.x>33/y>14：CursedMannequinMale/Female切非诅咒ID，真实ResetParentSheetIndex等价registry spriteIndex，清render/data缓存；其他id同样reset/cache。位置/移除/添加必须主端在同一世界锁/CAS执行，纯plan不会占据地图。

## 装备原子性 / 元数据 / 明确差异

实例复用现有Item、Hat stack规则、Clothing.CLOTHES_TYPE与Boots类型/stack规则；四装备槽强制真实Item count1、类型匹配，拒绝inventoryForbidden/diagnosticOnly/readOnlyProjection/projectToolProjection/projectScytheProjection。没有额外装备库存、钱包或持久账本。

`completeMannequinEquipmentSwap(state,playerEquipment,authority)`：authority必须 `lockHeld:true`，且expected/actualMannequinRevision及expected/actualPlayerRevision都是非负safe integer、各自相等。主端必须从同一锁内fresh snapshot提供这些值，不能传默认相等伪造权限。四槽完整验证后才复制交换，失败不改输入；所有颜色/品质/modData/风味等未知JSON metadata保持。进入玩家的装备仅按source Equip增加hasBeenInInventory=true；旧玩家装进入架不被重新创建。`farmerEquipHooks`的old/new只是事件视图，主端需要沿源detach、onUnequip/onEquip、boots色/装备buff dirty执行真实Farmer Equip provider，不能据view再发一份物品。最后release意图不是已实现NetMutex。

`planMannequinDropIn`返回 `{state,held,handled,consumed,drops,intents}`。本项目使用无损 `getOneItemInstance` 复制一份，同时从返回held扣一；保留所有metadata，区别于source subtype getOne可能仅复制已知字段。只有主端将state+held+debris一起提交才发生转移；probe原物保留且consumed0。returnFalseIfItemConsumed参数与源一样不改变true结果。此为显式项目适配，防止把source外层caller扣料忘掉。

`drops`是intents内addItemDebris的结果视图，不能对两者各入库一次。工具replacement provider必须真实source/project规则；没有provider明确拒绝。旧物drop与slot清空、移除架与架drop都须同事务完成，debris容纳失败不能先清槽。

源placement调用getOne但没有复制四装备的override。正常source工具回收先移除所有装备才会产生可持有架；项目额外拒绝携带装备架直接placement（MANNEQUIN_EQUIPPED_PLACEMENT_REQUIRES_OWNERSHIP_TRANSFER），避免异常持有架装备静默丢失。未隐性宣称复制完整装备。正常空架placement仍由主端扣除原持有架一次；返回placed仅事务待转移对象，不是免费奖励。

## 数据 / 渲染 / 世界 provider

`normalizeMannequinData`全部9字段：ID/DisplayName/Description/Texture/FarmerTexture默认null，SheetIndex0，DisplaysClothingAsMale true，Cursed false，CustomFields默认{}。没有原款式条目；真实传入data与texture均不可用时拒绝相应分支。

构造/复制：`createDefaultObject`、`getDataOrErrorItem`实际ParsedItemData、`baseObjectGetOneCopyFrom`。文本：真实`parseTokenText/parseText/getDescriptionWidth`。迭代：真实`baseForEachItem/applyToItemField`。随机：实际`randomNextDouble/randomNext`，按源同顺序消费。世界：`getLocation/getLocationIdentity/isLocationType`、真实location.farmers/actor.tile/mostRecentBed、`getTimeOfDay/getTrulyDarkTime`、`planSpawnObjectAround`、`getFloorId/getWallpaperId`、`getMapLayerSize/isTileLocationOpen/isTilePlaceable/isTileOnWall/isTileOccupiedBy`、真实方向/相反朝向函数。没有查询器时明确拒绝，不默认“可放”。所有世界/纹理单位仍source64px，由正式场景负责转换。

FarmerRenderer：`createFarmerRenderState(spec)`必须创建真实可序列化render handle/state，`getBootsColorString`复用新Boots实际色（缺此callback时直接调用既有`sourceBootsColorString(item,p.bootsProviders)`，不以sprite index假冒颜色），`getFarmerRenderInfo`须给sourceRect/localPosition/boundingBoxHeight/armOffset/frameFlip/facingDirection/baseTexture/positionOffset/armPositionOffset，`getFarmerLayerDepth`与`multiplyFarmerScale`提供真实图层/scale。没有这些能力，不会拿矩形假装人体动作。renderCache为瞬时渲染状态，主端不应写进正式物品账本；其装备是inventoryForbidden显示投影，不能入库。装备变化清cache，实际Draw返回state缓存位置供下一帧复用。

眼睛/ghost sprite只输出asset依赖及源坐标VM，没有复制原图。draw中Farmer白色与源alpha差异、arm翻转和附加origin/位置层均保留；base draw由真实Object renderer处理。所有source world/base/NetMutex能力尚需主端接线，不能因pure plan存在就标正式家具完成。

## 一条必要生命周期证明

一次合成链：真实registry/data provider构造 → hat放入同时held消耗1且metadata保留 → 无锁拒绝、双revision错误拒绝 → 四槽原子交换且原输入不变、玩家新帽品质/color/modData保留 →替换旧帽debris守恒 → probe不消耗 →heavy工具只取首装备、原count1不复制 →空架旋转 →非诅咒day无世界副作用 →eyeTimer允许负值 →render gear只读禁入库投影。输出 `PASS Mannequin drop/probe/four-slot atomic CAS swap/metadata/debris/rotate/day/update/render projection`。语法检查通过。未跑矩阵、未创建预览或改动健康数据。
