# ItemRegistry 与 ItemMetadata 可执行目录核心

完整读取源：

|文件|行数|SHA-256|成员|
|---|---:|---|---|
|StardewValley/ItemRegistry.cs|448|eff045d90162b89fbe7c51514bca8d6ac8ba7db0c85fe198e2acdcb984762ffa|24静态方法，13常量，3静态容器字段；AddTypeDefinition内另1局部错误formatter，不算类方法|
|StardewValley.ItemTypeDefinitions/ItemMetadata.cs|134|bf1f41b49ba586675cb462ecbdcc943e6d1c888c3621d4136fb7e4865b7901c4|1构造+7方法+3属性，另5缓存字段|

另完整读取IItemDataDefinition接口以协调ParsedItemData agent，由该agent负责独立接口/基类文件，不重复宣称自己的转换数量。只额外核查ObjectDataDefinition的StandardDescriptor/GetData、BigCraftableDataDefinition对应片段（O/BO与BC category=-9、Crafting）；未标整份类型实现完成。来源仍依既有反编译审计，不误标开源授权。

新增 `ported/items/item-registry.mjs` 和 `project-item-registry.mjs`。复用现Item数量/品质/qualified规则、标准Map、现Object/BC目录、另一agent刚交ParsedItemData与BaseItemDataDefinition工厂，不另造ParsedData/贴图加载。

## Registry全部24方法

|源行|签名|可执行对应/实际边界|
|---:|---|---|
|62|RegisterItemTypes()|registerItemTypes，按SOURCE_STANDARD_ITEM_TYPES13顺序注册**真实传入**provider；缺任何一个明确拒，不创建13个空类型冒充成熟目录。当前项目仅addTypeDefinition注册O/BC。|
|90|AddTypeDefinition(definition)|addTypeDefinition：null/空identifier/括号中嵌套/重复拒；按顺序加入lookup，reset metadata和可注入context cache。源允许`()`等非标准标识的宽校验保留，ParsedData自身具体类型仍严格。|
|125|GetTypeDefinition(identifier)|getTypeDefinition：精确大小写lookup，不存在null。|
|142|RequireTypeDefinition(identifier)|requireTypeDefinition不存在抛ITEM_TYPE_NOT_REGISTERED。|
|152|RequireTypeDefinition&lt;T&gt;|同方法isExpectedType predicate模拟类型cast，失败明确ITEM_TYPE_CAST_FAILED。|
|160|GetObjectTypeDefinition()|getObjectTypeDefinition要求(O)。|
|166|ResetCache()|resetCache：clear metadata+resetContextTagCache注入，不清真实库存。|
|175|HasItemId(item,id)|hasItemId：null item只匹配null/empty，非限定按优先目录匹配。|
|187|IsQualifiedItemId(id)|isQualifiedItemId只验证首字符`(`且存在`)`，不等同注册/存在。|
|199|QualifyItemId(id)|qualifyItemId：已限定即使未知保留原ID；非限定依实际优先目录，未找到null。|
|227|ManuallyQualifyItemId(id,type,override)|manuallyQualifyItemId不查询存在；blank保留；首括号且不override保留，override替换首右括号前缀并Trim余部。|
|251|GetMetadata(id)|getMetadata：lazy RebuildCache；qualified/unqualified分开；源splitIndex>=0意味着`(`无右括号仍生成type空/原qualified metadata的宽行为保留，不把它当可创建物品。|
|282|Exists(id)|exists用metadata.exists，不能拿qualified格式代替。|
|290|ResolveMetadata(id)|resolveMetadata只返回真实存在条目，否则null。|
|304|GetTypeDefinitionFor(metadata)|getTypeDefinitionFor：限定按lookup，未限定按ItemTypes优先首个Exists。|
|324|GetData(id)|getData只读取已存在metadata parsedData。|
|332|GetDataOrErrorItem(id)|getDataOrErrorItem按原类型error再O fallback；项目可得到无贴图Error ParsedData，但真正Error Item实例factory尚未接，见下。|
|353|Create(id,amount,quality,allowNull)|create：解析→实际type.createItem，非默认amount后FixStackSize、quality后FixQuality(3→4)。未知allowNull:true→null；false需要真实error factory，项目尚未配置则明确拒。|
|390|Create&lt;T&gt;|createTyped以predicate测试instance真实类型；allowNull保持null。|
|405|GetErrorItemName()|getErrorItemName依本地化provider，缺provider明确拒。|
|412|GetErrorItemName(id)|同方法追加` (id)`；null字符串按C#空串拼接。|
|418|GetUnnamedItemName()|getUnnamedItemName依同provider。|
|425|GetUnnamedItemName(id)|同上带ID。|
|432|RebuildCache()|rebuildCache：全部真实GetAllIds，限定键覆盖，非限定TryAdd首类优先；listItems用同目录枚举，无旁路假数据。|

