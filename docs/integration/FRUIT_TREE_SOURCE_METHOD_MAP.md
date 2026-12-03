# FruitTree.cs 逐方法核查与正式接入差距

核查日期：2026-12-03。完整读取用户本地 `StardewValleyDecompiled/Stardew Valley/StardewValley.TerrainFeatures/FruitTree.cs` 的 **1,018 行、34,661 字节**；SHA-256 为 `2ca8e07026d41f1804948eaed1473636f77742d8b15a464ab330403d604f4dcd`。源是用户提供的分析输入；公开仓库或本地副本本身不证明代码和原版素材具有开源复用授权，本表不作许可授予结论。

统计：**30 个显式构造器/方法（2 个构造器 + 28 个普通、静态、重写或虚方法），另有 2 个属性，共 32 个核查项**。`initNetFields` 内匿名事件处理器计入该方法，不再重复计数。源常量、实例字段及其初始化另列为模型依赖，不伪增方法数。

本次只新增解析文档，未修改运行代码、总台账、旧游戏存档或健康数据；没有把任何方法新增标为已接入。状态结论：**源文件已逐方法解析；FruitTree 专有玩法目前未接入正式游戏**。用户最新允许删除或重置旧游戏存档，后续可选择新的树模型，而不必为旧庭院树伪造源语义；该授权不包括删除健康记录。

## 现有实现证据与边界

实际目标为 `game/main.js`，不是不存在的 `game/main.mjs`。

- `game/tree-planting.mjs:8–25`：只有 `shade` 四季庭院树和 `blossom` 常开樱花树，分别消耗 2/3 木材，均 7 日长成；按 `plantedDay` 与当前日期差映射 `sapling/young/mature` 三阶段。没有 `treeId` 果树目录、果实、树龄品质、受损、树桩、雷击或生长暂停状态。
- `tree-planting.mjs:18–20,28–41`：预留 48×48 树干碰撞，允许仅边界接触的相邻格种植；检查地块、家具、农田、道路与原树。**不是**源半径 2 格树间距，也不是每日八邻格阻生长。
- `game/building-store.mjs:273–295`：`plantTree` 扣木材并存 `{id,kind,tileId,plantedDay}`；`removeTree` 直接移除并返原木材；成熟树 `gatherTree` 近身取得 2 木材、等待 3 日恢复。**拾落枝不是摇果，收回返木也不是分阶段砍伐。**
- `game/main.js:247,317,330,407,676–705`：现有树上下文显示名称、三阶段、拾枝与收回；`World.drawTrees` 用现有樱花/季节树贴图和大小表示阶段；`refreshFurnitureCollision` 将树干接入寻路与碰撞，`outdoorLife.tick` 可让环境树轻摆。轻摆不是本源的玩家摇树、落果、倒树或树叶状态机。
- 现有 `tests/cottage-building-store.test.cjs`、`tests/garden-building.test.cjs` 验证树对房屋、花园的占地约束；不能据此称果树生长、产果或砍伐已验收。本次为文档解析，没有新增测试结果。

## 全部显式方法对应表

行号以本次 SHA 对应的源为准。下表“目标”中标注“建议”的路径/函数尚未创建，不是完成证明。

