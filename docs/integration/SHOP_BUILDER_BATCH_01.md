# ShopBuilder 流程与正式市场价格，第 1 批

2026-12-04。完整读取 `Stardew Valley/StardewValley.Internal/ShopBuilder.cs`，256行，SHA-256 `d3d1b85ee089f9abc0292f3e5866a097f60aa84de5faf22db32dfc97e64851ac`。来源是本地反编译项目，不是开源授权。复用现有 ItemQuery resolveItems/applySpawnItemFields、QuantityModifier 与既有 coin/inventory trade，不建立第二钱包。

## 逐成员映射（9 个签名，含2重载）

| 行号 / 源签名 | 目标 / 状态与依赖 |
| --- | --- |
| 16 GetShopStock(string shopId) | getShopStockById；注入loadShop，缺shop返回[]，无隐式DataLoader |
| 28 GetShopStock(string,ShopData) | getShopStock；条件→解析商品→实例覆盖→basePrice→recipe库存→shop/item价格修正→库存修正→seen/同步键→stock。返回纯计划；真实provider注入，不写钱包 |
| 115 CheckItemCondition(string,bool,out bool) | checkShopItemCondition；正常条件，失败且Pierre资格时忽略季节重试。缺condition provider拒绝；忽略季节键由provider实现 |
| 134 GetToolUpgradeData(ToolData,Farmer) | shopToolUpgradeData；常规升级先于显式UpgradeFrom；条件/真实持工具检查注入；不购买、不发工具 |
| 181 GetToolUpgradeConventionalPrice(int) | conventionalToolUpgradePrice；源1..4为2000/5000/10000/25000，其余2000，仅规则函数，不替换自有工具价格 |
| 195 GetToolUpgradeConventionalTradeItem(int) | conventionalToolUpgradeTradeItem；源1..4为334/335/336/337，其余334；未引入这些物品的实际库存/目录 |
| 209 GetCurrentOwners(ShopData) | currentShopOwners；按实际条件provider过滤，空Owners返回[]；不是NPC寻路或开店判断 |
| 221 GetBasePrice(...) | getShopBasePrice；override→entry.Price→trade0/原始ObjectPrice/salePrice；利润率后季节1.5，截断；未知售价/利润规则/difficulty provider拒绝 |
| 243 TrackSeenItems(HashSet,ISalable) | trackShopSeenItems；qualified ID加#upgradeLevel及#Recipe，保留源“已存在返回true”含义 |

目标 `game/ported/shops/shop-builder.mjs`。源没有实例构造器或其他字段。GetShopStock保留：重复entry.Id警告、recipe count/stock=1且限购mode=None、价格先shop后item、IgnoreShopPriceModifiers只跳shop、非recipe库存修正、负库存改intmax、第二个输出syncKey追加2等、tradeId缺失/amount<0时同时清空、购买动作/SyncStacksWith作为计划保留。非有限值/Int32溢出明确拒绝，避免将JS Infinity写进经营数据。

## 正式消费

`game/shop-data-host.mjs` 的 existingMarketStock 通过既有 ItemQuery literal解析和applySpawnItemFields生成真实种子物品，调用getShopStock。marketPurchaseEntry现在返回源流程计算后的Price/AvailableStock，正式 economy.trade.buy因此使用GetBasePrice+两级PriceModifiers。原6项商品唯一来源仍为market-catalog，真实3种子8/14/20不变，source AvailableStock=-1在构建库存时规范成2147483647。

购买扣币和加种子仍由原trade一次返回快照。现市场没有动态利润率、条件、限购或购买动作，因此host显式注入自有“无利润率”策略，未声称是原版默认策略。未配置sell的商品仍不能出售，蔬菜没有buy仍不可购买。当前市场随机entry要求显式resolveEntries，不能把RandomItemId静默当literal；完整通用随机/复杂query结果可通过resolveEntries注入共享ItemQuery流程，不另写解析器。

## 明确边界

没有DaySave/联机世界provider时只返回本机静态stock，synchronizeStock是显式宿主函数，不伪造每日或多人限购。现正式无限种子不需要新增stock存档；此批没有消费购买动作、trade材料、NPC主题/声音、source商店菜单。核心已保留这些交易计划字段，但不能把计划标成正式执行。GetToolUpgrade函数可执行但尚未替换当前自有工具升级经济。ItemQueryResult元数据由resolveEntries provider交付，market只覆盖自身实际literal种子，无自造世界数据。

## 唯一必要验证

一次合成链：30币购买2胡萝卜种子→14币与2种子、原输入不变；同一真实商品shop Multiply2再item Add1得到17币；负库存规范intmax；无购买价的carrot不进入售卖库存。PASS。未跑完整测试矩阵或浏览器，不声明所有世界/联机分支验收。
