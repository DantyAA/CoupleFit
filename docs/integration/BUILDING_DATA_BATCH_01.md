# Buildings GameData batch 01

2026-12-04. Actual directory: 12 C# files. Decompiled references supplied by user, not described as open-source licensed code.

|Source|Lines / bytes|SHA-256|
|---|---:|---|
|BuildingActionTile.cs|16 / 904|`48b69f21678f9592ceddfda89b1f3ca161e6737654ad648ec83117258cbedde7`|
|BuildingChest.cs|42 / 2260|`7ae56b0914df564731406fa488c56a5d2456a21460eda1d9578793acb6e57c9f`|
|BuildingChestType.cs|12 / 536|`10ed2f640dc39e41490b2603df40f57ccc357abfa505942159202526998e3283`|
|BuildingData.cs|331 / 17980|`89b6f63850924dcc5a7d4db628f2606ea8d167af900271c9a53085fd081e15fe`|
|BuildingDrawLayer.cs|76 / 4571|`b03bf7ba2c465716d2a3bbec8af755d50373c95bd15451a49ea6c3d949ffd829`|
|BuildingItemConversion.cs|31 / 1757|`a52dc7502b717637d7e33c61882d9fa6ffa8715eae09e4635e224299422e5d5f`|
|BuildingMaterial.cs|17 / 599|`f57ee7d5fbcc67b801c78ec1096f8ff0853a532428abcfb0ad1bfb7f9d3a4801`|
|BuildingPlacementTile.cs|15 / 724|`f110d4a3b13356990de9cb95a949b727c8625f04569bad44ad45fa600f7dcf48`|
|BuildingSkin.cs|46 / 2386|`84f52a752a58957ec4811d62c066812a1c7f0a8d2a02b27f71104426e29422ce`|
|BuildingTileProperty.cs|24 / 924|`375c0878d9c63ea791ffc187109a5abf16bf0ca9fa410f060eac5a3cf3e33b71`|
|IndoorItemAdd.cs|21 / 938|`0aa329ac1f8be848414e32f8060479d09ed355188268e9bffdfa039be3154b6f`|
|IndoorItemMove.cs|27 / 1389|`5ff7aeb68b3cce89e34542a92d8a3e118eacfe19e01b3ddd45a9e53659138039`|

## BuildingActionTile.cs

|Source line|Declaration / member|
|---:|---|
|9|`public string Id;`|
|12|`public Point Tile;`|
|15|`public string Action;`|

## BuildingChest.cs

|Source line|Declaration / member|
|---:|---|
|10|`public string Id;`|
|13|`public BuildingChestType Type;`|
|17|`public string Sound;`|
|21|`public string InvalidItemMessage;`|
|25|`public string InvalidItemMessageCondition;`|
|29|`public string InvalidCountMessage;`|
|33|`public string ChestFullMessage;`|
|37|`public Vector2 DisplayTile = new Vector2(-1f, -1f);`|
|41|`public float DisplayHeight;`|

## BuildingChestType.cs

|Source line|Declaration / member|
|---:|---|
|4|`public enum BuildingChestType`|
|7|`Chest,`|
|9|`Collect,`|
|11|`Load`|

## BuildingData.cs

