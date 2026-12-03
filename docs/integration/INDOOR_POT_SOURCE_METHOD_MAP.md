# IndoorPot.cs 逐成员解析与接入缺口

审计日期：2026-12-03。已完整读取用户本地输入 `../StardewValleyDecompiled/Stardew Valley/StardewValley.Objects/IndoorPot.cs`，**301 行、7,910 字节**，SHA-256 `d1a65da88405bba556b3059077747f854ed7e93c2a2cdb463f0a18cc8db38282`。本次只新增本审计文档，不修改运行代码、总台账、健康数据或存档，不提交代码。输入可读不代表其代码、美术和依赖已取得开源许可；本文记录行为，不将原图集、ID 和音频作为 CoupleFit 新素材。

统计：**12 个显式可调用成员 = 2 个构造器 + 10 个方法**；另有 **3 个行为属性（5 个访问器）和 3 个声明字段**。`initNetFields` 的匿名事件回调计入所属方法，不重复计数。表中行号为源声明行，范围包含方法体。全部成员已解析，**本文件正式完整接入数为 0**。已有相近能力均标“部分对应”，不能计为原花盆完成。

## 已核实的目标与语义边界

| 目标位置 | 当前实际内容 | 与 IndoorPot 的区别 |
|---|---|---|
| `game/garden-rules.mjs:10,16–24,34–55` | 两种装饰花；花株为草地 tileId 或室外花箱 planterId；水态保存 wateredDay；跨日按人工浇水及固定天气累计，采花后重新生长；无施肥。 | 不是 Crop/HoeDirt；没有蔬菜、茶苗 Bush、室内环境、持有产物槽或普通种子规则；天气未按室内外分流。 |
| `game/building-store.mjs:25–28,164–175,326–345` | 室外花箱材料建造；gardenAction 与材料同一建造快照；有花时禁止移动、旋转、回收，清除花株后才允许。 | 合理的现有保护，但不是原 IndoorPot 的取放/工具语义。不能仅改名就把室外花箱当室内盆。 |
| `game/main.js:230–264,303,434–435` | 地图点击按目标/种子生成栽花、浇水、剪花操作；正式花园层接入室外场景。 | 没有室内花盆入口及动态 Crop/Fertilizer/TeaSapling 候选；当前动作不能覆盖源所有工具和物品。 |
| `game/garden-scene-layer.mjs:21–76` | 真实花株幼苗/生长/盛开表现、缺水/可剪标记、接触阴影；花箱引用决定花的位置。 | 无湿土盆身状态、施肥覆盖、作物摇摆、灌木动画和持有产物层。该渲染层坐标取室外建筑，不能直接用于室内格坐标。 |
| `game/interior-layout.mjs:14,39–46,62–78` | `planter` 是可摆放、移动、旋转、收回的 1×1 家具；家具字段仅 id/kind/x/y/rotation。 | **纯装饰家具**，无土壤、水、作物、灌木、施肥或容器库存。与同名室外 flowerbox 不是一个引用空间。 |
| `game/interior-scene.mjs:18,88–101` | planter 与其余家具取室内图集并按纵深绘制；表面花瓶为另外的 `flower_vase` 装饰物。 | 图集中画有花不证明可种植；桌面花瓶也不是 IndoorPot。 |
| `game/farm-calendar-store.mjs:207–280`、`game/ported/farming/crop-lifecycle.mjs` | 普通蔬菜种植/水态/阶段/再生/死亡与库存写入；花园则在另一建造快照。 | 缺室内容器作用域；把花盆蔬菜写入农田 plotId 会混淆土地、天气和位置。不能跨记录分次扣种/加盆作物并宣称原子。 |

## 构造器与方法：12 / 12 已解析

状态：`未接入` 表示没有对应正式功能；`部分对应` 仅说明某类机制已有，缺口仍须实现；`引擎替代待验收` 表示底层可用 Phaser/事务/存储替换，但尚未证明完整行为等价。

