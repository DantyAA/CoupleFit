# WildTrees 数据批次 01

2026-12-03。完整读取本地 `../StardewValleyDecompiled/StardewValley.GameData/StardewValley.GameData.WildTrees` 实际全部 **7 个 .cs 文件、256 行、12,680 字节**。本批实现数据结构与两个行为方法；不是 7 个完整游戏系统，也不表示 Tree.cs 的剩余引擎接口已全部完成。来源与许可沿用 [TREE_SOURCE_METHOD_MAP.md](TREE_SOURCE_METHOD_MAP.md) 的既有审计：用户提供的可读逆向输入不等于开源授权，不将此输入或原版美术标记为开源。本批没有导入原版图像、声音或完整原版树种数据资产。

## 逐文件实际状态

行数采用 `wc -l`；SHA-256 按原始文件字节计算。

|源文件|行 / 字节|SHA-256|实际目标及完成状态|
|---|---|---|---|
|WildTreeChopItemData.cs|44 / 1507|`4fa33376f0f97fd01e9b66e5f49989b5fcde61e3db74cef4484bc4274fbcff94`|`wild-tree-chop-item-data.mjs`：全部 3 个新增字段与 IsValidForGrowthStage 可执行；继承字段递归校验|
|WildTreeData.cs|131 / 7304|`d8af3fae153efbe56398c53f77cfb65b9485e50c95e6af4d9d6e7bbf7b742187`|`wild-tree-data.mjs`：全部 26 个字段与 CanBeTapped 可执行；现有 Tree 正式 normalize 已委托|
|WildTreeGrowthStage.cs|12 / 362|`994566ee63d96efb2411c445de68c4298bdc7befca825a0c1a4877d380585795`|`wild-tree-growth-stage.mjs`：全部 5 个枚举值及空值转换|
|WildTreeItemData.cs|16 / 753|`670006c2723de82ae9e483760eb41a4b87755e63dc92d4b97f032dd04da48bcc`|`wild-tree-item-data.mjs`：Season、Chance 与真实基类全部字段|
|WildTreeSeedDropItemData.cs|11 / 513|`ffac834a10f59d664f166c683468b6937972e5f3029ba169d4e805b82ba24536`|`wild-tree-seed-drop-item-data.mjs`：ContinueOnDrop 与继承字段|
|WildTreeTapItemData.cs|23 / 1263|`199c8e6f95e32a10017e9eab4be14e1848ffbb3b424bf2900d88679ded70267a`|`wild-tree-tap-item-data.mjs`：4 个新增字段及继承字段|
|WildTreeTextureData.cs|19 / 978|`b5819b35555ff4a65448cc5d3c5110d1c83058af11d1652b0a0de2a968db4973`|`wild-tree-texture-data.mjs`：Condition、Season、Texture 全部字段|

目标公共前缀均为 `game/ported/data/wild-trees/`。`schema-utils.mjs` 提供纯校验，`index.mjs` 汇总导出；不读写任何存档或健康记录。

## 字段、默认值与行为

- `WildTreeGrowthStage`：Seed=0、Sprout=1、Sapling=2、Bush=3、Tree=5；4 是运行生长阶段，不凭空加为源枚举。
- `WildTreeData` 的 nullable 引用字段：Textures、SeedItemId、PlantableLocationRules、DebrisColor、SeedDropItems、ChopItems、TapItems、ShakeItems、CustomFields，默认均为 null。五项概率默认依次为 GrowthChance=.2、FertilizedGrowthChance=1、SeedSpreadChance=.15、SeedOnShakeChance=.05、SeedOnChopChance=.75。
- 默认 true：SeedPlantable、DropWoodOnChop、DropHardwoodOnLumberChop、IsLeafy、IsLeafyInFall、AllowWoodpeckers。默认 false：IsLeafyInWinter、GrowsInWinter、IsStumpDuringWinter、UseAlternateSpriteWhenNotShaken、UseAlternateSpriteWhenSeedReady、GrowsMoss。CustomFields 完整保留字符串映射；DebrisColor 保留原字符串，不擅自解析颜色/碎屑类型。
- `canWildTreeBeTapped` 严格对应 CanBeTapped：仅检查 TapItems 非 null 且数量 >0，不依据季节、条件或物品解析先过滤。
- `WildTreeTextureData`：Condition=null、Season=null、Texture=null。非空季节复用既有 seasonName，转为现项目 `spring/summer/autumn/winter`。
- `WildTreeItemData` 继承 GenericSpawnItemDataWithCondition，新增 Season=null、Chance=1；季节转换同纹理，概率检验 0..1。
- `WildTreeSeedDropItemData` 额外 ContinueOnDrop=false；不丢弃原物品查询、配方、品质和条件参数。
- `WildTreeChopItemData` 额外 MinSize=null、MaxSize=null、ForStump=false。Min/Max 可空，ForStump 可为 true/false/null；检查先把实际阶段 4 映射成 3，再检查非空上下限；ForStump=null 同时匹配树与树桩。
- `WildTreeTapItemData` 额外 PreviousItemId=null、DaysUntilReady=0、DaysUntilReadyModifiers=null、DaysUntilReadyModifierMode=Stack(0)。PreviousItemId 列表本身及列表中的 null 均保留，不将“无前序产物”的匹配语义抹掉。

