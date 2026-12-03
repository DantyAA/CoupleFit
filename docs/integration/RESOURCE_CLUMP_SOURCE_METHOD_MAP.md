# ResourceClump.cs 逐方法解析与正式接入差距

审计日期：2026-12-03。完整读取用户提供的 `../StardewValleyDecompiled/Stardew Valley/StardewValley.TerrainFeatures/ResourceClump.cs`，**500 行 / 16961 字节**，SHA-256 `920e5220c3b25dec1227530f1190de88fc63ede9f3566ea289bdfaec0d4e8ba5`。

**本文件解析完成；完整转换/正式接入未完成。** 显式可调用成员 **13 个 = 2 个构造器 + 11 个方法**；另有 **1 个行为属性 Tile、2 个访问器**。没有局部函数、匿名回调、嵌套类或运算符。下表逐项列出全部成员，常量及网络字段另列，不将普通字段算成方法。此次只新增本报告，不修改全局台账、代码、素材或存档，不提交。用户已允许重置游戏开发存档，后续不必为旧游戏档投入迁移；该授权不包含夫妻健康、认证账号或健康积分数据。

## 当前 CoupleFit 代码证据

- `game/building-store.mjs:41` 的 `RESOURCE_NODES` 只有四个固定采集点：两处 wood 每次3份/3游戏日冷却、两处 stone 每次2份/2日冷却；没有 ResourceClump 实例、宽高、生命值、工具命中、损坏状态或掉落表。
- 同文件 `gather:306` 校验节点ID、玩家100世界像素内、游戏日回退与冷却、容量；直接给材料并写下一可采日期。此处是独立设计的拾取循环，不是砸石头或砍大树桩转换。
- `game/main.js` 的 `gatherResource`（本次约617行）播放通用 harvest 人物动作，结束后在场景修订检查下提交固定资源；`drawResources`（约438行）石料画70×55图，显示冷却文字。画面石头不是可逐击破坏的大石块。
- `resourceNodeVisible`（约604行）石料被农田/家具占位则隐藏；固定树关联节点随原树移除消失。`refreshFurnitureCollision`（约437行）的导航/物理障碍仅房屋、池塘、家具、树，**没有把这些石料节点作为 ResourceClump 足迹加入**。建房占用检查有资源点半径35，不能据此宣称日常碰撞已覆盖。
- `game/tool-rules.mjs` 已有四类工具和0..3升级、纯升级成本与单格斧/镐候选范围，但注释明确“未来障碍强度规则”。`main.js` 未导入调用 `toolFootprint` 或斧/镐命中状态；`tool-upgrade-view.mjs` 默认 `available=false`。`farm-calendar-store.mjs` 有 upgradeTool 命令分支，不代表资源石块能用工具等级破坏。
- 建筑材料 `{wood,stone}` 和经营/采集库存 `driftwood/pebble/wildFiber` 目前有不同承载，不能把硬木/矿石简单写入不存在的键就算接入。升级成本为CoupleFit自有规则，非原版具体费用。
- `tests/building-store.test.cjs:105–141` 覆盖原固定节点冷却/距离/上限/日期；不覆盖此源文件多击、门槛、掉落、占地、摇动或联网。本次仅文档读取，无新增运行时验证，不宣称这些功能测试通过。

## 全部 13 个显式可调用成员

状态：`未接入`=无对应正式流程；`部分对应`=仅有相关概念；`引擎替代待验收`=可用Phaser实现底层能力，但尚未覆盖源行为。没有成员在本报告获得全分支正式验收。

