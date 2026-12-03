# 帽子、裤装、上衣物品定义适配

先查重：仓库没有既有 hat/clothing/pants/shirt-data-definition 模块。本地源**不存在 ClothingDataDefinition.cs**，实际是下列三个文件；clothing-data-definition.mjs只共用管线，分别导出Pants/Shirt定义，不伪造一份原Clothing源文件。

|完整读取的源文件|行数|方法/属性|SHA-256|
|---|---:|---|---|
|StardewValley.ItemTypeDefinitions/HatDataDefinition.cs|102|8方法+2属性=10|7a1172738b829487ed65cef53ad467963f924d10bb043ba406e4cedbb66fe4b4|
|StardewValley.ItemTypeDefinitions/PantsDataDefinition.cs|68|5方法+2属性=7|ec9d1a5f9267c20f2d972f141e0395371f247dcf9de3a542f4b5f3d4498b6e5c|
|StardewValley.ItemTypeDefinitions/ShirtDataDefinition.cs|70|5方法+2属性=7|6bce64b84bbaf5c307aeacbfe8b26815488be86b5d3593cc44e571ad637107d5|

合计18方法、6属性、0构造器。此前中间消息把Hat方法口述为9不准确：Identifier属性内含`(H)`被粗正则算入，最终逐签名核对为8，以本表为准。来源沿既有本地反编译审计，不将读取源码视为美术/数据授权。

## 全成员映射

|源/行|签名|实际可执行实现|
|---|---|---|
|Hat13|Identifier|definition.identifier='(H)'，双camel/Pascal接口。|
|Hat16|StandardDescriptor|H，保留旧context tag descriptor。|
|Hat19|GetAllIds()|getDataSheet真实Map.keys，默认空目录。|
|Hat25|Exists(itemId)|null/undefined false，真实sheet.has，不猜可用帽子ID。|
|Hat35|GetData(itemId)|getRawData slash字段：名称0/描述1/显示5/纹理7；category=-95，sprite按6覆盖→整数ID→-1；复用ParsedItemData。|
|Hat46|GetSourceRect(data,texture,index)|hatItemSourceRect：20px图块，x=index*20%width，y=trunc(index*20/width)*20*4；缺data/texture明确拒。|
|Hat60|CreateItem(data)|真实createHat(id,parsed)注入；缺factory抛HAT_INSTANCE_PROVIDER_REQUIRED，不返回假已装备记录。|
|Hat70|GetDataSheet()|entries对象/Map或getHatData()，均不含自带原游戏内容。|
|Hat77|GetRawData(itemId)|真实slash字符串→数组，缺/null返回null，非字符串拒。|
|Hat89|GetSpriteIndex(itemId,fields)|直接复用已交legacyDefinitionSpriteIndex(id,fields,6)，int32解析/override>-1优先、非数字ID无覆盖=-1。|
|Pants14|Identifier|独立(P)，不与(S)合并local ID。|
|Pants17|StandardDescriptor|源C。|
|Pants20|GetAllIds()|独立getPantsData/entries真实keys。|
|Pants26|Exists(itemId)|null false，独立pants sheet.has。|
|Pants36|GetData(itemId)|raw SpriteIndex/Texture/Name/DisplayName/Description；纹理null仅源路径Characters\Farmer\pants；category=-100；TokenParser需parseText，不把未展开token当有效中文。|
|Pants46|GetSourceRect(data,texture,index)|pantsItemSourceRect：columns=trunc(width/192)，x192*(index%columns)，y688*trunc(index/columns)+672，16×16；过窄图明确拒。|
|Pants60|CreateItem(data)|createPants或createClothing(id,parsed,'pants')，缺真实Clothing类构造明确拒。|
|Shirt15|Identifier|独立(S)。|
|Shirt18|StandardDescriptor|源C。|
|Shirt21|GetAllIds()|独立getShirtData/entries真实keys。|
|Shirt27|Exists(itemId)|null false，独立shirt sheet.has。|
|Shirt37|GetData(itemId)|同源字段，纹理null源路径Characters\Farmer\shirts，category=-100；独立ParsedData类型身份。|
|Shirt47|GetSourceRect(data,texture,index)|shirtItemSourceRect：area=trunc(width/2)，x=index*8%area，y=trunc(index*8/area)*32，8×8。右半dye mask不当作第二张衣服；未额外虚构染色动作。|
|Shirt62|CreateItem(data)|createShirt或createClothing(id,parsed,'shirt')，缺factory拒。|

## API与复用

新增且仅改这两个模块：

```
createHatDataDefinition({entries|getHatData,createHat,...ParsedProviders})
createPantsDataDefinition({entries|getPantsData,createPants|createClothing,...ParsedProviders})
createShirtDataDefinition({entries|getShirtData,createShirt|createClothing,...ParsedProviders})
createClothingDataDefinition({kind:'pants'|'shirt',...options})
```

均返回现有BaseItemDataDefinition标准双命名接口；getErrorData重绑final definition，Parsed.itemType保持一致。帽子额外暴露getDataSheet/getRawData/getSpriteIndex及Pascal别名。复用Base/Parsed/Item体系和已核legacy helper，没有第二registry或物品账本。

衣服raw数据应由实际GameData/catalog provider提供SpriteIndex等字段，没填不存在字段不会由文件凭经验补成原版服装。存在token的DisplayName/Description未给parseText时明确CLOTHING_TOKEN_PARSER_REQUIRED；空displayName沿已交Parsed getUnnamedItemName依赖。通用constructor返回什么装备记录由真实Hat/Clothing实现负责，模块不自己假造一件已拥有可穿服装。

**没有自带获授权服装目录或原图集**。默认entries为空，枚举0；原路径字符串只是源默认资源名，不是安装/授权证据，Parsed无真实assetExists/loadTexture时getTexture=null、不能renderable。texture/sourceRect算式可执行不等于真实动画/穿衣/染色已完成。本批未注册H/P/S，不改registry/main/ledger，等待root具备真实目录/授权素材/装备实例所有权后再注册及接UI。

剩余：Hat/Clothing实例类、染色/穿搭外观、装备槽原子迁移、真实apparel数据schema与内容、许可图集、TokenParser/本地化/renderer；均不标完成。

## 一条必要纯证明

一次H/P/S合成链PASS（全为测试用合成条目，没有写生产目录）：Hat6号字段覆盖sprite5、category-95、缺图null；Hat20px/四向图行公式；P与S独立type，category-100；Pants384宽index3→(192,1360,16,16)，Shirt128宽index9→(8,32,8,8)；真实Hat factory callback被调用，缺Clothing factory明确拒；默认Hat/Pants空目录不生成服装。首次syntax检查发现一处临时JS声明笔误立即纠正后该联合链通过，未降低断言或扩矩阵。之后只统一JS负零到源整数0，syntax检查，未重复跑矩阵。
