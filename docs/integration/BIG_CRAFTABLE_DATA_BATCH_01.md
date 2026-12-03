# BigCraftables 数据及现有工坊注册，第 1 批

2026-12-04。使用现有 Phaser、机器 runtime、WORKSHOP_STATIONS 及已有 ItemQuery catalog 求值器，不新造查询器/库存/钱包/放置系统。来源是用户本地反编译文件，不是开源授权；没有引入原版目录、价格、贴图或音频。

## 来源与覆盖

完整读取 `StardewValley.GameData/StardewValley.GameData.BigCraftables/BigCraftableData.cs`，实际目录仅 1 文件、52 行，SHA-256 `ef3b95d06712a781661774d7801c5afa166432715f675472accc22e1decc41aa`。目标 `game/ported/data/big-craftables/big-craftable-data.mjs`。

12 字段均校验并保留真实默认：Name/DisplayName/Description/Texture/ContextTags/CustomFields=null；Price/Fragility/SpriteIndex=0；CanBePlacedOutdoors/CanBePlacedIndoors=true；IsLamp=false。Fragility 是源 int，没有伪造新 enum 或强制只接 0..2；说明里的拆除意义暂不冒充已接场景。字段类型复用已存在 shape/nullable list/map 校验。

另完整读取 `Stardew Valley/StardewValley.ItemTypeDefinitions/BigCraftableDataDefinition.cs` 85 行，SHA-256 `c663d8f8af4c8eca4004e9f80046901dcb70ac12be7f1e8dc25664b697bee5fa`：Identifier=(BC)、StandardDescriptor=BO、GetAllIds/Exists/GetData/CreateItem/GetSourceRect/GetRawData。本批只适配前缀/真实目录/存在性/元数据/纯物品记录；TokenParser、原版特殊 221 ItemPedestal、XNA Texture/Rectangle atlas 及实际 Object 世界实例未接入。Object.cs 只读取 maximumStackSize 5523–5539：一般返回999；三站不冒充原版特殊物品。

## 正式消费

`game/big-craftable-data-host.mjs` 仅投影 WORKSHOP_STATIONS 实际三站 preserving_jar、mill、craft_bench。名称来自现目录；未知 Description/Texture 保持 null，Price=0 仅为源默认，同时 availability.price=false，不能据此免费买卖。没有渲染器会拿 null 去读原版 TileSheets/Craftables；缺图明确 atlasAvailable=false、physicalPlacementAvailable=false。

`life-workshop.mjs` 正式设施验证及 addStation/旧档只读升级改为消费规范数据注册表。原 schema3、材料消耗、计时、产品目录、加工产出和现布局关系不变。源字段并不产生第二份建筑目录。

`machine-runtime.mjs` 使用现有 createCatalogQueryResolvers 合并真实 (O) 与 (BC) 项。ALL_ITEMS/RANDOM_ITEMS (BC) 可返回三站；CreateItem 保留 qualifiedItemId/typeId=(BC)、bigCraftable=true、objectType=true（源 BigCraftable 本身也是 Object）、maxStack=999。BC 未知售价的 @requireprice 明确拒绝 BIG_CRAFTABLE_SALE_PRICE_UNAVAILABLE；缺少随机商店选择策略时 @israndomsale 明确拒绝 BIG_CRAFTABLE_RANDOM_SALE_POLICY_UNAVAILABLE。不静默虚构价格或普通 O 类别。

机器现产品背包只支持已登记的计数产品；collect 遇到 bigCraftable/(BC) 明确拒绝 MACHINE_BIG_CRAFTABLE_INVENTORY_REQUIRED，不丢类型后塞进普通产品计数。此次没有制造真实可携带/放置机器库存；(BC) query 是可执行元数据/纯物品结果，不是已建成设施。

## 唯一必要验证与缺口

一次 Node 合成链通过：12 字段默认、三站 BC 类型和无虚假售价、BC 价格查询拒绝、O 目录仍存在；真实 addStation→投入2草莓→2日加工→收取1蜜饯资源守恒。没有扩测试矩阵或跑全套。原始机器计数库存以外的实例背包、放置/拆除、Fragility 工具行为、灯光、源图集及翻译 token 尚未接入，不能把本批记为 BigCraftableDataDefinition 的所有引擎行为完成。