| # | 源声明行、签名 | 原行为、关键分支与依赖 | 目标与实际状态、缺口 |
|---|---|---|---|
| 1 | 73 `ResourceClump()` | TerrainFeature(needsTick:true)，其余网络字段保留默认值。 | 未来资源对象创建/场景初始化；未接入对象生命周期，当前RESOURCE_NODES静态。 |
| 2 | 78 `ResourceClump(int parentSheetIndex, int width, int height, Vector2 tile, int? health=null, string textureName=null)` | 默认构造后设置宽高、索引、左上Tile、自定义纹理名；health显式值或默认表；loadSprite。无本地宽高/血量合理性校验。 | RESOURCE_NODES{x,y,kind,amount,respawnDays}；部分对应。没有大小/种类ID/生命和自定义贴图契约。 |
| 3 | 90 `initNetFields()` | 基类初始化，注册width/height/parentSheetIndex/health/netTile/textureName共6字段。 | 本机store revision；未接入动态资源对象网络状态或权威同步，revision不等于Netcode。 |
| 4 | 99 `GetDefaultHealth(int parentSheetIndex)` | 600/672→10；148/602/622→20；752/754/756/758→8；其他→1。virtual可由GiantCrop覆写。 | 无血量；未接入完整种类表和继承扩展。 |
| 5 | 120 `isPassable(Character c=null)` | 始终false，不看角色/health/阶段。 | 固定资源点未加入实际移动碰撞；未接入。建房占用圈不等于通行规则。 |
| 6 | 125 `performToolAction(Tool t, int damage, Vector2 tileLocation)` | t空或同swingTicker跳过；先记录ticker，再算power=max(1,(升级+1)×.75)；按索引检查斧/镐与门槛并声效提示；绿苔44/46任意非空工具；扣血；Shaving斧对600/602按power/12概率额外硬木；4..8纯视觉碎屑；health<=0调destroy，否则shakeTimer100且NeedsUpdate。传入damage未使用。 | gatherResource/固定gather命令；部分对应，仅动作后给物。缺逐击扣血、工具判定、门槛、同挥去重、附魔、伤害与破坏分派。详见分支表。 |
| 7 | 236 `destroy(Tool t, GameLocation location, Vector2 tileLocation)` | 先5%解锁区域秘密笔记；按种类硬木树桩/横木、石块、陨石、苔藓块分别给经验/统计/物品/职业随机/广播效果；大多数种类t空false，44/46仍可空工具掉物；未知索引false。返回true由调用者负责移除，本方法自己不删除地图对象。 | 固定gather + 单独原树删除；未接入同对象破坏/奖励/地图移除与命令幂等。不能把Tree的普通树桩当ResourceClump大树桩。 |
| 8 | 426 `getBoundingBox()` | 左上Tile×64；width×64、height×64的全占地矩形。 | Phaser导航/家具碰撞可复用；引擎替代待验收。当前资源只有视觉大小，无全矩形实例足迹。 |
| 9 | 432 `occupiesTile(int x, int y)` | x>=tile.X且x-tile.X<width，y同理；左上含、右下不含。 | 农田/摆物/寻路/点击目标查询未来统一占地；未接入。不能仅测距中心就覆盖多格物体。 |
| 10 | 442 `draw(SpriteBatch spriteBatch)` | texture空先load；按parentSheetIndex取16px格左上，sourceRect扩到width×16,height×16；世界Tile×64位置；shakeTimer>0时X+=sin(2π/timer)×4；4倍绘制、tileY/X深度。 | drawResources的70×55固定图；部分对应，无多格图集、命中晃动和实例深度。需替为CoupleFit统一素材，不复用原精确图集坐标。 |
| 11 | 460 `loadSprite()` | 非null textureName用content加载；否则全局objectSpriteSheet；无catch。 | Phaser preload/texture key；引擎替代待验收，无每个资源种类纹理/错误策略。 |
| 12 | 465 `performUseAction(Vector2 tileLocation)` | 只接受“刚右键”且忽略非鼠标长按；否则haltAfterCheck=false/返回false；602/672/622显示横木/巨石/陨石说明并true；其他false。 | 上下文浮层可替代鼠标右键兼容触屏；未接入这些对象介绍/检查语义，不能增加常驻资源按钮替代。 |
| 13 | 488 `tickUpdate(GameTime time)` | shakeTimer>0扣ElapsedGameTime.Milliseconds；否则NeedsUpdate=false；始终返回false，不自行移除。 | Phaser update可复用；未接入资源实例摇动。需确认使用真实delta而非照搬Milliseconds分量导致长帧异常，并记录差异。 |

## 行为属性：1 项、2 访问器

| 属性/访问器源行 | 行为及依赖 | 当前目标与状态 |
|---|---|---|
| 61 `override Vector2 Tile`；63 `get` | 返回netTile.Value，非TerrainFeature普通Tile字段。 | 固定点{x,y}部分对应；未有多格对象左上格/网络绑定。 |
| 61 `override Vector2 Tile`；67 `set` | 赋netTile.Value；不会在此自行更新Phaser碰撞/导航或验证位置。 | 未来资源实例位移/生成事务；未接入。适配应联动占地与渲染，不允许移动仅改贴图。 |

