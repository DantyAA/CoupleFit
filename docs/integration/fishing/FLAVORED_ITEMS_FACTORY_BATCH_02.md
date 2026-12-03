# ObjectDataDefinition 其余风味工厂与完整分派

2026-12-04。新增 `game/ported/items/flavored-items.mjs`，复用已交付Roe工厂、Item扁平实例和现FLAVORED_ITEM查询解析器。只提供可执行工厂，不自行扣原料/发产品/存档，不修改main/farm/machine/host。root另接真实草莓果酱生产，其是否正式通过另记，本文不替未验证接线报完成。

已完整读取 `StardewValley.ItemTypeDefinitions/ObjectDataDefinition.cs` 全421行（SHA256 `1438ee2015abb6e7410adc114eb405314eac02018fe746d162f496ff2b74d9ef`）。该文件共有20可调用成员、2行为属性；前批2种Roe+本批9种其余风味+本批完整分派，共12个风味相关成员可执行，不代表其余registry/render方法已全接。

## 逐方法、原始公式与依赖

表中P是输入实例真实Price，E是真实Edibility，Q是Quality。所有新物品初始count1；没有标继承者新quality0。所有带色物品先按Tailoring真实色逻辑取输入实例/标签颜色，无色才用表内源fallback；Honey是Object，其余为ColoredObject。

| 行/源成员 | 模板ID/命名与价格 | 可食值与质量 | 实现/缺依赖 |
| --- | --- | --- | --- |
| 142 CreateFlavoredHoney(Object) | 340；正常`Name Honey`，基础真实蜂蜜价+2P；null/Name null/Error Item/ID -1为Wild Honey、基础价不加P | 保留真实新模板Edibility；quality0 | `createFlavoredHoney`；野蜂蜜parent -1，若传入Error Item则保留它的真实ID，与源一致；真实基础蜂蜜价必需 |
| 161 CreateFlavoredJelly(Object) | 344；`Name Jelly`；2P+50；fallback Red(255,0,0) | E>0→2E；E=-300→int(float(P)×.2f)；否则E；quality0 | `createFlavoredJelly`；真实价格、名字、Edibility字段/相应provider必需 |
| 190 CreateFlavoredJuice(Object) | 350；`Name Juice`；int(double(P)×2.25)；fallback Green(0,128,0) | E>0→2E；-300→P×.4f截断；否则E；quality0 | `createFlavoredJuice`，不把2.25的double路径误写成float |
| 219 CreateFlavoredPickle(Object) | 342；`Pickled Name`；2P+50；fallback Green | E>0→E×1.75f截断；-300→P×.25f截断；否则E；quality0 | `createFlavoredPickle` |
| 265 CreateFlavoredWine(Object) | 348；`Name Wine`；3P；fallback Purple(128,0,128) | E>0→E×1.75f截断；-300→P×.1f截断；否则E；quality0 | `createFlavoredWine` |
| 294 CreateFlavoredBait(Object) | SpecificBait；`Name Bait`；max(1,int(float(P)×.1f))；fallback Orange | 保留新模板Edibility；quality0 | `createFlavoredBait`；不用假鱼价推饵价 |
| 311 CreateFlavoredDriedFruit(Object) | DriedFruit；Lexicon.makePlural(`Dried Name`)；int(float(P×5)×1.5f)+25；fallback Orange | **继承Q**；E>0→E×3f截断；-300→P×.5f截断；否则E（源前置E×3随后被分支覆盖） | `createFlavoredDriedFruit`；makePlural或明确非英语语言必需，不编英语后缀 |
| 342 CreateFlavoredDriedMushroom(Object) | DriedMushrooms；相同plural与价格；fallback Orange | **继承Q**；E×3整数，包含-300→-900，与水果不同 | `createFlavoredDriedMushroom`，保留这个真实源差异 |
| 361 CreateFlavoredSmokedFish(Object) | SmokedFish；`Smoked Name`；2P；fallback Orange | **继承Q**；E>0→E×1.5f截断；-300→P×.3f截断；否则E | `createFlavoredSmokedFish` |
| 392 CreateFlavoredItem(PreserveType,Object) | Honey/Jelly/Juice/Pickle/Wine/Bait/DriedFruit/DriedMushroom/SmokedFish调用上列；Roe/AgedRoe委托前批模块 | 以各工厂为准；未知类型返回null | `createFlavoredItem`完整11类型分派，不重复查询parser。使用own-key判断，未知prototype属性不误当工厂 |

## API冻结合同

```js
createFlavoredJelly(ingredient, options);
createFlavoredItem('Jelly', ingredient, {
  createItem,                    // id -> 真实注册的flat Item新模板
  itemIds: {Jelly:'strawberry_preserve'}, // 显式自有模板别名，默认上表源ID
  priceForItem,                  // item.price缺失才调用，绝不使用猜价
  edibilityForItem,              // item.edibility缺失才调用
  nameForItem,                   // 缺internalName/name/baseName时调用
  getColorFromTags,              // 或getDyeColor，复用Roe的真实色优先级
  displayNameForItem,            // 可选输出中文本地化
  makePlural,                   // 两种Dried必须提供；或languageCode明确非0/非en按源不plural
});
```

其他九个具名exports与源方法同名首字母小写。Roe/AgedRoe支持同一个`itemIds.{Roe,AgedRoe}`映射，或保留前批`roeItemId/agedRoeItemId`；不修改已冻结flavored-roe模块。模板真实ID必须与请求alias一致，防把错误产品静默当成目标。

返回沿Item实例字段 `count,quality,runtimeType,color,name,internalName,displayName,preserve,preservedParentSheetIndex,price,edibility`。保存父原料未限定ID，不把parent设成加工产品ID。颜色RGBA；所有输入/provider模板先克隆，不把原料modData、品质、库存数量随意继承到新物品。厂内不执行机器CopyQuality/CopyPrice/PriceModifiers，宿主应继续沿真实MachineItemOutput后处理，不混成两套规则。

Jelly价格P=18时固定86，但其E和真实名字/色/模板仍需提供。现项目原料可食性尚非原版目录证据，若root定义自有E需登记为项目规则；不能把normalize ObjectData默认值包装成已核实原版数据。

## 数值与依赖边界

C# float路径显式用Math.fround后截断；Juice价格保留double路径。int32溢出明确拒绝，避免经济数值绕回。已有price/edibility字段类型坏时拒绝，不让provider掩盖坏字段；缺失且无provider明确抛`FLAVORED_PRICE_PROVIDER_REQUIRED` / `FLAVORED_EDIBILITY_PROVIDER_REQUIRED`。

另完整读取了 `StardewValley.BellsAndWhistles/Lexicon.cs:66–150` 的makePlural：非英语原串返回、英语例外表和词尾处理存在，因此没有自造通用`+s`代替源；纯工厂通过provider消费它，不将Lexicon整类计完成。Tailoring/ItemRegistry/本地化/原图依赖同前批Roe文档，非本批补造素材或数据。

## 唯一必要证明

`/tmp/couplefit-flavored-items-proof.log` 为一次纯合成链：合成P101/E5/Q4验证9工厂价/食值/品质/父ID/色/序列化与输入不变；同链核查E=-300真实分支（干蘑菇-900）、Wild Honey、不支持类型null、缺可食值拒绝/provider补齐、自有Jelly alias且P18得86、Roe/AgedRoe确实委托前批。所有价格明确为synthetic，非原版价格声明。没有增加浏览器矩阵；正式经济扣料/领取由root单一farm事务接线验证。
