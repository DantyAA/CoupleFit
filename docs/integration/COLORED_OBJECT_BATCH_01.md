# ColoredObject 可执行转译：批次 01

## 来源与读取证据

完整读取本地 `Stardew Valley/StardewValley.Objects/ColoredObject.cs`：174 行，10651 bytes，SHA-256 `c0831c8fd06a66f8bf4cb01448952798e86efff48c750cf018231d3f218af1c9`。覆盖 2 个字段、1 个 get/set 行为属性、2 个构造器、7 个方法。来源为本地反编译项目，不称开源；没有复制原游戏图集或物品目录。

辅助核查：

| 文件 | 本批实际读取 | 全文件 SHA-256 |
| --- | --- | --- |
| `Netcode/NetColor.cs` | 全部 102 行 / 1351 bytes，核查字段默认、RGBA getter/setter、Set/序列化职责；本批不另转 Netcode | `bcb66741c3b56715e896dfb952539b21538c37f3904e32496dac93bd4161e878` |
| `StardewValley/Object.cs` | 仅 GetOneNew/GetOneCopyFrom 周边 5552–5590，非全文 | `bf0b6f546207ac857f6d655f87debda6568e73bedaea0798ad3d4342b699b233` |
| `StardewValley/Item.cs` | 仅 AdjustMenuDrawForRecipes 439–445，非全文 | `e89c8c5d0fb4501ef912470d37d8cc90234a1c8883c68999857c7d4419882e69` |

输出只有 `game/ported/objects/colored-object.mjs` 与本文；不改宿主、公共 Item、main、存储或台账。

## 全成员映射

| 源行/成员 | 可执行映射与行为 |
| --- | --- |
| 12–16 `color`、`colorSameIndexAsParentSheetIndex` | 项目已有 `color:[r,g,b,a]` 和严格 boolean 字段；缺省 Color 为 CLR 全零 RGBA，bool false；非网络字段包装 |
| 18–28 `ColorSameIndexAsParentSheetIndex` | `getColoredObjectColorSameIndex` / `setColoredObjectColorSameIndex`，复制状态不修改输入 |
| 31–35 `initNetFields` | `getColoredObjectNetFields` 返回两字段及 base Object 描述，`isNetworked:false`，不伪装 NetFields 复制 |
| 37–39 默认构造 | `createColoredObject(null,{createDefaultObject})`；实际 Object 构造由明确 provider 提供 |
| 41–45 `(itemId,stack,color)` | `createColoredObject({itemId,stack,color},{createBaseObject})`，保留真实项目 Item 字段，再设置 ColoredObject runtimeType 与颜色 |
| 47–70 `drawInMenu` | `coloredObjectMenuDrawPlan`：配方 scale×.75 / alpha=.5；普通/大型对象 origin 与 scale；双层底图/叠色或单层同索引；单层、双层、熏鱼分支各自 alpha；菜单数量/品质等交给真实 base Item icon renderer |
| 72–85 `drawSmokedFish` | `smokedFishDrawPlan`：读取真实 preservedParentSheetIndex 物品 ParsedItemData；鱼底图+棕色覆盖+三个烟粒子；价格 int32 溢出参与 interval；时间相位、偏移、旋转、fade/depth 全部返回 VM |
| 87–103 `drawWhenHeld` | `coloredObjectHeldDrawPlan`：熏鱼走同一烟雾；双层先 base Object held intent，再叠色；单层同索引只绘色层；Farmer StandingPixel 深度 |
| 106–109 `GetOneNew` | `getOneColoredObjectNew`：真实 Object provider 构造同 id、count1、同 color；不克隆整份持有份额入库 |
| 112–122 `GetOneCopyFrom` | `copyColoredObjectFrom` 先调用真实 `baseObjectGetOneCopyFrom`；源为 ColoredObject 时额外复制 preserve、preservedParentSheetIndex、Name、同索引标记；颜色由 GetOneNew 构造保留；`getOneColoredObject` 复用公共 `sourceItemGetOne` 的两阶段顺序 |
| 124–174 `draw` | `coloredObjectWorldDrawPlan`：大对象尺寸/动画索引、同索引例外、17号机器指针；普通对象事件/农场可见性、590无影例外、boundingbox深度、flipped、仅色层 shake；保持源 alpha 参数未参与绘制的实际行为 |

另提供 `setColoredObjectColor(state,rgba)`，仅项目对源公开 NetColor.Value 的纯字段 setter；源本文件没有独立“染色配方”、耗材、任意颜色转物品或生成库存逻辑，本批不编造。

## 可立即消费的接口

所有实例沿现有 Item：`itemId/count/quality/color`，持久 metadata 保持原样；构造/复制复用 `assertItemInstance`、`cloneItemInstance`、`sourceItemGetOne`、真实 subtype 分类。RGBA 严格四个 byte，不改变当前 Item 堆叠规则；公共 `canStackItemInstances` 已根据颜色与 metadata 区分堆叠。