| 源行号与签名 | 源行为、依赖、顺序 | 当前目标及真实状态 / 必须补齐 |
|---|---|---|
| 70–82 `protected override void initNetFields()` | 先基类，再注册 hoeDirt/bush/bushLoadDirty。bush 引用改变时，如新值非空，设置其 Location 并标 inPot=true。依赖 Netcode、基类 Object.NetFields、Bush。 | **未接入**。建造 revision 只防本机覆盖，不是 NetRef 同步；新灌木附着位置、inPot 标志、断网重放和服务端权限均无。 |
| 84–86 `public IndoorPot()` | 空方法体；三个字段的初始化器仍执行，但没有创建 HoeDirt。可供序列化构造，不能假定创建后已有土壤。 | **未接入**。目标无同类对象；需区分反序列化恢复与新建，不能无条件给新盆土/作物/物品。 |
| 88–97 `public IndoorPot(Vector2 tileLocation)` | 调 `Object(tileLocation,"62")`，绑定 Game1.currentLocation；创建 state=0 的 HoeDirt；仅地点室外且正在下雨时 Water。 | **部分对应**。室外花箱建造与室内装饰盆都有材料入口，但无统一盆状态、Crop 土壤、明确环境或创建时雨水；需要盆实例 ID、homeId/室外作用域与坐标。 |
| 99–114 `public override void DayUpdate()` | 顺序：基类日更→HoeDirt.dayUpdate→showNextIndex=土是否湿→**仅室外正在下雨** Water→若 heldObject 非空设置 readyForHarvest→Bush.dayUpdate。作物日更在当天降雨补水之前，不能把雨水提前算为刚过去一天浇水。 | **部分对应**。gardenPlantPresentation 有跨日花卉成长；农场 advanceDay 有普通作物成长。没有盆日更、室内不淋雨/季节环境、盆 Bush、heldObject。不得把 flowerbox 固定雨表直接搬进室内。 |
| 117–121 `public void Water()` | HoeDirt.state=1，同时 showNextIndex=true；本方法无工具、库存、耐力或“成熟拒绝浇水”判断，也无幂等错误。 | **部分对应**。garden `water` 保存 wateredDay，却拒绝成熟花、重复水；室内盆完全无水态。需区分底层设湿操作与玩家命令的资源/重复操作策略。 |
| 125–149 `public bool IsPlantableItem(Item item)` | **只判物品类型，不判盆是否空**。HasTypeObject 才继续；明确排除 qualified `(O)499`、`(O)805`；Category=-19（肥料）可用；Crop.ResolveSeedId 后存在 cropData 可用；Object.IsTeaSapling 可用；其余 false。方法自身未处理 null。 | **未接入**。现有 GARDEN_SPECIES 仅两种花，非通用种子、肥料、茶苗解析器。需物品目录/标签/有效种子解析和明确禁种类别；本地自定义 ID 不沿用来源数字作默认内容。 |
| 152–190 `public override bool performObjectDropInAction(Item dropInItem, bool probe, Farmer who, bool returnFalseIfItemConsumed=false)` | who/item 非空且 **没有 bush** 才尝试。先 HoeDirt.canPlantThisSeedHere(itemId,isFertilizer)，再明确拒绝 `(O)805`（probe 不弹红字）；真实操作委托 HoeDirt.plant，probe 只返回可用。若上述不可种且 crop 为空、物品为 `(O)251`，创建 size=3 Bush、inPot=true；仅室内立即 loadSprite 并播放 coin。returnFalseIfItemConsumed 在本方法未使用；返回 true 不等于已在此函数扣物品。 | **部分对应**。applyGardenCommand 可纯预览且植花扣种，但没有蔬菜/施肥/灌木分支、probe 与 execute 同规则契约、错误分支差异或物品消耗所有权。`IsPlantableItem` 的 499 排除在这里**没有独立重复判断**，不能误写成两个方法完全相同。 |
| 192–211 `public override bool performToolAction(Tool t)` | t 非空时先把工具交给 HoeDirt（damage=-1、盆格坐标）；若有 bush 再交给 Bush，若其返回 true 则清 bush，随后 **总返回 false，不调用基类**。没有 bush 时，如土已湿再 Water 同步外观，最后返回基类工具处理结果；t=null 也会走湿土同步与基类。 | **未接入**。地图水/清花不是盆工具分派。需水壶、锄/镰/斧/镐的作物与灌木处理、盆本体受工具影响顺序、不会误删容器或凭空返物；返回 false 不能直接解释为“什么都没发生”。 |
| 214–258 `public override bool checkForAction(Farmer who, bool justCheckingForActivity=false)` | who 空返回 false。只查询活动：土可收或 heldObject 非空→true，否则 bush.inBloom，均无收取。实际操作：移动中设 haltAfterCheck=false；先尝试 heldObject 入包，**成功才清物品和 readyForHarvest 并响声**，包满保留；无 heldObject 才 HoeDirt.performUseAction，返回 true 则结束；未成功且已过幼苗、未摇摆时触发摇摆+延迟叶声，最后 Bush.performUseAction；末尾仍 false。 | **部分对应**。garden.harvest 直接鲜花计数+重长，非通用容量背包；无 heldObject 优先级、Bush 茶叶、活动查询、摇摆和延迟音效。需背包容量失败保持全部盆状态不变；动画应消费成功事件，不能倒推动物品结果。 |
| 261–265 `public override void actionOnPlayerEntry()` | 先基类，再对非空 hoeDirt.performPlayerEntryAction；此处不主动对 bush 调入口函数。 | **引擎替代待验收**。Phaser室内/室外场景恢复会重绘家具和花园，但尚无室内盆状态恢复、环境重绑定、作物入场刷新。不能凭已有房间入口标完成。 |
| 267–280 `public override void updateWhenCurrentLocation(GameTime time)` | 先基类；Location 非空才 tick HoeDirt/Bush；bushLoadDirty 为真时可选加载 Bush sprite，然后无论 bush 是否为空都置 false。依赖帧时钟、动画状态、延迟资源。 | **未接入**。garden layer 只按快照变化重建，不 tick 作物/灌木摇摆；室内盆纯静态。需当前场景才推进视觉、不在后台模拟额外产出，以及脏标/资源加载失败的确定恢复策略。 |
| 282–300 `public override void draw(SpriteBatch spriteBatch,int x,int y,float alpha=1f)` | 盆：getScale×4、shakeTimer 随机像素抖动，按 showNextIndex 选盆帧，alpha 应用于盆，基于 y/x 排深。肥料：HasFertilizer 后裁 13×13 覆盖层。crop：drawWithOffset(32,8)，湿土且 phase0 且非 raisedSeeds 时紫色种子色，否则白，使用土摇角。heldObject：抬高48px，独立深度/alpha=1；bush：draw 偏移-24。**不是四层统一乘 alpha**。 | **部分对应**。garden-scene-layer 的自有素材+阴影/阶段标记、interior drawFurniture 的排深可复用架构；无可种室内盆分层、干湿盆帧、肥料、茶丛、持有产物与摇摆。应生成自有协调视角素材/动画并做遮挡验收，不能复制源纹理坐标或用一张带花贴图代替实际阶段。 |

