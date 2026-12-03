# FruitTree 第一批：逐方法核心及同快照宿主

2026-12-03。本批对应 `FRUIT_TREE_SOURCE_METHOD_MAP.md` 的完整源解析：FruitTree.cs共1,018行、30个显式方法/构造器、2个属性。实际新增 `game/ported/terrain/fruit-tree.mjs` 与 `game/fruit-tree-host.mjs`，没有修改building-store/main、台账、健康数据，也没有新建试玩页。

本批在解析后立即提供可执行机制与接线宿主，不等待全部源文件解析。**运行核心和宿主已可调用，正式地图/存储接线与素材仍待主端处理；不称整文件已正式接入。**

## 复用与具体内容来源

沿用Phaser引擎、已有world-date总日数/日期反解、garden土地占用、furniture/tree碰撞、资源块/围栏保留占地、已有PlantableRule归一化。不开第二套日期或碰撞框架。Phaser没有本项目所需果树成熟/品质/采收模型，因此在引擎独立层实现指定行为，不把普通装饰树错误当果树系统。

本批唯一生产候选目录 `FRUIT_TREE_CATALOG.cherry` 是**CoupleFit自有临时配置**：庭院樱桃树，春/夏结果，每次1樱桃，28天五阶段，回收苗优先，否则4木制作种植；不是从原版拷出的完整果树目录。图集key `couplefit-fruit-tree-cherry` 是待主端提供的资源引用，当前未提供可用纹理文件，不假称美术已完成。本批不生成或加载原版美术，也不据用户提供的反编译副本授予开源许可。

回收苗按品质0/1/2/4依次选已有最低品质，生长速率=品质+1。这不是凭空编造：有限依赖核查 `Object.cs:6673–6677` 植树入口确实按sapling Quality+1设置growthRate；本批没有声称Object.cs已整文件转换。雷击4日依据 `Utility.cs:3402` 的赋值；天气选树/触发本身仍须实际天气系统提供。

## 主端可直接使用的宿主契约

```js
createFruitTreeLedger(calendar)
applyFruitTreeHostCommand(ledger, materials, command, {
  calendar, buildings, cottageLayout,
  occupiedPlots, emptySoilTileIds, roadTiles,
  playerPosition, actors, checkCondition
}) // -> {ledger, materials, outcome}
fruitTreeOccupiedPlots(ledger)
fruitTreeObstacles(ledger)
fruitTreeRenderIntents(ledger, calendar)
validateFruitTreeLedger(ledger)
validateFruitTreeWorld(ledger, {buildings,cottageLayout})
```

ledger结构：`{schemaVersion:1,nextId,lastDay,lastSwingTicker,trees,inventory,lastOutcome}`。树实例保存id/dataId/tile、growthStage/daysUntilMature/growthRate、fruits、雷击、health/stump、翻转/温室石地标记、摇动/倒伏及最后击打者等状态。inventory按 `itemId@quality` 保存实际数量，例如 `cherry@0`、`sap@0`、`sapling:cherry@4`；木材直接合入同次返回的building材料。不要另写新localStorage key。

commands：

- `{type:'plant',dataId:'cherry',tileId}`：合法空草地、演员不占用、与普通/果树两格间距；扣已有回收苗或4木，真实实例新增。
- `{type:'advanceDay'}`：依据calendar推进尚未处理的天数；自有目录季节、逐日阻生长、树龄/品质、雷击结束清果、最多3果/每日最多1果；相同lastDay不重复长果。
- `{type:'shake',id}`：近身摇树，真实果实清空并以当前树龄品质入同ledger库存；雷击时收煤；不是给固定木材的旧拾枝系统。
- `{type:'tool',id,tool:'axe'|'pickaxe'|'hoe',swingTicker}`：宿主普通工具level0；swingTicker必须last+1，斧多次扣树干血→倒伏→树桩，挖幼苗按源阶段分支返苗/掉落。
- `{type:'finishFall',id}`：**引擎倒树动画终点**调用，落地木材/树液和falling=false同次返回；不是用户菜单一键刷材料，重复调用被拒。自动完成不要求玩家仍站在树旁。
- `{type:'strikeLightning',id}`：**天气宿主事件**设置4日雷击并清果，不能暴露给普通用户直接点取。

交互写入前仍需主端获取最新building/farm/path快照，校验同一building revision，持共享农场写锁，将ledger和materials一次存入正式building schema。这里的纯函数没有替代数据库权限或多人权威事务。所有返回均未直接写盘，异常丢弃结果后原输入不变。

`occupiedPlots`应含真实土壤和作物；`emptySoilTileIds`用来识别源“空HoeDirt不阻果树”的例外，不能不传便假称相同语义。角色不阻每日生长，但实际种苗必须给self/partner/cat三位位置与半径，避免树干压住人/猫。首批只农场室外，温室/岛屿ignoreSeasons在纯核心可传，宿主固定false，不能称温室场景已接。

