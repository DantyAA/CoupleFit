# Crop.cs 逐方法核查与正式接入差距

核查时间：2026-12-03。对象：用户提供的本地 `StardewValleyDecompiled/Stardew Valley/StardewValley/Crop.cs`，共 1,038 行，SHA-256 `e4708f314e12ca487e1fe9787a80fbaa2d1acb333abb6bc8a417b8300658a938`。本表实际读取了整个文件，并对照目标模块及正式调用点。引用本地参考内容不表示该代码已获得开源许可；本表不作代码或素材授权结论。

统计口径：**29 个显式构造器/方法（包括三个构造器、两个 IsInSeason 重载），另有 3 个含行为的属性，共 32 个核查项**。`Dirt`、`modData`、`NetFields` 为自动属性或字段初始化，单列在依赖说明中，不伪增方法数。匿名 NetFields 事件处理器记在无参构造器下。以下“已接入”只描述明确子行为；**没有任何依据证明整个 Crop.cs 已完整接入**。

## 状态与正式调用证据

- **部分接入**：目标规则由正式网页调用，但未覆盖源方法所有分支。
- **纯规则**：有导出函数或数据字段，正式种植/收获链没有消费它，不计正式玩法完成。
- **未实现**：没有对应行为；只存在相似功能、不同作物或独立系统也不计完整迁移。
- **适配替代**：目标有明确不同的产品规则，须保留差异，不能称源语义已转换。

本轮更新：主端新增 `crop-lifecycle.mjs`，正式客户端启用 `supportsCropLifecycle:true`。首次成功的作物写操作把 schema3 升为 schema4，每株新增 `{phase,dayOfPhase,fullyGrown,dead}`；只读不升级，失败写入不落盘，未声明支持的新旧客户端拒绝读写 schema4。以下状态已对照本轮实际代码更新。

已核对的正式路径：`game/main.js` 的 `action` → `playCheckedCropAction` / `World.playFarmAction` → `commit` → `game/farm-calendar-store.mjs` 的 `plant` / `water` / `harvest` / 批量版本；`advanceDay` 在 schema4 调用 `advanceCropLifecycle`，schema3 保留 `advanceCropProgress`；`World.drawPlots` 调用 `cropPresentation`，有 lifecycle 时通过 `cropLifecycleReady` 判熟，旧状态使用 `cropGrowthStage`。目前源目录的 `cropHarvestQuality`、`cropHarvestMethodAllowed`、`customTextureName`、`resolvePlantableRules` 在正式游戏中没有调用方，仅定义不能算接入。

目标目录：`game/ported/farming/crop-data.mjs`（数据适配）、`crop-growth.mjs`（旧版简化生长）、`crop-lifecycle.mjs`（版本化阶段/枯死/再生状态）、`crop-harvest.mjs`（采收数值）、`current-crop-adapter.mjs`（把现有三种作物映射为新数据）；`game/crop-presentation.mjs`、`game/farm-calendar-store.mjs`、`game/main.js` 为正式接入层。`game/overworld-systems.mjs` 的旧 `createOverworldStore` 仍是旧兼容实现，不能当作新日期规则的正式接入证据。

## 全部方法对应表

源行号以本次散列版本为准；签名省略 `public` / `virtual` 修饰，参数类型保留以区分重载。

