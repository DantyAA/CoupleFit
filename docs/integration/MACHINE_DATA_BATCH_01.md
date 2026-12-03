# Machines GameData batch 01

2026-12-04. Actual directory: 10 C# files. User-provided decompiled references, not described as open-source licensed code.

|Source|Lines / bytes|SHA-256|
|---|---:|---|
|MachineData.cs|127 / 7832|`4f3a2ae9cbea9441f98d3814bc8bd88bd23dea10894fb31601d501d4a9a5d8b4`|
|MachineEffects.cs|35 / 1518|`f3ac174839dce31e6aba7f020713daf79948f19748d68336cda8ad4650c29dcd`|
|MachineItemAdditionalConsumedItems.cs|17 / 803|`5df61c0a002cf59530a8e7020f08a6862f09ce2bff32ccce47feea862ca00a55`|
|MachineItemOutput.cs|55 / 4049|`abfe9d08495c222728c6bd6e8541d51c5fc91e45a2e4dea62b83bbcf1e76f6b0`|
|MachineLight.cs|15 / 671|`6a8ea1b91aa4158079e6f1359040877fbf6a1ab3840dced8030af32deab9e1d1`|
|MachineOutputRule.cs|41 / 2437|`3545d6835f64929d6cbb50887496908fdf98c8cd57d64cf9655fe5b949868e74`|
|MachineOutputTrigger.cs|19 / 990|`c6481723b5ad1ede4a910d83400c224facfb8254f300c6c84ab5370ce8d15746`|
|MachineOutputTriggerRule.cs|50 / 3371|`9efa1fdf2bbd0e900ea67e103d4a940fd51b602688a6336c45fd814af8702a14`|
|MachineSoundData.cs|14 / 443|`556488f90366d64e73eef875857977b02b65c571bc40f3d4f1988c3b4e8702a0`|
|MachineTimeBlockers.cs|24 / 826|`b904788bce2d0fc41685c24a9da18acc3561454ebeb50bea47a2df55d27c95c8`|

## MachineData.cs

|Source line|Declaration|
|---:|---|
|12|`public bool HasInput;`|
|17|`public bool HasOutput;`|
|22|`public string InteractMethod;`|
|26|`public List<MachineOutputRule> OutputRules;`|
|30|`public List<MachineItemAdditionalConsumedItems> AdditionalConsumedItems;`|
|34|`public List<MachineTimeBlockers> PreventTimePass;`|
|39|`public List<QuantityModifier> ReadyTimeModifiers;`|
|43|`public QuantityModifier.QuantityModifierMode ReadyTimeModifierMode;`|
|47|`public string InvalidItemMessage;`|
|51|`public string InvalidItemMessageCondition;`|
|61|`public string InvalidCountMessage;`|
|65|`public List<MachineEffects> LoadEffects;`|
|69|`public List<MachineEffects> WorkingEffects;`|
|73|`public float WorkingEffectChance = 0.33f;`|
|77|`public bool AllowLoadWhenFull;`|
|81|`public bool WobbleWhileWorking = true;`|
|85|`public MachineLight LightWhileWorking;`|
|89|`public bool ShowNextIndexWhileWorking;`|
|93|`public bool ShowNextIndexWhenReady;`|
|97|`public bool AllowFairyDust = true;`|
|102|`public bool IsIncubator;`|
|106|`public bool OnlyCompleteOvernight;`|
|110|`public string ClearContentsOvernightCondition;`|
|114|`public List<StatIncrement> StatsToIncrementWhenLoaded;`|
|118|`public List<StatIncrement> StatsToIncrementWhenHarvested;`|
|122|`public string ExperienceGainOnHarvest;`|
|126|`public Dictionary<string, string> CustomFields;`|

## MachineEffects.cs

|Source line|Declaration|
|---:|---|
|10|`public string Id;`|
|14|`public string Condition;`|
|18|`public List<MachineSoundData> Sounds;`|
|22|`public int Interval = 100;`|
|26|`public List<int> Frames;`|
|30|`public int ShakeDuration = -1;`|
|34|`public List<TemporaryAnimatedSpriteDefinition> TemporarySprites;`|