| # | 源行与签名 | 源行为、分支与依赖 | 当前目标、状态及缺口 |
|---|---|---|---|
| 1 | 138–141 `FruitTree()` | 委托 `this(null)`；仍进入完整初始化、精灵读取。 | **未实现**。现有 `plantTree` 是存档命令，不是带空目录 ID 的运行对象构造；建议新果树实例工厂统一处理默认值和缺数据。 |
| 2 | 143–151 `FruitTree(string id, int growthStage=0)` | `TerrainFeature(needsTick:true)`；记录 ID/阶段，用阶段换剩余日；随机左右翻转，加载精灵。 | **未实现**。当前实例只有本产品树种/种植日期，未存五阶段、剩余日、翻转、健康等。建议 `game/ported/farming/fruit-tree-state.mjs` 实例工厂；须正式 store 消费才算接入。 |
| 3 | 153–171 `initNetFields()` | 注册 13 个网络字段；`treeId` 可见变化事件触发 `loadSprite`。依赖 Netcode、基类字段。 | **未实现**。建造 store 本机 revision 只防本地陈旧提交，不等于字段网络同步；需实例状态、权威共享事务及 ID 改变的渲染失效处理。 |
| 4 | 173–176 `GetSpriteRowNumber()` | 取数据 `TextureSpriteRow`；目录缺失默认 0。 | **未实现**。`drawTrees` 没有果树目录行映射；建议自有果树图集元数据与错误回退，不照搬原图集。 |
| 5 | 178–193 `loadSprite()` | 目录纹理优先，默认 `TileSheets\\fruitTrees`；仅空纹理或资源名变化时加载；异常记录 ID/路径。 | **未实现源语义**。Phaser 预加载庭院树是现有引擎资源机制，但没有果树按目录选材、缓存失效、缺图回退与错误记录。原素材路径仅作解析，不能冒充自有资源。 |
| 6 | 195–198 `isActionable()` | 恒 true。 | **相似入口，未转换**。正式上下文只有拾枝等；需新果树可交互判定与近身摇树入口，不能单以点击树调用上下文算完成。 |
| 7 | 201–204 `IgnoresSeasonsHere()` | `Location?.SeedsIgnoreSeasonsHere() ?? false`；温室/岛屿等由位置实现提供，不由果树名或石地标记推断。 | **未实现**。现有只有农场全局季节；建议显式位置上下文 `ignoresSeasons`，并在正式地点接入。 |
| 8 | 206–210 `getBoundingBox()` | 树所在格换算 64×64 实体碰撞。 | **适配基础已存在，源规则未接入**。`treeObstacles` 当前 48×48 且自种树固定碰撞；可继续 Phaser 坐标适配，但需与果树死亡、树桩和通行状态绑定。 |
| 9 | 212–220 `getRenderBounds()` | 桩或阶段<4：64×128；完整树：192×448，向上扩展 5 格。 | **未实现**。现有 `setDisplaySize` 不是源渲染范围/剔除计算；需自有树冠、树干、果层与各阶段边界。 |
| 10 | 222–231 `performUseAction(Vector2 tileLocation)` | 非正在摇、非桩、阶段≥3且非冬树时叶响；始终调用 `shake(...,false)` 并返回 true。 | **未实现**。`gatherTree` 直接给木材；需接上下文、人物摇树动作/音效以及果实真实转移。 |
| 11 | 233–342 `tickUpdate(GameTime time)` | `destroy` 返回移除；alpha 回复/玩家树冠后遮挡最低0.4；摇摆方向与振幅衰减；雷击烟；倒树角度加速，越90°转落地、90–119叶、木材/树液掉落；死亡标记；逐叶运动与落地删除。 | **未实现**。`outdoorLife` 装饰轻摆不能算此状态机；建议独立运行时动画/事件适配，保存逻辑与帧动画分开，掉落只结算一次，支持减弱动态。详见下文。 |
| 12 | 345–358 `GetQuality()` | 雷击或 `daysUntilMature>=0` 返回0；否则按成熟后的112日年龄档映射0/1/2/4。 | **未实现**。没有果实品质、负剩余日或带品质库存；建议纯规则先明确定界，然后与实际收果库存绑定。 |
| 13 | 360–434 `shake(Vector2 tileLocation,bool doEvenIfStillShaking)` | 阶段≥3非桩且静止/强制可摇；根据玩家侧向定方向；成熟树有落叶机会；仅该坐标仍指向自身时释放所有果实/雷击煤块，再清空；桩改为100ms抖动。 | **未实现**。必须持有当前实例身份、防重复清空/发物及3个果位视觉；新 `shakeFruitTree` 命令与动画事件建议同一可回滚事务。 |
| 14 | 436–443 `isPassable(Character c=null)` | 只有 `health<=-99` 时可通行。 | **未实现源状态**。现有树直到 `removeTree` 才从障碍列表消失，未经历树桩或死亡过渡；果树碰撞应根据生命状态计算。 |
| 15 | 445–461 `IsTooCloseToAnotherTree(Vector2 tileLocation,GameLocation environment,bool fruitTreesOnly=false)` | 含中心的5×5扫描；有 FruitTree 即阻止；`fruitTreesOnly=false` 时普通 Tree 也阻止。不在此方法内核实其他对象或世界边界。 | **未实现**。当前允许邻格树干接边，是不同规则；建议网格级扫描，并明确包含原树、玩家树及不同类别，不能只量图片距离。 |
| 16 | 463–485 `IsGrowthBlocked(Vector2 tileLocation,GameLocation environment)` | 检查8邻格；忽略角色/玩家；空 HoeDirt 例外；其他占用若物品是 `(O)590` 例外，否则阻生长。 | **未实现**。`checkTreePlacement` 仅种植时全局占地校验，成熟倒计时不会逐日暂停；建议每次跨日按当前场景占用求值，覆盖家具/作物/空耕地等。 |
| 17 | 488–495 `GetData()` | 调 `TryGetData(treeId)`；缺失返回 null。 | **未实现**。`TREE_TYPES` 不含果树目录。建议不可变果树注册表与 nullable查询，缺目录不能凭空发果。 |
| 18 | 501–509 `TryGetData(string id,out FruitTreeData data)` | null ID => false/null；否则 `Game1.fruitTreeData.TryGetValue`。 | **未实现**。需要明确未知 ID 路径和目录读入；不能把两种本产品装饰树声明成果树数据迁移。 |
| 19 | 512–515 `GetDisplayName()` | 对 DisplayName 解析 token，可空后退错误物品名。 | **未实现**。现有中文名字是常量；可适配成自有本地化字符串/受限令牌，不执行外部表达式。 |
| 20 | 517–558 `dayUpdate()` | 死树标记destroy；雷击计时减1、结束时清果；算8邻格阻碍，未堵或已成熟则最大28截顶、减 `growthRate`、换阶段；幼树被堵发提示；桩清果，否则尝试加果。 | **未实现**。现有按日期差直接长大，无法暂停或逐日同步产果；建议跨日命令统一更新果树及库存，阶段、果量、通知一次保存。详见日序表。 |
| 21 | 562–576 `GrowthStageToDaysUntilMature(int growthStage)` | >4先截4；4=>0、3=>7、2=>14、1=>21、其他=>28（含负数）。 | **未实现**。当前7日三阶段不等价；此规则可先迁为纯函数并覆盖边界，但未正式使用前只计纯规则。 |
| 22 | 580–590 `DaysUntilMatureToGrowthStage(int daysUntilMature)` | 从4向0找首个满足剩余日≤该阶段上限的阶段；负数/0=>4、1..7=>3、8..14=>2、15..21=>1、22及以上=>0。 | **未实现**。需要存实际剩余日而非仅日期差；不要把 >28 归1或把负值拒绝，源负日数用于品质。 |
| 23 | 593–612 `TryAddFruit()` | 非桩且阶段≥4；当季或雷击且不是冬树；果列表<3；遍历目录Fruit，第一次创建成功就加1并return true，否则false。 | **未实现**。需果列表、产果目录、季节/雷击上下文及同次只增1；不是按Fruit条目数一次长多个。 |
| 24 | 617–640 `TryCreateFruit(FruitTreeFruitData drop)` | 先概率，再条件（免季节地点略过季节查询键），再条目Season；随机物品查询解析并记录错误；创建成功赋当前品质。 | **未实现**。需要注入随机源、条件判定、受限物品查询及带品质物品；条件未知不能当true；不把GameStateQuery字符串直接eval。 |
| 25 | 643–650 `IsWinterTreeHere()` | 地点不免季节且本地Season==Winter。 | **未实现**。当前冬季换贴图只体现外观，未驱动产果/雷击例外/叶声；正式需同一上下文。 |
| 26 | 653–672 `IsInSeasonHere()` | 免季节地点先true；否则目录Seasons非空且包含当前本地季节才true，缺目录/空集合false。 | **未实现**。装饰树常开不代表果树全季；应传本地季节，不只取全局日期。 |
| 27 | 675–682 `seasonUpdate(bool onLoad)` | 非当季且不是读档时清果；读档不清果；返回false（不移除树）。 | **未实现**。需要换季时调用，区分读档；不能一加载非当季就销毁持有果实。 |
| 28 | 684–930 `performToolAction(Tool t,int explosion,Vector2 tileLocation)` | 死树/武器拒绝；成熟树斧伤/爆炸、先落果、附魔、树干→树桩→残骸/树苗；阶段3独立伤害表和随机木屑；阶段1/2工具/爆炸；阶段0工具名检查。 | **未实现**。`removeTree` 无条件返木不是砍伐；需工具升级、伤害、阶段、掉落与归属、防重复回收。详见工具分支表。 |
| 29 | 932–955 `drawInMenu(SpriteBatch,Vector2 positionOnScreen,Vector2 tileLocation,float scale,float layerDepth)` | 幼树阶段源矩形；成熟树干/冠分层，方向翻转与摇角；桩/倒树影响绘制。 | **未实现**。建造预览目前只显示庭院树；建议使用统一自有果树帧描述，与正式场景共用，不能直接拷贝原美术坐标。 |
| 30 | 957–1017 `draw(SpriteBatch spriteBatch)` | 位置季节/行号选帧；温室石地背景；幼树位置偏移、翻转、摇角；成熟根/冠/桩不同深度，雷击灰色和alpha；三个果位使用物品图标（雷击煤）；逐叶。 | **未实现**。当前单图加缩放/换季无果层、桩、年龄五阶段、遮挡透明、雷击或倒树。需配套原创/授权素材并实际视觉验收。 |

