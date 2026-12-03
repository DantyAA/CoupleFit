# HoeDirt.cs 逐方法接入审计

审计日期：2026-12-03。输入为用户提供的本地文件 `../StardewValleyDecompiled/Stardew Valley/StardewValley.TerrainFeatures/HoeDirt.cs`，共 1266 行，SHA-256 `8129291fc535ae207dff209880823b3406252211ec31f24739263ccdf2e9da1b`。只读取源码与当前目标文件；没有执行原引擎、修改运行时代码或据此宣称玩法完成。

统计口径：**47 个显式可调用成员 = 42 个方法 + 5 个构造器**（HoeDirt 自身 3 个、嵌套结构 2 个）；另有 **3 个行为属性、6 个访问器**。匿名回调归所属 `initNetFields` 审计，不单独计入方法。下面 47 行调用成员及 3 行属性完整覆盖本文件的显式成员；常量、字段不计方法。行号为声明行。

状态只表示审计时实际代码：`未接入`；`部分对应`（现有目标仅覆盖某分支，非原方法完成）；`引擎替代待验收`（目标有不同架构，不等于原行为完整）。本文件 **不能标为完整转换**；下表没有一行获得全分支与正式场景完整验收。

## 对照文件与边界

- `game/farm-terrain.mjs`：独立 schema 1，仅 `tiles`、revision；`till/tillMany/reclaim` 不保存水态、肥料、稻田或作物，也不自己判断地图合法性。
- `game/legacy-soil.mjs`：保留旧地块，收回前检查占用；与作物、土地是不同 localStorage 记录，不是跨记录原子事务。
- `game/farm-geometry.mjs:19` 的 `canTill`：CoupleFit 自己的 48px 网格、道路/树/房屋/池塘/边界约束，不是原版种子位置规则。
- `game/terrain-soil-edges.mjs:23` 的 `soilEdgeTopology` 与 `game/main.js` 的 `drawPlots`：已有四向连接和圆角土块，独立渲染算法；没有湿土邻接遮罩与稻田水面分组。
- `game/farm-calendar-store.mjs`：schema5已统一土地、水态、作物和库存事务；schema4有lifecycle，主场景现在启用统一土壤。地图几何和可达性仍由调用者检查。此处看到支持生命周期后的最新代码，不把旧字段 `watered` 当源水态枚举。
- `game/ported/farming/crop-lifecycle.mjs`：普通阶段/再生/死亡/季节纯规则；`crop-data.mjs` 有元数据与种植规则解析器；`current-crop-adapter.mjs` 把当前目录适配为四季皆可种，不代表原作物季节资料齐全。
- `game/crop-presentation.mjs`：`wateredToday` 变色及成熟提示，非原 SpriteBatch、原纹理或摇摆实现。`crop-harvest.mjs` 有独立品质数学规则，但肥料来源、品质背包仍未正式串联。

## 构造器与显式方法：47 项

