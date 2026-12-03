# Wallpaper / Flooring 类型与现住所饰面只读投影

2026-12-04。完整读取实际2类型文件、共318行/18可调用成员/2行为属性；额外核查真实GameData依赖ModWallpaperOrFlooring的4字段，不假造原版壁纸/地板目录。

| 文件 | 行数 | SHA256 |
| --- | --- | --- |
| WallpaperDataDefinition.cs | 159 | 070f6545ddc974aceff2e704326be210829452f62089e24cf44a9f7b01491419 |
| FlooringDataDefinition.cs | 159 | 6c8c0f3ce2a6f79cdf85747f61528f10ecaca53dfeffdebf1c2e9b8beaa86ed7 |
| ModWallpaperOrFlooring.cs（依赖） | 17 | ec56cb9b803c4eb0a1dc00fb7c3877a0e9cf11697a7e22c1d07309bd42b86fb4 |

新增 `ported/items/wallpaper-data-definition.mjs`、`flooring-data-definition.mjs`、`project-room-finish-item-provider.mjs`；不改原interior/layout/main/registry/物品bank。root负责装修选择正式消费与持有保护，本批没有赠壁纸、报价或开新库存。

## 逐成员完整对照

两个类结构相同，共享纯实现；下表行号除两处外两类一致。

| 源行/签名 | 真实行为/依赖 | 本批实现 |
| --- | --- | --- |
| 17 Identifier | Wallpaper `(WP)` / Flooring `(FL)`；两类未覆写StandardDescriptor，沿Base为null | 双命名Parsed/Base真实类型 |
| 20 GetAllIds() | legacy墙0–111/地0–87；再按AdditionalWallpaperFlooring按类型过滤，各set生成Id:index从0至Count-1 | core保留此源枚举；实际legacy数据未可用时需明确host gate，见下文；不将源常量误报本项目200种可用物品 |
| 40 Exists(string) | null false；legacy合法true；custom解析后找第一个同Id set且类型匹配，再判断**index<Count** | 完整保留源无index>=0检查的分支；project实际范围另行过滤，不能让负index成为已拥有饰面 |
| 56 GetData(string) | legacy用Maps\\walls_and_floors/rawData null；custom查set后直接造Parsed，**不检查index是否小于Count** | 完整保留源GetData与Exists不同边界；未知set/null返回null |
| Wallpaper75 / Flooring90 GetSourceRect(data,texture,index) | null参数抛错；两类实际调用16×48标准图公式 | `roomFinishSourceRect`，没有因GameData注释写floor32×32而私改真实实现。实际纹理宽度缺失拒绝，默认路径不等于可渲染 |
| Wallpaper89 / Flooring75 CreateItem(data) | null抛错；legacy墙newWallpaper(index)，地newWallpaper(index,isFloor:true)；custom两类均newWallpaper(id,index)，未显式floor参数 | provider `createLegacyWallpaper(index,isFlooring)` / `createWallpaper(id,index)`；保持构造参数区别，不虚构成品 |
| 107 TryParseLegacyId(string,out int) | int.TryParse且0≤id<112或88 | 返回{ok,legacyId}，空白/正负号按int32解析，旧范围精确 |
| 120 ParseStandardId(string,out id,out index) | 首个冒号Split2；后段能int.TryParse才拆id/index；失败保留整串index0 | `parseStandardRoomFinishId` / definition.parseStandardId双命名；例如set:bad不会静默变set:0；set:1:2也保留整串 |
| 134 GetWallpaperSet/GetFlooringSet(string) | 按list顺序查**第一项同Id**，若类型相反立即null，不跳到后面的同名正确类型 | 精确保留首项/类型分支，真实provider返回sets |
| 155 GetData(itemId,index,texture,rawData) | Parsed内部名Wallpaper/Flooring；LoadString墙名13204/墙描述13206，地名13203/地描述13205；category0/objectType null | base getData支持重载参数，另getDataWithSprite入口；实际本地化loadString provider必需，默认不伪造已解析原文 |

ModWallpaperOrFlooring依赖4字段：Id、Texture、IsFlooring、Count。项目纯provider检查形状，但不声称完成额外渲染/经济。source贴图注释为256像素宽，本项目没有原表与原atlas；不因贴图名存在就标为有资源。

## 原版legacy与实际数据界限

