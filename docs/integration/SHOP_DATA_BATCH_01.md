# Shops 数据与现有种子商店消费，第 1 批

2026-12-04。复用既有经济 trade、真实 MARKET_CATALOG、GenericSpawn/QuantityModifier、schema helper 和 UI 既有 API；无第二钱包/库存/限购台账。来源为本地反编译项目，不能称开源；未读 ShopBuilder 或 ShopMenu 引擎，不声称完整商店引擎转换。

## 完整目录来源

`StardewValley.GameData/StardewValley.GameData.Shops/` 实际 8 文件、495 行，全部全文读取：

| 文件 | 行数 | SHA-256 |
| --- | ---: | --- |
| LimitedStockMode.cs | 12 | ec3711fe78833c9c4e6be4136cbba3b7ea88de7032998a9b946d88f51c9d2178 |
| ShopData.cs | 62 | 0a2e2ada68d1b6515ed8fc58969bcbc379ff03b3636576eed81986269cd61752 |
| ShopDialogueData.cs | 23 | ce090c452722a189bcd93e1c1801beceaca8dcc332302cd3f50df299e298c689 |
| ShopItemData.cs | 75 | 1020ae6cce3b7557b579d889e0b69008a1b0ff6a9074f87a4ae3d67b1fe77159 |
| ShopOwnerData.cs | 97 | e3f160b61a1031f3c7481d09684e53ac1cf79afeb0b9b7fa2300f1b231689aed |
| ShopOwnerType.cs | 14 | ce1877db710f5c3bafb7d5a14af6ab3ebb9e3e7908377622602d68778a847faa |
| ShopThemeData.cs | 100 | 05cc24968e7e5a545273348867fcdc26fbc88fed3de9623cf4c05b93d269d5ce |
| StackSizeVisibility.cs | 12 | a86b8f59e4642ba24824bc018133726f23981f7e852668d1e7919504a10acf89 |

可执行目标 `game/ported/data/shops/` 同名 kebab-case 8模块：

- LimitedStockMode：Global0/Player1/None2；ShopOwnerType：NamedNpc0/Any1/AnyOrNone2/None3；StackSizeVisibility：Hide0/Show1/ShowIfMultiple2。
- ShopData 13字段：Currency0、StackSizeVisibility=null、三个声音null、PriceModifiers=null、PriceModifierMode0、Owners/VisualTheme/SalableItemTags=null、Items=[]（唯一初始化列表）、CustomFields=null、ApplyProfitMargins=null。保留 nullable enum/bool。
- ShopItemData 15自有字段完整，另继承 GenericSpawnItemDataWithCondition：ActionsOnPurchase/CustomFields/TradeItemId=null、TradeItemAmount1、Price=-1、ApplyProfitMargins=null、AvailableStock=-1、AvailableStockLimit0、AvoidRepeat/UseObjectDataPrice/IgnoreShopPriceModifiers=false、PriceModifiers/AvailableStockModifiers=null、两modifier mode0。AvailableStock=-1来自实际属性初始化，不改成intmax；默认无限的引擎消费未新增台账。
- ShopDialogueData 4字段全null，RandomDialogue保留nullable字符串列表。
- ShopThemeData 23字段全null；9个nullable SourceRect使用既有Rectangle几何校验，其余字符串颜色/纹理保留原值。没有伪造主题纹理。
- ShopOwnerData：序列化7字段 Condition/Portrait/Dialogues/ClosedMessage/Id/Name=null、RandomizeDialogueOnOpen=true。Name setter支持枚举不分大小写/数字/组合值的规范化，非枚举NPC名保留大小写；Type为派生只读helper，Id getter用 Id??Name（空串不回退）。IsValid匹配NamedNpc/Any/AnyOrNone/None及空白NPC，未创造NPC位置/头像。

## 真实消费

`game/market-catalog.mjs` 是原6项 MARKET_CATALOG 的原样移动，数值不变；`economy-rules.mjs` 保持原导出路径和 trade API，UI/其他导入无需改。`shop-data-host.mjs` 只投影原目录有 buy 的3种子为规范 ShopData.Items，Price 是购买价（8/14/20），AvailableStock=-1。未把原 sell 价当 buy，也不把缺 buy 的蔬菜变免费商品。

正式 trade.buy 的 price 已读取规范 ShopItem.Price，沿原交易验证一次扣除既有 snapshot.coins 并增加 snapshot.inventory；sell 仍读取原权威 sell 价格（12/18/24）。不改农场存储、金币、健康或并发事务入口。商品来源保持单一原目录，没有另抄一份种子价格。

这不是所有商店已接：源 trade物品+金币混合支付、利润率、库存修正/每日及多人限购、购买动作、条件、随机商品、NPC选店/对话、主题/声音仍是可执行schema而非正式引擎行为。现3种子没有这些字段，实际只能无限经营币购买；不得借schema默认声称有新的限购功能。

## 唯一必要验证

一次 Node smoke PASS：真实购买2包胡萝卜种子扣16币并加2库存，原输入不变，余额不足拒绝；3种子目录、Items默认空数组、Owner Name/Id/IsValid规范化。未增加测试矩阵或运行全套。
