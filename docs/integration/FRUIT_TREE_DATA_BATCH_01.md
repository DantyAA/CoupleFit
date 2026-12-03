# FruitTrees GameData 可执行数据批次 01

2026-12-03，先实际列目录，再完整读取。输入位于本机 `StardewValleyDecompiled/StardewValley.GameData/StardewValley.GameData.FruitTrees`，**实际仅有以下 2 个 C# 文件，共 48 行 / 2255 字节**。这是用户提供的反编译参考，不称作开源项目或授权素材包。

|输入|行/字节|SHA-256|输出/当前状态|
|---|---:|---|---|
|FruitTreeData.cs|32 / 1484|`bba8e10550bd0d8e1390c9877fda2a3653dafcc702869a8d7fddb95909ff7c67`|`game/ported/data/fruit-trees/fruit-tree-data.mjs`：7字段的默认/nullable/类型验证可执行；runtime兼容adapter已实现|
|FruitTreeFruitData.cs|16 / 771|`a94d9c685b80a3c11ad52e443b59d3753eb3fcde258b36262d00aafc8404f6f4`|`game/ported/data/fruit-trees/fruit-tree-fruit-data.mjs`：2新增字段及完整GenericSpawn继承验证可执行|

`index.mjs` 导出两类默认值与 normalizer。2/2 输入文件形成可执行数据层；该统计不是 2 个额外地图玩法已验收，更不是整体游戏转换完成。

## 开源优先/复用

项目现成 WildTrees 数据层已有 GenericSpawn、Condition、QuantityModifier、序列化字段验证；已与对应 agent 确认 API 稳定，直接 import 共用实现，不复制或另造基类。PlantableRule 使用现有 `normalizeCropData(...).PlantableLocationRules`，Season 使用现有 `seasonName`（Fall→autumn）。没有新增依赖、资产下载或存档键，没有假接口和空 class。

## FruitTreeData.cs 全字段

源类无显式方法/构造器。七字段均可默认构造，非 NRT 场景的引用字段/自动属性缺省为 null；ContentSerializer Optional 影响内容加载要求，不改变 CLR 默认值。本层同时提供实际规范化而非只有类型声明。

|源声明行|字段|源默认/nullable|可执行处理|
|---:|---|---|---|
|11|PlantableLocationRules|null；Optional|非null调用现有PlantableRule验证，保留规则数组/枚举与条件语义|
|15|DisplayName|null；非Optional引用属性|nullable string；不自行解析token，保留给运行时文本提供者|
|18|Seasons|null；非Optional引用列表|nullable list；各项接受既有Season整数/名称并规范为spring/summer/autumn/winter|
|21|Fruit|null；非Optional引用列表|nullable list；每项使用完整FruitTreeFruitData，而非任意对象放行|
|24|Texture|null；非Optional引用属性|nullable string；路径只是宿主资源名，不加载原游戏纹理|
|27|TextureSpriteRow|0；非nullable Int32|Int32范围整数；源shape保留负整数合法CLR表示，runtime另外拒绝负行|
|31|CustomFields|null；Optional|nullable字符串字典；共享validator允许null字典值（符合关闭NRT的引用值）；runtime继续要求各值为字符串|

## FruitTreeFruitData.cs 全字段与继承

源类没有显式方法/构造器。

|源声明行|字段|源默认/nullable|可执行处理|
|---:|---|---|---|
|10|Season|null；Nullable Season；Optional|null或现有Season映射；不将null改为春天|
|14|Chance|1f；非nullable float；Optional|有限数，游戏可用域0..1；超出拒绝，未隐式夹值|

继承 `normalizeGenericSpawnItemDataWithCondition`：`Condition:null` 及 GenericSpawn 默认 `Id:null/ItemId:null/RandomItemId:null/MaxItems:null/MinStack:-1/MaxStack:-1/Quality:-1/ObjectInternalName:null/ObjectDisplayName:null/ToolUpgradeLevel:-1/IsRecipe:false/StackModifiers:null/StackModifierMode:0/QualityModifiers:null/QualityModifierMode:0/ModData:null/PerItemCondition:null` 均由现有共用层执行验证。修正器及Mode继续走共用模块，未知字段默认拒绝。computed Id 读取复用共用层的 `genericSpawnEntryId`，不把计算结果写死成新身份字段。

上述继承字段**数据层已接**，不表示已有运行时宿主会自动执行所有复杂随机物品查询/品质修正器。现果树 host 自有 cherry 的 resolveItem 仍产 stack1、品质由果树年龄决定；扩展目录前必须接完整物品解析，不能把解析失败回退成赠送物品。

## 现运行API兼容

`normalizeFruitTreeDataForRuntime(input)` 先完整校验源schema，再返回原 terrain normalize 的既有结果形状：缺省Seasons→[]、Fruit保留原自有目录字段并加Chance/Condition/Season三个既有默认，TextureSpriteRow非负、CustomFields值严格string。继承字段若用户显式提供会保留并先完整校验，不默默吞掉。

terrain模块的 `normalizeFruitTreeData` 已委托该函数，保留原export名、自有 `FRUIT_TREE_CATALOG`、返回字段与现有物品解算行为；不修改 `main/building/farmcalendar`。

## 必要验证与未完成范围

单次纯内存 smoke PASS：当前真实 `FRUIT_TREE_CATALOG` 每项经新runtime adapter与原函数 deepEqual；空源数据7字段的null/0默认正确；Fruit继承Condition/MinStack/StackModifiers/IsRecipe与Chance/Season默认正确。未新增测试矩阵、未跑全套、未写真实存档或健康数据。

未完成：完整GenericSpawn运行时求值、条件/数量/品质修正器在果树host的实际消费、原内容目录全部数据导入、图集与资源许可证/归属核验、联机条件上下文。数据结构转译不会自动解决这些依赖。
