# Tree 第一批：解析后立即写可执行规则并接建筑账本

2026-12-03。用户输入Tree.cs共1706行、46个显式成员，SHA-256 `8edb56c7d8c16d5bf3a72aa02286e4e856c86598aa1cdf31bedd430cbfa4c5f8`。逐方法原审计见 TREE_SOURCE_METHOD_MAP.md。本批不再等待其他文件解析：已经实际编写 `game/ported/terrain/tree.mjs`、`game/tree-growth-host.mjs` 并接入 `game/building-store.mjs` schema12。本文件不是后续计划替代代码。

当前结论：**规则机械主体及两种现有玩家树的建筑事务已接；正式地图动作、美术/环境/联网尚待主端验收，不能把整个Tree.cs标完整转换。** 固定原生装饰树仍有旧移除/拾枝入口，不冒充已替换为新源树。

## 实际提供的接口

`tree.mjs` 无I/O或全局游戏变量，提供：

- `createTree` / `validateTree` / `normalizeWildTreeData` / `treeData`。
- `buildWildTreeSeedLookup` / `resolveTreeTypeFromSeed`：物品元数据由宿主传入，可合格/本地ID索引多候选，不把任意字符串当种子。
- `treeChooseTexture` / `treeIsLeafy` / `treeIsInSeason` / `treeGrowthBlocked` / `treeMaximumGrowthStage`。
- `treeBoundingBox` / `treeRenderBounds` / `treeIsPassable` / `treeIsActionable` / `treeDrawPlan`。
- `extraTreeWood`：运气/采集/职业额外木规则。
- `applyTreeCommand`：day、entry、season、greenRain、shake、tool、lightning、fertilize、instantDestroy、tapper、tick。

输入必须是实际状态；输出 `{state,removed,drops,experience,stats,effects,spawns,tapper,handled}`，只是一笔待提交计划。源未包含的Netcode、ItemQuery、GameStateQuery、QuantityModifiers、剧情特殊掉落，由明确宿主接口提供，不假装存在原引擎。

`tree-growth-host.mjs` 给现有shade/blossom树提供：

- `createPlayerTreeState({id,kind,tileId,plantedDay},calendar)`。
- `upgradePlayerTreeState(record,calendar)`：将旧开发记录显式转换为目前已显示的年龄阶段，读取不写；新种植从源stage0开始。用户允许游戏开发档重置，此适配只为不突然改变现图的老树，不投入多层旧档迁移。
- `applyPlayerTreeCommand`、`settlePlayerTreeDays`、`finishPlayerTreeFall`。
- `createTreeInventory`、`validateTreeInventory`、`applyTreeHostDrops`。
- `playerTreeObstacles`、`playerTreeRenderPlan`。

## schema12与正式写入契约

`createBuildingStore({...,supportsTreeLifecycle:true})` 显式启用。schema12在schema11完整结构上保留fences、resourceClumps（可null）、garden、houseDesign、interiors，增加：

```js
trees: [{id,kind,tileId,plantedDay,settledDay,lifecycle}],
treeInventory: {sap,hardwood,moss,treeFertilizer,shadeSeed,blossomSeed},
treeProgress: {foragingExperience,TreesChopped,mossHarvested,lastOutcome}
```

lifecycle保存真正的growthStage/health/stump/falling/hasSeed/hasMoss/fertilized等源状态，不再只靠7天缩放。旧客户端不支持则拒写。load不初始化、不改写；第一次实际树操作才在同一未来写入中显式升级玩家树。围栏操作已保持Math.max(11,currentVersion)，不会把schema12降回11。

正式命令：

```js
buildingStore.commit(
 {type:'treeAction', id:'tree-1', action:'axe'},
 {expectedRevision, calendar, playerPosition, occupiedPlots, roadTiles}
);
```

action支持：

- `shake`：源摇树，清当天种子、追加每日ShakeItems，非固定2木/3天。
- `axe`：当前正式工具仍为基础斧level0；真实升级入口未开放，不让调用者任意声明高等级。
- `finishFall`：树冠落地动画完成后执行，源tick到落地才给冠木与树液。非falling拒绝，不能重复领取。此命令不要求人物还站树边，现实人物走开不应阻止树冠落地。
- `fertilize`：必须消耗真实treeFertilizer库存；没有免费施肥或虚构健康奖励。肥料制作/获得路径尚未接入，界面不得显示为已可用完整循环。
- `settleDays`：id为`all`，按统一WorldDate逐日处理至当前游戏日，并检查真实土地/道路才传播种子。主端应在游戏跨日写锁内协调，农场日历与建筑仍是两key，不得声称跨key原子事务或联机权威已完成。