## 种类、工具门槛、血量与真实掉落

常量共有9个命名ID；另在方法中处理未命名的44、46。伤害源为工具等级，不是传入damage参数。

| parentSheetIndex | 默认health | 接受工具与最低等级 | 破坏后的主掉落及差异 |
|---|---:|---|---|
| 600 stump | 10 | Axe>=1 | 硬木2；职业12有50%再+1；25采集经验；本机玩家StumpsChopped+1；10%种子292、任务规则下25%豆890。 |
| 602 hollowLog | 20 | Axe>=2 | 硬木8；职业12固定升10；同类经验/统计/随机种子/任务掉落。 |
| 622 meteorite | 20 | Pickaxe>=3 | 386×10、390×8、749×2，基于gameID+X+Y×983728的独立Random以25%给74；单双人实现路径不同但主数量一致；无此处挖矿经验调用。 |
| 672 boulder | 10 | Pickaxe>=2 | 390石15；声音/石屑/广播破碎动画。 |
| 148 quarryBoulder | 20 | Pickaxe>=3 | 390石10；门槛与622相同，掉落走石块分支；不能误当最低2级。 |
| 752 mineRock1 | 8 | Pickaxe，未加最低等级 | 390石10，破碎色(188,119,98)。 |
| 754 mineRock2 | 8 | Pickaxe，未加最低等级 | 石10，破碎色(168,120,95)。 |
| 756 mineRock3 | 8 | Pickaxe，未加最低等级 | 石10，破碎色(67,189,238)。 |
| 758 mineRock4 | 8 | Pickaxe，未加最低等级 | 石10，破碎色同756。 |
| 44 / 46（苔藓资源块） | 1（default） | 任意非空工具；不检斧镐类型 | Moss 2..3 + 771 2..3；同日/坐标播种5% MossySeed；工具使用者15采集经验；固定2×2草叶动画，并不使用实例width/height决定动画格数。 |
| 未知索引 | 1 | switch无default拒绝，因此任意非空工具仍扣血/木屑 | destroy default false，未移除/未主掉落。转换要显式选择支持目录或报错，不应擅自把未知索引视为正确处理完成。 |

物品ID在本文件只是ItemRegistry调用，具体显示名/用途不由此文件定义。正式适配前必须核查物品目录并映射到CoupleFit真实库存；尚未建立目录的物品保持待接，不以原ID字符串空壳宣称完成。

## 易漏分支、顺序和实现陷阱