宿主会先结算lastDay到calendar之间的果树日更，再处理实际命令；超4096游戏日要求分批处理，防止异常存档冻结网页。**跨日必须由主端同一可重试事务调度**，当前独立farm日期键与building键不能假装天然原子；若日历已先保存而果树失败，lastDay使后续重试补齐且不会重复发物，但这不等于联机事务已完成。

## 30个方法及两个属性实际映射

| 源成员 | 本批目标与实际边界 |
|---|---|
| FruitTree() / FruitTree(id,stage) | `createFruitTree`，显式id/位置、默认28日/10血；宿主提供确定随机翻转。无参数XML反序列化由主端加载验证替代。 |
| initNetFields | `FRUIT_TREE_NET_FIELDS`精确13项字段意图；实际持久化对象由validate/host提供。没有实现C#Netcode、字段网络事件或权威联机。 |
| GetSpriteRowNumber / loadSprite | `fruitTreeTextureIntent`返回row/texture/needsLoad；由引擎真正加载、自有错误图/资源失败处理，未冒称资源已存在。 |
| isActionable | `fruitTreeIsActionable`恒true，实际上下文入口主端接。 |
| IgnoresSeasonsHere | 核心`ctx.ignoreSeasons`显式布尔；农场host固定false，其他位置宿主将来映射真实地点。 |
| getBoundingBox / getRenderBounds | `fruitTreeBoundingBox`/`fruitTreeRenderBounds`，格碰撞与树冠范围分开，支持48格。 |
| performUseAction / shake | `fruitTreeUseAction`/`shakeFruitTree`，摇角方向/果清空/煤替换/落叶声意图、桩抖动；宿主同事务收果。传入playerX为格空间。 |
| tickUpdate | `tickFruitTree`，透明遮挡、摇幅衰减、倒树加速、终点一次奖励、负timer、烟/叶意图；具体叶片数组/纹理粒子由引擎处理，不每帧写localStorage。 |
| GetQuality | `fruitTreeQuality`：负112/224/336日阶梯0/1/2/4，雷击普通；实际摇果/回苗入库保存品质。 |
| isPassable | `fruitTreeIsPassable`，health≤-99时可通行；host obstacles一致。 |
| IsTooCloseToAnotherTree | `fruitTreeTooClose`，5×5、fruitTreesOnly、普通树分类；种植实际调用，含原场树/玩家树。 |
| IsGrowthBlocked | `fruitTreeGrowthBlocked`，8邻格、排除角色、空HoeDirt与物品590例外；host占用解析实际调用。 |
| GetData / TryGetData | `fruitTreeData`/`tryGetFruitTreeData`，nullable目录、未知不产果；不会虚构原目录。 |
| GetDisplayName | `fruitTreeDisplayName`，明确parseText回调、无eval、缺数据自有错误名。 |
| dayUpdate | `fruitTreeDayUpdate`：雷击先减、结束清果、幼树阻生长/成熟继续年龄、growthRate、桩清果/尝试增果；host逐日调用。 |
| GrowthStageToDaysUntilMature / DaysUntilMatureToGrowthStage | `fruitTreeGrowthStageToDays`/`fruitTreeDaysToGrowthStage`，28/21/14/7/0与负数树龄。 |
| TryAddFruit / TryCreateFruit | `tryAddFruitTreeFruit`/内部`produceFruit`，按目录顺序首个满足概率/条件/季节/ItemQuery成功条目增1；容量3；免季节只略季节条件，其他条件仍要求宿主判断。 |
| IsWinterTreeHere / IsInSeasonHere | `fruitTreeIsWinter`/`fruitTreeIsInSeason`，地点ignore优先、缺/空季节无结果。 |
| seasonUpdate | `fruitTreeSeasonUpdate`，非当季跨季清果、onLoad不清果、不删树；host跨季调用。 |
| performToolAction | `fruitTreeToolAction`，成熟/阶段3/阶段1–2/种子、工具名与类型区别、爆炸、升级伤害、附魔、树干/桩/回苗/木材树液、职业/多人参数；host目前普通斧无附魔，不假装技能内容都已接。 |
| drawInMenu / draw | `fruitTreeDrawIntent({menu:true|false})`，阶段/季节/翻转/透明/灰化/树桩/倒伏/温室石地/挂果三实际坐标/纹理行/深度意图；引擎与素材仍待接。 |
| textureName属性 | `fruitTreeTextureIntent(previousTextureName)`的needsLoad与引擎缓存，原读写属性不直接序列化Texture对象。 |
| GreenHouseTileTree属性 | 实例greenHouseTileTree + `setFruitTreeGreenHouseTile`；仅石地绘制，不代替ignoreSeasons。 |

## 源行为与明确适配差异