## MachineItemAdditionalConsumedItems.cs

|Source line|Declaration|
|---:|---|
|9|`public string ItemId;`|
|13|`public int RequiredCount = 1;`|
|16|`public string InvalidCountMessage;`|

## MachineItemOutput.cs

|Source line|Declaration|
|---:|---|
|13|`public Dictionary<string, string> CustomData;`|
|22|`public string OutputMethod { get; set; }`|
|26|`public bool CopyColor { get; set; }`|
|30|`public bool CopyPrice { get; set; }`|
|34|`public bool CopyQuality { get; set; }`|
|38|`public string PreserveType { get; set; }`|
|42|`public string PreserveId { get; set; }`|
|46|`public int IncrementMachineParentSheetIndex { get; set; }`|
|50|`public List<QuantityModifier> PriceModifiers { get; set; }`|
|54|`public QuantityModifier.QuantityModifierMode PriceModifierMode { get; set; }`|

## MachineLight.cs

|Source line|Declaration|
|---:|---|
|10|`public float Radius = 1f;`|
|14|`public string Color;`|

## MachineOutputRule.cs

|Source line|Declaration|
|---:|---|
|10|`public string Id;`|
|13|`public List<MachineOutputTriggerRule> Triggers;`|
|17|`public bool UseFirstValidOutput;`|
|21|`public List<MachineItemOutput> OutputItem;`|
|26|`public int MinutesUntilReady = -1;`|
|31|`public int DaysUntilReady = -1;`|
|35|`public string InvalidCountMessage;`|
|40|`public bool RecalculateOnCollect;`|

## MachineOutputTrigger.cs

|Source line|Declaration|
|---:|---|
|7|`public enum MachineOutputTrigger`|
|10|`None = 0,`|
|12|`ItemPlacedInMachine = 1,`|
|14|`OutputCollected = 2,`|
|16|`MachinePutDown = 4,`|
|18|`DayUpdate = 8`|

## MachineOutputTriggerRule.cs

|Source line|Declaration|
|---:|---|
|14|`public string Id`|
|28|`public MachineOutputTrigger Trigger { get; set; } = MachineOutputTrigger.ItemPlacedInMachine;`|
|34|`public string RequiredItemId { get; set; }`|
|39|`public List<string> RequiredTags { get; set; }`|
|43|`public int RequiredCount { get; set; } = 1;`|
|49|`public string Condition { get; set; }`|

## MachineSoundData.cs

|Source line|Declaration|
|---:|---|
|9|`public string Id;`|
|13|`public int Delay;`|

## MachineTimeBlockers.cs

|Source line|Declaration|
|---:|---|
|4|`public enum MachineTimeBlockers`|
|7|`Outside,`|
|9|`Inside,`|
|11|`Spring,`|
|13|`Summer,`|
|15|`Fall,`|
|17|`Winter,`|
|19|`Sun,`|
|21|`Rain,`|
|23|`Always`|

## 可执行状态与源默认

实际目录10文件均完整读取，逐字段/枚举声明见上表。输出 `game/ported/data/machines/` 每个源类/枚举一个对应模块，另有schema-helpers和index；不是空interface。**数据10/10可执行，不等于10个完整游戏玩法均已正式接入。** 输入为用户提供的反编译语义参考，不称为开源项目或素材授权。

- 未显式初始化的C#引用/list/dictionary均null，bool false、int/enum/float 0；ContentSerializer Optional不会改这些默认。本批全部保留并执行字段类型、nullable、嵌套列表验证，未知字段拒绝。
- Data默认WorkingEffectChance .33、WobbleWhileWorking true、AllowFairyDust true；OutputRule默认MinutesUntilReady/DaysUntilReady -1、UseFirstValidOutput false；Effects Interval100、ShakeDuration -1；Light Radius1、Color null；Sound Delay0；额外消耗RequiredCount1。
- Trigger是Flags：None0、ItemPlaced1、OutputCollected2、PutDown4、DayUpdate8。支持字符串组合与0..15组合；`machineOutputTriggerRuleId` 单独实现 backing Id null 时返回Trigger.ToString()，不把computed值误存死。TimeBlockers是普通枚举0..8，不能按Flags合并。
- MachineItemOutput直接复用现 `normalizeGenericSpawnItemDataWithCondition`，完整继承ItemId/RandomItemId/数量/品质/条件/Modifiers/ModData等；PriceModifiers和ReadyTimeModifiers复用现QuantityModifier，没有新造通用物品查询器。
- 目录外 `StatIncrement.cs` 和 `TemporaryAnimatedSpriteDefinition.cs` 已完整读取，在schema-helpers有全字段验证。Stat读取computed Id为StatName??backing Id；Sprite的Rectangle/Vector2映射小写字段，Interval100、Frames1、Scale1，其他数值0、bool false、引用null。未把它们当任意opaque对象，也不重复计入目录10文件。

