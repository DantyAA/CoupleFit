# Tree.cs 逐文件、逐方法解析与正式接入差距

审计日期：2026-12-03。输入为用户提供的 `../StardewValleyDecompiled/Stardew Valley/StardewValley.TerrainFeatures/Tree.cs`，不是 `Ionic.Zlib/Tree.cs`。已完整读取 **1706 行 / 59033 字节**；SHA-256：`8edb56c7d8c16d5bf3a72aa02286e4e856c86598aa1cdf31bedd430cbfa4c5f8`。

**解析完成 1 个文件；完整转换/正式接入完成 0 个文件。** 本次仅编写审计文件，不改代码、总台账或存档，不执行原游戏，不生成素材。用户最新允许重置游戏开发存档，因此后续不以旧游戏存档兼容阻塞接入；此授权不包含夫妻健康记录、账号、数据库或健康积分账本。

统计口径：**46 个显式可调用成员 = 3 个构造器 + 43 个方法**，下表正好 46 行。另有 `TextureName` 自动属性（get/private set，非自定义行为访问器）、`resetTexture` 内 1 个局部函数 `LoadTexture`；匿名事件/回调/格式化 lambda 归所属方法，不重复统计。没有嵌套类或显式运算符。字段、常量另列，不混入方法完成数。

## 当前实现的证据与界限

- `game/tree-planting.mjs:8`：仅 `shade/blossom` 两种树；木材成本 2/3，固定 7 天长成。`treeGrowthStage:22` 按年龄分为 sapling/young/mature，非源 0..15 生长阶段；`treeObstacles:18` 从种下起预留 48×48 树干碰撞；`checkTreePlacement:28` 检查草地、路、农田和物件。
- `game/fixed-tree-layout.mjs` 的头部“尚未接入”注释已过时：`main.js`、`building-store.mjs` 确实导入并调用。当前有 12 棵固定原树、移除 ID、可见树列表及木材采集点联动；不是源树实例状态。
- `game/building-store.mjs:273–305`：`plantTree` 扣木材创建 `{id,kind,tileId,plantedDay}`；`removeTree` 删除整树并退原成本；`gatherTree` 成熟树每 3 天固定 +2 木；`removeOriginalTree` 一次删除原树 +3 木。均无血量、树桩、种子、肥料、采脂器或苔藓状态。
- `game/main.js:407` 的 `drawTrees`：春夏秋冬换素材，自己种的树按三阶段换图/缩放；`refreshFurnitureCollision:432` 将树足迹纳入导航；`editPlayerTree:676` 用 build/harvest 人物动作接种树/收回/拾枝；原树移除从约 706 行进入。动作结束才提交、距离/场景修订检查已存在，但不是源伐木动画和多击状态机。
- `game/outdoor-life.mjs:8` 有纯视觉树冠微摆；不改变树、碰撞、资源或存档，不是源 `shake`/倒树/落叶状态。
- `tests/building-store.test.cjs` 能找到固定木材节点冷却、距离、库存守恒等检查；这不是 Tree 46 个成员的验证。本次纯文档审计未运行测试，不能据已有测试宣称新增行为通过。

状态：`未接入`=目标无相应流程；`部分对应`=目标有相关功能但缺源分支；`引擎替代待验收`=Phaser 可替换底层机制，但完整行为还未覆盖。**没有任一成员在此表被宣称全分支、联网与美术验收完成。** 行号为源声明行；目标行号是本次快照，后续编辑可能移动。

## 46 个构造器及方法全表