|Source line|Declaration / member|
|---:|---|
|11|`public string Name;`|
|14|`public string Description;`|
|17|`public string Texture;`|
|21|`public List<BuildingSkin> Skins = new List<BuildingSkin>();`|
|25|`public bool DrawShadow = true;`|
|29|`public Vector2 UpgradeSignTile = new Vector2(-1f, -1f);`|
|33|`public float UpgradeSignHeight;`|
|37|`public Point Size = new Point(1, 1);`|
|41|`public bool FadeWhenBehind = true;`|
|45|`public Rectangle SourceRect = Rectangle.Empty;`|
|49|`public Point SeasonOffset = Point.Zero;`|
|53|`public Vector2 DrawOffset = Vector2.Zero;`|
|57|`public float SortTileOffset;`|
|67|`public string CollisionMap;`|
|71|`public List<BuildingPlacementTile> AdditionalPlacementTiles;`|
|75|`public string BuildingType;`|
|79|`public string Builder = "Robin";`|
|83|`public string BuildCondition;`|
|87|`public int BuildDays;`|
|91|`public int BuildCost;`|
|95|`public List<BuildingMaterial> BuildMaterials;`|
|99|`public string BuildingToUpgrade;`|
|103|`public bool MagicalConstruction;`|
|107|`public Point BuildMenuDrawOffset = Point.Zero;`|
|111|`public Point HumanDoor = new Point(-1, -1);`|
|115|`public Rectangle AnimalDoor = new Rectangle(-1, -1, 0, 0);`|
|119|`public float AnimalDoorOpenDuration;`|
|123|`public string AnimalDoorOpenSound;`|
|127|`public float AnimalDoorCloseDuration;`|
|131|`public string AnimalDoorCloseSound;`|
|140|`public string NonInstancedIndoorLocation;`|
|144|`public string IndoorMap;`|
|148|`public string IndoorMapType;`|
|152|`public int MaxOccupants = 20;`|
|156|`public List<string> ValidOccupantTypes = new List<string>();`|
|160|`public bool AllowAnimalPregnancy;`|
|164|`public List<IndoorItemMove> IndoorItemMoves;`|
|168|`public List<IndoorItemAdd> IndoorItems;`|
|172|`public List<string> AddMailOnBuild;`|
|176|`public Dictionary<string, string> Metadata = new Dictionary<string, string>();`|
|180|`public Dictionary<string, string> ModData = new Dictionary<string, string>();`|
|184|`public int HayCapacity;`|
|188|`public List<BuildingChest> Chests;`|
|192|`public string DefaultAction;`|
|196|`public int AdditionalTilePropertyRadius;`|
|200|`public bool AllowsFlooringUnderneath = true;`|
|204|`public List<BuildingActionTile> ActionTiles = new List<BuildingActionTile>();`|
|208|`public List<BuildingTileProperty> TileProperties = new List<BuildingTileProperty>();`|
|212|`public List<BuildingItemConversion> ItemConversions;`|
|216|`public List<BuildingDrawLayer> DrawLayers;`|
|220|`public Dictionary<string, string> CustomFields;`|
|234|`public bool IsTilePassable(int relativeX, int relativeY)`|
|271|`public string GetActionAtTile(int relativeX, int relativeY)`|
|299|`public bool HasPropertyAtTile(int relativeX, int relativeY, string propertyName, string layerName, ref string propertyValue)`|

## BuildingDrawLayer.cs

|Source line|Declaration / member|
|---:|---|
|10|`public string Id;`|
|14|`public string Texture;`|
|17|`public Rectangle SourceRect = Rectangle.Empty;`|
|20|`public Vector2 DrawPosition;`|
|24|`public bool DrawInBackground;`|
|28|`public float SortTileOffset;`|
|32|`public string OnlyDrawIfChestHasContents;`|
|36|`public int FrameDuration = 90;`|
|40|`public int FrameCount = 1;`|
|52|`public int FramesPerRow = -1;`|
|56|`public Point AnimalDoorOffset = Point.Zero;`|
|60|`public Rectangle GetSourceRect(int time)`|

## BuildingItemConversion.cs

|Source line|Declaration / member|
|---:|---|
|10|`public string Id;`|
|13|`public List<string> RequiredTags;`|
|17|`public int RequiredCount = 1;`|
|21|`public int MaxDailyConversions = 1;`|
|24|`public string SourceChest;`|
|27|`public string DestinationChest;`|
|30|`public List<GenericSpawnItemDataWithCondition> ProducedItems;`|

## BuildingMaterial.cs

|Source line|Declaration / member|
|---:|---|
|10|`public string Id => ItemId;`|
|13|`public string ItemId { get; set; }`|
|16|`public int Amount { get; set; }`|

## BuildingPlacementTile.cs

|Source line|Declaration / member|
|---:|---|
|10|`public Rectangle TileArea;`|
|14|`public bool OnlyNeedsToBePassable;`|

## BuildingSkin.cs

|Source line|Declaration / member|
|---:|---|
|10|`public string Id;`|
|14|`public string Name;`|
|18|`public string Description;`|
|21|`public string Texture;`|
|25|`public string Condition;`|
|29|`public int? BuildDays;`|
|33|`public int? BuildCost;`|
|37|`public List<BuildingMaterial> BuildMaterials;`|
|41|`public bool ShowAsSeparateConstructionEntry;`|
|45|`public Dictionary<string, string> Metadata = new Dictionary<string, string>();`|

