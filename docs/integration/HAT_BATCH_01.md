# Hat 可执行转译：批次 01

完整读取本地 `Stardew Valley/StardewValley.Objects/Hat.cs`，281 行、7444 bytes，SHA-256 `47b8183fec2e548b7da6ea43f55fa519f3641fee4843afb7b251ba7f6c4d7f92`。2 构造器、10 方法、3 行为属性、10 字段、9 常量、HairDrawType 三枚举成员全部映射。来源为本地反编译项目，不称开源；没有复制原帽子目录、图集或编造随机掉落。

新文件只有 `game/ported/objects/hat.mjs` 与本文；未改 main/store/公共 Item/台账，未提交。

## 成员逐项映射

| 源成员/行 | 可执行 API、真实行为 |
| --- | --- |
| HairDrawType 15–20 | `HairDrawType`：DrawFullHair0 / DrawObscuredHair1 / HideHair2 |
| 常量 22–44 | `HAT_TILE_SIZE` 20×20；`HAT_DATA_INDICES` 原 0/1/2/3/4/5/7 索引，不补一个虚构第6字段 |
| 字段 48–75 | `obsolete_which:null`、skipHairDraw:false、ignoreHairstyleOffset:false、hairDrawType:0、isPrismatic:false、_isMask:-1、enchantments:[]、previousEnchantments:[]、displayName:null、description:null。附魔仅原 JSON 描述，不声称执行其效果 |
| TypeDefinitionId 78 | `hatTypeDefinitionId()` 返回 `(H)`，实例 runtimeType Hat 与 typeDefinitionId 同义；项目 maxStack 投影为1 |
| isMask 82–105 | `getHatIsMask(state)→{state,value}`：首次按 Name 含大小写敏感 Mask 判断，HideHair时强制false；缓存结果，不擅自每帧重算 |
| DisplayName 111–117 | `getHatDisplayName→{state,value}`，null时调用完整 loadDisplayFields 流程 |
| MigrateLegacyItemId 120–124 | `migrateLegacyHatItemId`：obsolete_which整数转字符串或0，再清null；实际 itemId visible-change hook由宿主另调用 |
| Hat() 126–128 | `createHat(null,p)`：调用真实 createBaseItem，保留源默认构造尚待迁移ID的状态；不擅自查一套默认帽表 |
| Hat(string) 130–135 | `createHat(id,p)` / `createHat({itemId},p)`：复用公共 validateUnqualifiedItemId，设置 ItemId，再 load |
| initNetFields 138–146 | `getHatNetFields` 返回三字段与 itemIdVisibleChange 描述，明确 isNetworked:false；`hatItemIdChanged(state,id,p)` 实际设置 id 并执行 load，无伪造 Netcode |
| load 148–186 | `loadHat`：实际帽表 lookup，缺id只将局部查询id回退0（不修改原ItemId）；缺0拒绝。内部名空白fallback实际registry；hide/Boolean发型规则；消费旧skipHairDraw一次，设全发型；Prismatic标签只置true、不重置false；真实ignoreHairOffset；Category -95 |
| drawInMenu 188–202 | `hatMenuDrawPlan`：配方基础调整后scale再×.75；菜单图集20×20、80高组；error用真实ParsedItemData error rect；位置+32、origin10、scale4×；棱彩颜色明确provider；base MenuIcons intent保留数量/品质职责 |
| draw 204–236 | `hatDrawPlan`：可选实际 `_animals` asset存在检测与加载；方向0→3、2→0、3→2，1及其他int32值保持；位置+10、origin3、scale3×，真实棱彩/白色alpha与层深 |
| getDescription 238–245 | `getHatDescription→{state,value}`，null才lazyload，再用真实parseText/smallFont/descriptionWidth provider排版 |
| maximumStackSize 247–250 | `hatMaximumStackSize()` 返回1，真实 Item 实例 maxStack1，不误当普通物品999 |
| isPlaceable 252–255 | `hatIsPlaceable()` 返回false，不新增地图摆放效果 |
| GetOneNew 258–261 | `getOneHatNew` 重新调用真实 Hat(id) 构造/load；`getOneHat` 复用公共 sourceItemGetOne与base Item copy链，保留品质/modData且不增加原份额 |
| loadDisplayFields 263–280 | `loadHatDisplayFields→{state,value:true}`：先真实registry；当error且Name非null，按实际帽表顺序逐个比较内部名，首匹配再查registry；缓存DisplayName/Description，不编造文案 |

