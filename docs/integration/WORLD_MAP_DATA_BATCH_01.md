# WorldMaps 六源数据适配

完整调查并读取 `StardewValley.GameData.WorldMaps` 实际目录全部6文件，共212行、38个公开字段/属性及1个私有Id backing。新增 `game/ported/data/world-maps/` 六个对应normalize模块与index；复用既有shape、nullableList、Rectangle geometry，不另造基础类型。没有原地图目录内容、原版美术或场景/传送实现。来源是用户本地反编译文件，不是OSS授权。

## 来源证据

路径前缀 `../StardewValleyDecompiled/StardewValley.GameData/StardewValley.GameData.WorldMaps/`。

| 文件 | 行数 | 原字节SHA-256 |
| --- | ---: | --- |
| WorldMapAreaData.cs | 40 | `066fae96db18a9283863f0c000baa3137d6145cb6eed226ecda60890119b6d36` |
| WorldMapAreaPositionData.cs | 66 | `8b0751170b3cc93980cac5d8761ec38f228611b5a22ee653aebb1114fec072ff` |
| WorldMapAreaPositionScrollTextZoneData.cs | 19 | `192ee9195366f63549a5e6094762b3ba664faa442f61069906d335ede4b1cc8f` |
| WorldMapRegionData.cs | 19 | `757e2a05fae390e873b5b9eae59265c748dfc29a3de64690c8fe2ad01b97c538` |
| WorldMapTextureData.cs | 26 | `3a04f20f246d8edb6d42243a886daf8e472f89c2b5e7e564cbe98a6c5a053471` |
| WorldMapTooltipData.cs | 42 | `8b5178efcbbe1dae0ab1e144cc72f240b3096f7f1de41d5c2de9897e71ee99e4` |

## 模块与接口

`game/ported/data/world-maps/index.mjs`统一导出：

- normalizeWorldMapRegionData
- normalizeWorldMapAreaData
- normalizeWorldMapTextureData
- normalizeWorldMapTooltipData
- normalizeWorldMapAreaPositionData
- normalizeWorldMapAreaPositionScrollTextZoneData
- worldMapPositionId、setWorldMapPositionId、getWorldMapNeighborAlias

每个normalizer为 `(input={},options={})`，严格校验源公开字段、默认拒未知字段，options沿共享schema显式extraFields/preserveUnknown；nested默认严格，不默许任意对象。所有列表/字典/几何独立复制。引用字段显式null仍保留；源码初始化为new List的**默认值**是[]，不能和null合并。Rectangle为Int32 x/y/width/height全零默认；不会把空矩形替成假地图尺寸，且不擅自禁止负Int32（源结构体可持有）。

## 全字段/属性及默认值

下表“rect0”指 `{x:0,y:0,width:0,height:0}`，不是null。