1. **每挥一次只命中一次**：lastToolHitTicker是实例瞬态整数，默认0；t.swingTicker相同直接return，即使上次是错误工具/等级不足也占本次ticker。原代码先更新ticker再检查工具；转换需按actor/command标识设计，避免两个玩家ticker碰撞，同时保留一次挥砍覆盖多格不重复扣血。不能只在动作末尾写库存而不存生命值。
2. **伤害**：upgrade0→1、1→1.5、2→2.25、3→3、4→3.75（公式无限级别，但目标现目录0..3）；工具门槛独立。damage参数未用，资源块不提供Tree的爆炸参数分支。不可拿Tree斧伤害表或普通石2份直接套。
3. **摇动时长覆盖**：矿石752..758和苔藓44/46分支先设500ms（前者也NeedsUpdate=true），但幸存时统一覆盖100ms。致死则直接return destroy，源不执行末尾100ms。不可把500当所有命中的最终时长。draw的sin(2π/timer)不是按总历时标准正弦；若改成Phaser自然衰减需记录引擎差异并验收。
4. **位置/占地**：getBoundingBox用Tile左上，非中心点；width/height是格数；occupiesTile右/下开区间。damage/drop所传tileLocation可能来自工具格，不一定等于Tile；未明确调用方前不要擅自把奖励坐标与对象左上混用。多格资源的命中、导航、开垦、播种、建造、道路、花树、房屋摆放要查询同一占地。当前“农田出现就把石头隐藏”不能保留为完成状态。
5. **破坏不自删**：performToolAction仅返回destroy结果，destroy也不删地图容器；TerrainFeature/调用方负责remove。调用destroy两次可重复发物，源未含命令账本幂等保护。正式网页必须在同事务提交health→destroyed/removed与掉落，防双击/多格/重放/两人同时打最后一下；必要架构补齐不算原源文件自带防重。
6. **硬木**：600/602先工具非空；本机砍桩统计、工具玩家经验与职业；单人按gameID/day/X×7/Y×11播种，多人按X×1000/Y播种。多人和单人硬木散落代码相同，不能当第二份奖励；纯装饰radialDebris不可计库存。Shaving每次有效斧击还有power/12概率额外硬木，可在非致死一击产生，与主掉落独立。
7. **石块**：672为15，其余148和矿洞石10；多人按最后工具玩家ID归属，单人radialDebris `resource:false,item:true`仍是真物品，不能因为resource=false全部当视觉忽略。这里只播放破碎/碎屑，没有石块挖矿经验增加，不得编造源规则。
8. **陨石**：主掉落三个类别和25%74独立于游戏日，随机构造有(int)gameID截断及整数运算语义；若需跨语言可复现必须显式定义整数范围/PRNG，而非JS Math.random宣称一致。5组爆炸图对应四格+中心，须生成自有视觉效果。
9. **苔藓**：44/46工具不限定、默认health1，不是Tree的hasMoss；destroy(t=null)也能给苔藓/纤维（经验空条件跳过）。固定2×2动画循环、2..3数量、5%种子必须分别核验。派生GiantCrop是独立文件/行为，不能凭XmlInclude就声称接入巨型作物。
10. **说明交互**：仅602/672/622右键说明；600、148、矿石没有源对应说明。移动端可用目标上下文“查看/工具”替代鼠标输入，不增加长底部工具清单；点选、靠近、挥工具三阶段需与现地图导航自然衔接。
11. **地图生成/刷新不是本文件职责**：ResourceClump没有dayUpdate/seasonUpdate、自动重生、随机生成或材料制作逻辑。当前2天刷新资源点不是从此文件转换得到的内容；生成/每日重置需读Farm/地点/事件源，不能擅自给所有大石/陨石加固定冷却。
12. **数据安全边界**：游戏开发档可重置；这不取消材料原子性、联网冲突或真实健康数据隔离。不能用删掉全部localStorage、数据库表等方式简化接入。

## 下一批接入建议与依赖队列

先建立正式地图资源块列表，持久化kind/格左上/宽高/health/已破坏与命令ID；采用Phaser现有矩形/静态碰撞/Tween/粒子能力，扩展当前命中与库存事务，避免另造渲染引擎。先实接大树桩600、横木602和巨石672的工具等级→多击扣血→摇动→破坏掉落→释放占地，再扩陨石/矿石/苔藓及稀有奖励。主链接入仍不等于整文件完成；只按实际分支更新台账。

已确认存在但本次尚未解析的依赖：

- `Stardew Valley/StardewValley.Tools/Axe.cs`、`Pickaxe.cs`：工具调用、挥动ticker、升级、命中多个格与调用者移除职责。
- `Stardew Valley/StardewValley/Tool.cs`：swingTicker、lastFarmer、附魔和动画事件时点。
- `Stardew Valley/StardewValley.TerrainFeatures/TerrainFeature.cs`、`GiantCrop.cs`：基类Tile/NeedsUpdate与派生资源覆写。
- ItemRegistry/物品目录、Debris/TemporaryAnimatedSprite、Utility随机、职业/技能、GameLocation资源集合与生成流程；须逐文件继续核查，不把本报告的依赖提及算作解析完成。

美术最少需与现认可2D风格一致的大树桩/横木/巨石/矿石/陨石/苔藓块独立透明图、命中碎屑、破碎效果与人物斧/镐动作；素材来源/授权与生成验收分别留记录。当前resource-stones单图没有这些分层；本次未生成素材、未新增第三方依赖。

必要验收：工具不足/错工具不扣血；同挥命中多格仅一次；门槛与完整伤害序列；同一末击只发一次；多格占用和破坏后地块释放；职业/随机固定输入；未知种类拒绝策略；剩余生命跨帧/重载；库存容量失败不丢资源；游戏重置不触及健康哨兵；实际移动端操作、视觉及联网并发分别证明，不以纯规则测试代替成品验收。
