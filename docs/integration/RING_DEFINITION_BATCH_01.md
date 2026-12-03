# RingDataDefinition 本地真实文件核查

2026-12-04。本任务指定的 `RingDataDefinition.cs` 在当前本地源码中**不存在**。没有创建 `game/ported/items/ring-data-definition.mjs`，没有伪造该类、源SHA或转译完成数。

## 可复核范围

- 全 `StardewValleyDecompiled` 递归.cs文件名忽略大小写匹配 `ringdatadefinition.cs`：0个。
- `StardewValley.ItemTypeDefinitions` 实际18个.cs，与前批目录清单一致；没有RingDataDefinition。
- `game/ported/items` 没有ring-data-definition既有模块，不存在可直接沿用的同名实现。
- 实际存在 `StardewValley.Objects/Ring.cs`、`CombinedRing.cs`，它们是物品行为类，不是同名definition。本批未完整转译这两类，不把文件定位当完成。

## 戒指真实definition入口

源 `StardewValley.ItemTypeDefinitions/ObjectDataDefinition.cs`（421行，SHA256 `1438ee2015abb6e7410adc114eb405314eac02018fe746d162f496ff2b74d9ef`）处理戒指：

| 行 | 成员/分支 | 真实含义 |
| --- | --- | --- |
| 40 GetData(string)；48–50 | 原始Category=0且Type=`Ring`才动态改成-96 | 不是独立RingDataDefinition目录，也不覆盖原已有非0category |
| 70 CreateItem(ParsedItemData)；86–92 | contextTag `item_type_ring`或ID801：880造CombinedRing，其余造Ring | 先经过78行Torch与82行Roe优先分支，不能把所有Object任意改为Ring |

因此若继续戒指，应先完成ObjectDataDefinition的真实构造/tag分派，再分别接实际Ring/CombinedRing实例与装备宿主；未知数据/纹理/装备能力不能在registry中假注册为可玩内容。本批没有改变现 `(O)` 类型或发放戒指，没有增加 `(R)`假源definition。

## 建议下一真实文件

最近且当前尚无同名ported实现的饰品definition是 `StardewValley.ItemTypeDefinitions/TrinketDataDefinition.cs`。该文件真实存在；本批仅确认路径，未越权实现另一模块。可在主端明确分配后完整读取、沿Parsed/Base构造provider；没有真实饰品表和装备宿主仍必须明确缺口。

本批只有本核查文档，没有runtime/registry/main/ledger/health改动。不存在可执行转换产物，因此不跑空测试、不把不必要测试当进度。API：无；指定不存在源的SHA：不适用；剩余工作：主端选择真实Object/Ring行为或Trinket definition继续。