## 行为属性：3 / 3；访问器：5 / 5

| 源行号与属性 | 行为与依赖 | 当前状态及缺口 |
|---|---|---|
| 24 `string TypeDefinitionId => "(BC)"` | 返回大工艺品类型标识；表达式 getter。 | **未接入**。当前家具/花箱由 kind 注册；需要可种容器类型和物品目录归类，具体源类型字符串不必成为网页存档格式。 |
| 28–46 `GameLocation Location { get;set; }` | get 返回 base.Location；set 顺序给现存 HoeDirt.Location、Bush.Location 赋值，最后 base.Location。 | **部分对应**。当前花箱引用建筑 ID，室内 homeId 独立，但没有盆及其内容统一迁移的位置对象。移动/跨场景搬盆必须同步内容环境，天气和季节由明确地点提供。 |
| 49–67 `Vector2 TileLocation { get;set; }` | get 返回基类位置；set 给现存 HoeDirt.Tile、Bush.Tile，然后基类。 | **部分对应**。garden layer 由 planterId 查询位置，引用可随盒子移动但正式写入禁止带花移动；室内 furniture x/y 不带内容。需带内容盆搬动后碰撞/绘制/交互共同更新，不可只改贴图。 |

## 声明字段：3 / 3

| 源行号 | 原状态意义 | 对应与缺口 |
|---|---|---|
| 14–15 `readonly NetRef<HoeDirt> hoeDirt`（XmlElement） | 可序列化的可空土壤引用；readonly 限引用容器而非 Value。 | 未接入。应明确一个盆的 soil/crop/fertilizer/water 状态，不能用只读装饰 furniture 替代。 |
| 17–18 `readonly NetRef<Bush> bush`（XmlElement） | 可序列化的可空灌木引用，与普通作物相互占位。 | 未接入。无茶苗/灌木目录、龄期与收成；原方法局部保证互斥，不代表所有反序列化状态已自动校验。 |
| 20–21 `readonly NetBool bushLoadDirty=true`（XmlIgnore） | 不存 XML 的资源脏标，当前场景 tick 清除。 | 未接入。目标可用重建派生视觉状态替代，但必须实测重入/恢复与非当前场景行为；不应存不存在的作物或发放资源。 |

