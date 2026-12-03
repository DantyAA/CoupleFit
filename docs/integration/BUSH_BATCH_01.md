# Bush 可执行批次 01

2026-12-03；源文件完整读取：`StardewValley.TerrainFeatures/Bush.cs`，693 行、20129 字节，SHA-256 `9ba27a39333f9eadbdbe1bfc58c74ac794603efb3c9916b880145e15d0b70483`。26 个显式成员（2 构造器、24 方法）。本批新增可执行核心及宿主桥；**正式场景全接入 0，不能将本批记为全文件验收完成**。

## 复用与边界

复用现有 `ported/world-date.mjs`、`ported/objects/indoor-pot.mjs` 的日期和盆栽指令接口。不引入第二存档，不创建预览页面，不复制原纹理、原物品图片、音频或地图。项目现有 garden/tree 模块不包含 20 日龄茶树/末周产叶、特殊浆果或核桃唯一奖励，故此处补独立纯规则。绘制输出仍需宿主自有 Bush 图集，`sourceRect` 仅为兼容布局描述，不包含素材。

- `game/ported/terrain/bush.mjs`：净 JSON Bush、季节/日龄、果态、产物计划、工具破坏、摇动、边界和渲染意图。
- `game/bush-host.mjs`：自有物品目录、IndoorPot adapters、普通背包事务计划；无读写存档。
- 真实唯一奖励由宿主同一快照保存 `collectedUnique` 与输出 `claims`。只提供锁更新意图不会假装已有跨设备锁。

## 宿主接口

```js
const adapters = createIndoorPotBushAdapters({getContext:(b,c)=>({
  isOutdoors:false, // IndoorPot 调用时优先使用 c.location.isOutdoors
  // 普通室内茶苗无需技能、核桃去重或剧情依赖
})});
// 与原有 crop/soil adapters 合并；不替换原土壤工具逻辑。
// isTeaSapling 或 qualifiedItemId '(O)251' 选择茶分支，背包真实键为 teaSapling。
const teaItem = TEA_SAPLING_ITEM;
// adapter keys:
// createBush / bushInBloom / bushDayUpdate / bushUseAction /
// bushToolAction / bushTick / bushLoadSprite / bushRender
```

`applyBushCommand(bush, command, context)` 返回 `{bush,handled,remove,produced,effects,claims,experience}`。command：`loadSprite/dayUpdate/seasonUpdate/use/shake/tick/tool/playerEntry/keepsakeReceipt`。`tick` 需 `elapsedMs`；`tool` 为 `{kind:'axe',upgradeLevel:0}` 或 `{kind:'melee',itemId:'66'}`，可带 `explosion`。IndoorPot bridge 也接受已有 `{type:'axe',upgradeLevel}` 并显式转换。

`context.calendar` 必需；日期仅游戏日，不使用墙钟。可注入 `daysPlayed/worldSeed/rng(label)`、地点的 `isOutdoors/seedsIgnoreSeasons/isTown/isFarm/locationName/farmType`、`actorTile/foragingLevel/botanist/isAuthority`。`isDestroyable(bush)` 可替换自有地图的可破坏范围；未注入时保留源农场类型范围判定。`collectedUnique` 对核桃收获必需，漏传明确拒绝。

`applyBushHostCommand(bush, inventory, command, context)` 额外返回新 `inventory`、新 `collectedUnique`，由调用者与 Bush 一起单次提交。只接受品质 0 产物；botanist 品质 4 必须扩展真实品质背包，不能静默降级。源物品 ID 只存在目录追溯元数据：茶苗→teaSapling、815→teaLeaf、296→springBerry、410→fallBerry、73→goldenWalnut、1733→forestKeepsake。

### IndoorPot 正式接入尚需主端处理