| # | 源行号、签名 | 行为与关键分支、依赖 | 当前对应位置、实际状态与缺口 |
|---|---|---|---|
| 1 | 166 `Tree()` | `TerrainFeature(needsTick:true)`，初始化延迟纹理。 | `drawTrees`/建造创建；引擎替代待验收。无完整树对象 tick/生命周期。 |
| 2 | 172 `Tree(string id, int growthStage, bool isGreenRainTemporaryTree=false)` | 委托默认构造；设置阶段、临时绿雨标记、类型；旧类型 4→1、5→2；随机镜像；health=10。 | store `plantTree`；部分对应。只有类型与种植日，不接受阶段、别名、绿雨、血量、镜像。 |
| 3 | 190 `Tree(string id)` | 默认阶段字段保持初值；相同旧类型映射、随机镜像、health=10。 | 同上；部分对应，未实现源初始化契约。 |
| 4 | 206 `initNetFields()` | 基类初始化；注册 16 个 NetField；treeType 可见变化事件执行纹理重选。shakeLeft 禁插值/等待。 | store revision 与本机重读；未接入源联网树状态，不能当作 Netcode 权威同步。匿名事件在本项。 |
| 5 | 231 `GetWildTreeDataDictionary()` | 懒加载缓存 `Data/WildTrees` 字典。 | `TREE_TYPES` 常量；部分对应，无外部目录/缓存加载。 |
| 6 | 241 `GetWildTreeSeedLookup()` | 同一懒加载建立种子→多树种索引。 | 无；未接入。 |
| 7 | 252 `_LoadWildTreeData()` | DataLoader 读树数据；只索引 SeedPlantable 且 SeedItemId 非空条目；ItemRegistry 解析，合格/本地 ID 都登记，允许一个种子对应多树种。 | `TREE_TYPES`；未接入元数据、种子注册及多候选。 |
| 8 | 283 `ResolveTreeTypeFromSeed(string itemId)` | 仅 `(O)` 物品，按本地种子索引；以游戏 ID、wildtreesplanted+1 确定随机候选，否则 null。 | `plantTree(kind)` 直接指定；未接入种子库存/统计/确定随机。 |
| 9 | 294 `ClearCache()` | 清树数据和种子索引，下一次访问重载。 | 无缓存；未接入。 |
| 10 | 301 `CheckForNewTexture()` | 只对已创建 Lazy 纹理检查；新非 null 名称与原名不同则 reset。 | main `drawTrees` 比较 texture.key；部分对应，无数据条件优先级或懒载契约。 |
| 11 | 314 `resetTexture()` | 重置 `Lazy<Texture2D>`；局部 `LoadTexture:317` 选择 TextureName，null 则返回 null，否则内容加载。 | Phaser preload/texture；引擎替代待验收，源失败/空纹理与重选机制未覆盖。 |
| 12 | 329 `GetData()` | 按 treeType 调 TryGetData，不存在返回 null。 | `TREE_TYPES[kind]`；部分对应，只有成本/天数，非 WildTreeData。 |
| 13 | 342 `TryGetData(string id, out WildTreeData data)` | null ID 明确 false/null，否则字典查找。 | `Object.hasOwn(TREE_TYPES,kind)`；部分对应，无完整目录。 |
| 14 | 353 `ChooseTexture()` | 有序选 Textures：温室对有 Season 的条目只选春；其他按本地季节/无季节和 GameStateQuery；无匹配回退第一条；无数据/纹理则 null。 | `drawTrees` 四季 key、blossom 固定 cherry；部分对应，无温室/条件/有序回退。 |
| 15 | 377 `getBoundingBox()` | Tile×64 的 64×64 树干。 | `treeObstacles` 48×48、原树 28×22；引擎替代待验收，单位可缩放但阶段通行规则尚不同。 |
| 16 | 383 `getRenderBounds()` | 树桩或阶段<5：1格宽2格高；成年：3格宽7格高，向左1/向上5格。 | sprite bounds / drawTrees；部分对应，尚无树桩独立绘制/裁剪边界。 |
| 17 | 393 `performUseAction(Vector2 tileLocation)` | 未挂采脂器才能 shake；静止、非桩、阶段>=3且有叶才 rustle；玩家当前物可放此处则返回 false，否则 true。 | 目标上下文/拾枝；部分对应，无摇树、采脂排他、物件放置优先返回值。 |
| 18 | 411 `extraWoodCalculator(Vector2 tileLocation)` | 游戏 ID/游戏日/坐标播种随机，4 次独立比较：DailyLuck、ForagingLevel/12.5 两次、LuckLevel/25，各 +1。 | 固定 +2/+3 木；未接入技能/运气/确定随机额外木。 |
| 19 | 434 `tickUpdate(GameTime time)` | 缺本地季节先更新/纹理；shakeTimer 扣 elapsed.Milliseconds；destroy 返回移除；alpha恢复，成年非桩不倒时遮玩家透明至0.4；普通摇幅振荡衰减；倒树平方加速越过π/2落地、声效/90..119叶、掉木/树液/硬木/种子、职业与书籍加成；health -100哨兵避免重复；逐叶重力旋转移除。 | `outdoor-life` 微摆、Phaser update；部分对应但源碰撞透明/摇摆/倒树/全部掉落与哨兵未接，详见关键分支。 |
| 20 | 611 `TryGetDrop(WildTreeItemData drop, Random r, Farmer targetFarmer, string fieldName, Func<string,string> formatItemId=null, bool? isStump=null)` | 顺序概率→季节→GameStateQuery→ChopItem阶段/桩匹配；ItemQueryResolver 随机物品；可格式化 ID；错误包含树/条目/字段。 | 固定木材写入；未接入物品查询、品质、条件、阶段掉落和错误上下文。 |
| 21 | 635 `shake(Vector2 tileLocation, bool doEvenIfStillShaking)` | 静止/强制且>=3非桩；玩家位置决定方向，成年/幼树不同振幅；叶片/季节蝴蝶；成年有种子需多人或采集>=1，依序 SeedDropItems、ContinueOnDrop 决定默认种子，职业16采集品质4、神秘箱/稀有/任务豆；清hasSeed；每日一次 ShakeItems；幼树少量叶；桩仅shakeTimer=100。 | 环境微摆/拾枝；未接入此交互状态、每天次数或奖励链，微摆不能算转换。 |
| 22 | 743 `isPassable(Character c=null)` | health<=-99 或阶段==0 可通过，其余阻挡。 | 从种植日始预留 treeObstacles；部分对应。当前种苗也挡路，且无破坏生命哨兵。 |
| 23 | 754 `GetMaxSizeHere(bool ignoreSeason=false)` | 无数据/禁止生成地且无CanPlantTrees覆盖/不合季节：停当前阶段；种子格已有物件停0；附近成年树停4；否则上限15。 | `checkTreePlacement` 的一次性占用；部分对应，无每日最大阶段、地图属性覆盖、种子遮挡、成年邻树限制。 |
| 24 | 782 `IsInSeason()` | 冬季、未施肥、地点不忽略季节时按 GrowsInWinter（缺省false）；其他可长。 | 固定 age7长大；未接入冬停/肥料/地点例外。 |
| 25 | 792 `IsGrowthBlockedByNearbyTree()` | 以本格±1的3×3矩形扫其他成年 Tree 阻挡；只比较树，不比较家具/作物。 | 树干占用仅正面积相交，允许邻格；未接入成熟限制，不能用种植禁止代替停在阶段4。 |
| 26 | 807 `onGreenRainDay(bool undo=false)` | undo只还原临时10→1/其他→2并换图；非室外无变化；幼树种子有50%/占用跳过，否则先到4再dayUpdate三次；GrowsMoss半概率苔藓；成年1/2以75%临时变10/11。 | 无绿雨天气及树种；未接入。 |
| 27 | 864 `dayUpdate()` | 春夏非绿雨还原临时树；每日摇树标记清；更新季节/纹理；health<=-100标destroy；校验采脂器并启动空产物；按最大阶段/基础与施肥概率生长；特种冬桩与春1重生；成年农场±3随机落种；hasSeed日刷新；成熟绿雨树/邻域苔藓加速；气候概率、阶段>=14长苔藓，禁苔藓或室外冬/桩清除。 | 树按日龄计算、资源冷却；部分对应，无保存每日变更及全部扩散/苔藓/采脂分支。 |
| 28 | 992 `performPlayerEntryAction()` | 基类进入，setSeason 与 CheckForNewTexture。 | main drawTrees/恢复场景；引擎替代待验收，无完整本地环境树状态。 |
| 29 | 1000 `seasonUpdate(bool onLoad)` | 秋季5%未采脂成年1/2、非Town/温室时临时变10/11；采脂器onlyPerformRemovals刷新；loadSprite；返回false。onLoad未被实现体使用。 | main四季换图；部分对应，无季节转种/采脂产物失效，不得凭形参假设onLoad分支。 |
| 30 | 1027 `isActionable()` | 未tapped且阶段>=3才可交互。 | 日常成熟才拾枝，建设可移树；部分对应，缺3/4阶段摇树与采脂器排他。 |
| 31 | 1036 `IsLeafy()` | 数据IsLeafy为真；冬需IsLeafyInWinter，否则false；秋若!IsLeafyInFall也false。 | 季节整张素材；部分对应，未驱动落叶、声音、阴影等判定。 |
| 32 | 1055 `GetChopDebrisColor()` | 委托 GetChopDebrisColor(GetData())。 | 无斧砍木屑；未接入。 |
| 33 | 1062 `GetChopDebrisColor(WildTreeData data)` | DebrisColor null→null；整数字符串→预设碎屑色；其他→Utility.StringToColor。 | 无；未接入数据颜色解析。 |
| 34 | 1076 `performToolAction(Tool t, int explosion, Vector2 tileLocation)` | 爆炸先清tapped；health<=-99退出；成年先收苔藓再采脂器阻挡；斧/爆炸、Town保护、稀有掉落、分级伤害、Shaving附魔、扣血及倒树；阶段3/4斧/爆炸另一伤害表；阶段1/2爆炸直接清或多工具毁苗；种子仅爆炸或斧镐锄清。 | removeTree/removeOriginalTree一次删除退款/固定木材；部分对应，未有源多击工具状态、附魔/伤害/保护/阶段分派。详见下文。 |
| 35 | 1271 `CreateMossItem()` | 游戏ID与 mossHarvested×50播种，Moss数量1或2。 | materials只有wood/stone；未接入苔藓物品/统计/数量。 |
| 36 | 1277 `fertilize()` | 阶段>=5拒绝、已施肥拒绝并声音提示；否则fertilized=true。不在本方法扣肥料库存。 | 无肥料树状态/库存；未接入；后续应由上层事务扣料，勿误称源此函数完成消费。 |
| 37 | 1297 `instantDestroy(Vector2 tileLocation)` | 按>=5/3/1/0派到fall/bush/sprout/seed；成年可能只是开始倒树返回false，不是立即移除。 | removeTree整删；部分对应，关键返回语义不同。 |
| 38 | 1317 `performSeedDestroy(Tool t, Vector2 tileLocation)` | 广播动画；有效种子按lastPlayerToHit采集等级或当前玩家>=1返1种子，归属最后工具玩家/当前玩家。 | 种树花木材，收回退木材；未接入种子返还/掉落归属。源lastPlayer非0分支会访问t，适配需显式处理空工具。 |
| 39 | 1338 `UpdateTapperProduct(Object tapper, Object previousOutput=null, bool onlyPerformRemovals=false)` | null器具/数据直接退出；首个可解析tapper_multiplier_标签取倒数；游戏日/坐标确定随机；调输出规则；onlyPerformRemovals只允许output null时覆盖heldObject和minutesUntilReady。 | 无采脂器建筑/产物/计时；未接入。 |
| 40 | 1373 `TryGetTapperOutput(List<WildTreeTapItemData> tapItems, string previousItemId, Random r, float timeMultiplier, out Object output, out int minutesUntilReady)` | 条件、前产物列表（空字符串匹配null）、季节筛选；TryGetDrop替换PREVIOUS_OUTPUT_ID；必须Object；DaysUntilReady数量修正×倍率，floor且至少1天→到清晨分钟；有旧产物而无命中时仅再以null递归一轮；无结果null/0/false。 | 无；未接入规则链、旧产物回退或计时，不能简化每N天发树脂并标完整。 |
| 41 | 1428 `performSproutDestroy(Tool t, Vector2 tileLocation)` | 纯视觉10..19碎屑；斧头且随机<采集等级/10掉1木；广播种苗破坏动画。 | removeTree退款；未接入按阶段/工具/技能掉落。 |
| 42 | 1439 `performBushDestroy(Vector2 tileLocation)` | 无数据退出；20..29木屑；木/硬木树给4基础木×职业12加成；单双人不同播种；ChopItems逐项条件掉落。 | 一次退款；未接入。 |
| 43 | 1478 `performTreeFall(Tool t, int explosion, Vector2 tileLocation)` | 先删格上物件/清tapped；非桩→桩health5/falling=true，工具本地玩家获12XP、倒向及砍树统计；已桩→health=-100，1XP/30..39碎屑，空工具/单双人资源分支、种类掉落、任务豆；倒树未完返回false，已落地可移除true。 | 整树立即消失+3或退款；未接入树冠/树桩两阶段、延迟落地掉落及幂等状态。 |
| 44 | 1604 `setSeason()` | Desert/MineShaft固定春；其余Game1.GetSeasonForLocation。 | 全图save.calendar.season；部分对应，无地点季节。 |
| 45 | 1610 `drawInMenu(SpriteBatch spriteBatch, Vector2 positionOnScreen, Vector2 tileLocation, float scale, float layerDepth)` | 幼阶段独立源rect；成熟分别绘桩和旋转树冠，按屏幕位置排序、镜像。 | 建造预览Phaser sprite；引擎替代待验收，无独立阶段图集、桩冠、倒树菜单预览。 |
| 46 | 1635 `draw(SpriteBatch spriteBatch)` | 临时隐身跳过；空纹理/无数据错误图；幼苗阶段rect/肥料粉色/摇摆；成熟叶/非叶阴影、种子/未摇替代冠、苔藓冠、冠旋转alpha、桩和受损桩、动态叶，均独立深度。 | drawTrees+outdoor-life；部分对应，无错误图/肥色/多冠/苔藓/残桩和落叶。源素材rect必须替为统一CoupleFit资产，不能直接套原坐标。 |

