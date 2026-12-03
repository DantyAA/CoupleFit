# WorldMaps MapRegion / MapArea 第一批：纯运行态适配

状态：两文件全部成员已核查并形成可执行纯状态适配；**adapter-only，未接正式地图 UI**。不表示原版世界、地图纹理或地点数据已导入，不新增游戏场景。

## 来源与准确范围

源根目录：`../StardewValleyDecompiled/Stardew Valley/StardewValley.WorldMaps/`。

|源文件|行数|字节|SHA-256|方法（含构造器、private）|只读属性|缓存字段|
|---|---:|---:|---|---:|---:|---:|
|MapRegion.cs|182|5847|8367bc24f0eed066c44780e56bdfefdead540eae5fe248a909026234bf548481|7|2|3|
|MapArea.cs|185|5976|50e0ae9f1dd150138956943830ec5cb49a5119dfc87bd5fb98d0fd45555e1072|7|3|4|

合计 367 行、11823 字节、14 方法、5 属性、7 缓存字段。只把这两个文件计入本批。MapAreaPosition/MapAreaTexture 来自另一 agent 的独立模块，不重复计算；GameData.WorldMaps 复用既有数据规范器。

代码：`game/ported/world-map/map-region.mjs`、`game/ported/world-map/map-area.mjs`。

## 契约

- `createMapRegion(id,data,options={})` → region snapshot；第三参数传规范器的非 ASCII ordinal-ignore-case alias provider。
- `getMapRegionBaseTexture / getMapRegionAreas / getMapRegionPixelBounds(state,p)` → `{state,value}`。
- `getMapRegionPositionData(state,location,tile,p)` → `{state,value}`；value 是现有 MapAreaPosition snapshot 或 null。
- `getMapRegionLocationName(location,p)` → string。
- `createMapArea(region,data)` → area snapshot，`regionId` 替代循环 Region 引用。
- `getMapAreaTextures / getMapAreaTooltips / getMapAreaWorldPositions / getMapAreaScrollText(state,p)` → `{state,value}`。
- `getMapAreaWorldPosition(state,locationName,contextName,tile,p)` → `{state,value}`。

所有 getter 返回的新 state 必须由宿主持久保留才能得到源缓存行为；不会改输入，不写存储，不生成物品。region 的 cachedMapAreas 带适配专用 regionDataIndex，以在 custom farm 改 SourceRect 时同步 region.data.MapAreas 与 area.data；保持源两个对象共享 Data 的可观察语义。直接持有独立 area 的宿主应使用其返回 data。

providers 按实际走到的分支要求，不以空实现吞掉依赖：

|provider|契约|
|---|---|
|checkConditions(condition)|boolean；包括 null 条件，交给真实 GameStateQuery 适配层|
|season / currentSeason|season 为整数（源 0=春）；非春还需 currentSeason 字符串|
|assetExists(name) / loadTexture(name)|boolean / 可 structuredClone 的合法纹理句柄 `{width,height,...}`；无素材直接报错，不捏造纹理|
|centerOnScreen(width,height)|实际宿主屏幕布局计算 → `{x,y}`；只在首次 bounds 计算时调用|
|getCustomFarmWorldMapTexture()|实际自定义农场纹理名或 null；仅精确匹配特殊条件时调用|
|isMineShaft(location) / isGeneratedVolcanoLevel(originalName)|boolean，真实地点类型/生成层识别，不用猜测字符串前缀|
|getLocationContextId(location)|实际地点 context；location 为 lowerCamel `{name,isTemporary,map:{id},mineLevel}`|
|trimLines(text) / parseTokenText(text)|真实 trim/token 本地化适配；不代造原文|
|createTooltip(area,entry,text)|可选覆盖；默认直接复用已适配 createMapAreaTooltip，必须返回非 null 可序列化值|

`loadWorldMapSeasonTexture`、`worldMapTextureBounds`、`scaleWorldMapRectangle`、`checkWorldMapCondition`、`requireWorldMapProvider` 是两文件共享内部语义的具名导出。MapAreaTexture 构造与全零 Rectangle.IsEmpty、MapAreaPosition 构造与 Matches、MapAreaTooltip 构造直接使用已有模块，未复制这些算法。

## MapRegion 全成员映射