| 源行号与签名 | 原行为及依赖 | 当前目标位置 | 真实状态及未覆盖分支 |
|---|---|---|---|
| 28 `NeighborLoc(Vector2 a, byte b, byte c)` | 保存偏移、方向位与反向位。 | `terrain-soil-edges.mjs` 的 SIDES。 | 部分对应；目标直接偏移计算，无反向通知对象。 |
| 44 `Neighbor(HoeDirt a, byte b, byte c)` | 保存相邻土块引用、方向及反向位。 | 同上，Map/ID 查询。 | 引擎替代待验收；无土块引用缓存、双向水态传播。 |
| 223 `HoeDirt()` | 启用 tick，加载纹理，初始化静态 drawGuide，用当前位置初始化。 | `createFarmTerrainStore`、Phaser 场景初始化。 | 引擎替代待验收；没有完整土块对象生命周期、位置环境色或水态。 |
| 234 `HoeDirt(int startingState, GameLocation location = null)` | 默认构造后设置初始水态与位置；显式位置再次 initialize。 | `farm-terrain.mjs` 初始存档/till。 | 未接入；土地记录不含 state，位置不是显式环境对象。 |
| 245 `HoeDirt(int startingState, Crop crop)` | 设置初始水态和 Crop 引用。 | `farm-calendar-store.mjs` plant。 | 部分对应；土地与 crop 分存，无统一初始化水态。 |
| 252 `initNetFields()` | 注册 crop/state/fertilizer/color/paddy NetFields；水态变化刷新邻居；crop 变化重置 paddy 并设置 Dirt/location/draw；关闭插值；主机冲突时退回被拒种子到延迟 debris。 | 各 store revision；`main.js` 重新读取/写锁。 | 未接入；本机乐观 revision 不等同联网权威、冲突退种、插值或跨记录事务；匿名回调均在此项。 |
| 289 `initialize(GameLocation location)` | fallback Game1 位置；矿井困难区/80层、秋季室外非海滩、火山染色。 | Phaser 土壤渲染。 | 未接入；无这些环境分支，不能用统一美术色冒充。 |
| 324 `getShakeRotation()` | 返回当前摇摆角。 | 无对应状态。 | 未接入。 |
| 329 `getMaxShake()` | 返回衰减中的最大摇幅。 | 无对应状态。 | 未接入。 |
| 334 `getBoundingBox()` | Tile×64 的 64×64 碰撞矩形。 | `farm-geometry.mjs` 的 48px 足迹；Phaser 碰撞。 | 引擎替代待验收；尚未统一为每类作物碰撞与工具范围契约。 |
| 340 `doCollisionAction(Rectangle positionOfCollider, int speedOfCollision, Vector2 tileLocation, Character who)` | 发芽作物、可见、碰撞、速度触发摇摆；非农畜播放草声；奔跑农夫按 Book_Grass 临时减速。 | `main.js` 角色移动/土块绘制。 | 未接入；没有作物触碰摇摆、声音、书籍缓减速。 |
| 363 `shake(float shake, float rate, bool left)` | 支架种子摇幅×0.6，其他×1.5；速率×0.5、归零角度并激活 tick。 | 无。 | 未接入；现有人物工具动画并非此作物动画。 |
| 376 `needsWatering()` | 有 crop，未熟或可再生，且 CropData.NeedsWatering（缺省 true）才需要水。 | `crop-lifecycle.mjs`；`cropPresentation`；farm store 的 water。 | 当前三作物的正式上下文操作已使用 soilNeedsWatering；成熟再生株可预浇并继承到下次生长。完整目录和盆栽仍待接入。 |
| 387 `isWatered()` | 只认源 state == 1。 | schema5的soil.watered和soil-water.mjs。 | 干/湿土独立于是否有作物并正式保存，wateredToday为校验投影；不可见state2仅纯规则，未接完整土块生命周期。 |
| 392 `populateDrawGuide()` | 建立 16 个四向遮罩→纹理格索引映射。 | `soilEdgeTopology`；`main.js` soil-connected 纹理。 | 引擎替代待验收；已有四向连接，不使用原纹理格序；未含湿土/paddy 分组，不算原映射全部接入。 |
| 413 `loadSprite()` | 分别尝试加载明土/暗土/雪土，吞资源异常；paddy 缓存重置、crop 更新 draw。 | Phaser preload/`assets/2d/soil.webp`。 | 部分对应；有自有土壤素材，无环境三套资源与原回退语义。 |
| 449 `isPassable(Character c)` | 支架作物仅 JunimoHarvester 可通过；其余可通行。 | `main.js` 导航/碰撞。 | 未接入；无按 raised seed 与角色类型决定通行。 |
| 458 `readyForHarvest()` | phase 到最终、非死亡、再生倒计时<=0；forage 作物 2 不可手收。 | `cropLifecycleReady`；farm store harvest。 | 部分对应；普通阶段/再生/死亡已有纯规则，forage/编号2例外与具体采集物未接入。 |
| 471 `performUseAction(Vector2 tileLocation)` | 手收与镰收分派；特殊镰刀66覆盖；手收成功可岛屿掉落；镰收启动玩家工具状态或提示；返回 harvestable 并非简单成功。 | `main.js` action/`playCheckedCropAction`；farm harvest；`cropHarvestMethodAllowed`。 | 部分对应；正式仅普通收获，手/镰策略纯函数尚未连工具；岛屿掉落、原返回契约及特镰未接入。 |
| 519 `plant(string itemId, Farmer who, bool isFertilizer)` | 施肥检查与合格ID保存/速度；播种解析种子，要求有效季节表；花盆/室内/地点数据规则、地图种植规则、季节检查；造 Crop、声效、播种统计、速度/paddy 自动水态及邻居。 | farm store plant/plantPlots；`currentCropData`；`resolvePlantableRules`；`main.js` preflight。 | 部分对应；库存扣种/占用/已开垦/合成作物季节检查已有。无肥料事务、种子解析、地点规则正式调用、室内花盆、支架脚下禁种、统计、稻田和加速。当前目录四季可种属显式差异。 |
| 601 `applySpeedIncreases(Farmer who)` | 先 reset 原阶段；肥料+临水稻田0.25+职业5的0.1，加总后 ceil(总生长期×比例)，最多3轮分摊减天；首阶段至少1、99999不减，其余可到0。 | `cropPhaseDays`/`crop-lifecycle.mjs` 潜在目标。 | 未接入；没有保存每株加速后的阶段表、职业/施肥来源，不能直接改目录总 waters 代替。详见下文算法边界。 |
| 648 `destroyCrop(bool showAnimation)` | 按幼苗/成熟/死亡广播不同粒子与声音；清 crop、paddy 缓存并刷新邻居。 | farm store `clearCrop`；main 清除动作。 | 部分对应；删除可用；土块保留另行处理。无联网粒子、年龄/死亡效果或水态邻接刷新。 |
| 672 `performToolAction(Tool t, int damage, Vector2 tileLocation)` | 锄头由 crop.hitWithHoe 决定；空地镐头移除；水壶除特殊forage2设湿；镰刀按采收/66/干草附魔/岛屿掉落/死苗/采集物品质处理；重击毁苗；最后摇摆；无工具伤害50杀死，其他毁掉。 | main action；terrain reclaim；farm water/harvest/clearCrop。 | 部分对应；普通浇水、收获、清除/空土恢复有独立入口。工具类型/附魔/灾害伤害/采集物品质/麦草资源/死株镰清/摇摆未接入；不能将 clearCrop 算全工具处理。 |
| 754 `canPlantThisSeedHere(string itemId, bool isFertilizer = false)` | 肥料委托；空土时解析种子并检季节；室内/忽略季节例外；支架不得与玩家矩形重叠；309/310/311季节例外；节流错误提示。 | main `preflightCropAction`；farm plant；`resolvePlantableRules`。 | 部分对应；当前只覆盖已有目录、空地/库存与几何检查。源此方法与 plant 的季节/室内检查范围并不相同；例外、支架、提示节流未接。 |
| 795 `performPlayerEntryAction()` | 基类入场后重算 crop 绘制。 | Phaser场景恢复/`drawPlots`。 | 引擎替代待验收；有重绘，无源 crop draw math 与完整生命周期。 |
| 801 `tickUpdate(GameTime time)` | 执行并清空网络冲突排队动作；角度左右振荡、逐tick衰减，再归零停 tick；invisible state 且无crop时返回待移除。 | Phaser update。 | 未接入；无这一土块 tick 状态；当前环境动画不是此方法。 |
| 846 `hasPaddyCrop()` | crop 存在且 `crop.isPaddyCrop()`。 | CropData.IsPaddyCrop 元数据。 | 部分对应；元数据可解析，未由正式作物/土地水态链调用。 |
| 857 `paddyWaterCheck(bool forceUpdate = false)` | -1/0/1缓存；只适用于paddy、排除IndoorPot；扫以土块为中心±3的 **7×7正方形** 任意水格；force强制重算。 | `farm-geometry.mjs` 池塘几何潜在适配。 | 未接入；池塘防开垦不是临水检测，也没有水格查询契约与缓存失效。 |
| 890 `dayUpdate()` | 强制重检paddy，临水dry先变wet再 crop.newDay；冬季室外非野种且不当季毁作物；非paddy按肥料概率保水，否则干；温室重置白色。 | farm store advanceDay；`advanceCropLifecycle`/`advanceCropProgress`。 | 部分对应；普通当天浇水→次日成长及新日雨水已接。paddy、保水、冬季特判删除（不同于 lifecycle.dead）、温室色未接。跨日顺序不能随意调整。 |
| 925 `seasonUpdate(bool onLoad)` | 非读档、非忽略季节，且空地/死苗/不当季时清肥料；秋非温室染色否则白；清纹理缓存，return false。 | calendar季节推进/Phaser atmosphere。 | 未接入；无肥料清理与onLoad区别，普通四季画面不是该规则。 |
| 944 `drawInMenu(SpriteBatch spriteBatch, Vector2 positionOnScreen, Vector2 tileLocation, float scale, float layerDepth)` | 按邻土遮罩绘明土及crop；右左上查询farm，下查询currentLocation，源存在查询来源不对称；不同采样/缩放/深度。 | 背包/界面缩略图潜在目标。 | 未接入；不复用原图集，查询不对称需显式决定适配而非悄悄忽略。 |
| 975 `draw(SpriteBatch spriteBatch)` | 三个绘制通道都委托同一 SpriteBatch。 | `main.js` drawPlots。 | 引擎替代待验收；Phaser重绘不同，尚未有源完整分层契约。 |
| 980 `DrawOptimized(SpriteBatch dirt_batch, SpriteBatch fert_batch, SpriteBatch crop_batch)` | invisible只隐土；按地点选暗/雪土；分别土/湿土（paddy独立图集）、肥料、crop通道；种子湿土染色及摇摆。 | drawPlots、cropPresentation、自有soil纹理。 | 部分对应；土/crop深度与今日湿色已用。无肥料、paddy湿层、invisible、暗雪土、作物摇摆、可空通道分批接口。 |
| 1015 `HasFertilizer()` | fertilizer不是null且不等于字符串"0"即真（空字符串也真）。 | 无存档字段。 | 未接入；不能直接用 truthy 重写源语义。 |
| 1026 `CanApplyFertilizer(string fertilizerId)` | 仅规则结果为 Okay 时true。 | 无。 | 未接入；需与状态枚举和库存消耗事务一起落地。 |
| 1033 `CheckApplyFertilizerRules(string fertilizerId)` | 已有肥时将双方ID qualify，再区分相同/另一种；否则发芽crop且传入精确qualified368/369禁施；其他Okay。 | 无。 | 未接入；qualified与unqualified在发芽分支行为不对称，必须记录适配策略；未知ID不在此函数拦截。 |
| 1052 `GetFertilizerSpeedBoost()` | 465→0.1、466→0.25、918→0.33；兼容qualified/unqualified，其他0。 | crop阶段纯规则潜在目标。 | 未接入；元数据无肥料库存/应用字段。 |
| 1071 `GetFertilizerWaterRetentionChance()` | 370→0.33、371→0.66、920→1；兼容两种ID，其他0。 | 跨日水态潜在目标。 | 未接入；不能用0.33近似成1/3而不声明差异。 |
| 1091 `GetFertilizerQualityBoostLevel()` | 368→1、369→2、919→3；兼容两种ID，其他0。 | `cropHarvestQuality` 的 fertilizerLevel 参数。 | 部分对应；品质数学有参数，无实际肥料→level接线与品质背包。 |
| 1110 `GetFertilizerSourceRect()` | 9类肥料映到原鼠标图集16px格，默认索引0。 | 自有肥料图标/土壤覆盖素材待制作。 | 未接入；源坐标仅审计，不当自有资源。 |
| 1154 `gatherNeighbors()` | 复用列表，N/S/E/W查询同位置terrainFeatures，只纳入HoeDirt且state!=2，保存逆向位。 | `soilEdgeTopology` 的Map/偏移。 | 部分对应；实际只按可解析土块ID，legacy独立；无invisible排除、对象引用或反向位。 |
| 1175 `updateNeighbors()` | 重建普通/湿邻位；双向通知；都wet且paddy属性一致才连湿层，异类清逆位；双边更新drawsum。 | soilEdgeTopology→drawPlots全量重绘。 | 部分对应；普通邻接实时重算；湿水/paddy双向组别完全未接，勿标原方法已完成。 |
| 1208 `OnAdded(GameLocation loc, Vector2 tilePos)` | 设位置/tile、更新邻居。 | terrain till之后sync/drawPlots。 | 部分对应；只刷新普通外观，没有Location/crop同步/水态事件。 |
| 1215 `OnRemoved()` | 无Location则return；清自身mask；通知邻土移除逆位，若本格wet清邻湿位，并重算双方。 | terrain/legacy reclaim之后sync。 | 部分对应；普通渲染重算，不含湿层与原事件。 |
| 1236 `UpdateDrawSums()` | ordinary mask与0xF；drawGuide分别计算普通和湿纹理位置。 | soilEdgeTopology.mask/soil-connected纹理。 | 部分对应；普通16遮罩有替代，湿遮罩未实现。 |
| 1246 `OnNeighborAdded(byte direction, int neighborState)` | OR普通位；邻wet则OR湿位，否则清湿位。 | 全量拓扑重算。 | 部分对应；没有neighborState输入和湿位状态。 |
| 1261 `OnNeighborRemoved(byte direction)` | 同时清普通与湿方向位。 | 全量拓扑重算。 | 部分对应；普通重算可替代，湿位未实现。 |

