# ItemQuery 默认领域查询批次 03

2026-12-04。本批将上批剩余14个 DefaultResolvers 的实际参数/分支/选择/返回规则写成可执行函数，**引擎依赖通过明确注入接线，不代表14个系统已在正式地图实现**。未新增世界默认数据、未写存档、未修改hosts/main/stores，也未触碰真实健康积分。来源沿既有审计：用户提供的逆向输入不等于开源许可证。

## 来源与新增文件

- 完整读取过的 ItemQueryResolver.cs 共964行，SHA-256 `7280a10834955f3c3bc56c792ddd586e9bc8d1dc2909ee1d6e435f8b24803286`；本批重新核对110–601领域方法与603–641 helpers。
- 完整读取 ItemQueryContext.cs：55行，SHA-256 `8e43c619f90240edad14be0193920d7a8170263917ce831e3209259423b1c0c8`。
- 完整读取 ItemQueryResult.cs：33行，SHA-256 `d604bb22fdea8eb5bc5ca3a2376c2a5e708aed59cea952b20431c8ce4d6d0afc`。
- 核对 ArgUtility.cs:15–40 的 SplitBySpace/SplitBySpaceAndGet。此处源普通空格拆分**不支持引号保护**（QuoteAware是另外方法），domain参数按字面空格拆分并忽略空项，不擅自把引号当特殊语法。

新增 `game/ported/items/domain-query-resolvers.mjs` 和 `item-query-models.mjs`。复用既有resolveItems/resolveChild与注册器，不重写字符串查询或修改GenericSpawn。调查现life-workshop、cooperative-kitchen与机器开发agent后，现加工品是独立product ID，不具备原CreateFlavoredItem的保藏物/价格/元数据语义，因此不把“草莓蜜饯”硬冒充原Jelly工厂。

## 模型逐成员转换

`createItemQueryContext({location,player,rng,customFields}, globals)` 对应默认和3参构造器；location/player为null时仅采用调用者给的真实globals，未给保持null，不引入隐藏Game1。字段Location/Player/Random/QueryString/ParentContext/CustomFields分别为location/player/rng/queryString/parentContext/customFields。`createChildItemQueryContext(parent)` 对应拷贝构造器：继承location/player/rng，记录真实parent；不隐式继承CustomFields。QueryString由原字符串层处理。

`createItemQueryResult(Item, overrides)` 对应构造器与全部7字段：Item；OverrideBasePrice/OverrideStackSize/OverrideShopAvailableStock/OverrideTradeItemId/OverrideTradeItemAmount/SyncStacksWith默认null。`flattenItemQueryResult` 适配项目现有flat物品接口：保留Item字段并附完整`queryResult`源wrapper，其中SyncStacksWith仍引用真实源库存对象，不被丢弃。`resultShape:'wrapper'` 可直接获取源shape；该模式须由认识wrapper的调用者使用，不能直接送当前flat字符串层。

## 14个方法全部具有执行代码

统一入口 `createDomainQueryResolvers(deps,{resultShape:'flat'})` 返回可合并到现queryResolvers的14个方法。每个缺失函数依赖抛`ITEM_QUERY_DEPENDENCY_REQUIRED:<name>`，不返回伪造世界状态。