| # | 源行与签名 | 源行为与主要依赖 | 当前目标及状态 | 实际缺口 |
|---|---|---|---|---|
| 1 | 204 `Crop()` | 注册 17 组网络字段；阶段天数和 fullyGrown 变化时更新绘制；设置当前位置。依赖 NetFields/Netcode、Game1.currentLocation。 | `farm-calendar-store` 版本快照替代本机数据；**未实现源构造语义**。 | 已建立局部 lifecycle 模型，但无完整作物对象字段、NetFields 联机序列化、字段事件和每株当前位置；本机 revision 不能冒充网络同步。 |
| 2 | 233 `Crop(bool forageCrop, string which, int tileX, int tileY, GameLocation location)` | 创建已成熟采集作物、记录类别和位置、阶段置 5、更新绘制。 | **未实现**。 | 没有春葱/姜的独立采集作物状态、对应地图植株及锄取/手取差异。 |
| 3 | 244 `Crop(string seedId, int tileX, int tileY, GameLocation location)` | 解析混合种；读取数据、核查产物类型、追加最终阶段 99999；普通/野种分开记 ID；设置架子、确定性随机色、随机翻转、纹理和绘制。 | `plant` + `currentCropData` + `createCropLifecycle` 记录旧三字段及 schema4 lifecycle；**部分接入**。 | 只有胡萝卜/草莓/南瓜且数据一日一阶段；已具 phase/dayOfPhase/fullyGrown/dead，仍无物品注册表、野种、架子、随机色/翻转、错误作物及完整实例字段。 |
| 4 | 294 `ResolveSeedId(string itemId, GameLocation location)` | 普通种原样；混合花按季节随机；混合种按季节取低级种、473 替为472；岛屿另取四类。 | **未实现**。 | 没有混合种库存、岛屿上下文和可复现随机选择；园艺两种花并非本方法。 |
| 5 | 323 `GetData()` | 根据普通/野种选不同种子 ID，取不到返回 null。 | `currentCropData(id)` **适配替代**。 | 只接受三个有效目录 key，未知直接抛错；不区分野种、无可空数据查询。 |
| 6 | 336 `TryGetData(string seedId, out CropData data)` | null 返回 false；查 Game1.cropData。 | `currentCropData` / `normalizeCropData` **部分数据适配**。 | 没有可扩展种子注册表及 try-get 语义，数据归一化不等于目录已迁入。 |
| 7 | 348 `IsInSeason(GameLocation location)` | 位置忽略季节则 true，否则检查数据季节集合，缺失则 false。 | `cropIsInSeason` 在 schema4 播种与跨日正式调用；**部分接入**。 | 当前三作物目录仍设四季，因此正式内容无不当季案例；位置 ignoreSeasons 只有纯参数，正式没有温室/岛屿/室内例外上下文。 |
| 8 | 360 `IsInSeason(GameLocation location, string seedId)` | 重载：免季节位置优先，查询种子数据并匹配季节。 | `cropIsInSeason(currentCropData(seed), context)` 替代查询和季节检查；**部分接入**。 | schema4 播种会校验；尚无位置忽略季节、未知种返回false路径及季节限定目录的正式内容。 |
| 9 | 374 `GetHarvestMethod()` | 数据 HarvestMethod，缺数据默认 Grab。 | `HarvestMethod` 字段/枚举 + `cropHarvestMethodAllowed`；**纯规则**。 | 正式 harvest 命令不携带手/镰刀，不调用规则；三作物适配默认 Grab。 |
| 10 | 380 `RegrowsAfterHarvest()` | 数据存在且 RegrowDays>0。 | schema4 `regrowCropAfterHarvest` 在正式 store harvest 调用，旧 schema3 用 `cropRegrowth`；**部分接入**。 | 已有真实 fullyGrown/倒计时及成熟阶段保留；纯规则支持再生长于首次成熟，正式目录目前仅草莓1日；仍非完整对象/渲染副作用。 |
| 11 | 390 `IsErrorCrop()` | 采集作物非错误；其余缓存 GetData()==null。 | **未实现**。 | 目标拒绝未知作物存档并保留原字节，无错误物品绘制/缓存和数据热更失效规则。 |
| 12 | 403 `ResetPhaseDays()` | 重新读取数据、清空阶段并追加最终长阶段。 | `cropPhaseDays` 返回归一化 DaysInPhase 并追加99999；**纯规则/未接入实例重置**。 | 构造和跨日实际消费阶段数组，但无每株 phaseDays 可变快照，也无配置更新时显式 ResetPhaseDays 调用及兼容处理。 |
| 13 | 414 `getRandomLowGradeCropForThisSeason(Season season)` | 冬季随机转春夏秋，再按各季候选池取种。 | **未实现**。 | 无种池、冬季替代季节或注入随机的实际播种链。 |
| 14 | 435 `getRandomFlowerSeedForThisSeason(Season season)` | 冬季先随机季节，再取季节花种池。 | **未实现**。 | 独立花园种类固定，不等于混合花种分配。 |
| 15 | 450 `growCompletely()` | 置最后阶段、当天数0；可再生时 fullyGrown=true；重算绘制。 | `growCropCompletely` 提供末阶段/0天/再生 fullyGrown 规则；**纯规则**。 | 正式 store/main 没有促熟命令或调用者，绘制重算随场景机制而非此函数；不能标正式接入。 |
| 16 | 461 `hitWithHoe(int xTile, int yTile, GameLocation location, HoeDirt dirt)` | 只处理姜：按雨重置土壤水态，生成姜掉落、锄击音效和粒子，返回 true。 | 锄地仅创建土地；**未实现**。 | 没有姜实体、锄取产物、掉落及特效；不能把普通 till 算本方法。 |
| 17 | 475 `harvest(int xTile, int yTile, HoeDirt soil, JunimoHarvester junimoHarvester=null, bool isForcedScytheHarvest=false)` | 成熟、采集/普通、品质、随机堆叠、工具、助手、背包/掉落、幸运、经验、副产物、再生；返回值是是否移除植株，不是普通 success。 | `harvestYield`→`cropHarvestQuantity`，schema4 store→`regrowCropAfterHarvest`（schema3→`cropRegrowth`）；`cropHarvestQuality` / 工具规则只有 **纯规则**；整体 **部分接入**。 | 详见下方分支表。当前 +1当季/返种是本产品差异，不是源码转换。 |
| 18 | 739 `getRandomWildCropForSeason(Season season)` | 按四季取野生采集产物，各季候选不同，异常季节回退。 | **未实现**。 | 没有野种成熟生成采集物、季节候选池、相应物品/图标。 |
| 19 | 751 `getSourceRect(int number)` | 枯株变体；纤维秋冬行；阶段/显示阶段/种子变体/再生待熟列；裁最大列240。 | `cropPresentation` 三类贴图与大小 **适配替代**。 | 没有对应多阶段帧、枯株、野种、纤维季节帧、再生单独帧、每株变体；不应照抄原图集坐标。 |
| 20 | 777 `TryGetGiantCrops(out IReadOnlyList<KeyValuePair<string,GiantCropData>> giantCrops)` | 按产物 qualified ID 查巨型作物配置并检测非空。 | **未实现**。 | 无 GiantCropData 运行目录、候选查询或产物关联。 |
| 21 | 783 `Kill()` | dead=true，raisedSeeds=false。 | `advanceCropLifecycle` 室外失季设置 dead，schema4 保存；**部分接入**。 | 无独立 Kill 接口；raisedSeeds 不在状态内，无法执行其清除。正式当前目录全季，无枯死内容案例；死株视觉和清理交互未接。 |
| 22 | 789 `newDay(int state)` | 室外季节枯死；水态/免浇水推进；再生倒计时；零日阶段；野种变体；巨型生成；野种成熟替换物；成熟对话事件；仙子玫瑰标记；更新绘制。 | schema4 store `advanceDay`→`advanceCropLifecycle`，view→`cropLifecycleReady`；旧 schema3 保留旧规则；**部分接入**。 | 阶段/零日/再生/免浇水/季节死株的核心已接，世界副作用仍全缺，详见分支表，不能标整方法完成。 |
| 23 | 925 `isPaddyCrop()` | 数据 IsPaddyCrop 默认 false。 | 数据适配保留 IsPaddyCrop；**纯字段/未接入行为**。 | 没有水稻类、邻水条件/土壤调用；源此方法只取字段，更复杂稻作规则在其他文件。 |
| 24 | 930 `shouldDrawDarkWhenWatered()` | 稻作不变暗；其他只有非架子作物变暗。 | `cropPresentation` 不区分种类，浇水即 tint 土壤；**适配替代**。 | 稻作/架子例外未接；源方法还参与生长帧偏移和深度，不只是土壤 tint。 |
| 25 | 940 `isWildSeedCrop()` | 仅默认图集或同名覆盖图集且 row23 才是原生野种。 | **未实现**。 | 无野种类型/种子归属、默认图集辨识；新系统应明确语义标签，不能凭图行硬套。 |
| 26 | 949 `updateDrawMath(Vector2 tileLocation)` | (0,0)早退；采集/普通分别位置抖动、排序深度、基础/染色帧，保存tilePosition。 | `World.drawPlots` 坐标、Y深度，`cropPresentation` 尺寸 **部分呈现替代**。 | 无逐株确定偏移、种阶段半深度、架子/稻作例外、第二染色层；不是源数学已整体移植。 |
| 27 | 976 `draw(SpriteBatch b, Vector2 tileLocation, Color toTint, float rotation)` | 采集：姜四帧或普通图；错误作物用产物图；普通纹理/翻转；成熟非白色加染色层。 | `World.drawPlots` 使用 Phaser.Image + 三类成熟/幼苗图 **部分呈现替代**。 | 无上述分支及逐株翻转/旋转/双层色；现有生长状态图不等于全部作物动画已生成。 |
| 28 | 1006 `drawInMenu(SpriteBatch b, Vector2 screenPosition, Color toTint, float rotation, float scale, float layerDepth)` | 菜单绘制，错误作物回退产物图，否则取源帧；保留翻转、缩放、深度。 | **未实现对应作物实例菜单渲染**。 | 现有静态工具/背包图标不是按作物实例状态绘制。 |
| 29 | 1019 `drawWithOffset(SpriteBatch b, Vector2 tileLocation, Color toTint, float rotation, Vector2 offset)` | 偏移绘制，分别错误/采集/普通，按坐标细分深度，普通支持成熟染色层。 | **未实现对应接口**。 | 主场景能摆图不证明带 offset 的所有分支或室内盆栽呈现已接入。 |

