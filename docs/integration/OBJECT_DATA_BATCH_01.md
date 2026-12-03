# Objects GameData batch 01

2026-12-04. Actual Objects directory: 3 C# files; one external BuffAttributes dependency. User-provided decompiled references, not open-source licensed content.

|Source|Lines / bytes|SHA-256|
|---|---:|---|
|ObjectBuffData.cs|58 / 2467|`ecf173464f7004a582152f8023f7ba52179d40e283a7e5af31064fe2a16edeec`|
|ObjectData.cs|91 / 4520|`83a5bd7b229261374c2960aba646c1659e875e3cd58639becd52b34fd5b6a006`|
|ObjectGeodeDropData.cs|21 / 1115|`0e962d352e3951a2a7b5a3bc90c92393fb19f7baeb0d989d3e9607eb559c9fc1`|
|BuffAttributesData.cs|47 / 1629|`a8bdc06a72854ef4d360527ab89c8d0cc5c1c2947d639fc2c24e84482671d344`|

## ObjectBuffData.cs

|Source line|Declaration|
|---:|---|
|15|`public string Id`|
|29|`public string BuffId { get; set; }`|
|33|`public string IconTexture { get; set; }`|
|37|`public int IconSpriteIndex { get; set; }`|
|41|`public int Duration { get; set; }`|
|45|`public bool IsDebuff { get; set; }`|
|49|`public string GlowColor { get; set; }`|
|53|`public BuffAttributesData CustomAttributes { get; set; }`|
|57|`public Dictionary<string, string> CustomFields { get; set; }`|

## ObjectData.cs

|Source line|Declaration|
|---:|---|
|10|`public string Name;`|
|13|`public string DisplayName;`|
|16|`public string Description;`|
|19|`public string Type;`|
|22|`public int Category;`|
|26|`public int Price;`|
|30|`public string Texture;`|
|33|`public int SpriteIndex;`|
|38|`public int Edibility = -300;`|
|43|`public bool IsDrink;`|
|48|`public List<ObjectBuffData> Buffs;`|
|52|`public bool GeodeDropsDefaultItems;`|
|56|`public List<ObjectGeodeDropData> GeodeDrops;`|
|60|`public Dictionary<string, float> ArtifactSpotChances;`|
|65|`public bool CanBeGivenAsGift = true;`|
|70|`public bool CanBeTrashed = true;`|
|74|`public bool ExcludeFromFishingCollection;`|
|78|`public bool ExcludeFromShippingCollection;`|
|82|`public bool ExcludeFromRandomSale;`|
|86|`public List<string> ContextTags;`|
|90|`public Dictionary<string, string> CustomFields;`|

## ObjectGeodeDropData.cs

|Source line|Declaration|
|---:|---|
|11|`public double Chance { get; set; } = 1.0;`|
|16|`public string SetFlagOnPickup { get; set; }`|
|20|`public int Precedence { get; set; }`|

## BuffAttributesData.cs

|Source line|Declaration|
|---:|---|
|10|`public float FarmingLevel;`|
|14|`public float FishingLevel;`|
|18|`public float MiningLevel;`|
|22|`public float LuckLevel;`|
|26|`public float ForagingLevel;`|
|30|`public float MaxStamina;`|
|34|`public float MagneticRadius;`|
|38|`public float Speed;`|
|42|`public float Defense;`|
|46|`public float Attack;`|

## 全目录实际可执行状态

Objects目录3文件全部完整读取并转换，另完整读取Buffs目录的BuffAttributesData外部依赖；没有省略后半。输出 `game/ported/data/objects/{object-data,object-buff-data,object-geode-drop-data,buff-attributes-data,index}.mjs`。逐字段源声明及SHA如上，不把来源描述为开源素材。

- ObjectData：21字段，Name/DisplayName/Description/Type引用null，Category/Price/SpriteIndex为Int32默认0，Texture null；Edibility显式-300，IsDrink false，Buffs/GeodeDrops/ArtifactSpotChances null，GeodeDropsDefaultItems false，CanBeGivenAsGift/CanBeTrashed true，三个Exclude false，ContextTags/CustomFields null。ArtifactSpotChances是string→float映射，不能套string-map或允许null数值。
- ObjectBuffData：9数据字段（Id backing null及其余8字段）与computed Id。BuffId/IconTexture/GlowColor/CustomAttributes/CustomFields null；IconSpriteIndex/Duration 0、IsDebuff false。没有凭注释“全天”把Duration默认改成-2；函数 `objectBuffId` 保留 Id backing ?? BuffId。
- ObjectGeodeDropData：Chance double默认1，SetFlagOnPickup null，Precedence Int32默认0，完整继承现 `normalizeGenericSpawnItemDataWithCondition`，非任意对象。真实破石及拾取mail标志未因此自动接上。
- 外部BuffAttributesData：10个float字段全部默认0，实际有限数验证。结构转译不表示食物/健康/加成系统实际使用。
- 复用现Machines shape/list、WildTrees标量/nullable/GenericSpawn。ObjectBuff与Geode字段无统计计数器列表或数量修正器自建需求；Modifiers继续沿父类共用层，不复制实现。