|源方法/行|已执行源规则|必须真实注入的领域依赖|
|---|---|---|
|DISH_OF_THE_DAY 110|无菜为空；getOne副本；stock=count，SyncStacksWith真实菜品|`getDishOfTheDay(ctx)`、`getOne(item)`|
|FLAVORED_ITEM 128|保藏类型解析；Honey且配料-1走野蜂蜜；qualify配料；第三参0转null；AgedRoe+812+preserved先做Roe；配料品质；最终工厂|`parsePreserveType`须返回规范类型名、`qualifyItemId`、`createItem`、唯一`createFlavoredItem(type,ingredient,ctx)`|
|ITEMS_LOST_ON_DEATH 187|非空遗失物标isLostItem；OverrideStackSize；Marlon书售价×.5向零截断|`getItemsLostLastDeath(player)`、`hasMarlonBook(player)`、`sellToStorePrice`|
|ITEMS_SOLD_BY_PLAYER 207|参数地点存在且确为ShopLocation；仅stack>0；getOne、真实售价/库存/sync|`getLocation`、`getItemsFromPlayerToSell`、`getOne`、`shopSellPrice`|
|LOCATION_FISH 242|恰4参数；int32坐标与深度；非教程继承式查询；null鱼无结果|`getFishFromLocationData(name,{x,y},depth,player,{isTutorialCatch:false,isInherited:true})`|
|LOST_BOOK_OR_ITEM 274|已发现<21则创建102；否则空参数为空/递归fallback|`getLostBooksFound(ctx)`、`createItem`；fallback复用原resolveChild|
|MONSTER_SLAYER_REWARDS 292|按源HasCollectedReward筛选；ring→帽→武器→余项顺序；questID去重；非null物品及price!=-1；无限库存int.Max|`getMonsterSlayerQuests`（id/RewardItemId/RewardItemPrice）、`hasCollectedMonsterReward`、`hasBaseTag`、`getItemTypeId`、`createItem`|
|MOVIE_CONCESSIONS_FOR_GUEST 370|首参数NPC可空；全部concessions返回非Item型ISalable|`getConcessionsForGuest(npcName,ctx)`|
|RANDOM_ARTIFACT_FOR_DIG_SPOT 382|Arch对象按目录顺序；指定地点chance；考古锄头倍率2否则1；首命中停止|`hasArchaeologistHoe`、`getObjectData`（objectType/ArtifactSpotChances/itemId）、`nextBool`、`createItem`|
|RANDOM_BASE_SEASON_ITEM 408|真实地点季节；context RNG优先、否则day-save keyed随机；forQuest=false|`getLocationSeason`、`getRandomItemFromSeason`、可选必要`createDaySaveRandom(key)`、`createItem`|
|SECRET_NOTE_OR_ITEM 495|地点非null且解锁才创建未见纸条；有纸条即返回；否则fallback|`hasUnlockedAreaSecretNotes`、`tryCreateUnseenSecretNote`；fallback复用原resolveChild|
|SHOP_TOWN_KEY 519|真实非普通物品、icon912、stock1、购买时设置玩家TownKey|`createPurchaseableTownKey({iconIndex,onPurchase},ctx)`、`grantTownKey`；购买动作未在查询时执行|
|TOOL_UPGRADES 536|可选ID筛选；源HasTypeId(T)时报错分支保留；升级存在才建tool；price优先，否则非负售价；stock1、tradeID/count|`getDataOrErrorItem`、`getToolData`、`getToolUpgradeData`、`createItem`、必要`salePrice`|
|PET_ADOPTION 573|逐宠物/品种；仅CanBeAdoptedFromMarnie；license名称type竖线breed；真实AdoptionPrice|`getPetData`、`createPetLicense`|

FLAVORED_ITEM第三参数在源中同时作为ingredientPreservedId和TryGetOptionalInt品质，本批保留该实际流程，不按文字说明自行“修正”。TOOL_UPGRADES源类型检查诊断与条件看似相反，亦忠实记录而非悄改业务。引擎工厂抛错仍中断当前纯计划，未包成成功物品。

## 当前可接线与真实状态

最先可消费真实农场厨房库存的是DISH_OF_THE_DAY：从已存在的成品菜返回真实item/count；getOne复制count1，queryResult保留可售数量和同步对象。读取行为不消耗库存，实际售卖必须由宿主同快照扣原库存。主端需明确提供“当天菜品”来源，不能凭食谱目录假定玩家已有成品。

机器agent只消费GenericSpawn及MachineItemOutput，不另写FLAVORED_ITEM。此query只保留一份工厂注入接口，现CoupleFit产品目录尚无真实flavored工厂，因此adapter-not-integrated。其余领域query同样已有可执行流程，但未经正式host状态接线的均为adapter-not-integrated；特别没有凭源ID102生成可入库的原版书，没有给宠物分支或健康积分追加奖励。

## 唯一必要合成

一次Node合成加载全部14方法，用现KITCHEN_RECIPES.carrot_soup真实定义构造明确测试库存count2：查询复制count1，stock=2、SyncStacksWith原对象，原count仍2；已发现书21时fallback解析真实物品ID；缺flavor引擎明确拒绝；子Context继承位置/玩家/rng且CustomFields不继承。结果：`14 domain adapters load; real carrot_soup recipe stock/sync preserved, no consumption; book fallback resolves; absent flavor engine rejected; context inheritance passed`。仅合成输入，未使用私人健康数据；尚非正式UI验收。