## 状态字段、属性与渲染常量

- 数据缓存 `_WildTreeData`/`_WildTreeSeedLookup` 未接。`TextureName:164` 是自动属性，`localSeason` 是位置季节缓存；现在仅全局 season→纹理 key。
- 源 16 个网络字段：`growthStage, treeType, health, flipped, stump, tapped, hasSeed, fertilized, shakeLeft, falling, destroy, lastPlayerToHit, wasShakenToday, hasMoss, isTemporaryGreenRainTree, stopGrowingMoss`。目标只近似 `kind/treeType` 和以 plantedDay 推导的阶段；其他状态不存在，不能以同名概念认定实现。
- 视觉瞬态 `shakeRotation,maxShake,alpha,leaves,shakeTimer` 当前无源状态机。outdoor-life 只微摆。
- 树种常量 1..13 含1橡树/2枫树/3松树/4与5旧冬树别名/6与9棕榈/7蘑菇/8硬木/10..12绿雨/13神秘树；现有 shade/blossom 并未映射这些种类及其数据。源码未内嵌每种 WildTreeData 完整内容，必须继续核查数据文件/物品目录，不能凭常量编造产物。
- 阶段常量0种子、1芽、2苗、3灌木、5成年；**4是成年前邻树阻挡阶段；14为苔藓年龄门槛，最大普通生长15**。mature不能一直锁5，否则苔藓无法成长。
- chanceForDailySeed=.05常量不等于本文件实际日种子概率：dayUpdate使用数据SeedOnShakeChance；同理无授权/数据时不能凭常量回填目录。木材最低冠12/桩5；health初始10；源矩形及4倍像素放大是原画布实现，不要求原样复制像素尺寸。

