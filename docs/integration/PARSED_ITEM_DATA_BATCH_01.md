# ParsedItemData 与真实类型接口/基类

2026-12-04。已用实际文件清单确认 `StardewValley.ItemTypeDefinitions` 目录18个.cs；本批完整读并实现4个目标文件：ParsedItemData、IItemDataDefinition、BaseItemDataDefinition、IHaveItemTypeId。另完整读ItemMetadata134行核对依赖，由ItemRegistry agent负责，不重复实现/计数。

| 文件 | 行数 | SHA256 |
| --- | --- | --- |
| ParsedItemData.cs | 203 | 41b97673c3f150b3571a59aa849efd21cebb9291b809a9bbc4bcc501c28565f7 |
| IItemDataDefinition.cs | 55 | 3991832c1a2bc152ab03097391f06d35a8dd49d241fe43f5c1750364288a1b4f |
| BaseItemDataDefinition.cs | 57 | 7f0ca269f6926d0b784c9f089da4dd750446d27b3e6dbf2a6fa571e4c1d9d1ab |
| IHaveItemTypeId.cs | 9 | c10a2922db6fad62b61969a79862e177e72650e6da790e8659c49e6955ce703a |

输出：`game/ported/items/parsed-item-data.mjs` 与 `game/ported/items/item-data-definition.mjs`。本批为可执行低层metadata/懒纹理桥；ItemRegistry agent负责正式项目目录消费，不能在它尚未验证前报所有物品已可渲染。没有新素材、价格、钱包或库存。

## ParsedItemData：8可调用成员完整映射

| 源行/签名 | 行为/真实依赖 | 实现与边界 |
| --- | --- | --- |
| 72 ParsedItemData(IItemDataDefinition,string,int,string,string,string,string,int,string,object,bool,bool) | qualified=type.Identifier+itemId；空白InternalName用qualified；空白DisplayName调用ItemRegistry.GetUnnamedItemName；保存13个readonly字段，error标记LoadedTexture | `ParsedItemData`/`createParsedItemData(fields,providers)`；只读record/camel与Pascal aliases。原始RawData引用保留，字段readonly不等于深度冻结源raw数据；缺本地化fallback必须provider |
| 103 GetItemTypeId() | ItemType.Identifier | getItemTypeId/GetItemTypeId与typeId/TypeId兼容getter；不另建类型注册表 |
| 109 GetTexture() | 正常懒加载，成功返Texture，否则ItemType.GetErrorTexture | 同名方法；未知真实资产返回null，不能凭atlas路径或SpriteIndex0当成功 |
| 124 GetTextureName() | 真实Texture存在且TextureName非null才返原路径，否则类型error路径 | 同名方法；返回源error路径字符串不代表图已安装，需同时看getRenderInfo.renderable |
| 141 GetSourceRect(int offset=0,int? spriteIndex=null) | 正常加载后，默认取缓存DefaultSourceRect；offset非0或不同spriteIndex由类型重算(index+offset)；失败用错误Rect | `getSourceRect({offset,spriteIndex})`或位置参数；Pascal位置参数同源。Rect值规范化，int32溢出明确拒绝，避免错误索引绕回 |
| 159 HasCategory() | Category < -1；-1和0都不是显式category | hasCategory/HasCategory，未用Category!=0偷换 |
| 165 LoadTextureIfNeeded() | 仅LoadedTexture=false时加载，成功缓存默认Rect；失败也标记LoadedTexture；error构造已标记不加载 | closure/WeakMap存每record缓存。失败不反复重试/刷日志。类型GetSourceRect抛错仍按源向上传播，不降低错误为假Rect |
| 185 TryLoadTexture() | DoesAssetExist再Load；不存在记录error返null，异常捕获日志返null | 同步assetExists/loadTexture/logError provider；Promise拒绝，不把未完成加载当Texture。源Game1.content/Texture2D由宿主接，不假造Phaser资源 |

13个readonly字段全部保留：ItemType、ItemId、QualifiedItemId、SpriteIndex、TextureName、InternalName、DisplayName、Description、Category、ObjectType、RawData、IsErrorItem、ExcludeFromRandomSale。LoadedTexture/Texture/DefaultSourceRect为私有缓存，不写入真实物品库存实例。