兼容正式原入口：`plantTree`新支持源stage0；优先消耗树种库存，否则沿已有项目苗圃2/3木成本；这是CoupleFit自有临时树苗配方，不声称原版种子购买配方。启用新能力时`gatherTree`转shake、`removeTree`转真实axe，不再一键移除退种植成本。未启用旧客户端仍使用旧模式，但不得读写schema12。

每次成功提交在同一building JSON中保存：树状态/删除、材料木、种子/树液/苔藓/硬木库存、采集经验与统计。溢出/失败不会保存部分损伤或奖励。`treeProgress.lastOutcome={action,outcomes:[{id,removed,falling,drops,effects}]}`供主端场景反馈。

## 源行为实际代码覆盖

- **构造/数据/纹理**：三构造语义合并工厂，旧类型4→1/5→2、随机镜像、health10；数据默认、种子索引、纹理季节/温室/条件/首项回退。原静态缓存、Lazy与内容重载由注入catalog/Phaser资源替代，没有伪造Netcode字段注册。
- **占地/通行**：原64格规则与渲染边界，宿主可48px投射；种子/health<=-99可通行，成年树只挡树干。新host障碍接口真实读取生命周期；旧treeObstacles仍需主端切换，不因核心函数存在就宣称所有导航已用新规则。
- **生长**：冬停/施肥/忽略季节、地图noSpawn/CanPlantTrees、种子被物体挡、近成年树停4、最大15、源概率短路、阶段14苔藓；日reset、临时绿雨恢复、冬桩/春1重生、传播候选、hasSeed刷新、5×5绿雨苔藓加速、夏晴.033及禁苔藓条件。
- **绿雨/季节**：种子50%跳过/对象挡、先到4再3次dayUpdate、苔藓和75%暂时改种；undo恢复；秋5%普通1/2暂改10/11、城镇/温室/采脂器排除。当前shade/blossom是项目自有类型，不能据通用1..13分支存在宣称原13树种数据/素材齐全。
- **摇动**：玩家方向、成年/幼树振幅、落叶/蝴蝶（有非终止随机保护）、种子一次与多人/采集资格、SeedDropItems ContinueOnDrop/默认回退、职业品质、每日ShakeItems、桩摇动；特殊Utility事件需宿主，见缺口。
- **工具**：成年/3–4/1–2/0分派；斧升级伤害表、爆炸/城镇保护、采脂器阻挡、Shaving按树种掉落、先收苔藓再继续斧击、阶段=12-苔藓数量、错误工具拒绝、施肥拒绝成熟/重复。
- **倒伏/桩**：health到0先留下health5桩并falling，冠掉落在tick越过π/2时；12基础木+运气/采集/职业/书籍、树液5、硬木/额外ChopItems、种子、桩5/多人4和职业差异；继续砍桩至-100时允许冠尚未落地，冠落地后最终移除。health哨兵/removed防止同状态重复发物，宿主仍需修订/写锁。
- **动画tick**：shakeTimer、alpha遮挡、左右振荡与衰减、平方加速倒伏、落地叶片、叶重力/旋转/清理；host finishFall执行实际111左右源tick计算，不在首斧直接凭空给冠物。正式画面需场景播放这一过程，不将计算帧数当已播放动画。
- **采脂计划**：按条件/旧产物列表/季节/概率选择；PREVIOUS_OUTPUT_ID格式化、必须Object、QuantityModifiers、至少1天与到清晨分钟、旧产物回退null一轮、onlyPerformRemovals不重置有效输出。Tree源本身不负责制作/放置采脂器；宿主需真器具、tapped状态和产物库存事务，当前两自有树目录没有采脂器入口，不能宣称正式采脂完成。
- **雷击**：追加核查Utility.cs约3400行：非FruitTree会调用`feature.performToolAction(null,50,tile)`；本模块lightning按爆炸50并输出雷光意图。未把FruitTree四日烧焦套野树；完整雷暴选目标/避雷针优先/概率不在Tree.cs，本批未宣称完成Utility全文件。
- **渲染意图**：错误纹理、阶段、树冠/桩分层、苔藓/有种/未摇变体、受损桩、透明、镜像、阴影及叶列表。SourceRect原图集坐标必须用当前合法自有资产替换；没有生成或引用原版贴图作虚假视觉完成。