## 有行为属性：3 项、6 个访问器

| 源声明行与签名 | 行为与依赖 | 目标及真实缺口 |
|---|---|---|
| 178 `override GameLocation Location {get;set;}`（get180，set184） | getter返回基类；setter同步base.Location，crop存在则同步crop.currentLocation。 | 当前作物以plotId存，无每株位置对象；地图/室内环境仍需显式context，不可由全局current场景隐式替代。未完整接入。 |
| 195 `override Vector2 Tile {get;set;}`（get197，set201） | setter同步基类Tile与已有crop.tilePosition。 | 当前ID映射48px坐标；搬土/花盆/温室等场景转移同步尚未建立。部分对应。 |
| 211 `Crop crop {get;set;}`（get213，set217） | netCrop.Value转发；setter本身不做其他事，副作用由注册的可见字段变更回调触发。 | schema4 plot.lifecycle是数据，不是NetRef；缺来源/位置/冲突同步。不能把setter与回调漏掉。部分对应。 |

## 必须保留的规则细节

1. **种植预检与实际plant分离。** `canPlantThisSeedHere`不是 `plant` 全流程；其室内/特定种子/支架玩家重叠例外，与 `plant` 的花盆、地点规则和季节检查不同。需要共同的规则结果及最终事务再次确认，不能只在UI判断。
2. **肥料错误状态不等同bool。** 既有同种、既有不同、已发芽禁止及Okay需保留；初级/高级品质肥发芽限制只比较qualified输入，属于源行为边界，适配是否统一ID必须写清。HasFertilizer只排null与"0"，不是一般truthiness。
3. **加速不是总天数直接相乘。** 先重置原始阶段再叠加，ceil取整后最多3轮逐阶段扣天；首阶段不能扣至0、哨兵99999不扣，其余阶段可以0。职业/肥料/临水叠加且每次施肥重算；不能在原加速结果上继续叠扣。
4. **paddy用7×7正方形，而非半径3圆。** 花盆无临水加成；缓存-1未知/0否/1是；播种、换crop、加载资源等会失效，跨日强制重查。
5. **水态在土上，作物不一定存在。** 原state2隐形土可承载crop；空土可浇水、保水肥跨日可保持；当前 `wateredToday` 存在plot内且空土无记录，这是实际架构缺口，不能只加一个渲染颜色解决。
6. **先使用今日水态成长，再决定明天土态。** paddy先补水→crop.newDay→冬季特殊销毁→保水/变干。当前新日雨水策略属于CoupleFit环境适配，需与世界天气应用时序明确，不要双重补水/成长。
7. **邻接有两张图。** 普通土连接所有非隐形邻土；湿层只连接双方湿且同paddy状态，移除/变干/换crop需更新双边。现有四向外轮廓只覆盖第一张。

