# ItemContextTagManager 执行核心与现有目录宿主

本地源 `StardewValley/ItemContextTagManager.cs` 486行已完整读完；SHA-256 `f0a61ce85727208beb871c1c3a29d6d9db6af3979fd01347ff8e76a462944fe2`。9个方法、0构造器、0行为属性、1静态cache字段。沿既有反编译来源审计，不把源码可读当开源许可。另读ArgUtility.cs15–18，保留SplitBySpace仅literal空格分割语义，不计完整ArgUtility转换。

新增 `ported/items/item-context-tag-manager.mjs` + `project-item-context-tags.mjs`。执行规则没有导入假鱼价、假鱼种、假类别或凭图片猜的颜色。

|源行|方法|实际实现与依赖|
|---:|---|---|
|20|GetBaseContextTags(string)|createItemContextTagManager.getBaseContextTags：qualifiedId cache、id_及standardDescriptor旧ID、BC.ContextTags、Furniture字段11、Hat字段4、Object.ContextTags/geode/not_giftable；真实InternalName/ObjectType；Machines.HasOutput/HasInput/OutputRules/ItemPlacedInMachine；Category=-4才读真实Fish字符串生成trap/motion/difficulty/weather，37种分类映射全部落代码。registry/machine/fish依赖显式注入，缺item拒，不造数据。|
|311|HasBaseTag(string,string)|manager.hasBaseTag；base cache Set保留OrdinalIgnoreCase语义（JS lower-case桥），枚举保留首次原拼写。|
|319|DoesTagQueryMatch(string,HashSet)|doesTagQueryMatch：逗号拆分AND，null/空数组false；空条目也false。|
|327|DoAllTagsMatch(IList,HashSet)|doAllTagsMatch：非空列表全匹配，null成员false。|
|346|DoAnyTagsMatch(IList,HashSet)|doAnyTagsMatch：非空非null任一匹配，不能把空否定当true。|
|364|DoesTagMatch(string,HashSet)|doesTagMatch：Trim、首个!取反后TrimStart；仅非空tag允许比较。遵从传入Set.has比较器，不擅自全部转小写。|
|386|SanitizeContextTag(string)|sanitizeContextTag：Trim/lower、空格→_、移除单引号；不替换括号，不伪造id_o格式。|
|394|GetColorFromTags(Item)|getColorFromContextTags：按真实tag枚举顺序取首个源color_*；36项RGBA全部保留（包括black45/45/45、salmon255/85/95、iridium105/15/255），没有匹配返回null。原switch精确大小写，base Set的忽略大小写Contains不意味着颜色枚举switch也忽略大小写。|
|482|ResetCache()|manager.resetCache：只清本工厂cache，不清别的库存/健康状态。|

## 正式可接 API

```
const contextTags=createProjectItemContextTags();
sourceRoeDyeColor(item,{...contextTags});
createFlavoredRoe(ingredient,{...existingRoeOptions,...contextTags});
```

宿主返回 `{manager,getBaseContextTags,tagsForItem,getColorFromTags,getDyeColor}`。真实来源是当前 `createObjectDataRegistry` / `createBigCraftableDataRegistry`；现 WORKSHOP_RECIPES 对应BC工坊真实有输入/输出，故可生成is_machine/machine_input/machine_output。机器更详细输出规则可注入getMachineData，未重复实现机器生产流程。

`tagsForItem` 调用实际registry基tags，加入实例已有的 `contextTags/tags` 字符串列表以及源Item质量tag。未注册的项目鱼只消费已有实例显式tags；不会注册虚构鱼data。对象/BC目录实际availability.category=false，不能将normalize的占位Category=0伪称已获得原类别；不额外推category_fish、不补原Fish slash字符串。standardDescriptor原类型定义尚未转译，项目宿主置null，不胡写legacy tag前缀。原Object动态人口、保藏、机器 held item等子类tags仍需其源真实接入，本批只处理已明示实例tag和Item质量。

当前catalog全量搜索未发现任何正式 `color_*` 条目，Object/BC原有ContextTags均空；因此默认现鱼类不能凭空获得指定颜色。provider缺口已变为可执行真实tag查询接口，**内容目录颜色缺口仍存在**。无color tag时返回null，交原sourceRoeDyeColor/createFlavoredRoe源橙色fallback；已有ColoredObject仍由原函数直接读取颜色。不能宣称所有现鱼子已具特色颜色。

本批不改flavored-roe/machine/main/farm/item；root在现Roe调用options中注入本provider即可正式消费，避免撞改。cache目录变化时显式reset/recreate。registry data的纹理/price/category仍由既有availability控制，没有新库存或分数发放。

## 一次必要证明

共享链一次PASS：真实strawberry目录生成 `id_(o)strawberry` + `quality_none`，不生成category_fish；现腌制罐BC得到真实machine三tag；无color标签sourceRoeDyeColor返回null；测试仅对该真实物品临时附加源已存在color_red，provider输出[220,0,0,255]，并验证逗号AND/!否定/空query和base忽略大小写。临时测试tag没有写回catalog。未跑重复矩阵，未虚构原鱼售价、类别或材质。
