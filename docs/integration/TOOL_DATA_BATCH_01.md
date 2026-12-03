# Tools GameData batch 01

2026-12-04. Actual directory: two source files, fully read. Decompiled references supplied by user; no claim of open-source license.

|Source|Lines / bytes|SHA-256|
|---|---:|---|
|ToolData.cs|70 / 3204|`cdfa245c528bc4c10acfaad97e16424220ca55456cab49ed1ae4309b9c7a4f2d`|
|ToolUpgradeData.cs|27 / 1304|`67b333f0d5e03eee62cdeb1df9e99449ffff9c264bd70ae4a61e96b769304928`|

## ToolData.cs

|Line|Field declaration|
|---:|---|
|10|`public string ClassName;`|
|13|`public string Name;`|
|17|`public int AttachmentSlots = -1;`|
|21|`public int SalePrice = -1;`|
|24|`public string DisplayName;`|
|27|`public string Description;`|
|30|`public string Texture;`|
|33|`public int SpriteIndex;`|
|37|`public int MenuSpriteIndex = -1;`|
|41|`public int UpgradeLevel = -1;`|
|45|`public bool ApplyUpgradeLevelToDisplayName;`|
|49|`public string ConventionalUpgradeFrom;`|
|53|`public List<ToolUpgradeData> UpgradeFrom;`|
|57|`public bool CanBeLostOnDeath;`|
|61|`public Dictionary<string, string> SetProperties;`|
|65|`public Dictionary<string, string> ModData;`|
|69|`public Dictionary<string, string> CustomFields;`|

## ToolUpgradeData.cs

|Line|Field declaration|
|---:|---|
|10|`public string Condition;`|
|14|`public int Price = -1;`|
|18|`public string RequireToolId;`|
|22|`public string TradeItemId;`|
|26|`public int TradeItemAmount = 1;`|

Stardew Valley/StardewValley.Internal/ShopBuilder.cs SHA-256 `d3d1b85ee089f9abc0292f3e5866a097f60aa84de5faf22db32dfc97e64851ac`, 256 lines.

Stardew Valley/StardewValley.ItemTypeDefinitions/ToolDataDefinition.cs SHA-256 `40803637f9af9ac6a22347aa2bbdf94965863b6bb6de387755ca61cae6cf5f77`, 163 lines.

## 数据层覆盖与默认

实际Tools目录只有2文件，已完整读取并对应 `game/ported/data/tools/tool-data.mjs`、`tool-upgrade-data.mjs`（另index导出），全字段执行验证，不是空interface。

ToolData共17字段：ClassName/Name/DisplayName/Description/Texture/ConventionalUpgradeFrom/UpgradeFrom/SetProperties/ModData/CustomFields默认null，AttachmentSlots/SalePrice/MenuSpriteIndex/UpgradeLevel为Int32默认-1，SpriteIndex默认0，ApplyUpgradeLevelToDisplayName/CanBeLostOnDeath默认false。UpgradeFrom每项由ToolUpgradeData验证；string map沿现共用validator保留nullable引用值。

ToolUpgradeData共5字段：Condition/RequireToolId/TradeItemId引用null，Price默认-1（表示用ToolData.SalePrice），TradeItemAmount默认1。不要把-1擅自改成免费0；Optional不改变CLR引用null默认。复用现Machines shape/list和共用scalar验证；类型本身没有GenericSpawn/QuantityModifier/StatIncrement字段，因此不硬套不相干父类，ItemQuery实际求值继续复用已有模块。

## 实际来源方法读取范围