## 含行为属性与字段契约

| 源行与属性 | 实际行为 | 当前目标及缺口 |
|---|---|---|
| 126 `currentLocation` get/set | 换位置才赋值并 updateDrawMath(tilePosition)。 | 没有作物实例 location；地图切换/盆栽转移不能依赖现有平面 plotId 充当等价行为。 |
| 147 `DrawnCropTexture` getter | 枯株用默认图；惰性解析自定义纹理；加载失败捕获并回退默认图；缓存成功纹理。 | `customTextureName` 仅解析名称，正式 preload 固定三作物素材；缺每株自定义纹理、错误回退及缓存生命周期。 |
| 189 `modDataForSerialization` get/set | 从 modData 提取/恢复可序列化字典。 | 当前精确字段校验不接 modData；缺扩展字段迁移、隔离和序列化契约。 |

`Dirt` 为自动引用属性；`NetFields` 和 `modData` 各初始化对象。schema4 已新增 `phase`（currentPhase）、`dayOfPhase`（dayOfCurrentPhase）、`fullyGrown`、`dead` 并保留旧 watered 显示投影。源全部网络字段、`phaseToShow`、`forageCrop`、`whichForageCrop`、`raisedSeeds`、`tintColor`、`programColored`、`flip`、独立 seed/texture ID 仍不能从现有存档完整还原；不能把首次四字段升级当作整个对象迁移完成。

