# MapAreaPosition / MapAreaTexture 可执行批次

完整读取本地反编译两源共194行、9个构造/方法、3个缓存字段和6个只读属性。新增 `game/ported/world-map/map-area-position.mjs`、`map-area-texture.mjs`，复用WorldMaps schemas与共享Rectangle/Int32校验，无原地图目录/图集。来源不是OSS授权。未改UI/宿主/台账/存档。

## 来源与边界证据

路径相对 `../StardewValleyDecompiled/Stardew Valley/`。

| 源文件 | 行数 | 原字节SHA-256 |
| --- | ---: | --- |
| StardewValley.WorldMaps/MapAreaPosition.cs | 159 | `36adf8ce2b547c20d2d56e36d50360e94f1066c040e4a1841184b49cd38b7687` |
| StardewValley.WorldMaps/MapAreaTexture.cs | 35 | `c9aca9e30d152e9799832b8d4a93d32f63b2431af936134035979f45419c29f4` |

补充依赖仅部分读取，不计完整转译：Utility.cs:632–650（TrimLines）、2490–2510（Lerp），全7756行SHA `45cf2f8c96db1c23df79001e106bb8db3952f55a1603f4067fd43bc412f9b579`；LegacyShims.cs:12–34（SplitAndTrim），全34行SHA `1201761e023e8cf6b531305cc6631ffe028e4ee50e129f08504f2bada6548923`。

