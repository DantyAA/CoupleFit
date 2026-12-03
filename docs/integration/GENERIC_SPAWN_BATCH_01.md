# GenericSpawn 依赖映射与树宿主消费

2026-12-03。本批沿用既有来源审计：本地可读的逆向输入不因此成为开源授权。调查当前 `game` 目录后，没有已有通用物品查询求值器可复用；本批复用已实现 WildTrees 数据校验、QuantityModifier、现有树物品目录及单快照发物计划，不另建存储或全局背包。

## 逐文件来源与实际完成范围

完整读取下列四个数据文件；SHA-256 为原始字节。前三个数据模型此前已实现，本批补齐逐文件映射，并接入真实求值路径，不重复计为新增文件转换。

|源文件（GameData 根目录）|SHA-256|实际对应|
|---|---|---|
|GenericSpawnItemData.cs|`51d1704e47da1e1c9bb329f969e935491fb04bc97086699348232c698cfab609`|`ported/data/wild-trees/generic-spawn-item-data.mjs`；全部17属性（Id+接口16项）及 Id getter行为|
|GenericSpawnItemDataWithCondition.cs|`e3c3eb6f08d176f435f26ba84de744693e3770ee05164a7018bda5da89851a2c`|同模块；继承全部17项，新增Condition=null|
|ISpawnItemData.cs|`c24c7858d7d92da2ab8c6a66141164ecd78742f67fde11c13602cb6ac4083448`|16项get/set字段的可序列化记录；求值器实际消费|
|QuantityModifier.cs|`5d5c1707468bd7e923b6fda68915c0a37409a1b40767df493044cb50c669bbcf`|`ported/data/wild-trees/quantity-modifier.mjs`；5字段、2枚举、Apply方法|

以下仅阅读指定方法，不将完整大文件标为已转译：

|文件|SHA-256|本批实际阅读/实现范围|
|---|---|---|
|StardewValley.Internal/ItemQueryResolver.cs|`7280a10834955f3c3bc56c792ddd586e9bc8d1dc2909ee1d6e435f8b24803286`|660–964：注册/字符串解析过滤/ISpawnItemData选择/RandomOfTypeItem/ApplyItemFields；目标仅随机单物品路径，不包括文件内全部内建查询|
|StardewValley/Utility.cs|`45cf2f8c96db1c23df79001e106bb8db3952f55a1603f4067fd43bc412f9b579`|4093–4148 ApplyQuantityModifiers，已实现并真实调用|
|StardewValley/Item.cs|`e89c8c5d0fb4501ef912470d37d8cc90234a1c8883c68999857c7d4419882e69`|870–883 FixStackSize/FixQuality；执行count钳制及品质0..4、3→4|

## 全字段映射

GenericSpawnItemData：Id 显式 backing=null；`genericSpawnEntryId` 按显式Id→ItemId→RandomItemId用`|`连接→`???`，配方追加` (Recipe)`。ItemId/RandomItemId/MaxItems/ObjectInternalName/ObjectDisplayName/StackModifiers/QualityModifiers/ModData/PerItemCondition 默认null；MinStack/MaxStack/Quality/ToolUpgradeLevel 默认-1；IsRecipe=false；StackModifierMode/QualityModifierMode=Stack(0)。继承Condition默认null，不在基础求值器重复执行（Tree/FruitTree等调用方负责其外层条件）。ModData键值完整保留，不擅自解释为游戏道具。

QuantityModifier：Id/Condition/RandomAmount=null；Modification=Add(0)、Amount=0。ModificationType为Add/Subtract/Multiply/Divide/Set=0..4；QuantityModifierMode为Stack/Minimum/Maximum=0..2。Apply未知类型原值返回；有限输入的除零遵循浮点结果，最终物品计划拒非有限值。RandomAmount先消耗随机再检查条件；Stack累积，Minimum/Maximum针对原值选择，不串联。修正结果进入物品字段时向零截断，与C#整型转换方向一致（溢出不模拟平台未定义结果，而由宿主限制）。

## 可直接复用API与源流程

新增 `game/ported/items/item-query-resolver.mjs`：

- `resolveSpawnItem(data, context) -> item|null` 对应 TryResolveRandomItem(ISpawnItemData) 的单结果路径。RandomItemId非空覆盖ItemId；有avoidItemIds先排除候选；formatItemId在候选选择后执行。注册query由`queryResolvers[key](args,context)`提供结果；重复/排除/PerItemCondition过滤后取随机真实Item，MaxItems<=0无结果。源全局随机的选择点以显式`selectionRng`表达，默认复用rng，避免隐藏全局依赖。
- literal ID直接交`createItem(id)`真实注册表，不创建假物品；与源字符串函数早返回一致，literal路径不执行PerItemCondition或MaxItems。未知ID由注册表拒绝/返回null；复杂query无注册器时也不伪造结果。
- `applySpawnItemFields(item,data,context)`：recipe跳过堆叠修正并定为1；普通对象在min/max均-1时保留原stack，max>1时闭区间随机，min>1时使用min，之后执行堆叠修正。品质指定值或旧值再修正；仅字段发生变化才调用对应钳制。非对象tool设置等级；对象设置内部名/显示名格式；合并ModData。戒指变配方需显式ringToRecipe，未提供时拒绝，避免假转换。物品count变化需要真实maxStack，不凭空假定所有物品堆叠上限。
- 条件上下文为`checkCondition(query,{item,inputItem})`，不是JS eval。createItem输出至少含`itemId/count/quality`，可含`objectType/toolType/ringType/maxStack/isItem`等真实类型标记。

没有实现完整ItemQueryResolver注册表、所有查询关键字、递归query循环探测、全部search modes、非Item的ISalable等；本批只完成当前树与果树需要的单物品适配。数据字段已覆盖不等于任意原版query自动可运行。

## 正式树宿主接入与边界

`game/tree-growth-host.mjs::treeHostContext` 现在默认提供真实resolveDrop和modifyQuantity。当前TREE_ITEM_CATALOG中的物品可通过ItemId/RandomItemId、MinStack/MaxStack、StackModifiers、Quality/QualityModifiers真实求值，再走现有applyTreeHostDrops的材料/树背包计划，仍由原建筑事务一次提交。外部已有resolveDrop/modifyQuantity可显式覆盖。自有树目录中的普通资源对象堆叠上限显式配置为999，是本项目宿主配置，不宣称任意原版物品都999。

未扩大全局物品账本。树背包当前是资源计数，不是品质分格/实例容器；drop计划携带quality，但入计数背包不会分品质格（此前源普通掉落也如此）。recipe、ModData、自定义名称等要求实例持久化的结果明确抛`TREE_ITEM_INSTANCE_STORAGE_REQUIRED`，整次事务不写，避免核心addQuery→drop仅传ID/count/quality时静默丢字段。未来主端需要扩展实例背包和terrain Tree转发再解除此限制，不能称这些物品已完整入库。未改健康评分和夫妻积分路径。

## 唯一合成检查

一次Node链路：RandomItemId真实sap→Min/Max=2→Stack×2→count4、quality3→4→现有材料/树背包计划sap+4；同次检查带ModData明确拒绝，以及已注册query走同求值器。结果：`GenericSpawn -> Tree resolver -> same-snapshot drop plan: sap +4, quality 4; metadata rejected without writes; registered query passed`。没有浏览器矩阵、额外存档或新测试库。