## 两个属性与状态字段

| 属性 | 源行 | 行为与对应状态 |
|---|---|---|
| `string textureName {get;private set;}` | 122 | 自动属性，只有 `loadSprite` 成功载入后更新；用于避免重复加载。当前预加载texture key并非此数据目录缓存。 |
| `bool GreenHouseTileTree {get;set;}` | 126–136 | getter返回 `greenHouseTileTree` 的bool值；setter写其 `.Value`。**表示温室石地绘制标记，不能代替 IgnoresSeasonsHere()。**当前未存、未用。 |

必须纳入新实例或明确替代的状态：`growthStage`、`treeId`、`daysUntilMature=28`、`fruit`、`struckByLightningCountdown`、`health=10`、`flipped`、`stump`、`greenHouseTileTree`、`shakeLeft`、`falling`、`lastPlayerToHit`、`growthRate=1`。其中13项为源网络字段。`obsolete_treeType` 与 `obsolete_fruitsOnTree` 是旧源存档保留字段，不代表本项目必须导入原版存档；是否支持原版导入须另行确认。`texture`、`textureName`、`destroy`、`shakeRotation`、`maxShake`、`alpha=1`、`leaves`、`shakeTimer` 是资源/帧状态，不能用每帧写localStorage代替渲染内存状态。