## BuildingTileProperty.cs

|Source line|Declaration / member|
|---:|---|
|10|`public string Id;`|
|13|`public string Name;`|
|17|`public string Value;`|
|20|`public string Layer;`|
|23|`public Rectangle TileArea;`|

## IndoorItemAdd.cs

|Source line|Declaration / member|
|---:|---|
|10|`public string Id;`|
|13|`public string ItemId;`|
|16|`public Point Tile;`|
|20|`public bool Indestructible;`|

## IndoorItemMove.cs

|Source line|Declaration / member|
|---:|---|
|10|`public string Id;`|
|14|`public Point Source;`|
|18|`public Point Destination;`|
|22|`public Point Size = new Point(1, 1);`|
|26|`public string UnlessItemId;`|

## 实际转译范围

上表为实际目录12文件，均完整读取。输出 `game/ported/data/buildings/` 每类/枚举一个模块，执行默认值、nullable、源Int32/float/bool、list/map及几何嵌套验证；不是空interface。另有helper和index。BuildingData有51个公开数据字段和3个行为方法；其受保护lazy cache不是存档字段，本层使用stateless方法避免玩家改数据后缓存过期。

复用现Machines的shape/list、WildTrees共用scalar验证和GenericSpawnItemDataWithCondition，未另造物品求值器。ProducedItems完整继承共用schema；没有把未知输出物品虚构成真实材料。

**数据12/12可执行，不等于12套正式建筑玩法已接入。** 不称反编译代码为开源素材，没有复制原建筑图集或内容目录。

## 字段与默认/nullable要点

逐字段源行/声明见上表，输出中的DEFAULTS与normalizer对应全部字段。

- 无显式初始化的引用、list/map为null，bool false，数值0；没有把每个空引用改成[]。Int32/float与nullable int分开验证；Point/Vector2/Rectangle用项目小写x/y/width/height，不加载XNA。
- BuildingData：Skins[]、DrawShadow true、UpgradeSignTile(-1,-1)、Size(1,1)、FadeWhenBehind true、SourceRect Empty、SeasonOffset/DrawOffset/BuildMenuDrawOffset零；Builder Robin、HumanDoor(-1,-1)、AnimalDoor(-1,-1,0,0)、MaxOccupants20、ValidOccupantTypes[]、Metadata{}、ModData{}、AllowsFlooringUnderneath true、ActionTiles[]、TileProperties[]，其余按源未初始化类型默认。
- BuildingSkin：BuildDays/BuildCost为Nullable int且默认null；BuildMaterials null区别于[]；Metadata{}、ShowAsSeparateConstructionEntry false；其他引用null。显式0成本和[]材料覆盖必须保留，不可用“truthy”回退基础成本。
- BuildingMaterial：ItemId null、Amount0；源computed Id仅返回ItemId，单独 `buildingMaterialId`，不增加可写Id字段。
- BuildingChest：Type0（Chest）、DisplayTile(-1,-1)、DisplayHeight0、其余引用null；Type枚举Chest0/Collect1/Load2。
- BuildingDrawLayer：SourceRect Empty、DrawPosition/AnimalDoorOffset零、DrawInBackground false、SortTileOffset0、FrameDuration90、FrameCount1、FramesPerRow-1；其余引用null。
- BuildingItemConversion：RequiredCount1、MaxDailyConversions1（-1允许不限）、其余引用list null，ProducedItems真实GenericSpawn派生。
- BuildingPlacementTile：TileArea Empty、OnlyNeedsToBePassable false。
- BuildingActionTile/BuildingTileProperty：坐标/区域零，引用null。
- IndoorItemAdd：Tile零、Indestructible false、Id/ItemId null。IndoorItemMove：Source/Destination零、Size(1,1)、Id/UnlessItemId null。

## 源中实际方法已执行