**3/3 Objects数据文件可执行，不等于原版Objects所有物品/玩法/素材完整导入。** 这里不生成原版物品目录。

## 已交付现真实注册表薄层

`game/object-data-host.mjs` 的 `existingObjectDataCatalog()` 是现有代码目录的投影：3个CROPS.produce、3个CROPS.seed、9个WORKSHOP_PRODUCTS，共15个真实ID。内部名/显示名来自当前中文名称；产品价格直接读WORKSHOP_PRODUCTS.sell，作物售价直接读MARKET_CATALOG.sell。没有重新设价格、食物恢复值、Buff、原版category、palette、sprite索引或图集。

源结构要求Price默认0、SpriteIndex默认0、Texture null，此处保留并在**额外availability**显式标记不可用；CustomFields记录origin/priceAvailable/atlasAvailable。缺Texture null在原引擎意指Maps/springobjects，这里**不会**据此加载原图集，而是texture availability=false。palette数据无源ObjectData字段，host availability.palette=false，不虚构字段塞进源结构。

```js
const registry = createObjectDataRegistry();
const item = registry.createItem('(O)strawberry_preserve');
// {itemId:'strawberry_preserve', qualifiedItemId:'(O)strawberry_preserve',
//  count:1, quality:0, objectType:true, maxStack:999, name, displayName, price:40}
resolveSpawnItem(drop, {rng, createItem:registry.createItem,
  queryResolvers:registry.queryResolvers()});
```

接口：`createItem/dataForItemId/listItems/salePrice/excludeFromRandomSale/availabilityForItemId/queryResolvers`。未知ID返回null，类型或未来额外catalog需要明确entry与availability，不把未知物品默认为通用对象。maxStack999是当前host库存容量约定，可显式传参，不是从原ObjectData臆测出来的字段。

种子现仅buy价，无sell价：createItem不写price，direct salePrice报 `OBJECT_SALE_PRICE_UNAVAILABLE`；@requireprice目录查询排除无可用售价项，不以0伪装真实免费物品。缺自动context tags/category/taxonomy等不伪造源自动标签，使用需要完整标签的query仍应注入真实tag提供者。

### 给正式ItemQuery接线的建议

此薄层不改公共items/main/stores。root可把现fruit/machine registry的真实基础对象来源委托到它，继续合并各宿主自有材料/工具等额外合法条目；不能用这15项覆盖全游戏目录或使已有茶苗/樱桃等合法条目消失。

已知price/name是基础目录字段，不是用户定制ModData。机器现扁平产品仓储若把任何price当“定制实例价格”拒绝，接入时需区分基础可重建字段与真实覆盖值；不能简单删price让所有带自定义价格的物品悄悄丢语义。带品质、保藏、recipe、ModData等仍需真实实例仓储。

## 唯一必要证明

单次合成smoke PASS：registry实际15 ID；草莓/蜜饯售价分别与现MARKET/WORKSHOP常量一致；种子未知售价和图集availability保留；未知ID不造物品；共享GenericSpawn解析已有真实蜜饯并按MinStack/MaxStack2输出2；ALL_ITEMS @requireprice返回12个现有售价项；源Edibility-300、Buff computed Id及Geode Chance默认正确。之后只给createItem补已有真实name/displayName属性，不影响守恒路径。

未跑矩阵/全套，未写真实健康或游戏存档，未提交。正式registry调用接线、物品纹理/palette、全部原Buff/geode/edibility/itemcontexttags行为及跨设备实例背包仍是未完成范围。

## 正式消费补充（主端）

MachineData工坊的createItem与queryResolvers现直接消费这15项真实registry，并合并原材料fallback而不覆盖合法目录。普通产品基础price与实际catalog一致时允许收取；有定制price、颜色、保藏信息等实例元数据时仍拒绝计数库存，未静默抹字段。一次链路通过：草莓2→2日→蜜饯1，基础售价40正确保留；篡改定制售价后collect明确拒绝。没有伪造种子售价或原版纹理。