- `ShopBuilder.cs` **只读134–211**，完整包含GetToolUpgradeData、GetToolUpgradeConventionalPrice、GetToolUpgradeConventionalTradeItem，不称整个文件转换完成。观察到ConventionalUpgradeFrom会前置传统升级、Condition+持有RequireToolId过滤、首个匹配返回。
- `ToolDataDefinition.cs` **只读1–100**：GetAllIds/Exists/GetData/SourceRect及CreateItem前半。看到Sprite/MenuSprite/UpgradeLevel/AttachmentSlots/SetProperties/ModData应用开头，不称完整反射创建/属性setter已实现。
- 既有 `game/tool-rules.mjs` 全文读取，实际拥有4工具和4级成本/影响范围。项目真实配置优先，**不导入原版2000/5000/10000/25000金币或铜锭等未在项目存在的材料/价格**。
- 原 `TOOL_UPGRADES` 查询复用现 `createDomainQueryResolvers`，不另写解析器；其源类型过滤的特殊条件由共用层保持，本批不私自修成另一行为。

## 可执行host与不造目录/库存

`game/tool-data-host.mjs` 的 `createToolDataHost({tools})` 读取/克隆现真实4项等级快照。`dataForTool(tool,{upgradeTarget})` 将现有等级、TOOL_LEVELS的名称/reach/成本投影为源ToolData，Name/DisplayName沿项目真实名称。ClassName、Texture等无真实C#创建类/图集提供时保留null；SpriteIndex0只是源默认，不代表资产已存在。SalePrice保持-1未知，不把升级费用冒充工具买卖价格。ApplyUpgradeLevelToDisplayName false，避免显示项目从未设定的Copper等名称。

不会生成16个虚构“每等级独立物品ID”，仍使用现 `hoe/wateringCan/axe/pickaxe`；owned item与upgrade offer通过升级等级属性区分。

API：

```js
const host = createToolDataHost({tools:freshFarm.tools});
const offers = host.queryResolvers().TOOL_UPGRADES('',{player:{tools:freshFarm.tools}});
const paid = host.planUpgrade({tools,coins,materials}, 'hoe');
// root在原farm lock下检查revision并一次保存paid；host不写存档。
```

还导出 `existingToolData`；host提供 `createItem`（owned level）、`createUpgradeItem`（next level）、`getToolData/getToolUpgradeData/getDataOrErrorItem`、`queryDependencies`。queryResolvers只暴露复用的TOOL_UPGRADES，不返回14个缺世界上下文的假功能。

## 多材料不能丢失

源ToolUpgradeData只有单一TradeItemId/TradeItemAmount，而当前真实升级需要2–3种探索材料。故源单材料字段保持null/default1，**全材料**放在source CustomFields的明确项目扩展及offer.item.upgradeRequirements中；Query结果保留该完整元数据。单材料shop字段只能报价显示，不能据此认定付款已完成。

`planUpgrade` 直接委托现 `upgradeTool`，检查工具快照未变、顺序升级、MAX_LEVEL、coins和全部真实材料，然后返回不可变结果。绝不能只按query OverrideBasePrice扣金币却漏掉漂木/卵石/纤维。原游戏“销毁旧工具物品”的做法在当前项目适配为原等级map原子更新，不另发一件可复制工具，未新增库存。

主端需继续复用toolFootprint和现真实采矿/农具动作的等级消费；新host并不会自动让所有工具动画/资源强度支持高级等级。tool salePrice没有已知价格时明确报错；高级Condition来源若扩展需注入真实查询支持，不假返回true。

## 唯一必要合成证明

PASS：真实createTools基础4工具→现共用TOOL_UPGRADES实际输出4个升级offer，每个target level1、OverrideBasePrice180、完整8漂木+6卵石要求；planUpgrade将200币/10漂木/10卵石变为20币/2漂木/4卵石并使hoe0→1，原对象不变；用原报价再次处理新状态拒绝。源-1默认、TradeItemAmount1及未知Texture null同时核对。未跑矩阵/全套，未写真实存档或健康数据，未提交。

**2/2数据文件可执行且查询可消费，不代表正式工具付款/所有高级动作均已上线。** root负责现farm store/经济/真实动作接线；本批不改main/farm/animal-tools/公共items。