## 已推进真实加工配置与纯事务计划

新增 `game/machine-runtime.mjs`，复用项目 `WORKSHOP_RECIPES/WORKSHOP_PRODUCTS`，没有新增库存或食谱目录。`workshopRecipeMachineData(recipeId)` 将真实ingredient/amount、product/output、days映射MachineData规则；`workshopMachineContext` 提供现有真实食材/产物registry，未知物品不伪造。探索/动物食谱由调用者传现有对应input库存。

`applyMachineCommand(state,existingInputInventory,existingWorkshopProducts,command,{data,...context})` 返回 `{state,farmInventory,workshopProducts,effects,consumed,produced,handled}`。主端须持有原farm写锁，将返回state、input inventory及原workshop.products同次保存。**本批不改正式store，纯计划不等于已可点按的工坊升级。** 旧workshop.job结构只有recipe/remainingDays，不能直接塞新job；root接线应明确升级结构或以旧格式适配，避免两套状态同时驱动。

已执行的字段/命令：

- load/probe：规则列表/触发Flags、Condition、物品ID、含!的tags、数量、额外材料、首匹配rule、多output首选/随机；GenericSpawn真实求值、DROP_IN及token替换。probe不改原状态/库存。
- output：明确OutputMethod provider、真实CopyColor factory、CopyQuality、内部名、CopyPrice/PriceModifiers、PreserveType/PreserveId；CustomData与spriteOffset进入job。原C#方法不能直接浏览器执行，缺provider拒绝。
- advance：调用者明确传minutes/days/overnight，不用墙钟；支持全部9种PreventTimePass、OnlyCompleteOvernight、ClearContentsOvernightCondition。天数需要分钟modifier时必须注入calculateMinutesUntilMorning，不能编造HHMM换算。
- collect：ready检查、RecalculateOnCollect、null回原产物、增加现workshop.products、重复收取拒绝；stats/experience意图与OutputCollected自动规则（不重复消费输入）。
- effects：Load/Working首匹配效果及灯/帧偏移/摇摆展示意图，不会假装原音效/图集/粒子或网络广播已执行。

## 明确缺口

当前workshop.products只有物品计数；带品质、recipe、ModData、颜色、价格、保藏类型/原物或定制名的实例输出在collect报 `MACHINE_INSTANCE_INVENTORY_REQUIRED`，不会静默去字段或降品质。要消费这些高级输出需主端真实实例背包。

缺条件、真实registry、标签、query函数、附近花查找、分钟换算、OutputMethod/ColoredObject factory均明确拒绝。fairyDust尚无真实已登记消耗物，明确拒绝；InteractMethod需要实际provider。孵化器仅reset提示意图，孵化/漏斗/自动装填/原特定机器逻辑未完成。

完整核查了本批需要的 `MachineDataUtility.cs` 输入/选择/输出/效果/Stats/token流程以及Object.cs的OutputMachine/ShouldTimePassForMachine；没有宣称397行Utility及整个Object文件完整转换。错误提示token化、经验实际落账、原所有数据/素材、正式UI及存储接线仍待完成。

## 一条必要合成验证

PASS：直接用真实 `strawberry_preserve` 配置→投入2草莓→推进2游戏日→ready→+1进入现workshop.products→再次收取拒绝；原input、原products和之前job对象不变。另在同一smoke核对Data两个true默认及Trigger computed Id。未跑矩阵/全套，未动真实健康数据，未提交。