- `buildingIsTilePassable(raw,x,y)`：CollisionMap null时Size内全阻挡、外可通行；自定义map按trim后每行逐字符，只有X阻挡，缺格/越界可通过，保留源行为。
- `buildingActionAtTile(raw,x,y)`：同格最后定义覆盖前者；精确action优先，Size内回DefaultAction，外null。
- `buildingPropertyAtTile(raw,x,y,name,layer,previousValue)`：匹配layer/name/矩形，同格最后条目覆盖；返回 `{found,value}` 对应源ref参数，没找到保留previousValue。无新世界地图依赖。
- `buildingDrawLayerSourceRect(raw,time)`：按源截断时间/FrameDuration、FrameCount和FramesPerRow算帧图矩形。源除零情况明确抛错，不假画默认帧。
- explicit null ActionTiles/TileProperties在相应方法中拒绝，与源foreach null不能执行一致；默认则为空数组可执行。源缓存不持久化，读取新数据不会拿旧cache冒充当前布局。

## 第一片段已交付：现有材料与房屋契约适配

新 `game/building-data-host.mjs` 先于本报告即交给root，包含可执行纯计划：

- `buildingMaterialCosts(materials,context)`：把源材料项折合**现有wood/stone ledger**，同材累计，未知物品/负数/溢出拒绝，不新建材料库存。
- `applyBuildingSkin(data,skinId,context)`：校验真实skin/condition；源nullable成本/天数/材料覆盖、texture回退基础、Metadata叠加。成本语义已核对CarpenterMenu Blueprint的 `Skin?.Build... ?? Data.Build...`；texture核对Building.cs的 `GetSkin()?.Texture ?? data.Texture`。
- `planBuildingDataPayment(data,{materials,coins,skinId,checkCondition})`：检查条件/尺寸、材料与经营币；返回新balances、明确cost/day/data。无实际放置/保存，无健康币操作。需要root持原建造锁、检查真实占地/角色/门/道路后与布局同次保存，不能直接把“报价成功”当“建筑已放置”。
- `existingBuildingDefinitionData(kind,REAL_BUILDINGS,{size,humanDoor,texture})`：由调用方传现项目真实BUILDINGS，沿用原name/cost，不另造建筑目录；size和门需真实布局provider提供。
- `houseDesignBuildingData(previous,next,{exteriorSize,humanDoor,texture})`：**仍用现houseConstructionCost/validateHouseDesign**，不更改自由尺寸、外观或门；Interior roomWidth/Depth通过Metadata明确记录，不把室内格数误当外部碰撞大小。真实exteriorSize必须由原布局provider提供。
- `planHouseDesignDataPayment` 返回原houseDesign和roomSize以及同次材料计划，可替换root成本读取，但还未接正式store。原cottageLayoutAt/室内门/房间布局校验完全保留，应继续调用，不能把source Size粗暴替换原protectedArea。

## 唯一必要验证与未完成范围

一次合成smoke PASS：遍历**现真实HOUSE_TEMPLATES全部3项**，新材料数据成本与原houseConstructionCost deepEqual；返回houseDesign和roomSize与原模板一致；skin显式0成本/[]材料覆盖且Metadata覆盖；源CollisionMap、Action默认和6帧3列动画矩形符合预期。原输入和真实存档未改。未做测试矩阵/全套，未改house-design/main/building-store/farmcalendar，未提交。

源engine依赖仍未完成：C# BuildingType/IndoorMapType实例化、全局non-instanced地点、动物门动画/声音/孕育/入住、建造工人/天数队列、mail广播、室内物品搬迁及add真实实例、外部Chest存储/日转化、地图tile-property应用、完整DrawLayers资源和渲染。其数据有完整schema与方法计划不代表这些世界系统已上线。当前不将规则图与玩家房屋/自由摆放资产混淆。

## 正式成本接线补充（主端）

`building-store`已实际调用数据适配器：摆放扣费走planBuildingDataPayment，收回使用同BuildingMaterial列表计算返还，自由房屋改建走planHouseDesignDataPayment。目录、材料键、成本公式、现有几何/入口/室内尺寸保持各自真实提供者；数据层Size只从当前外部渲染/碰撞尺寸投影为正整格供此成本计划验证，未替换protectedArea、门或室内格数。改建snapshot亦允许现果树schema13。

仅4条既有负责路径检查通过（摆放移动收回守恒、余额/版本拒写、房屋扩建单写、非法扩建拒写），其余15不相关项未重复执行。日志`/tmp/couplefit-building-data-live-proof.log`。未新增DB迁移、全套回归或声称源皮肤/箱子/地图系统已全部完成。