## 日序、空间与产果关键分支

1. **不是浇水树，也不是只等28日**：源没有日浇水条件；幼树可被8邻格占用暂停。已成熟 `daysUntilMature<=0` 即使周围堵住仍继续减少倒计时，积累树龄品质。`growthRate>1` 的源分支只读取值，实际减法始终减 `growthRate`，没有额外加成算法。
2. 日开始先处理雷击倒计时，减到0当日清空已有果；后面仍会走当季正常产果判断，所以不能实现成“雷击结束当日一律无果”。源外部雷击触发不在本文件，不能伪称已解析完整天气灾害系统。
3. 默认新苗28天，剩余日到21/14/7/0时分别变阶段1/2/3/4。第28次有效日更新先成熟，随后同日允许产第一果；不要再额外等一日。超28的剩余日在有效生长时先压到28再减速率；被堵时不做该截顶。
4. 幼树阻生长提示以 `growthStage!=4` 为条件。`dayUpdate` 死树先置destroy但没有立即return；忠实解析须记录后续仍可能执行，正式适配可通过生命周期约束避免向待删除树发果，但要注明差异。
5. 产果最多蓄3，每次 `TryAddFruit` 最多新增1；按配置顺序尝试，每个条目可因概率/条件/季节/物品解析失败跳过。无目录时不发果。果实新建时先赋品质，摇下/斧击时又按当前树龄 `GetQuality()` 决定掉落品质，不能只信果列表的旧品质。
6. `GetQuality`：成熟日0、负1..负111均普通0；负112..负223银1；负224..负335金2；负336以下铱4。C#负整数除负112向零截断，JS实现须使用正确整数商。雷击始终普通0。
7. 季节忽略来源是地点 `SeedsIgnoreSeasonsHere()`；可让 `IsInSeasonHere` 恒true、`IsWinterTreeHere` 恒false，产果条目Season限制略过，条件查询只略过季节键、其他条件仍须验证。不存在“温室所有条件都true”的规则。
8. 换季时非当季清果，但加载存档不清；本项目当前自动季节换图不能当seasonUpdate接入。
9. 树间距5×5与生长空间8邻格不同：前者 `fruitTreesOnly` 可排除普通树，后者不把玩家/角色当障碍，空耕地和特定可挖点例外。道路、水面、建筑可否种植还依赖调用方及 `FruitTreeData.PlantableLocationRules`，本文件本身不提供完整种植入口；不能为图省事把 `IsGrowthBlocked` 当所有种植条件。

## 工具与砍伐逐分支

