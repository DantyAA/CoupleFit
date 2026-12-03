# Clothing 对象第一批

完整读取本地 `Stardew Valley/StardewValley.Objects/Clothing.cs`：285行、8174字节，SHA-256 `928f5a6f28b8608397995a781543e1e2e0331679050ded045dd542c6ff21492b`。**13行为成员（2构造器+11方法）、3属性、10实例字段、4常量、1双值enum** 全部映射。仅新增 `game/ported/objects/clothing.mjs` 与本文，不改共享宿主/装备/台账、不提交。

状态为可执行对象适配，未宣称已有原版服装目录、装备系统或正式材质。现 ShirtDataDefinition/PantsDataDefinition、ParsedItemData 与 Item 栈/复制/菜单规则直接复用，无新增依赖；本地反编译参考不当作开源授权，原服装图集/目录未复制。

## 可消费 API 与真实 provider

```js
const item=createClothing('actual-id',providers); // 加载真实数据
const defaultIncomplete=createClothing();       // itemId=null，不可进入物品银行
const next=loadClothingData(item,{applyColor:false,forceReload:false},providers);
const dyed=dyeClothing(item,[r,g,b,a],0.5,providers);
const {state,value}=getClothingDisplayName(item,providers);
const {state:loaded,value:wrapped}=getClothingDescription(item,providers);
const {draws,intents}=clothingMenuDrawPlan(item,drawArgs,providers);
const one=getOneClothing(item,providers);
```

|provider|用途/边界|
|---|---|
|getPantsData()/getShirtData()|实际Map或own-key字典；裤目录优先。同ID同时在两目录时源也优先裤。无数据明确提供空目录，不捏造价格/图集/款式|
|parseTokenText(raw)|实际TokenParser；不把含token原文当翻译完成|
|parseColor(raw)|实际StringToColor语义，返回RGBA或null，null按源White|
|loadString(key)|源“可染色”本地化附注；真实provider必需|
|getDataOrErrorItem(qualifiedId)|实际现ItemRegistry/ParsedItemData，lookup缺项走错误实例，不编造有效服装|
|colorFromNormalized([r,g,b,a])|真实引擎Color浮点→字节转换，避免猜测舍入/钳位；Dye只在dyeable时需要|
|multiplyColor(a,b)|真实Utility.MultiplyColor/Color打包等价，draw染色结果；不将连续颜色乘法错误当无损浮点|
|getPrismaticColor()|仅非错误、棱彩服装分支，真实游戏时钟颜色|
|getCategoryDisplayName(-100)|实际Item类别本地化|
|getDescriptionWidth(state)|可选实际宽度；否则复用Item.itemDescriptionWidth，需要measureText及可选language|
|parseDescriptionText(text,{font:'smallFont',width})|实际换行/字体测量，不假称纯字符串已经排版|
|createItemBase()/baseInitNetFields(state)/baseGetOneCopyFrom(destination,source)|可选真实基类宿主。缺base NetFields时返回明确base/register意图，不伪造已联网|

`newLine`可覆盖宿主Environment.NewLine，默认当前浏览器`\n`。目录不存在的服装只用实际Parsed error字段填显示名/描述，不能借此生成有价格/纹理的款式。`createShirtDataDefinition`/`createPantsDataDefinition`可将其createClothing/createShirt/createPants工厂回调配置成本模块，工厂仍须实际传目录provider。

Dye没有源材料成本或扣料动作，本模块不引入染色花费。只纯改服装RGBA，不改背包、健康积分、钱或装备归属。没有现服装装备宿主时不标记为已穿上，也不生成新模型或图集。

## 字段、属性、全部方法

