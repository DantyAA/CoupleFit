# GiantCrops GameData 可执行数据批次 01

2026-12-04。首先实际列目录再完整读取。`StardewValley.GameData.GiantCrops` 目录实际 **2 个 .cs 文件，共 74 行 / 4115 字节**；目录外对应玩法为 `StardewValley.TerrainFeatures/GiantCrop.cs`，已存在项目 `game/ported/farming/giant-crop.mjs`，本次只替换该 core normalizer。GenericSpawn 父类位于目录外，复用已有共用层，不重复宣称新增转译。输入是用户提供的反编译语义参考，不称其为开源或素材授权。

|源文件|行/字节|SHA-256|可执行输出与状态|
|---|---:|---|---|
|GiantCropData.cs|42 / 2221|`a95c7698a8970108708658236ca08f41ca26d5e749f217d98dfaab1a5eb64d1e`|`game/ported/data/giant-crops/giant-crop-data.mjs`：9字段源默认/nullable/类型验证及runtime兼容adapter，core已正式委托|
|GiantCropHarvestItemData.cs|32 / 1894|`35c92aa31c3a7a7f546fc4180c9a03a1824d9a6ec1e55363f20a62b036eb23f4`|`game/ported/data/giant-crops/giant-crop-harvest-item-data.mjs`：4字段加完整GenericSpawn继承验证，core收获项经此处理|

两个类均没有显式构造器/方法，不是空接口：默认构造、类型范围、nullable、继承字段和运行时限制均有真正执行代码。额外 `index.mjs` 导出接口。

## 复用调查与API

项目 WildTrees 已有 `normalizeGenericSpawnItemDataWithCondition`、`schema-utils`、数量修正器，直接复用；不新造物品查询器。与正式巨型作物宿主 agent 协调后，确认保留 `normalizeGiantCropData` API 与现自有南瓜目录行为。该宿主仍拥有正式快照、碰撞、材料奖励及场景，本批不碰 main/building/farmcalendar，也不重复实现巨型作物生成/工具处理。

数据层导出 `normalizeGiantCropData(input={},options={})` 和 `normalizeGiantCropHarvestItemData(input={},options={})`；默认拒绝未知字段（有显式extraFields/preserveUnknown扩展接口）。`normalizeGiantCropDataForRuntime(input)` 保持旧core返回字段形状和freeze契约，`game/ported/farming/giant-crop.mjs::normalizeGiantCropData` 已委托此函数。

## GiantCropData 全字段

|源行|字段|源默认/nullable|执行处理|
|---:|---|---|---|
|11|FromItemId|null，string引用|nullable string；运行时拒绝空串；qualified/unqualified解算仍由现core处理|
|14|HarvestItems|null，list引用|nullable list；每项完整derived/base schema；运行时最多256项|
|17|Texture|null，string引用|nullable string；运行时拒绝空串，不加载或复制原资产|
|21|TexturePosition|Point(0,0)，不可null|原XNA Point映射既有 `{x,y}` 两个Int32；运行时坐标非负|
|25|TileSize|Point(3,3)，不可null|同Point；运行时宽高1..256，保留原core可玩上限|
|29|Health|3，Int32|源shape验证Int32；运行时必须正数|
|33|Chance|0.01f，float|有限数及0..1概率域，不隐式夹值|
|37|Condition|null，string引用|nullable string；查询实际执行仍是宿主显式依赖|
|41|CustomFields|null，dictionary引用|nullable string map；源shape共用validator允许null值；runtime继续严格string值|

源中Optional只影响内容反序列化的缺字段要求，不将引用null默认改为空数组；本层没有虚构必需文本或新玩法默认奖励。Int32为源结构范围，runtime正值/尺寸限制为既有项目约束。

## GiantCropHarvestItemData 全字段

|源行|字段|源默认/nullable|执行处理|
|---:|---|---|---|
|10|Chance|1f，float|有限0..1|
|15|ForShavingEnchantment|null，Nullable bool|三态真实保留：true只剃刮、false只敲碎、null两者；不把null改false|
|24|ScaledMinStackWhenShaving|2，Nullable Int32|null或Int32；runtime非负；不在schema提前乘伤害|
|30|ScaledMaxStackWhenShaving|2，Nullable Int32|同上；runtime两端都有值时min<=max|

父类 `GenericSpawnItemDataWithCondition` 继续执行 Condition:null 与 GenericSpawn 的 ItemId/RandomItemId/数量范围/品质/命名/工具等级/recipe/Modifiers/ModData/PerItemCondition/MaxItems 等全部现有验证。computed Id仍由共用读取器处理，没有把其计算值误存为固定新ID。

剃刮缩放执行仍复用既有 `adjustGiantCropShavingStack`：两端都有→伤害缩放后随机；只一端→generic物品解算后限界；两端null→不缩放。schema保留真实null，不能把父类MinStack/MaxStack与此二字段混在一起。

## 必要证明与状态

只运行一次合成校验：与负责正式接入agent确认的自有 pumpkin catalog（FromItemId pumpkin、3×3、Health3、Chance.01、HarvestItems pumpkin 15..21/quality0）及空数据{}，新runtime adapter与旧normalizer逐对象deepEqual；源9字段默认、收获四字段/Nullable/继承Condition/MinStack默认均正确。PASS；随后core只做委托替换并检查语法，无矩阵/全套/真实存档操作。

**数据文件2/2可执行且core已委托，不等于完整巨型作物正式游戏体验已验收。** 正式快照接入、实际item query上下文、工具动作/资源掉落守恒、素材与场景由并行宿主批次负责。未改健康/账号/数据库，未提交。
