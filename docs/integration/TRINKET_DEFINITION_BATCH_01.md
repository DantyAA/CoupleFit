# TrinketDataDefinition 真实可执行provider

2026-12-04。指定RingDataDefinition不存在的调查文档保留；经主端改派，完整读取并适配真实 `StardewValley.ItemTypeDefinitions/TrinketDataDefinition.cs`。

- 源58行；SHA256 `dcf8cc2c17195ca7c480cb19565ff8e116572690b9e9913a6c73b94d89a7bfeb`。
- 6可调用成员、2行为属性，全部有可执行映射；输出 `game/ported/items/trinket-data-definition.mjs`。
- 全项目未发现已实现的trinket同名模块/真实饰品目录。默认空表，不新增真实饰品、图集、属性或装备功能。

| 源行/签名 | 源行为与真实依赖 | 本批实现 |
| --- | --- | --- |
| 14 Identifier /17 StandardDescriptor | `(TR)` / `TR` | 沿Base双命名属性；不是不存在的Ring类型 |
| 20 GetAllIds() | DataLoader.Trinkets实际表Keys | entries/getTrinketData同步provider；默认空，无原表时不硬编码原版饰品 |
| 26 Exists(string) | 字典ContainsKey，无null前置保护 | 同名方法；null/非字符串明确TRINKET_ID_REQUIRED，保留源Dictionary空key错误语义，不照抄Boots的nullfalse |
| 32 GetData(string) | 未命中null；SheetIndex；Texture null时TileSheets\\weapons；内部名取data.ID；Token DisplayName/Description；category-101；ObjectType与**RawData均null** | createParsedItemData真实消费，遵守RawData null而非把整个数据对象塞进去。普通字面名可直用，Token文字缺parseText明确拒绝；显示名空白仍沿Parsed本地化provider |
| 42 CreateItem(ParsedItemData) | `new Trinket(data.ItemId, Game1.random.Next(9999999))` | createTrinket(id,generationSeed,parsed)真实构造provider，randomNext(9999999)或random()产生[0,9999999)整数seed；缺构造/RNG拒绝。读取metadata不抽seed、不重建保存实例 |
| 48 GetSourceRect(data,texture,index) | 原data参数未使用；直接16×16标准图公式 | 复用source16PixelItemRect的实际像素公式；不给data增加源没有的null保护，null data+真实texture仍可算Rect；未知Texture宽度仍明确拒绝 |
| 54 GetDataSheet() | DataLoader.Trinkets(Game1.content) | getTrinketData或entries Map/object，保护方法也公开双命名桥；不读取未经提供的虚假Data/Trinkets |

错误Parsed数据保留派生definition身份，ParsedItemCache、错误纹理、本地化fallback、懒图失败缓存沿既有Base/Parsed。类型工厂不额外生成武器图/价格，默认原TileSheets路径只是元数据；实际图未安装时getRenderInfo.renderable=false。

## 冻结API

```js
createTrinketDataDefinition({
  entries:{},                 // 或getTrinketData()->真实Map/object
  parseText,                  // 真实TokenParser适配；字面文字可直接用
  createTrinket:(id,generationSeed,parsed)=>actualFlatInstance,
  randomNext:(exclusiveMax)=>actualInteger, // 或random:()=>[0,1)
  getUnnamedItemName,getErrorItemName,
  assetExists,loadTexture,logError,
  getErrorTexture,getErrorTextureName,getErrorSourceRect,
});
```

数据provider使用真实TrinketData字段ID、SheetIndex、Texture、DisplayName、Description。已额外读取真实GameData.TrinketData依赖确认其9字段（还包括TrinketEffectClass、DropsNaturally、CanBeReforged、TrinketMetadata）；本批只消费definition实际使用的5字段，不把未处理效果类/重铸/掉落标为完成。构造provider可根据id查同一真实表并沿generationSeed创建完整实例，metadata读取不会把它的字段复制为已经装备的效果。

运行时Trinket实例、装备/卸下Apply、效果类激活、随机属性生成与重铸、生命周期保存尚属宿主。实例provider必须返回现Item合同的真实可序列化对象并设置真实maxStack等能力，不能仅凭这个metadata provider就把饰品发进背包或装上。当前无实际目录时应不注册或注册空definition，不声称可穿戴。

## 唯一必要证明

`/tmp/couplefit-trinket-definition-proof.log`：默认实际目录空、未知null、null key拒绝；纯合成条目验证内部名取ID而非字典key、category-101/RawData null/Token解析、源默认图路径不等于有图、读取不抽随机、一次真实构造provider调用恰好一seed（合成roll .5→4999999）、源Rect忽略data参数、错误metadata派生身份、缺构造与RNG明确拒绝。无新钱包、装备功能或实际饰品目录声明；没有大测试/浏览器矩阵。