1. 现农场背包白名单/初始项扩展 `teaSapling/teaLeaf`，验证净字段；不能仅向对象临时塞值。
2. `indoor-pot-host` 植苗分支接受 `TEA_SAPLING_ITEM`，传入本批 adapters，检查茶苗库存并同次扣除；普通作物目录保持原义。
3. 原 IndoorPot 工具分派先要求 `soilToolAction`，然后才调用 `bushToolAction`。本桥**不伪造返回 true 的土壤工具实现**。要开放斧砍盆内茶树，需要真实空盆土斧处理适配，或者按源语义明确调整分派；目前 core Bush 斧砍已执行验证。
4. `bushTick` 需要实际 runtime tick 才有交互摇动恢复。只渲染静态状态会保留 `maxShake`，不能宣称动作接好。
5. 核桃、浆果和纪念物尚未正式地图摆放、未接物品图标或健康任务获取途径。健康积分不在本模块中增减。

## 全成员覆盖表

|源行|成员|本批可执行位置与状态|
|---:|---|---|
|79|无参构造|净状态由 `createBush` 统一构建；不提供缺地点/日期的危险可用空实体|
|84|带参构造|`createBush`：类型、日期、town cosmetic、Front 遮影、茶无影、核桃初果、随机镜像|
|112|initNetFields|`validateBush` 的 JSON 字段替代 Net 字段；唯一 claims 由宿主事务提交；真实网络互斥未接|
|124|getAge|`bushAge`，不按浇水累加|
|129|setUpSourceRect|`bushSourceRect` 五类/季节/室内春/茶三年龄段；宿主图集仍缺|
|196|IsSheltered|`bushSheltered`：季节忽略地点或室内盆|
|210|inBloom|`bushInBloom`；春15–18、秋8–11，茶20日龄且22日起、冬需遮蔽；核桃依果态|
|249|isActionable|`bushIsActionable` 恒真|
|254|loadSprite|`loadSprite` 指令、`refresh`；中型概率添果、非夏非花期清果、茶强制果态|
|277|getBoundingBox|`bushBoundingBox`：宽1/2/3格、茶1核桃2|
|295|getRenderBounds|`bushRenderBounds`：小/茶上1格高2.5格，其余上2高4|
|313|performUseAction|`use`：右键清等待、500ms计时、允许时摇、冬茶音效例外|
|337|tickUpdate|`tick`：扣时间、每tick摇角与衰减、核桃锁更新意图、NeedsUpdate收束|
|374|shake|内部 `shake` / 指令 `shake`：方向、幅度、清果、产物/品质/经验/唯一claim；原坐标彩蛋需 opt-in 且仅发事件意图|
|443|GetShakeOffItem|`bushShakeOffItem`，自有目录映射|
|458|junimoPlushCallback|`keepsakeReceipt`：只匹配自有纪念物才产回执意图，不预先发奖|
|466|isPassable|`bushIsPassable`：自有 harvestHelper 角色例外，非普通玩家猫|
|471|dayUpdate|`dayUpdate`：非核桃刷新果态、特定Sunroom不重置health；茶每日回叶|
|502|seasonUpdate|`seasonUpdate`：核桃跳过、仅authority更新、夏中型变体再刷新|
|517|performToolAction|`tool`：核桃免疫、爆炸只摇、特殊近战只摇、斧损伤阈值、茶返苗、碎叶/孙房反应意图|
|608|isDestroyable|`bushIsDestroyable`：茶始终可；其他源类型区域或明确自有地图策略注入|
|640|drawInMenu|`bushRenderPlan.menu`：源固定矩形和镜像意图；原贴图未使用|
|646|performPlayerEntryAction|`playerEntry`：季节/雨/夜概率环境音与base进入意图；sourceRect从状态实时生成，不保存失效负X缓存|
|661|getEffectiveSize|`bushEffectiveSize` 茶0、核桃1|
|671|draw(batch,yOffset)|净字段 `yDrawOffset`，由 `bushRenderPlan` 使用|
|677|draw(batch)|`bushRenderPlan`：位置/旋转/镜像/深度/碰撞/渲染范围/影子类型，原引擎纹理绘制转宿主意图|