## harvest 的逐分支缺口

| 源行 | 分支和处理顺序 | 当前真实覆盖 / 剩余 |
|---|---|---|
| 477–484 | 枯株：助手返回可清除，玩家返回不可收获。 | schema4 已有 dead，`cropLifecycleReady` 阻止收获；助手清除分支仍未实现。 |
| 486–499 | 采集作物：春葱建物品；姜手采只晃土并拒绝。 | 均未实现；普通作物采收动画不能替代。 |
| 490、500–511 | 采集专用按日/存档/坐标随机；采集职业最高品质，否则采集等级判金/银。 | 未实现；现有 cropHarvestQuality 是普通耕作公式，不覆盖此分支。 |
| 512–541 | 增加采集统计；助手交小屋；强制镰刀掉落并经验/音效；背包可收时动画/粒子/经验；否则提示满包。 | 未实现；目标只有整数上限而非格子/堆叠背包容量。 |
| 543–548 | 普通作物只在最后阶段且再生倒计时<=0时可采；产物 ID null 返回移除。 | schema4 同时校验旧投影与 `cropLifecycleReady`，已有独立成熟阶段/fullyGrown/倒计时；null产物与助手分支未实现。 |
| 549–567 | 坐标、游玩日、存档 ID 播种随机；肥料与耕作等级品质判定并夹到 min/max。 | 公式有 `cropHarvestQuality` 纯规则，**正式未调用**；缺肥料/等级/品质库存及稳定随机上下文。 |
| 568–588 | 产量 min/max，加耕作等级扩大上限，几何额外产量概率封顶0.9。 | `cropHarvestQuantity` 正式调用，但目录固定 min=max=2、额外概率0、耕作等级0；非固定分支仅纯规则。安全随机循环4096保护为目标差异。 |
| 589–611 | 首件带品质/染色；镰刀或强制镰刀走掉落/助手分支。 | 品质/染色物品、地面掉落、助手未实现；工具纯规则没有进入正式命令。 |
| 612–665 | 手取先尝试首件入包；助手代收；团队平均幸运/每日幸运小概率翻倍；音效和非再生收获特效；入包失败提示。 | 目标在单快照增加数量并播放本产品收获动作；无品质首件、幸运、助手、真实满包和源特效分支。 |
| 668–672 | 特定产物421后续额外项改431，额外计数随机1–3。 | 未实现；不能用统一产量抹掉特殊产物。 |
| 673–694 | 后续物品重新构建为默认品质；按基础售价对数计算经验（仅玩家）；额外产物落地/助手。 | 未实现经验/售价/首件与额外项品质区别/掉落收集。直接把全部产量当同品质会丢语义。 |
| 695–706 | 产物262（小麦）40%额外干草。 | 未实现对应作物、干草、副产物、随机及库存连接。 |
| 707–722 | 否则产物771（纤维）切割音效、10%混合种掉落。 | 未实现。与上行是 else-if，不能同时触发。 |
| 723–736 | 非再生返回 true（调用方清株）；再生置 fullyGrown、倒计时regrowDays，必要时更新图，最终返回 false。 | schema4 正式 `regrowCropAfterHarvest` 保留末阶段、设置 fullyGrown/再生倒计时；旧 schema3 仍 compact progress。非再生删除且返种1粒为产品差异。**源返回值不等于是否收获成功**，后续不可按布尔 success 直接翻译。 |