| 类 / 源行 | 字段/属性 | 类型及默认值 | 处理/运行含义边界 |
| --- | --- | --- | --- |
| Region:11 | BaseTexture | List<WorldMapTextureData>=[] | 全nested适配；首个匹配选择由runtime处理 |
| :15 | MapNeighborIdAliases | Dictionary<string,string>={}，OrdinalIgnoreCase | 保留原key，helper提供不区分大小写查找；拒绝大小写重复 |
| :18 | MapAreas | List<WorldMapAreaData>=[] | 全nested适配 |
| Area:11 | Id | string=null | 不造原地图ID |
| :15 | Condition | string=null | 保留GameStateQuery，未判true |
| :19 | PixelArea | Rectangle=rect0 | 保留地图覆盖矩形 |
| :23 | ScrollText | string=null | 保留token文本，不等于可拖动滚动 |
| :27 | Textures | List<WorldMapTextureData>=[] | 全nested适配 |
| :31 | Tooltips | List<WorldMapTooltipData>=[] | 全nested适配 |
| :35 | WorldPositions | List<WorldMapAreaPositionData>=[] | 全nested适配 |
| :39 | CustomFields | Dictionary<string,string>=null | 保留模组字段 |
| Texture:10 | Id | string=null | 保留 |
| :14 | Condition | string=null | 未求值 |
| :17 | Texture | string=null | 保留资源引用，不下载原版美术 |
| :21 | SourceRect | Rectangle=rect0 | 空矩形“整个图片”由renderer/provider解释 |
| :25 | MapPixelArea | Rectangle=rect0 | 空矩形回退整个地图/area.PixelArea由runtime解释 |
| Tooltip:10 | Id | string=null | 保留 |
| :14 | Condition | string=null | 未求值 |
| :18 | KnownCondition | string=null | 未知时显示???需runtime判定，schema不冒充已知 |
| :22 | PixelArea | Rectangle=rect0 | 空矩形覆盖area，由runtime处理 |
| :25 | Text | string=null | token文本未翻译 |
| :29 | LeftNeighbor | string=null | 保留areaId/tooltipId与逗号候选串，不在schema求邻居 |
| :33 | RightNeighbor | string=null | 同上 |
| :37 | UpNeighbor | string=null | 同上 |
| :41 | DownNeighbor | string=null | 同上 |
| Position:12 | 私有IdImpl | string=null | normalize的Id字段保存此backing；不增加第二IdImpl公开字段 |
| :16 | ScrollTextZones | List<WorldMapAreaPositionScrollTextZoneData>=[] | 全nested适配 |
| :20–30 | Id get/set | getter回退链，setter写backing | worldMapPositionId / setWorldMapPositionId，详见后节 |
| :34 | Condition get/set | string=null | 自动属性，保留 |
| :38 | LocationContext get/set | string=null | 不创建地点context |
| :42 | LocationName get/set | string=null | 不替用户推断矿洞/节日名，须真实位置provider |
| :46 | LocationNames get/set | List<string>=[] | 保留顺序及显式null |
| :52 | TileArea get/set | Rectangle=rect0 | 空矩形代表整张地点图；插值/范围推断由runtime处理 |
| :56 | ExtendedTileArea get/set | Rectangle?=null | 非空严格geometry；地图marker边界钳制未在schema执行 |
| :61 | MapPixelArea get/set | Rectangle=rect0 | 坐标映射范围由runtime使用 |
| :65 | ScrollText get/set | string=null | null回退Area.ScrollText由runtime处理 |
| ScrollZone:10 | Id | string=null | 保留 |
| :14 | TileArea | Rectangle=rect0 | 源字段为tile矩形（尽管注释称pixel），不改单位 |
| :18 | ScrollText | string=null | null回退Position.ScrollText由runtime处理 |

这六类没有自定义构造器/方法/枚举；唯一非自动行为是Position.Id的getter/setter，其余自动属性不添加额外业务限制。

## Id与字典语义

`worldMapPositionId(data)`严格为 `Id ?? LocationName ?? LocationNames?.[0] ?? LocationContext`；不扫描后续非空名称，不trim，不把空字符串当缺失。normalize不会提前把计算值塞入Id导致今后LocationName变化失去回退。`setWorldMapPositionId(data,value)`返回新校验记录，null重新启用回退，""是真显式空ID。

Region.MapNeighborIdAliases源为OrdinalIgnoreCase dictionary。`getWorldMapNeighborAlias(region,id,options={})`仅展开一次，缺key返回null，**不递归**展开alias（源文档禁止递归）。ASCII ID默认提供与OrdinalIgnoreCase相同的比较；非ASCII必须给 `foldOrdinalIgnoreCase(string)` 真实.NET兼容provider，normalize options也接受同名provider以检测重复。不能直接用JS.toUpperCase声称Unicode等价：例如ß→SS的扩展会制造与.NET OrdinalIgnoreCase不同的等价类。缺此provider明确拒绝，不静默错误匹配。该provider不序列化进data，不造第二字典。

## MapPage及正式概览接线

已将稳定路径/API告知并行MapPage agent。MapPage可复用本schema读项目自己的region，真实位置/条件provider给已求值区块、tooltip、纹理和标记。当前农场概览可用现房屋/田地数据构造自有region，不应复制原版Valley目录或为了schema新增地图场景。

本批未实现：世界位置跨场景查找、mines/skull cave/festival名规范化、GameStateQuery执行、token翻译、首匹配纹理/tooltip、邻居导航选择、TileArea→MapPixelArea坐标插值/ExtendedTileArea钳制、Texture资产Bounds回退、原地图渲染与传送。均属真实runtime/provider职责，不把schema覆盖当完整地图玩法。没有修改钱包、存档、健康数据、main或UI。

## 唯一必要证明

一次Node纯检查通过：`PASS world-map nested defaults/JSON/backing id/alias dictionary`。综合合成region包含自有texture/tooltip/world position/scroll zone；验证列表[]/Rectangle零/ExtendedTileArea null默认、全部nested数据JSON往返与输入无别名修改、Id从LocationNames首项/LocationContext回退与显式空字符串、ASCII alias大小写匹配、重复大小写alias与非法null矩形拒绝。未使用原地图或真实私人数据，未跑矩阵。