## 真实 provider 与既有实现复用

`p.createBaseItem()` 提供实际项目基础 Item（通常count1/quality0/modData）；默认构造可保留未迁移 id，直到使用操作时再由 Item 校验拒绝不合法实例。命名构造和可执行使用遵循现有 Item 校验，帽子 maxStack 始终投影1。

帽表来自 `p.getHatData()` 或现有 `p.hatDefinition.getDataSheet()`；接收实际 Map/记录，值必须源 slash字符串。未提供真实表、回退0不存在、Boolean格式不合法均明确拒绝，不捏造原数据。依赖已有 `createHatDataDefinition` 的真实 schema；构造可直接作为该definition的 `createHat` provider（通过延迟闭包连接）。`loadHat` 的 boolean按C# True/False大小写不敏感并允许外围空白，hide保持源大小写敏感。

`p.getDataOrErrorItem(qualifiedId)` 返回既有 ParsedItemData。菜单与穿戴直接复用 `hatItemSourceRect`、`getTexture/getTextureName/getSourceRect`，不重复实现图集寻址。VM sprite返回 texturehandle、sourceRect、position、origin、scale、tint、rotation、effects、layerDepth。菜单 icons用语义intent交真实Item renderer；不存在原图不会假报已安装素材。

`getOneHat` 默认复用 Item 的 `sourceItemBaseCopy`；可用 `baseItemGetOneCopyFrom(source,fresh)` 显式替换。同源 Hat 未override GetOneCopyFrom，因此没有凭经验复制其附魔列表、isMask缓存、运行时prismatic等字段；这些通过新构造器load及基类规则形成。原实例不会被改动，也不自动将新对象放入库存。

其他按需provider：`getPrismaticColor()` 返回真实RGBA；穿戴 animal 分支 `assetExists(textureName+'_animals')` / `loadTexture(name)`；描述 `getDescriptionWidth(state)`、`parseText(text,{font:'smallFont',width})`。不提供底层渲染/文字能力时明确拒绝。

## 源怪点与边界

1. load fallback不改ItemId；Prismatic只置true；skipHairDraw旧标志将本轮hairDrawType改0。这些不能用“更合理”的重置替换。
2. `_isMask`、displayName、description 的源缓存不会因本文件 load 自动失效；返回的state必须宿主实际保留，否则相当于丢弃源缓存语义。
3. menu额外×.75，drawShadow参数不参与当前源绘制；穿戴不作配方缩放。保留原差异。
4. 原附魔具体子类、网络字段、XML迁移生命周期、Farmer装备与头发绘制、图集和真实SpriteBatch仍由宿主负责；本批不宣称正式角色戴帽已经接完。

## 一条必要证明

一次合成链复用真实 HatDataDefinition→ParsedItemData：帽数据load、hair/Category/prismatic、Mask缓存 → getOne保持品质/modData/份额1 → skipHairDraw消费与Prismatic/Mask源缓存不重置 → hide新帽不是Mask → 缺id局部fallback且原ItemId不变 → lazy名称描述 → 菜单scale/源rect/棱彩与动物纹理方向0→3 → maxStack1/isPlaceablefalse/legacy18迁移。通过 `PASS Hat actual ParsedItemData/copy metadata/hair-mask caches/fallback/draw directions`，随后语法检查通过。未扩大矩阵、未新增浏览器预览或库存。