| 分支 | 源行为与必须保留的区别 | 当前缺口 |
|---|---|---|
| 全局拒绝 | `health<=-99`直接false；`MeleeWeapon`直接false。这导致后面阶段1/2列出的武器类型在正常入口实际不可达，解析不能忽略前置return。 | 无生命/工具类别。 |
| 成熟树，斧头 | 斧声/碎屑、记录最后玩家；若场景该格仍是自身，先把果全部掉落、清果；再强制shake和算伤害。 | 无摇果、带归属掉落、工具升级。 |
| 成熟树，非斧 | 无爆炸就false；有爆炸继续；爆炸伤害=explosion，斧升级0/1/2/3/4伤害1/1.25/1.67/2.5/5，其余upgrade+1。 | 爆炸、伤害表未实现。 |
| 削木附魔 | 斧有ShavingEnchantment时，以damage/5概率额外落木，依赖附魔、概率和掉落，不是每砍固定+1。 | 附魔/随机额外掉落未实现。 |
| 首次砍倒成熟树 | 生命≤0且非桩：设stump=true、health=5、falling=true、按击打者一侧定方向。树干掉木/树液发生在后续 `tickUpdate` 倒下完成，不能在两处重复加物。 | 当前收回立刻删除，无倒树/桩/一次性事件。 |
| 桩被砍尽 | health=-100；视觉碎屑；单人/多人及伐木职业影响木材数量、树液归属；treeId非空时掉相同ID树苗，品质取当前GetQuality。 | 当前只返原成本木材，语义不同。 |
| 阶段3 | 工具BaseName包含`Ax`或爆炸；伤害升级0..4为2/2.5/3.34/5/10，其他等级默认1；木屑数量随机循环依赖伤害/采集等级及种子；死后掉树苗、碎屑并return true。 | 无阶段3、伤害/技能/随机掉落。 |
| 阶段1/2 | 爆炸直接true；斧名有声；Axe/Pickaxe/Hoe类型可移除，可能按采集等级掉木，再掉树苗；武器分支已被入口挡住。 | 三阶段替代不覆盖此分支。 |
| 阶段0 | 爆炸直接true；工具名包含Axe/Pick/Hoe时掉苗并true。这里源对 `t.BaseName` 无null防护；正式适配应拒绝空工具并记为健壮性修正，不能复制崩溃。 | 缺工具命令和种苗库存。 |

倒下完成（tickUpdate）还会按最后击打玩家职业产生约12或15木的资源碎屑、视觉碎屑、10树液，并为多人设置确定性随机；桩阶段另结算4/5/6木等分支，不能简单合并成固定17木，更不能把非资源视觉碎屑数量计入材料。数字12在不同 `createRadialDebris` 调用是碎屑类型或数量，须按实参位置核对，不能一概当12块木。

## 依赖闭环与下一实现顺序

已只为确认依赖读取 `StardewValley.GameData.FruitTrees/FruitTreeData.cs` 与 `FruitTreeFruitData.cs`；**未将它们宣称本任务完成文件**。前者包含 PlantableLocationRules、DisplayName、Seasons、Fruit、Texture、TextureSpriteRow、CustomFields；后者继承 GenericSpawnItemDataWithCondition，并新增 Season? 与默认1的Chance。还依赖 GenericSpawnItemData、ItemRegistry/ItemQueryResolver、GameStateQuery、Season、GameLocation/占用、HoeDirt/Tree、Tool/Axe/Pickaxe/Hoe/MeleeWeapon、Farmer/技能/职业、Leaf、Debris、Netcode、纹理/音效。

建议按同一正式果树闭环推进，而不是先扩充独立演示：

1. 建立果树目录适配与实例纯规则：五阶段、28日、负日树龄、季节/免季节、品质、产果列表。保留自有树种名称和产物ID；不复制原素材。配套测试覆盖所有临界值和概率顺序。
2. 把树实例与真实水果库存置于同一建造/世界事务，首次正式种植消耗真实树苗；日推进统一应用邻格检查、剩余日、季节清果、雷击倒计时及加果。用户允许旧游戏存档重置，可直接设计新schema，但健康键不得读取/清空。
3. 正式场景接入种苗→空间预览→人物种植→逐日五阶段→树上三果位→靠近摇树→库存加果→烹饪/宠物用途；这是可玩的首条果树链。尚无完整采集技能/附魔时明确保留未完成分支，不能将默认技能0包装成完整转换。
4. 接入斧工具、升级、逐击生命、倒树、树桩、回苗/木材/树液及一次性结算；后续共享权限须对同树revision/归属与资源原子校验。
5. 按现有2D方向生成/合法复用五阶段果树、四季树冠、根桩、倒树分层、果实图标/挂果、叶片/阴影、人物摇树与砍伐动作；正式网页实际视觉验收后才给素材完成状态。素材若经Lux3D/Blender生成，记录任务与源文件，不能把现有庭院树改名成果树算完成。

验收必须同时覆盖规则与正式调用：28次有效日成熟，被堵暂停/解堵续长，成熟后占用不阻年龄累积，库存最多3、每日最多1、同次摇树只发一次，换季/加载差别、温室和未知目录、品质边界、雷击结束顺序、全工具分支、人物位置/实例身份/陈旧提交、离屏/减弱动态以及合成健康数据不变。完成这些之前本文件维持“逐方法解析完成，玩法未接入/未验收”。