## 必须保留的关键流程与分支清单

1. **生长与空间**：种子可通行；有物体挡住不发芽；幼树可先种相邻但近成年树停4，不是永久禁止种植。冬季普通停长，施肥或忽略季节地点可例外。按数据基础概率先roll，失败再roll施肥概率（短路顺序影响随机序列）；成年后仍可长到15。
2. **每日/季节**：重置wasShakenToday；刷新hasSeed而非永久累加；采脂器消失要清tapped；成年农场向±3随机传播但禁止水/占用/出界；季节纹理更新与绿雨临时恢复分别处理。dayUpdate用全局秋冬与localSeason混合判定，适配前需明确共享日历与地点契约，不把这些合并为一个season布尔。
3. **苔藓**：5×5范围绿雨成熟树带苔藓可加速；基础雨.2/晴.1，夏非雨非绿雨.033，加速各有独立50%roll；stopGrowingMoss强清并结束；非温室冬/桩清；数据允许、年龄>=14才可能长。工具先取苔藓1..2并令阶段=12-数量，随后仍继续工具处理，不是只收苔藓就早退；tapped阻挡发生在苔藓处理后。
4. **摇树**：树冠形变和碎叶/蝴蝶是实际动画；成熟种子清一次；额外ShakeItems按wasShakenToday每日一次，种子资格与多人/采集等级、默认回退/ContinueOnDrop、品质职业、特殊掉落分开。任务/神秘箱等需 CoupleFit 自有目录/任务规则，若尚无承载需明确未接入，不能发原物品ID空壳。
5. **砍树工具**：成熟斧升级0..4伤害`1,1.25,1.67,2.5,5`，更高为级别+1；3/4阶段为`2,2.5,3.34,5,10`，更高10+(级别-4)。爆炸伤害独立。成熟仅Axe或爆炸；阶段3/4按BaseName含Ax；1/2可斧/镐/锄/近战；种子按斧/镐/锄名称。阶段0源直接读t.BaseName存在空工具风险，转换应记录修正而非复制崩溃。
6. **保护/稀有掉落**：Town x<100、Paths索引9/10/11警告保护（临时绿雨树有差异）；爆炸Town保护另行判断。秘密笔记、神秘箱、砍木书、稀有物链是`if/else if`，不能全部独立roll增加产量。Shaving按damage/5概率另产木/硬木/蘑菇/蕨类。
7. **倒树与树桩**：成熟血量归零首先立桩health5且冠开始倒，冠物资在tick落地才给；继续击桩可在树冠尚倒时将health=-100，tick须确保冠奖励一次、最终移除一次。树冠木12+额外、职业12×1.25、书5%加倍；装饰碎屑与真实资源不能重复计数；树液5、职业14硬木链/额外25%、种子等独立。桩空工具/单双人木量不同、蘑菇特坐标替换、豆子任务另分支。这里是现有“点一次收树返原成本”最大行为差距。
8. **采脂**：树上器具和树状态/产物同事务；按contextTag倍率和规则选择，旧产物不匹配仅回退null一次；onlyPerformRemovals不可重置仍有效的产物；天数修正floor至少1并对齐清晨，不能用真实墙钟任意偷跑。玩家退出/重复加载/双方同时取料必须不重复产出；本机revision不是多人权威。
9. **渲染与美术**：树干/树冠分离，脚底锚点旋转；角色在冠后渐透明保留可见；落地树冠粒子与桩受损状态真实响应。每树种最少种子/芽/苗/小树/成年冠/桩/受损桩、季节/种子/苔藓变体，已有整棵贴图无足够分层。遵循现有认可风格与素材生成流程，素材未生成/未预览不得写完成。