## 明确依赖与尚未完成

1. `resolveItem`必须返回真实目录物品；`resolveDrop`负责GenericSpawnItemData/ItemQuery；`checkCondition`和`modifyQuantity`必须明确注入。未提供且命中相关规则时抛缺依赖，不随意成功；目前自有树只使用已登记木材/树液/树种/苔藓/硬木。
2. `specialRulesEnabled`当前正式host为false，Utility神秘箱/秘密笔记/砍木书/稀有物全链未接；通用核心给`specialDrop`挂点，不假造具体剧情/概率。原source所有特殊物及独立ItemQuery代码未全部转译，故文件不标完成。
3. 真实采脂器、肥料制作、技能/工具升级、所有13野树种/季节资产、声音/粒子引擎绑定、原创任务等仍需后续文件接入。现有foragingLevel1为项目正式基础采集资格，不是从真实健康减重推算。
4. host PRNG是显式可复现的项目算法；没有假装与.NET Random、视觉随机消费序列逐调用一致。人物/树坐标从48格投射到源64单位比较；全图跨地点季节与多人最后击打归属需主端权威上下文。
5. Tree state JSON与本机乐观修订不等于NetFields同步；碰撞、种子播种合法性、两人并发/离线、day跨两key仍需明确主端实现。health医学记录不在任何导入/写入路径。
6. 固定原生12棵装饰树、旧拾枝节点不在新玩家树数组内，尚未整体替换为源Tree实例。不可将仍有旧节点描述为所有树都已经自然生长和可砍。

## 必要验证（遵用户减少重复测试）

没有新造穷举测试或重跑全浏览器。执行node语法/import检查及少量真实合成守恒脚本：

- source确定GrowthChance=1阶段4→5、普通冬停、近成年停4；
- 玩家树10次基础斧才进入falling，冠落地前木材不增加；111帧真实fall tick后给冠木与5树液；再5斧砍桩移除；重复finishFall拒绝，不重复奖励；
- 超容量抛错不返回部分库存，输入对象未改；统一WorldDate跨日settledDay正确；
- 建筑schema12只写building key、旧客户端拒写、保留原围栏/资源结构；37项现有building/fence/resource宿主测试通过（`/tmp/couplefit-tree-building-baseline.log`）。

未做新的正式地图截图/动作/联网验收，不把上述证明扩展为视觉通过。室内pot回收保护另按主端要求增加：调用者在同农场锁传`occupiedIndoorPotFurnitureIds`，reclaim占用家具拒绝POT_OCCUPIED；move/rotate不被封锁。此guard不改Tree API、不删植物或健康数据。

## 主端滚动接线补充

正式客户端已启用supportsTreeLifecycle并接schema12。树木生长阶段由持久lifecycle显示，原固定7天与拾取固定2木逻辑改为源规则。上下文提供摇树和斧头，成熟树倒伏后才一次结算树冠掉落，再砍树桩；重新打开地图会继续处理已保存的倒伏。倒伏演出暂复用现有树图旋转，树桩由既有图裁切，不宣称新生成了精细动画。日更新在共同写锁内先保存农场日期再结算建筑树木，不伪称跨两个key原子事务；失败可在下一树木操作逐日补齐。

固定装饰树与旧拾枝点仍是另一路径，完整世界资源替换、采脂器、所有树种和特殊物品依赖仍待继续，未标整文件完成。

主端唯一实际按钮检查通过：独立Chromium合成成熟树，点击树、选择斧头并观察角色作业帧，建筑schema3升级到12，health由10降到9，木材仍12、未提前发冠木，健康哨兵不变，页面无异常。日志 `/tmp/couplefit-tree-live.log`，截图 `/tmp/couplefit-tree-live.png`。没有追加矩阵或重复完整回归。