## ItemMetadata全部8构造/方法与3属性

|源行|签名|SourceItemMetadata实际对应|
|---:|---|---|
|37|ItemMetadata(qualified,local,type)|constructor保留原三个字段，未限定QualifiedItemId为null，不擅自填ID。|
|48|SetTypeDefinition(type,definition,itemExists)|setTypeDefinition设置缓存及Exists；未传itemExists就调用真实type.Exists。|
|57|GetTypeDefinition()|getTypeDefinition只首次registry查找。|
|68|GetParsedData()|getParsedData lazy一次；provider异常记录onParseError后getErrorData，无provider不吞错造物。|
|98|GetParsedOrErrorData()|getParsedOrErrorData；没有definition仍需明确type adapter，不假O。|
|104|Exists()|exists使用Contains缓存，不重算为true。|
|117|CreateItem(amount,quality)|createItem仅Exists才调用registry.create。|
|130|CreateItemOrErrorItem(amount,quality)|createItemOrErrorItem沿原qualified字段和registry error流程。|

LocalItemId/QualifiedItemId/TypeIdentifier三个源属性由lowerCamel metadata字段承载。SourceItemMetadata为运行时带methods/caches的对象，**不存入实例bank**。source只在RebuildCache枚举到的条目关联完整qualified ID；未枚举而Exists=true的扩展provider不会自动改readonly QualifiedItemId，此源区别保留。

## 项目正式API与接线

```
const project=createProjectItemRegistry();
project.createItem(id,amount=1,quality=0); // 真实存在O/BC或null
project.getData(id);                    // ParsedItemData对象，非库存物品
project.listItems();                   // [{itemId:'(O)...',typeId:'(O)',localItemId:...},...]
project.registry;                      // 完整上列source API
project.queryResolvers;                // 复用现createCatalogQueryResolvers
project.availabilityForItemId(id);
project.salePrice(item); project.excludeFromRandomSale(item);
```

root可用以上对象替换machine/query的双目录选择逻辑。现**真实可用2类型O/BC**，与源默认13类型清单严格分开（O、BC、F、W、B、H、M、P、S、T、TR、WP、FL；无独立R，原Ring属于Object具体构造分支，现目录未提供原Ring内容）。未移植原全部Tool/家具/衣服数据，未知(T)Hoe不借用现farm.tools伪造成Item实例。

ParsedData.category来自现normalizeObjectData的真实schema默认及已有raw.Type分支；unknown类别availability依然false。BC category=-9、objectType='Crafting'为已读原定义固定值，不是推测鱼类category。BC price availability=false就不能随机售价查询，O售价只用现MARKET/WORKSHOP真价格，不补原版鱼价。

texture仅availability.texture=true才传真实Texture，否则null；source SpriteIndex默认0只是形状默认，不证明图集存在。ParsedItemData lazy loader无provider→null，sourceRect明确空0x0，未声明有source sprites。Error ParsedData可显示缺数据状态，不把Unknown ID创建成可发放的假物品：project createItem固定allowNull:true，registry默认allowNull:false目前遇Error Item构造明确PROJECT_ERROR_ITEM_FACTORY_NOT_CONFIGURED。需要真正Error类型/画面后才能解除该边界。

StandardDescriptor O/BO已从对应源定义核对，不再猜legacy标签；TagManager宿主后续可以消费本registry parsedData/type，当前未撞改该宿主。resetContextTagCache注入点已留，root如统一cache可传其manager.resetCache。root负责后续正式machine/store消费，本批不改那些文件。

## 一次必要证明

实际O/BC链PASS：source标准13仅注册真实2；strawberry非限定→(O)strawberry；现腌制罐BC ParsedData category=-9；现草莓无图集getTexture=null且availability.texture=false；未知(T)Hoe/unknown ID createItem=null但限定字符串保留且Exists=false；真实创建amount2000/quality3→999/4；HasItemId与手动换类型正确；重复注册拒；BC枚举当前真实3工坊。没有测试矩阵或额外内容发放。之后仅补C# null本地化拼接并syntax检查。