## 下一批实际接入建议

优先落实 **`needsWatering` + `isWatered` + `dayUpdate` 的统一水态基础**，并把肥料三类数值/施肥结果与阶段加速作为同一批后续依赖。原因是仅做纯肥料函数会继续留下空土无水态、肥料无法保存的断点。

实施前明确地块/作物/库存统一写入边界与旧存档迁移：读旧档不能发物或自动改写；UI完成工具动作后再按最新revision确认，施肥/扣物/阶段变化必须一次写入或有明确恢复协议。现有terrain与farm两记录不是原子事务，不能伪称联机安全。先用自有物品ID+来源映射，不把原物品编号或图集直接作为成品资源。

验收至少覆盖：空土预浇后播种、成熟不可再生无须浇/再生继续需水、无须浇水作物、肥料重复/发芽限制/不消耗失败、加速阶段0与99999/最多3轮、paddy花盆/7×7角点/缓存重查、变干与相邻湿层断连、旧档原样读取、跨日错误不写入、健康键不触碰。此审计未运行这些新验收，也未将其记为通过。

## 本批实际接线更新

统一水态已在正式schema5接线，详见 SOIL_BATCH_01.md。空土预浇、播种继承、清株/收获留土水、恢复草地去水、跨日清湿及新日雨水均实际调用。保水肥和稻田条件虽然有纯接口，正式设施、物品和环境检测仍未接入，不提高文件完成状态。