## 真实基类依赖与复用

完整读取 GenericSpawnItemData、GenericSpawnItemDataWithCondition、ISpawnItemData、QuantityModifier、PlantableRule、PlantableRuleContext、PlantableResult；这些是依赖核查，不把它们额外算入上述 7 文件进度。

`generic-spawn-item-data.mjs` 处理真实继承字段：Id=null、ItemId=null、RandomItemId=null、MaxItems=null；MinStack/MaxStack/Quality/ToolUpgradeLevel=-1；ObjectInternalName/ObjectDisplayName/StackModifiers/QualityModifiers/ModData/PerItemCondition=null；IsRecipe=false；StackModifierMode/QualityModifierMode=Stack(0)。WithCondition 新增 Condition=null。`genericSpawnEntryId` 对应源 Id getter：显式 Id 优先（包括空字符串）；否则 ItemId；否则 RandomItemId 用 `|` 连接；配方追加 ` (Recipe)`；仍无标识返回 `???`。普通 JSON 的 Id 保存显式 nullable backing 值，调用者需用该 getter 函数读取计算标识，不伪装成可变 C# 属性访问器。

`quantity-modifier.mjs` 实现 Add/Subtract/Multiply/Divide/Set，默认修改类型 Add、Amount=0，Id/Condition/RandomAmount=null；Stack/Minimum/Maximum=0/1/2。直接 Apply 的未知 enum 分支返回原值。附加实际读取 Utility.cs 的 ApplyQuantityModifiers：RandomAmount 在条件检查**之前**选取，Minimum/Maximum 各自针对原始基础值计算，不错误串乘。条件解析和随机数由宿主注入；除零结果保留浮点语义，由持久化宿主拒绝非有限结果。本批不宣称整个 Utility.cs 已转换。

PlantableLocationRules 直接复用既有 `ported/farming/crop-data.mjs` 的 PlantableRule 校验与枚举；默认 Condition/DeniedMessage=null、PlantedIn=Any(3)、Result=Default(0)。现有校验要求有效唯一 Id，这属于项目数据入口约束，不是声称 C# nullable 字段天然禁止 null；数据缺必填 Id 被明确拒绝。没有另写位置条件解释器。

## 正式接线与缺口

`game/ported/terrain/tree.mjs::normalizeWildTreeData` 已委托新 schema，仍拒绝非对象输入，并保持现有 `INVALID_TREE_DATA` 错误码、顶层扩展字段及五个运行列表默认 `[]`。新数据模块自身默认保持源 null；只有现有 Tree runtime 显式选择 `runtimeLists:true`。由此当前 `TREE_GROWTH_CATALOG.shade/blossom` 已实际经过新适配器；原始 catalog 不修改，递归数据不原地变更。嵌套物品与字段现在增加真实类型验证，非法数据不再仅凭“是对象”放行。

Tree 的纹理选择、种子/额外砍伐/摇树/树液查询已经收到完整数据记录；阶段过滤与 ContinueOnDrop 等现有执行路径保留。CanBeTapped 与 IsValidForGrowthStage 额外提供可直接调用的源方法适配，但不把方法存在混称为主端新建了树液机。

仍需宿主承担：条件查询语言、GenericSpawn 任意 ItemId 查询/RandomItemId/MaxItems/堆叠品质与 ModData 实例化、PerItemCondition、真实树液机器及加工时间、数量修正器调用上下文、特殊位置种植条件、woodpecker 出生、DebrisColor 对应渲染、双宽图集与原版各树种完整数据/合法新美术。新 schema 完整保存这些字段，不返回伪造物品或悄悄当作已实现。现有 catalog 仅 CoupleFit 自有 shade/blossom，不是已导入所有原版树种。

## 唯一必要核查

一次 Node import smoke：加载当前两个正式 catalog，确认概率、种子与纹理数量及运行空列表；同时确认 source 默认 null、CanBeTapped、继承配方 Id、阶段 4/3 与 ForStump=null、条件不通过仍消费 RandomAmount 随机数。结果：`WildTrees current-catalog/default/inheritance smoke passed; catalog entries=2`。未扩展浏览器矩阵、未修改 main/building/Grass、未写存档、未触碰真实健康评分。