## 跨文件依赖与后续实际实现顺序

1. **先接真正可种的容器，而非继续包装室外花箱**：在室内家具 ID 下建立盆状态，同一事务扣种/施肥、写盆与库存；显式区分 Crop、Bush、empty 的占用，禁止与装饰花瓶混为一物。当前农场和建造使用不同快照，必须先决定权威容器库存归属，不能一次操作写两个键并称为原子。
2. **接好上下文后再复用现有 Crop/HoeDirt 规则**：`Crop.ResolveSeedId`、CropData、HoeDirt.canPlantThisSeedHere/plant/dayUpdate/performToolAction/performUseAction、Bush.dayUpdate/inBloom/performUseAction/performToolAction、基类 Object 的 heldObject/背包与工具处理，是明确依赖；解析本文件不能代替这些实现。CropData 的 GardenPot 地点规则、禁种类别、室内忽略季节等最终规则须以这些依赖为准，不从本文件臆造。
3. **第一条正式闭环**：玩家用材料制作盆→屋内摆放→从真实背包选普通种子→种入盆→实际浇水→按游戏日跨日长成→背包有空间才收获→移动空盆/装有作物的盆的明确交互策略。先覆盖室内不受雨、室外淋雨以及物品守恒，再接施肥和茶苗，不把首条闭环写成全部完成。
4. **绘制与动作**：复用 Phaser 分层/现有作物帧，补自有空盆、干湿土、施肥层、茶苗成长/采叶、工具反馈和摇摆；保留表现层与事务结果分离。现有 `assets/2d/garden/empty-planter.png` 是室外花箱素材，非已验收的新室内盆。
5. **必要验收**：probe 不扣物；满包/重复点击/并发 revision 不增减；雨天入室不浇水；DayUpdate 先旧日生长再新日补水；bush 与 crop 互斥；工具分支返回 false 仍可变状态；有内容时取放不丢物；重入正确重绑定；恢复开发游戏存档只限游戏作用域，**健康记录、比赛、账号和照片不可删除**。用户允许删除开发游戏存档，不能据此抹掉健康数据。

现有 `tests/garden-rules.test.cjs`、`tests/garden-building.test.cjs`、`tests/game-garden.spec.cjs` 只证明室外自有花卉闭环与已明确的花箱限制，**不证明 IndoorPot 任何方法完整接入**。本次文档仅核对源码与目标，不新增运行测试，也不追认历史测试为原盆验收。