|源行|源成员|目标/行为与边界|
|---:|---|---|
|14/17/20|CachedPixelBounds / CachedMapAreas / CachedBaseTexture|snapshot 同名 lowerCamel，初始 null；无图缓存显式 null-texture sentinel，避免每次重新扫描|
|23/26|Id / Data|id/data；数据经现有 normalizeWorldMapRegionData|
|31|MapRegion(string id, WorldMapRegionData data)|createMapRegion|
|38|GetMapPixelBounds()|getMapRegionPixelBounds；base 与全部 overlay 的 **宽高最大值**，不是 x+width 外包矩形；center 输入为放大4倍宽高，输出 width/height 再整数除4；首算后缓存，视窗变化要通过源 Manager reload 清缓存|
|64|GetBaseTexture()|getMapRegionBaseTexture；按顺序首个通过条件项；全零 sourceRect 回退纹理 bounds，全零 mapPixelArea 回退 sourceRect；全部坐标/大小乘4；无匹配返回 null 且记 sentinel|
|103|GetAreas()|getMapRegionAreas；条件过滤、保持目录顺序、缓存空数组；未知目录不新增 area|
|123|GetPositionData(GameLocation,Point)|getMapRegionPositionData；null location 直接 null；按源地点名称与 context 搜索首个命中，缓存子 area 状态；不擅自切换父地图|
|146|GetLocationName(GameLocation)|getMapRegionLocationName；temporary 非空 Map.Id 优先；Mine→Mines 先于类型分支；MineShaft ≤120 或77377为 Mines、其余 SkullCave；Volcano 分类传入原始 Name|
|170|GetTexture(string)|共享 loadWorldMapSeasonTexture；非春才检查 `asset_currentseason小写`，存在则加载，否则原名；不吞掉加载错误|

## MapArea 全成员映射

|源行|源成员|目标/行为与边界|
|---:|---|---|
|13/16/19/22|CachedTextures / CachedTooltips / CachedWorldPositions / CachedScrollText|snapshot 四个 lowerCamel 缓存；null 与空数组严格区分|
|25/28/31|Id / Region / Data|id/regionId/data；Region 无循环引用，宿主通过 regionId 查主状态|
|36|MapArea(MapRegion,WorldMapAreaData)|createMapArea；复用 normalizeWorldMapAreaData|
|44|GetTextures()|getMapAreaTextures；收集所有条件通过项；精确 `IS_CUSTOM_FARM_TYPE` 读实际自定义纹理，null跳过，宽≤200则写 entry.SourceRect 为纹理 bounds；空 mapPixelArea 回退 **area.Data.PixelArea**（不是 sourceRect）；放大4倍|
|98|GetTooltips()|getMapAreaTooltips；Tooltips null/空→缓存[]；Condition 筛选，KnownCondition 真才 trim+token，否则 `???`；空白跳过；直接复用 MapAreaTooltip 构造器（可注入覆盖）|
|128|GetWorldPositions()|getMapAreaWorldPositions；条件筛选全部 positions，复用 createMapAreaPosition，保持顺序并缓存|
|149|GetWorldPosition(string,string,Point)|getMapAreaWorldPosition；复用 mapAreaPositionMatches，首命中或null|
|162|GetScrollText()|getMapAreaScrollText；首次 trim+token；若返回null缓存仍null、下次重求，保持源语义|
|173|GetTexture(string)|同共享季节 loader，无第二套加载或假资源|

源行按当前实际文件 `nl -ba` 核对；文档签名省略 public/protected/private 与返回类型时不改变方法计数。

## 必要证明与尚需宿主

唯一组合证明：`node /tmp/couplefit-map-region-area-proof.mjs` → PASS。证明纯输入不变、首匹配 base、季节图优先、custom farm小纹理改SourceRect、忽略区域偏移的源尺寸规则、缓存不重复调用provider、真实位置模块匹配、未知tooltip不泄漏原文、特殊矿层77377与无图sentinel；不加载原素材、不写任何健康/游戏钱包。两个模块 `node --check` 通过。未运行大测试矩阵。

WorldMapManager 由 tree agent 消费本批 create/position API。正式 MapPage/Phaser 仍需宿主以返回state持有缓存、提供实际条件/纹理/屏幕坐标与真实tooltip绘制适配；本批不改 UI、不复制原地图、未将任何缺失地点伪装成可访问。源码来源是本地反编译参考，其公开可见不等于开源授权；本批不宣称获得原游戏代码或美术再分发授权。现仓库公共组件许可证保持原样，不打包原纹理。