- 树干砍尽后先保留falling=true、树桩5血；落地12木+10树液一次结算。若倒下尚未完成就砍尽桩，保留falling待落地，不提前删树丢失12木；落地后再清死树。桩普通单人5木/1树液、多人4木/1树液；职业加成分别6/5。无工具爆炸分支按源2树液且不发桩木。
- 工具level0..4、其他等级、阶段3特殊默认伤害1、几何随机木屑均实现；随机流异常最多4096次木屑抽样后抛错，避免源无限循环冻页。源无效空工具会访问BaseName崩溃的分支改成无效操作，明确健壮性修正。
- 核心输出drop用本产品语义ID wood/sap/coal/sapling:dataId，host樱桃目录用cherry；不是直接沿用原版物品注册表。ItemQuery/条件由显式callback负责，生产host只接自有单一固定果条目；任意第三方复杂Query不会被静默当已支持。
- 核心world/effects没有包含原版90–119片树叶的每帧像素位置、原声效或烟贴图；返回粒子/声音/绘制意图，由Phaser实现。source叶片未落完时延迟删除可传`leavesRemaining`；未传默认0，不能宣称完整落叶动画已完成。
- 使用项目确定性PRNG，不宣称与原版.NET Random逐值相同；装饰粒子的随机不全部复刻源全局流。实际资源概率/阶段/上限由机制保持，不能靠反复刷新重抽产果。
- 源growthStage允许异常负/超阶段等未校验值，本适配构造限制合法并截顶4；生产host只新苗stage0。源码obsolete_treeType/obsolete_fruitsOnTree为原存档保留字段，本项目没有原版存档导入，未伪造XML兼容。
- NetFields/场景加载回调、角色真实摇树/砍树动作、音效、粒子、素材、地图碰撞与GUI调用、完整温室/岛屿、多人权威权限均未验收，必须在主端逐项接入。

## 必要验证，未扩测试矩阵

按用户最新“优先转换接入、减少重复测试”要求，本批未新增成排测试文件，仅执行两模块`node --check`与一条实际纯宿主守恒smoke：12木→4木种苗→30个真实游戏日（跨春夏）→树蓄3樱桃→摇树入cherry@0共3→10次普通斧砍倒→落地木材12/树液10→5次斧砍桩→最后木材25、树液11、回收苗1；重放finishFall拒绝，所有调用前后确认原输入未被改写。该链通过。它不是正式手机地图/动画或联机验收，未生成素材截图。


## 正式接线批次：建筑 schema13 / 2026-12-03

- `building-store` 增加 `supportsFruitTrees` 和 schema13.fruitTrees，果树状态、果实/种苗库存、材料消耗及掉落一次写入原建筑 key；普通 Tree/Fence/矿石/厨房/室内数据保留，不重置健康数据。旧客户端不能读写 schema13。
- 正式建造类别的树种下拉增加“庭院樱桃果树”，复用种树按钮；目标浮层提供摇果、斧砍/清桩，角色先靠近并播放既有手工动作，动作结束锁内重验所有版本及位置。倒伏渲染的 terminal callback 在同锁事务内提交 finishFall，重放不得重复领木。
- 果树加入农田、道路、家具、普通树、围栏、资源块、搬屋占地及寻路碰撞；空耕地由正式土壤投影传给生长例外。附近伙伴/猫仍会阻止种植。
- 每次正式 advanceDay 在现有农场锁内顺序结算农场和建筑；两 key 不是原子事务。建筑日更新失败明确提示，下次果树动作按 ledger.lastDay 补齐，重复同日不产果。没有虚构跨设备事务。
- 28天阶段、当季产果上限3、跨季、年龄品质、种苗品质生长率、雷击恢复与工具分支使用核心；雷击 host 命令已支持，但当前地图无雷暴事件生产者，不宣称玩家已遇到雷击。温室、职业、附魔与多人权威仍待对应系统生产真实上下文。
- 临时阶段树使用现有 seedling / 樱花树及季节树纹理，果实暂借 strawberry 小图；明确不是最终樱桃美术。摇摆/倒伏复用 Phaser Tween；host 在工具/摇树提交后归零 transient maxShake/shakeRotation，由本地 Tween 接管，防止未逐帧写存档导致永久不能再摇果。
- 果实、树液、煤、各品质回收苗展示在树种类别收纳，回收苗下次种植优先消耗；尚未映射食谱、健康奖励或交易，不虚构用途。
- 必要证明：正式 building-store 一条链通过，12木→种苗8木→30日跨春夏挂果3→摇树收纳3；普通 Tree settle 再写保留 schema13，能力不足拒绝且原 bytes 不变。构建3.65s。唯一390×844 Chromium真实树种下拉→种下树苗链通过：schema13、木12→8、daysUntilMature28、实际1个场景sprite，健康哨兵未变，pageerror空；截图 `/tmp/couplefit-fruit-live.png`。第一次合成站位的伙伴占格被正确拒绝且未扣材料，移动合成演员后重跑同例，未降低规则。
