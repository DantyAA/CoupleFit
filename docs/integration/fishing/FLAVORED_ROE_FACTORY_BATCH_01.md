# 风味鱼卵工厂：可执行核心与真实依赖

2026-12-04。新增 `game/ported/items/flavored-roe.mjs`，仅纯实例工厂；不修改鱼塘/农场/机器/界面，不扣原料、不发库存、不建新钱包。正式宿主接入另计，不把纯工厂标作正式完整接入。

## 源定位纠正与逐方法对照

本地全源搜索没有名为 `OutputRoe` 的方法，也不是 `Object.CreateFlavoredRoe`。实际工厂在 `ObjectDataDefinition`，机器通过输出ItemQuery接风味工厂。已完整读取ObjectDataDefinition.cs全部421行；这里只转译下表Roe相关方法/分支，其他蜂蜜、果酱、酒等未标完成。

| 源行/签名 | 真实语义与依赖 | 本批实现 |
| --- | --- | --- |
| ObjectDataDefinition:248 CreateFlavoredRoe(Object ingredient) | null抛错；698固定RGB61,55,42，否则Tailoring色或Orange；new812×1，名字鱼Name+Roe，preserve Roe、parent鱼ItemId；价格为812真实基础Price+鱼Price/2整除 | `createFlavoredRoe`；模板/真实价格均由provider，复用扁平Item。不是按鱼售价质量乘数计算；不凭鱼difficulty造价格 |
| ObjectDataDefinition:121 CreateFlavoredAgedRoe(Object ingredient) | 非812先造Roe；new447×1，颜色取Roe，名字Aged+Roe.Name，preserve AgedRoe、parent沿Roe保存，价格Roe.Price×2 | `createFlavoredAgedRoe`；接受鱼或现有Roe，不把两次产品计数累加。新模板质量为0 |
| ObjectDataDefinition:392 CreateFlavoredItem(PreserveType,Object) | AgedRoe/Roe分派，另有其他preserve类型 | `createRoeFlavoredItem`仅这两种；其他类型明确拒绝，由宿主组合原已有factory，不能把其余分支标完成 |
| TailoringMenu:646 GetDyeColor(Item) | null→null；74→White；ColoredObject→实例color；其余ItemContextTagManager.GetColorFromTags | `sourceRoeDyeColor`真实74/ColoredObject优先级；普通tag调色由provider。没色时工厂用真实源Orange255,165,0，非虚构鱼palette |
| ColoredObject:41 ColoredObject(string,int,Color) | base新Object，设实例color | 克隆真实新模板，设置runtimeType ColoredObject/color，不复制鱼modData或鱼quality到新物品 |
| Object:834 Object(string,int,bool,int,int quality=0) | 新造对象默认quality0 | 工厂强制count1/quality0；鱼quality4不会自动变成quality4鱼卵。机器规则CopyQuality属于后续独立步骤 |
| ItemQueryResolver:128 FLAVORED_ITEM(...) | parse preserve/ingredient；特殊AgedRoe+812+parent先重建风味Roe；可设ingredient quality；调CreateFlavoredItem | 项目domain-query-resolvers已有此解析器，本批只提供可注入的Roe factory，未重复写字符串解析 |
| MachineDataUtility:195 GetOutputItem(...) | OutputMethod/DropIn/ItemQuery取实例；后处理CopyColor/CopyQuality/内部名/CopyPrice/priceModifiers/PreserveType/PreserveId | 本批只核实依赖，未伪造OutputRoe方法，也未改机器后处理。宿主必须把实例继续交现有机器层 |
| FishPond:228 GetFishProduce(random) | qualify产物812时调用真实风味Roe工厂，再设置随机Stack | 既有sourcePondProduce已留createFlavoredRoe(fish)注入接口；root负责同farm正式保存实例，工厂不再自行roll数量 |

## API与字段合同

```js
createFlavoredRoe(fish, {
  createItem,           // (id) -> 已注册的真实新Item模板；不在本模块造目录
  priceForItem,         // 仅item.price字段缺失时：(item) -> 实际int32价格
  getColorFromTags,     // 普通对象context tag色，可返回null；getDyeColor为别名
  roeItemId: '812',     // 可显式改成项目自有pond_roe，不冒称原版ID
  agedRoeItemId: '447', // 可显式改成项目自有aged_roe
  displayNameForItem   // 可选本地化；未提供时用真实组合internalName
});
createFlavoredAgedRoe(existingRoeOrFish, options);
createRoeFlavoredItem('Roe' | 'AgedRoe', ingredient, options);
```

返回沿现 `item.mjs` 的扁平实例：新模板原有 `itemId/qualifiedItemId/maxStack/objectType/...` 保留，新增/设置 `count=1,quality=0,runtimeType='ColoredObject',color:[r,g,b,a],name,internalName,displayName,preserve,preservedParentSheetIndex,price`。父鱼种为未限定ItemId；Roe→AgedRoe保留它，不把父ID改成812。颜色规范RGBA，不丢Alpha。没有鱼种或原材料的独立计数。

输入物品与provider模板均不变；所有输出metadata经 `assertItemInstance`，支持现 `serializeItemInstance/canStackItemInstances`。同名但父鱼种不同不能通过metadata-safe堆叠；源基础canStack与安全库存堆叠的区别沿既有Item模块，未改。

价格缺失抛 `ROE_PRICE_PROVIDER_REQUIRED`，模板缺失抛 `ROE_ITEM_TEMPLATE_UNAVAILABLE`。有price字段但类型无效不偷偷换备用价。int32结果溢出明确拒绝，而不允许宿主经济数值绕回。尚无六种真实项目鱼价/原版Data/Objects812基础价时，工厂不会凭空选择价格；正式接线必须给明确自有数据或真实可用provider。

## 唯一必要证明

`/tmp/couplefit-flavored-roe-proof.log`：纯合成provider给基础7/鱼101，Roe57→Aged114（不是原版价格声明）；鱼quality4得到新quality0；颜色/父鱼种/风味/内部名保留；698特殊色与缺色Orange；缺价拒绝/provider补价；输出序列化和metadata-safe堆叠正确；输入和共享模板未改。没有新存储、没有素材生成或浏览器矩阵。

## 来源指纹

| 文件 | 总行数 | SHA256 | 本批读取范围 |
| --- | --- | --- | --- |
| ObjectDataDefinition.cs | 421 | 1438ee2015abb6e7410adc114eb405314eac02018fe746d162f496ff2b74d9ef | 全文件；只实现上列Roe方法/分派 |
| TailoringMenu.cs | 1281 | 153026935ccfbf4178e65c7c7ed04c6021d8c2e50da6ad21df7564a0a5c42d91 | 646–662 |
| ItemQueryResolver.cs | 964 | 7280a10834955f3c3bc56c792ddd586e9bc8d1dc2909ee1d6e435f8b24803286 | 126–182 |
| MachineDataUtility.cs | 397 | 81351dae7c76c5fd5286df3fd6a79323ccb7eb4c728fac6729a2e6ab87209794 | 195–276及输出引用定位 |

其余依赖包含ItemContextTagManager tag→颜色表、ItemRegistry对象目录、本地化DisplayName、机器CopyQuality/priceModifiers、原图绘制。本文没有把这些依赖文件计作整体转换完成。