额外产品差异：当前四季可种，当季固定+1；非再生每株返1粒原种；两/三次浇水成熟；库存只有三种种子和产物整数。它们是现存 CoupleFit 兼容规则，当前不算源完整流程已接入。最终要扩充目录/品质/工具/背包时必须明确迁移或保留策略，且不触碰真实健康评分数据。

## newDay 的逐分支缺口

| 源行 | 分支和处理顺序 | 当前真实覆盖 / 剩余 |
|---|---|---|
| 791–798 | 取作物当前位置和地块；室外已死或不当季即 Kill 并 return。 | schema4 正式调用 `cropIsInSeason` 和 `advanceCropLifecycle`，后者室外已死或失季即设置 dead 并早退；当前主场景默认 outdoors=true、三作物全季。缺室内上下文、raisedSeeds 清除及枯死可视/清理，不能算全部位置覆盖。 |
| 799–806 | 水态不是1时，仅 NeedsWatering=false 的作物仍可推进，否则跳过生长至成熟后处理。 | schema4 `advanceCropLifecycle` 消费 watered/NeedsWatering；旧 schema3 留兼容规则。当前三类均需水，无源 int 水态/每株土壤对象。未浇水会提前返回纯生命周期，原方法仍继续世界副作用，后续组合器必须保留这一点。 |
| 807–823 | 初次生长：阶段内+1并夹值，达阶段尾换阶段并归零，再跳过零日阶段；再生株天数直接减1。 | schema4 正式持久化 phase/dayOfPhase/fullyGrown，`cropPhaseDays` 追加99999；推进夹值、切阶段、跳零日、再生负倒计时均有规则。watered 仅兼容显示投影，生命周期是新真值。目录目前一日一阶段，没有丰富阶段美术。 |
| 824–827 | 野种进入第一阶段后，若未选显示变体随机1–6。 | 未实现每株 phaseToShow、野种变体和随机持久化。 |
| 828–869 | 农场/AllowGiantCrops地图、最终阶段、巨型候选；概率+条件，验证整块同产物耕地；原子清掉所有普通株并建资源巨块。 | 完全未实现。源验证邻株比较产物，并未逐株要求成熟；不能凭熟悉游戏规则改写为不同检查后宣称一致。需区域碰撞/跨株事务/巨块砍收与图。 |
| 873–909 | 无论这天是否推进，若已成熟：野种按种子季节选采集物；盆栽改heldObject并清株；其他已有物体先移除；空位生成可拿物并记标记；耕地清株。 | 未实现；直接收三作物不能替代成熟时转世界物体的事件。此分支在免生长 goto 后仍执行，不能误放进“浇水才执行”。 |
| 910–916 | 农场中有效产物成熟时，为所有玩家生成 cropMatured 对话事件。 | 未实现玩家对话/事件分发和幂等；源可能持续触发，目标要有明确去重策略而非奖励重复。 |
| 918–921 | fullyGrown 且产物595标记农场今晚有成熟仙子玫瑰。 | 未实现该作物及夜间世界事件接口；源码检查实际是 fullyGrown，不应仅按注释改成熟条件。 |
| 922 | 最后重算绘制；前面的室外枯死 early return 不走这一行。 | `syncAfterSave` / `drawPlots` 重绘本产品状态，只有普通三种作物，非源全部绘制状态。 |