源class的112/88是明确源常量，不代表本项目安装了其素材。core构造默认 `legacyCatalogAvailable:false`，因此不枚举、不声称Exists旧原版ID；host只有提供实际目录证据后显式true才开启完整源旧枚举/GetData/Create路径。受保护TryParseLegacyId始终精确解析源范围，未改源常量。此为明确宿主可用性gate，不是把源GetAllIds缺口藏为已接入200件。

默认sets=[]；真实AdditionalWallpaperFlooring必须 `getAdditionalWallpaperFlooring()` 或 `sets` 注入。纹理加载和错误fallback复用Parsed/Base，缺真实图getRenderInfo.renderable=false。实际构造缺provider拒绝，不能把一个Parsed元数据记录当已发放的Wallpaper物品。

## 实际住所6选项：只读projection

`INTERIOR_WALL_FINISHES` 实际3项cream/sage/blush，`INTERIOR_FLOOR_FINISHES` 实际3项oak/maple/stone；名称依据现interior-controls同6项标签，未增加主题或价格。project-provider把每个现选项投影为Count1/Texture null的**自有**set，未假装Data/AdditionalWallpaperFlooring原版表。

canonical IDs：`(WP)cream:0` / `sage:0` / `blush:0`，`(FL)oak:0` / `maple:0` / `stone:0`。同源允许省略`:0`为同一个只读选项；project wrapper严格拒绝负数和越界索引，源core边界仍独立保留。项目definition.GetData的ItemType为实际wrapper，不另混基类身份。

```js
const provider = createProjectRoomFinishItemProvider({names?,renderProviders?});
provider.definitions; // [wallpaperDefinition,flooringDefinition]
provider.listItems();
provider.dataForItemId('(WP)cream:0');
// {kind:'wall',finish:'cream',name:'奶油白',...
//  readOnlyProjection:true,ownership:'room-finish-option-only',
//  ownedItemCount:null,availability:{texture:false,price:false,ownedItem:false,...}}
```

`dataForItemId.finish`可直接交root现装修选择，仍使用原interior-layout的wallFinish/floorFinish权威字段。选项可用不是拥有独立壁纸堆叠；`ownedItemCount:null`不能当1或0自动发料。provider.createItem和真实definition.createItem均抛 `ROOM_FINISH_READ_ONLY_PROJECTION`；salePrice抛 `ROOM_FINISH_PRICE_UNAVAILABLE`。root需在bank继续基于这些flags拒绝存入/转出和重复计数；本批不改bank，也不宣布bank保护已完成。

## core API

```js
createWallpaperDataDefinition({
  sets, // 或getAdditionalWallpaperFlooring()->真实list
  legacyCatalogAvailable:false,
  loadString:(key,{itemId,isFlooring})=>actualLocalizedText,
  createLegacyWallpaper:(index,isFlooring)=>actualInstance,
  createWallpaper:(id,index)=>actualInstance,
  ...parsedAndBaseProviders,
});
createFlooringDataDefinition(sameOptions);
```

Parsed/Base callbacks同已冻结接口。source sourceRect为x=(index×16)%texture.Width，y=trunc(index×16/texture.Width)×48，宽16/高48；int32溢出明确拒绝、负零归零。没有纹理/价格/构造provider时不猜数据。

## 唯一必要证明

`/tmp/couplefit-room-finish-proof.log`：单次纯合成链核查显式legacy许可112/88枚举、类型过滤、源负index Exists与越界GetData差异、解析坏冒号、legacy地isFloor=true与custom无显式flag、floor真实16×48Rect。实际project层仅6项，均只读/无owned量/无图，负索引与越界拒绝，createItem和报价拒绝。合成legacy测试不是本项目已拥有200件原版饰面的声明。无新钱包、贴图、浏览器矩阵；root正式装修绑定另验。

## 主端实际接线

interior-controls 的六个墙地选项名称现由 WP/FL provider 读取，保留现有 finish 命令、房间布局、材料和写锁；没有新增壁纸库存。item-instance-bank 明确拒绝 readOnlyProjection、diagnosticOnly、inventoryForbidden，避免把饰面选项或错误工具变成真实物品。六选项 metadata/持有保护链与 Vite 构建通过。尚未接实体壁纸铺贴、消耗或新图集，不算完整源类型玩法。