另核对 [MonoGame官方Rectangle.cs](https://raw.githubusercontent.com/MonoGame/MonoGame/develop/MonoGame.Framework/Rectangle.cs) 的IsEmpty/Center：IsEmpty仅四字段全部0，Center按整数除2；不是width/height≤0。[官方MathHelper.cs](https://raw.githubusercontent.com/MonoGame/MonoGame/develop/MonoGame.Framework/MathHelper.cs)的Clamp先max后min，不颠倒此顺序。仅依据这些基础运算行为，没有复制整个依赖。

## Position完整字段/属性

| 源行 | 成员 | 纯状态对应 |
| --- | --- | --- |
| 14 | CachedMapPixelArea | cachedMapPixelArea默认null；不是预先等于Area.PixelArea |
| 17 | CachedScrollText | cachedScrollText默认null；空字符串是已缓存 |
| 20 | IsFixedMapPosition | isFixedMapPosition默认false；首次GetPixelArea确定 |
| 23 | Region get | regionId；不形成Region→Area→Position的循环序列化图 |
| 26 | Area get | areaId与areaData快照；只读父数据，源引用语义由reload重建 |
| 29 | Data get | data=完整normalizeWorldMapAreaPositionData |

构造输入复用并行MapArea的 `{id,regionId,data}`。可兼容有`region.id`的纯父对象。没有在Position中复制游戏世界/实现另一个Manager；areaData是暂存查询快照，不是第二持久地图账本。

## Position完整构造/方法

| 源行 | 签名 | 可执行导出与细节 |
| --- | --- | --- |
| 34 | MapAreaPosition(mapArea,data) | createMapAreaPosition(mapArea,data)，关联父ID和真实data，清空cache |
| 45 | Matches(locationName,contextName,tile) | mapAreaPositionMatches：先zone，再LocationContext、LocationName、非空LocationNames逐条件**同时**匹配；精确大小写；不自行求Condition |
| 69 | GetPixelArea() | getMapAreaPositionPixelArea→{state,value}：未缓存时raw=data.MapPixelArea；全零才回退areaData.PixelArea；每坐标/尺寸×4缓存；raw.width≤1且height≤1标fixed |
| 89 | GetMapPixelPosition(location,tile) | getMapAreaPositionPixelPosition→{state,value}：fixed取zoom后左上；ratio有效则Lerp左右/上下，否则取zoom矩形Center |
| 107 | GetScrollText(playerTile) | getMapAreaPositionScrollText→{state,value}：首次未缓存，找第一个包含tile的ScrollTextZone覆盖data.ScrollText；非nullTrimLines+ParseText，null回退Area.GetScrollText |
| 132 | GetPositionRatioIfValid(location,tile) | getMapPositionRatioIfValid：无map/zone不含→null；取第一layer真实尺寸，空TileArea用全图，超右/底边裁剪；clamp到Right−1/Bottom−1后除width/height，float32 |
| 150 | IsTileWithinZone(tile) | isTileWithinMapPositionZone：优先ExtendedTileArea??TileArea；全零表示任意tile，否则Rectangle.Contains左上含/右下不含 |

Source GetScrollText是对象级**首次非null文本缓存**，后续playerTile改变也不会重新选zone；空字符串已缓存，null回退仍可下次再读。本批保持此实际行为，没有暗中按tile刷新。若世界条件或父areaData变化，宿主应重建Position/清缓存，而不是误以为Source每帧重新解析。

ratio默认接规范化地点 `{map:{layers:[{layerSize:{width,height}}]}}`；可注入 `getLayerSize(location)`读取项目真实地图。没有map返回null，不能把缺地图尺寸伪造成默认100×100。TileArea裁剪只按源码修正宽高，不擅自修正负起点或扩展到ExtendedTileArea。原map尺寸/零宽导致非有限ratio时明确抛`MAP_POSITION_NONFINITE_RATIO`，不把NaN隐式转成位置0。Point/Rectangle用Int32；矩形右下/zoom/offset保留unchecked Int32运算，插值/比例按float32；不是JS double任意精度公式。

可按源virtual扩展注入 `getPositionRatioIfValid(state,location,tile)`；返回真实{x,y}或null，非有限值拒绝。底层zone默认严格source行为，如要自定义zone应由子类适配层明确提供，不静默改变本类。

文本依赖 `parseTokenText(text)`、`getAreaScrollText(positionState)`；TrimLines默认已按源trim每行、保留内部空行；可注入`trimLines`。标准.NET空白集合用于trim，避免JS对BOM/NEL差异。不包含原文字/翻译表，缺provider明确报错。没有随机化翻译或将token原样误称已解析。

## Texture完整属性/方法

| 源行 | 成员 | 对应 |
| --- | --- | --- |
| 9 | Texture get | texture，项目自有可序列化handle；本类不加载资产 |
| 12 | SourceRect get | sourceRect，原始纹理裁剪，不自行乘4 |
| 15 | MapPixelArea get | mapPixelArea，构造调用方已调整pixelZoom，不再乘4 |
| 21 | MapAreaTexture(texture,sourceRect,mapPixelArea) | createMapAreaTexture，复用geometry校验/复制两个Rectangle |
| 31 | GetOffsetMapPixelArea(x,y) | getOffsetMapPixelArea→Rectangle，只加x/y，不改尺寸或原对象 |

导出 `isEmptyWorldMapRectangle(rect)`供并行MapArea/Region统一语义。特别：{x:2,y:0,width:0,height:0}不是IsEmpty；不能被当成全图回退。Texture没有Draw方法，本批不伪造SpriteBatch或默认图集。没有MapAreaTooltip依赖，未额外创建/抢占该文件。

## 并行接线

MapArea/Region agent已收到两个模块与API并直接复用；Manager agent收到数据schema接口并向其获取Region函数，不在本批复制Manager。PixelArea/PixelPosition/ScrollText带cache的方法都返回 `{state,value}`，宿主必须保存新state到对应cachedWorldPositions槽位；只取value会丢source缓存。查询matches/ratio/within和texture offset直接返回值。

正式农场概览仍需主端提供自有region/area实际地图矩形、地点第一layer真实尺寸、TokenParser、父scroll文本与纹理。无传送/新增场景/完整世界地图宣称，未写私人健康数据或新增库存。

## 唯一必要证明

一次Node纯检查通过：`PASS map-position zone/ratio/cache/text + texture offset/empty semantics`。验证LocationName和LocationNames同时约束、ExtendedTileArea匹配/Right排除、10×10→100×80地图区域×4后居中坐标、边界ratio钳制到.9/0、无map回退Center、固定1×1映射左上、首次zone文本去行空白并缓存、非全零矩形不误判empty、texture偏移及JSON往返/原cache不变。未使用原地图数据，未跑矩阵或测试真实玩家位置。

## 同批追加 MapAreaTooltip（root明确追加所有权）

完整读取 `StardewValley.WorldMaps/MapAreaTooltip.cs`，51行，原字节SHA-256 `aaeb7dd495fdf87418d12bb2c65e46dbf16adceee926322f0a2c57e5f5614254`。新增 `game/ported/world-map/map-area-tooltip.mjs`。本批累计完整源3文件245行、11构造/方法；不回写全局台账。

| 源行 | 成员 | 可执行对应 |
| --- | --- | --- |
| 10 | CachedPixelArea Rectangle? | cachedPixelArea=null |
| 13 | Area get | areaId/regionId/areaData，无循环引用 |
| 16 | Data get | data=既有normalizeWorldMapTooltipData |
| 19 | Text get | text原样保存（允许null），已由Area求值/翻译，不重新解析 |
| 22 | NamespacedId get | namespacedId=Area.Id+"/"+Data.Id；C# null字符串连接按空串 |
| 28 | MapAreaTooltip(mapArea,data,text) | createMapAreaTooltip(mapArea,data,text)，支持现MapArea纯snapshot |
| 37 | GetPixelArea() | getMapAreaTooltipPixelArea→{state,value}；未缓存时data.PixelArea全零才用areaData.PixelArea，全部×4缓存 |

明确未在Tooltip执行Condition/KnownCondition、???替换、token本地化、邻居导航或渲染：源类本身不做这些；由MapArea/MapPage负责。并行MapArea agent已收到实际模块并会把createMapAreaTooltip作为默认factory、保留显式扩展，不再只停在未接provider。

追加只跑一条必要纯检查，`PASS map-tooltip namespace/zoom/fallback/cache/JSON`：自有farm/cottage名称空间、全零fallback/zoom4、缓存后data改变仍保留原像素区、输入不变和JSON往返均通过。未改UI或主宿主。