## 接入顺序与验收边界

1. schema4 已接四字段生命周期和兼容投影；继续补来源种子、产物、架子/稻作、染色/翻转、地点等。首次读旧存档不升级，首次成功作物事务才保存升级；支持开关阻止旧客户端覆盖。阶段纯规则已有不等于所有源字段已迁移。
2. 在真实库存事务内补齐工具/品质/等级/肥料、确定性随机、首件与额外项、容量失败、经验和副产物；对齐源码顺序并写清 CoupleFit 差异，不把未调用纯函数记完成。
3. 补齐季节/室内例外、野种/采集、混合种、成熟事件、区域巨型转换，再连接建筑加工/动物照护用途。
4. 生长各阶段、枯死、再生、架子/稻作、野种、巨型与品质图标须使用统一风格的自有生成或合适授权素材，并在正式场景实际截图验收。已有三种静态成熟图、幼苗图和男性四帧收获动作不代表全部素材完成。
5. 联机字段所有权/权威日期/物品事务是额外待实现项；本机写锁和 optimistic revision 不是服务端权威实现。健康评分仍独立保护，不能靠种植/减重幅度直接增益健康奖励。

本次文档更新对照了主端 lifecycle 工作区代码和 `tests/ported-crop-lifecycle.test.cjs` 的断言范围；主端42项相关测试和12项手机回归通过；核查者另独立运行24项相关单元测试通过。本次只修改对应表，没有修改运行代码、存档或测试。之后代码若更新，须重查调用点后调整本表；不能按文件存在数推进“完成”计数。

## 生命周期适配的语义核对与待修问题

- 已逐项对照源阶段逻辑：构造时首个零天阶段仍是 phase0/day0；跨日先增/夹当前阶段、最多执行一次普通切阶段，再跳过后续零天阶段，未提前无条件跳完零天阶段；末阶段保留99999哨兵；fullyGrown 在有水/免浇水条件下逐日减到0并可继续为负。已见规则与上述源控制流一致。
- `growCropCompletely` 为纯规则，不能把导出函数算作正式促熟玩法；`cropPhaseDays` 已用于真实生命周期，但不等于可变实例的 ResetPhaseDays 完成。
- 旧存档从 completedDays 映射初次阶段，不包含历史是否再生的信息；在目前一日一阶段、草莓1日再生的目录里保留剩余等待和产量，但无法追溯原本 fullyGrown 的历史，需把它记作兼容映射而非精确还原。
- 已修复并验证的 API 缺口：`createCropLifecycle({RegrowDays:-1})` 采用默认 DaysInPhase 正常创建；同一 raw data 传入 `cropLifecycleReady` / `cropLifecycleProgress` 时，验证内部归一化通过，随后却访问原始 `data.DaysInPhase`，分别触发 undefined.length / undefined.reduce。主端已统一使用归一化结果并新增缺省字段测试，通过。不得再将此项列为未修缺口。
- dead 状态已可保存并阻止收获，但 `cropPresentation` 没有枯株分支，仍可能画幼苗/幼株和 needs-water；store water 也没有显式拒绝 dead。当前目录全季不会自然进入死株，不代表今后季节目录可直接宣称完整可玩。
- `newDay` 世界副作用未并入 lifecycle。纯函数在缺水时直接返回，而源方法会跳至成熟后处理并继续野种替换、对话和夜间标记；以后世界协调层须照此顺序执行，不能把生命周期 early return 扩成整天不处理。
