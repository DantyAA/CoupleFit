# ItemQueryResolver 字符串与目录批次 02

2026-12-04。本批完整读取 `StardewValley.Internal/ItemQueryResolver.cs` 全文件（964行；SHA-256 `7280a10834955f3c3bc56c792ddd586e9bc8d1dc2909ee1d6e435f8b24803286`）。前批仅实现单条 GenericSpawn 路径，本批扩大到字符串入口、注册、搜索模式及真实目录查询；**不将完整文件记为全部运行接入**。本地逆向分析输入沿既有许可审计，不标记为开源。

## 实际实现

- 新 `game/ported/items/item-query-string.mjs`：`createItemQueryRegistry(entries)`、`resolveItems(query,context,options)`、ItemQuerySearchMode 四值；现有 `item-query-resolver.mjs::resolveSpawnItem` 复用该入口，不另保留一套过滤算法。
- Register（源约674–688）：拒空/纯空白key、非函数delegate、忽略大小写的重复key。保存trim后的key。对前后空白的重复也明确拒绝，避免JS Map静默覆盖；不擅自将注释中的“字母数字等建议”强加为源代码没有执行的限制。
- TryResolve(string)（约700–790）：拆第一个空格为key与参数，注册器忽略大小写；未注册时仍交真实createItem，不造物。父上下文queryString逐层查重，递归context对象亦检验，循环通过logError记录后返回空数组；delegate收到resolveChild，自动建立真实parentContext，避免忘传链条。parent query重复比较保持大小写敏感，与源path.Contains一致。
- 结果先排除avoidItemIds、按需去重，再执行PerItemCondition；All保留非Item，AllOfTypeItem筛isItem!==false，FirstOfTypeItem取首，RandomOfTypeItem用显式selectionRng（默认rng）选择。maxItems对注册查询最终取前N、N<=0为空。源literal早返回仍绕过搜索模式、maxItems、PerItemCondition，避免改变此前已交API。
- 新 `catalog-query-resolvers.mjs::createCatalogQueryResolvers({listItems,createItem,...})` 返回两个真正执行的默认query：ALL_ITEMS、RANDOM_ITEMS。描述项为`{itemId,typeId,localItemId}`；不导入原版物品目录。ALL_ITEMS支持可选type、@isRandomSale/@requirePrice及源参数拒绝分支；家具排序需真实sortFurniture。RANDOM_ITEMS要求type，可选int32最小/最大数字ID及两flags；为指定type的全部源目录条目生成随机排序键，再过滤范围/价格等，非数字ID仅在有范围时排除。
- flags需要salePrice或excludeFromRandomSale（须含墙纸/地板规则）时缺适配器就报明确信息，不默认为有价格或允许随机销售。家具目录需要真实排序器时也拒绝，不假装已移植家具排序规则。随机数使用项目归一化RNG，保持相应消耗点与排序算法，不宣称与.NET Random二进制seed序列一致。

所有求值函数纯计算，不读写game存档或健康资料；没有修改main、building、Tree/FruitTree宿主。

## 16个默认query逐项真实状态

|源方法/起始行|本批状态与实际依赖|
|---|---|
|ALL_ITEMS 29|已执行；当前项目真实catalog可注入；可选销售排除、价格、家具排序需实际adapter|
|DISH_OF_THE_DAY 110|未接；需真实每日菜品、商店可售库存与SyncStacksWith，不拿食谱随便代替|
|FLAVORED_ITEM 128|未接；需PreserveType、真实配料与ObjectDataDefinition.CreateFlavoredItem、保藏物ID/品质|
|ITEMS_LOST_ON_DEATH 187|未接；需真实死亡遗失列表、Marlon书技能售价及商店override|
|ITEMS_SOLD_BY_PLAYER 207|未接；需ShopLocation真实回购物品、价格和同步库存|
|LOCATION_FISH 242|未接；需地点名、浮标位置、深度、玩家及真实GetFishFromLocationData，不用随机鱼目录替代|
|LOST_BOOK_OR_ITEM 274|未接；需真实已找书数量与物品102；其fallback可以复用新resolveChild，但本批未假设世界进度|
|MONSTER_SLAYER_REWARDS 292|未接；需任务数据、领取记录、ring/hat/weapon类型及奖励商店price/stock；已阅读源选择顺序|
|MOVIE_CONCESSIONS_FOR_GUEST 370|未接；需真实受邀NPC/电影院商品，含非Item的ISalable|
|RANDOM_ARTIFACT_FOR_DIG_SPOT 382|未接；需对象Arch类型、每地点ArtifactSpotChances、考古锄头附魔|
|RANDOM_BASE_SEASON_ITEM 408|未接；需Utility.getRandomItemFromSeason实际内容及地点季节，不能用任意自有树种代替|
|RANDOM_ITEMS 420|已执行；真实注入目录，类型/数值范围/随机顺序/flags分支|
|SECRET_NOTE_OR_ITEM 495|未接；需解锁区域、未见纸条创建与发现记录；fallback框架已可表达但未假完成|
|SHOP_TOWN_KEY 519|未接；需非Item的PurchaseableKeyItem、实际购买回调与唯一库存|
|TOOL_UPGRADES 536|未接；需toolData、ShopBuilder升级选择及交易材料/数量；没有把现工具等级直接当商品|
|PET_ADOPTION 573|未接；需petData各品种可领养标记、PetLicense、价格；不碰另一分支银渐层|

其他源成员：Helpers.SplitArguments（603）目前两个已实现query仅使用无空格type/flag/数字参数，采用空白拆分；尚未通用适配ArgUtility的完整引号/转义语法。ErrorResult通过宿主logError与空结果表达；本批catalog参数错误采用明确异常，正式事务不会误发物。ExcludeFromRandomSale（623）需真实host callback。静态注册反射使用显式registry注册替代，不能反射JavaScript并自动宣称所有16个query已经完成。LogNothing对应可选logError。ApplyItemFields和两个ISpawn随机入口延续批次01，本批保持原字段逻辑。

## 正式可接契约

当前TREE_ITEM_CATALOG有4个(O)资源ID及自有命名空间种子/肥料，已在合成链路中按真实目录描述消费。root已在Tree与FruitTree正式host上下文接入createCatalogQueryResolvers返回的默认queryResolvers，允许外部显式覆盖；createItem沿各自已有目录解析并配置真实maxStack。本批自身不修改hosts；root另做唯一默认host查询合成验收，本文件不将“目录查询可运行”描述成“UI已新增商品”。Fruit/Tree旧resolveSpawnItem签名不变，Fruit开发agent已收到模块位置与接口。

## 唯一必要合成核查

一次Node：真实TREE_ITEM_CATALOG经ALL_ITEMS筛出4个(O)资源、RANDOM_ITEMS范围92..92返回实际sap；GenericSpawn串入数量修正得到count4；4种搜索模式、大小写重复注册、parentContext递归终止以及原Tree literal路径同一次通过。结果：`ItemQuery string/catalog -> GenericSpawn count4; four search modes, bounded cycle, unique registration and existing Tree literal passed`。未扩大浏览器测试或触碰存档。

## 正式宿主补充证明

主端实际运行一次：tree默认RANDOM_ITEMS (O) 92 92得到树液count2，大小写查询可用；fruit默认ALL_ITEMS (O)得到cherry stack3，全部无存档写入。另完整读取ItemQuerySearchMode.cs四值，与运行dispatch的0/1/2/3完全对应，源SHA-256为 `da625a5eb3d0b76b927ebda42a894f42406391e084b9d72e7e2ab30cb258ae05`。这只完成该枚举文件，不将整ItemQueryResolver记完成。