## 依赖解析队列与下一批实际实现

按“当前场景可实际用”优先，不新增独立树演示：

1. **先接主场景伐木与生长主链**：新增清晰树实例（stage/health/stump/falling/seed/fertilized/每日标记）、注入随机/日历/玩家工具上下文；替换正式building-store树命令与main上下文操作，支持靠近→斧击→伤害→冠倒地→木材入同一账本→再砍桩→空格。当前用户允许游戏档重置，无需做多版旧树迁移，但不能清健康数据。完成最小主链仍只标部分Tree，不能整文件完成。
2. 并行解析已确认存在的 `StardewValley.GameData/StardewValley.GameData.WildTrees/` 中 `WildTreeData,WildTreeItemData,WildTreeChopItemData,WildTreeSeedDropItemData,WildTreeTapItemData,WildTreeTextureData.cs`，以及 `Stardew Valley/StardewValley.Tools/Axe.cs`、`Stardew Valley/StardewValley.TerrainFeatures/Leaf.cs`，建立字段/条件/产物契约；本次只确认这些依赖文件存在，尚未逐方法读取，不标转换。
3. 种子背包/种树、冬季/邻树阻挡、每日种子与摇树，再接苔藓/肥料/采脂器→制作/厨房/装修用途。配套 CoupleFit 物品目录必须是真库存，避免只有字符串ID或独立演示。
4. 素材批次先提供统一树冠/树干/桩分层和斧击/倒树/落叶动作；用 Phaser 现成旋转、Tween、粒子功能承载，避免自造渲染引擎。实际接入前按仓库开源优先原则确认具体依赖版本、来源、许可证；本次未新增依赖，用户提供反编译输入不等于获得原素材/代码再分发许可。
5. 必要验证按行为：多击到倒地才发物、倒树中砍桩不重复、单日摇树次数、工具/冬季/邻树阶段、容量溢出/重复命令/资源守恒、健康哨兵不变；然后实际移动端操作和视觉检查。只有纯数学测试不等于场景或联机完成。

## 本次交付范围

只新增本文件；没有转换完成数增长的依据，没有替主开发更新总台账，没有提交或推送代码。总台账可记录该文件“逐方法解析完成、实现待接入”，并关联本报告；必须将解析数与完整接入数分别展示。