## 明确适配差异

- 源 `Utility.CreateRandom`/.NET Random 不是项目现成依赖。这里按 worldSeed/游戏日/格点/用途标签提供稳定 FNV 伪随机，可注入其他 RNG；概率、次数、果态流程保留，不宣称同种子逐位相同结果。
- 源 `ElapsedGameTime.Milliseconds` 仅取时间分量；此处消耗宿主完整 `elapsedMs`，避免长帧冷却错误。摇角/幅度衰减仍按调用 tick 次数推进，与源一致，渲染宿主需固定 tick 或明确适配帧率。
- .NET 网络字段、mutex、音效/粒子/NPC/剧情系统输出事务计划或效果意图，没有返回成功冒充场景或联机已经执行。
- 原坐标秘密事件默认关闭；开启 `enableSourceSecrets` 才输出对应事件提示，不搬运原人物、剧情文本或美术。
- 产物即时进背包代替源飞散 debris，由宿主 `applyBushHostCommand` 验容量；拒绝时原对象未改写。实际地图掉落拾取系统仍可消费相同 produced 计划。

## 唯一必要验证

手动合成单条 smoke 已通过：IndoorPot dropIn 茶苗扣 1 → 游戏日推进到春22（年龄21，满足20）→ 摇得1叶 → 当日重复摇不增 → 次日 dayUpdate/tick → 再得1叶；随后 Bush host 两次基础斧砍（health 0→-.5→-1）仅返1茶苗，毁掉后再次工具操作不重复返苗。验证使用纯内存自有假数据，不访问真实存档/健康信息。未扩大测试矩阵、未提交。

## 正式盆栽接入追加（同日）

本批现已接 `farm-calendar-store`、`indoor-pot-host`、`indoor-pot-controls`、`interior-scene`、`inventory-view`：

- `supportsIndoorPots:true` 同时声明支持 schema7。无需新开关。schema7 明确校验原六种农物加 `teaSapling/teaLeaf`；旧 schema 原库存经原验证，不会因缺茶键而损坏。`load()` 不写、不补键；实际购苗/种茶才迁移。
- 真实花盆附近“购入茶苗 · 25经营币”走原 `indoorPotAction` 同一次 farm commit，命令 `{type:'buyTeaSapling',furnitureId}`；先登记容器，核验 room、角色距离、farm/pot revision、花株占用后扣25 coins加1苗。无免费发苗，无健康积分消费。
- `plant` 的 seedItemId 支持 `teaSapling`，调用真实 Bush adapters，消费背包苗；所有茶树、叶子和作物 ledger 仍只写一个农场快照。每日更新同游戏日自动产叶；茶叶进入同一背包。
- 盆栽 UI 有茶日龄/成熟规则/叶库存提示和采茶动作。场景使用既有自有 seedling 绿叶素材按年龄缩放，标记 `temporaryTeaArt`；轻摆为显示层 tween。背包沿用绿叶图示，两者均非最终茶树美术。
- 宿主盆栽 use 明确将旧的持久化摇摆瞬时字段归零，当前点击开始新显示动作；**果态不重置**，因此同日不能重复产叶。纯核心原500ms和逐tick衰减规则仍保留；正式操作不因没有持续写入高频tick而永久卡死。这是宿主瞬时表现状态分离，非新增产出规则。
- 斧砍盆内茶树仍未向正式操作开放；原 IndoorPot 土壤工具适配依赖没有假装实现。茶叶制作/交易用途、独立茶树图集、室外灌木地图及核桃联机唯一领取仍未接入，不记作全文件完成。

必要单条正式存储 smoke PASS：旧档 load 不迁移/不写 → 购苗扣25币、schema7苗+1 → 种茶苗-1 → 春22采叶+1 → 重采拒绝且无写 → 春23再+1；原胡萝卜种子保持6；全部变更只触及 farm key。只使用合成 memory storage，无真实健康数据。