|源行/成员|目标与行为|
|---|---|
|ClothesType enum|CLOTHES_TYPE.SHIRT=0、PANTS=1|
|SHIRT_SHEET_WIDTH / DefaultShirtSheetName / DefaultPantsSheetName / MinShirtId|128、源shirts/pants查询路径、1000常量导出；路径不是可用资产证明|
|price/indexInTileSheet|state同字段，默认0；真实数据Price/SpriteIndex才填值|
|obsolete_indexInTileSheetFemale|state保留nullable旧字段，不用它重选女装图层|
|description/displayName|缓存字符串，默认null，加载数据才求值|
|clothesType/dyeable/clothesColor/isPrismatic/_loadedData|默认SHIRT/false/White/false/false；分别保留源字段语义|
|60 TypeDefinitionId|clothingTypeDefinitionId，只有PANTS返回(P)，其余(S)；合法构造/LoadData同时更新snapshot typeDefinitionId|
|72 Price getter/setter|clothingPrice/setClothingPrice，setter接受源Int32，不伪造经济扣款|
|86 DisplayName|语义getClothingDisplayName；首次懒加载LoadData后返回{state,value}|
|98 Clothing()|createClothing()；Category=-100，默认字段如上，不将空构造当有效拥有物品|
|104 initNetFields|initClothingNetFields；先真实base或base意图，再注册price/index/type/dyeable/color/prismatic六字段；非网络连接实现|
|113 Clothing(string)|createClothing(id,p)；复用ValidateUnqualifiedItemId，以默认S类型处理前缀警告（可logWarning），初名Clothing、Category=-100、加载applyColor=true|
|126 LoadData(bool,bool)|loadClothingData；已载且非force直接返回；裤先衬衫后；真实名称/价格/索引/可染色/棱彩/本地化。applyColor真解析数据色，false仅force时重置White、普通懒载不抹旧染色。未知ID走实际Parsed error。可染色附注双换行追加，最后_loadedData=true|
|186 getCategoryName|实际provider(-100)|
|192 salePrice|clothingSalePrice直接price，源忽略利润参数|
|197 Dye(Color,float)|dyeClothing；不可染色直接不变；RGBA四通道转float32/255后逐Utility.MoveTowards，strength默认.5；Color打包显式provider。不是普通Lerp，不擅自限制strength到0..1或增加花费|
|206 drawInMenu|clothingMenuDrawPlan；复用Item recipe缩放/透明度，实际Parsed GetTexture/GetSourceRect。有效shirt mask向右加半张纹理宽；非错误棱彩用真实颜色。shirt源两次draw，层深接近1时限为1-1e-7，再mask+1e-7；error origin取图块中心且保留空mask。裤一次染色draw，origin8,8。颜色乘法需真实provider；最后输出DrawMenuIcons意图|
|251 maximumStackSize|clothingMaximumStackSize=1，state.maxStack=1|
|256 getDescription|getClothingDescription懒载并通过真实smallFont/宽度provider换行，不把原文当渲染完成|
|265 isPlaceable|clothingIsPlaceable=false|
|271 GetOneNew|createClothingOneNew重新按当前ID读取实际数据，不擅自复制旧缓存|
|277 GetOneCopyFrom|copyClothingFrom先现Item.sourceItemBaseCopy或base provider；source runtimeType为Clothing才复制clothesColor。getOneClothing组合sourceItemGetOne，数量1、modData等沿基类规则，无额外拥有权发放|

绘制texture必须是实际非null句柄、有真实width与Parsed sourceRect；空图/未知registry明确拒绝，未复制原始shirt/pants。draw返回计划而非假截图；baseMenuIcons仍由引擎执行。调用者要消费getter返回state保存懒缓存，模块本身不写存档。

## 唯一必要证明

`node /tmp/couplefit-clothing-proof.mjs` PASS。使用合成数据并实际创建现Shirt/Pants DataDefinition与ParsedItemData：同ID裤优先；懒缓存不重复token解析；染色后源对象不变；GetOne保染色/品质结构及price来自实际fixture；真实Parsed shirt mask半图偏移和临界层深正确；description实际provider处理；forceReload无applyColor重置White。未使用私人数据、原素材、虚构原版目录或费用。

`node --check game/ported/objects/clothing.mjs`通过。不跑矩阵，不接共享宿主；真实服装获取、染色材料政策、装备、角色外观及图集继续待相应正式链路，不能据本对象适配标记完成。