## 接口与基类逐成员

`IItemDataDefinition.cs` 9方法+2属性：

| 行 | 成员 | 适配 |
| --- | --- | --- |
| 13 | Identifier | identifier/Identifier，验证括号类型ID |
| 17 | StandardDescriptor | standardDescriptor/StandardDescriptor；默认null |
| 20 | GetAllIds() | 抽象委托getAllIds/Pascal |
| 24 | Exists(string) | 抽象委托exists/Pascal |
| 29 | GetData(string) | 抽象委托getData/Pascal；不在Parsed模块重复解析ObjectData |
| 33 | GetErrorData(string) | 基类具体实现 |
| 38 | CreateItem(ParsedItemData) | 抽象委托，不把Parsed记录当库存物品 |
| 45 | GetSourceRect(data,texture,index) | 抽象委托；初始化期间不能递归调用data.getTexture/getSourceRect，保留源约束 |
| 48 | GetErrorTexture() | 基类具体实现/provider |
| 51 | GetErrorTextureName() | 基类具体实现/provider |
| 54 | GetErrorSourceRect() | 基类具体实现/provider |

`BaseItemDataDefinition.cs`：5抽象委托（20/23/26/35/38）+4具体方法（29/41/47/53），2属性（14抽象Identifier/17默认descriptor），11行ParsedItemCache为独立Map，不擅自增加源没有的自动GetData缓存：

- 29 GetErrorData：新ParsedItemData，sprite0、error纹理名、InternalName `ErrorItem`、真实getErrorItemName provider、Description `???`、category-1、objectType/rawData null、isErrorItem=true。
- 41 GetErrorTexture：源Game1.mouseCursors由真实provider取；没装资源返回null，不内置复制原atlas。
- 47 GetErrorTextureName：源默认 `LooseSprites\\Cursors` 保留为元数据，可覆盖真实自有错误图名；未假称该原图存在。
- 53 GetErrorSourceRect：源默认320/496/16/16保留；缺Texture时仍renderable=false。provider可为自有实际error图提供对应Rect。

`IHaveItemTypeId.cs:8 GetItemTypeId()`为1方法合同，record实际实现；`hasItemTypeId`额外桥检查，不伪造成源的新玩法。

## 冻结API及注册器衔接

```js
const definition = createBaseItemDataDefinition({
  identifier:'(O)', standardDescriptor:'O',
  getAllIds, exists, getData, createItem, getSourceRect,
}, {
  getErrorItemName, getUnnamedItemName,
  assetExists, loadTexture, logError,
  getErrorTexture, getErrorTextureName, getErrorSourceRect,
});
const data = createParsedItemData({
  itemType:definition, itemId, spriteIndex, category,
  textureName:null, internalName, displayName, description,
  objectType, rawData, isErrorItem:false, excludeFromRandomSale:false,
}, {getUnnamedItemName,assetExists,loadTexture,logError});
```

`assertItemDataDefinition`验证9方法合同，lowerCamel/Pascal均可；源抽象操作无provider时明确抛错。基础definition有ParsedItemCache/parsedItemCache同一Map。`getRenderInfo`为额外诚实宿主投影，返回texture/textureName/sourceRect、renderable、usedErrorTexture、textureError；没有实际texture即false。SpriteIndex/category是源int32字段，调用方应传真实目录字段或明确source schema默认值，并保留现availability.texture/category等实际可用性；本模块不替caller捏造目录证据。

与ItemRegistry agent已约定：它消费实际项目O/BC目录后创建上述record，沿record.getItemTypeId/qualifiedItemId/isErrorItem数据，不复制第二套lazy实现。ItemMetadata/ItemRegistry类型解析与实例创建由该agent拥有；本批不改registry/main/farm/machine/catalog/factories。

## 唯一必要证明

`/tmp/couplefit-parsed-item-proof.log`：纯合成Texture provider验证懒加载一次、默认Rect缓存/offset重算、失败只检查一次且不假渲染、错误item不调用内容加载、空白名fallback、category边界、Pascal/camel和Map共用、RawData引用保留。source8成员与基类真实合同可执行，不引入浏览器矩阵，也没有把synthetic texture当成已安装游戏素材。