构造 provider：`createDefaultObject()` / `createBaseObject(itemId,count)`，返回真实合法项目 Item。复制 provider：`baseObjectGetOneCopyFrom(destination,source)` 必须实现真实 Object 基类复制；源 preserve、preservedParentSheetIndex 必须存在，缺依赖拒绝，不能用空 stub 冒充。Name 映射项目 `internalName`，若无 internalName/name 则需要 `getObjectName(source)`。没有把完整 metadata 克隆当成原 Object 全流程已转换；宿主若需要项目实例无损投影，继续使用现 `getOneItemInstance`，这与源 subtype copy-chain 的职责不同。

菜单/手持/世界绘制返回 sprite VM。`getDataOrErrorItem(id)` 返回已有 `ParsedItemData` 实例，直接调用其真实 `getTexture()` / `getSourceRect(offset,parentSheetIndex)`，不另实现索引算法。VM 的 texture 是宿主现有 texture handle；原图集不可用时应提供项目自己的 palette/texture，不能把零 sourceRect 当素材已存在。

VM sprite 主要字段为 `texture/sourceRect/position/origin/scale/tint/rotation/effects/layerDepth`；大对象额外使用 destination。`tint={rgba,factors,multiplier}`：真实 renderer 应按 factors 次序逐次 Color 乘法（每步 byte rounding），multiplier 是便于展示的合成值，不能替代有逐步取整差异的因素链。未提供 SpriteBatch 实际渲染器，不声称画面已经接入。

显式宿主依赖按实际分支需要：

- 世界：`globalToLocal(point)`、`getScale(state)`、`getLocalPosition(state)`、`getBoundingBoxAt(state,x,y)`、有 shake 时 `randomNext(-1,2)`；源单位 64px，宿主负责转换到正式 48/64×48 场景。
- 普通物体阴影：`getShadowTexture()` 必须返回真实 bounds；大型 `(BC)17` 工作指针：`getObjectSpriteSheet()` / `standardTileSourceRect()`，以及真实 state.scale。
- 熏鱼：`getData(preservedId)`、`loadTexture(textureName)`、`standardTileSourceRect(texture,index,16,16)`、`getSmokeTexture()`、非负真实游戏时间 `timeMilliseconds`。烟源矩形仅 VM 依赖坐标，不含原图像；可提供项目等效纹理/映射。
- 手持 base intent / 菜单 icons intent 由已有真实 Object/Item renderer 消费，没有假造 SpriteBatch 或玩家动作。

## 源分支差异保留

- 菜单双层分支在 transparency=1 时采用 colorOverride.A；单层同索引不采用该 A；熏鱼只把处理后的 alpha 传烟绘制，后续菜单 icons 仍使用外层 transparency。没有统一“修正”为一个 alpha。
- world `alpha` 在源签名存在但未使用。大小对象都不凭输入 alpha 降低透明度。
- world 大对象同索引使用 offset0，忽略 showNextIndex；双层才用 offset/offset+1。
- 普通物体底层不 shake，色层独立抽 x/y 两次随机；isFarm 可在 eventUp 时保持绘制。
- 源 `GetOneCopyFrom` 本身不重新复制 color，依赖 `GetOneNew` 构造颜色；本模块保持该顺序。

## 必要验证与未接范围

一次纯 Node 综合链通过：真实 ParsedItemData 测试纹理 → 7份彩色物品 source getOne 新份额1、品质/preserve/modData/颜色与索引标志保留、输入仍7 → 不同颜色不堆叠 → 单层与双层 alpha 差异/原层索引 → 事件非农场隐藏 → 5条熏鱼 VM 与烟旋转。输出 `PASS ColoredObject getOne/color metadata + ParsedItemData overlay/alpha + event gating + smoke VM`。随后 `node --check` 通过。未新增测试矩阵。

本批是可执行纯核心，尚未注册正式 registry subtype 构造/机器风味工厂或 scene renderer；现有实例保存/Item 颜色堆叠继续沿项目实现。Net/XML 世界复制、基类 Object 全实现、原纹理和 Farmer/场景实际动画不是本文件完成范围。没有新增库存、货币、时间账本或健康写入。

## 即时消费：已有果酱加工产物

`game/ported/items/flavored-items.mjs` 的实际非蜂蜜风味产物构造现调用 `createColoredObject`，底层 `createBaseObject` 来自该流程已解析的真实项目模板，不发明原目录或再次扣料。保留同一份物品的价格、品质、口味、原料、名称和 modData，补齐源构造器默认的颜色索引标记；蜂蜜仍是普通 Object。现有旧物品不改写、不丢元数据，库存仍按完整元数据区分实例。

一次必要正式链已运行：真实 FarmCalendarStore 草莓2份→workshopStart→两次游戏日更新→workshopCollect→实例背包→reload。材料只扣一次，收获1个 ColoredObject，Jelly/草莓原料/RGBA/默认颜色索引字段保留，健康合成哨兵不变。模块因此仅升级为部分运行态接入；菜单/手持/地图分层绘制和熏鱼图集仍未正式消费，不标完整完成。
