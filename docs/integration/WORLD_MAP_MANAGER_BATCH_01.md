# WorldMapManager 第 01 批

完整读取本地 `Stardew Valley/StardewValley.WorldMaps/WorldMapManager.cs`，101行，SHA-256 `f4952794bb4c3cb9e26f7934f792723e2b82504f64b0007e0221a5c4deeb5c23`。**1静态构造器+5方法=6行为成员**；private缓存NextClearCacheTick/MaxCacheTicks/Regions分别转为manager snapshot的nextClearCacheTick/maxCacheTicks/regions。本文件没有日期/天气更新方法，不凭空添加。

来源为本地反编译目录，沿用来源审计，不称为开源，无原地图目录/内容复制。产物 `game/ported/world-map/world-map-manager.mjs`。调查并复用当前WorldMaps数据schema与并行MapRegion核心：`normalizeWorldMapRegionData/createMapRegion/getMapRegionPositionData`；不重复实现区域/位置匹配、条件引擎或地图目录。此模块只提供源有的缓存和查找顺序。

## API

- `createWorldMapManager(p)`→state，maxCacheTicks3600并立即reload，替代源静态全局，以便不同宿主隔离管理。没有持久化键/全局单例。
- `reloadWorldMapData(state,p)`→新state；getWorldMapData()返回Map、保持顺序的[key,data]数组或对象。若目录次序重要建议Map/entries，按源DataLoader枚举顺序建region；每条复用schema及MapRegion构造。getTicks()提供实际Game1.ticks等价Int32，nextClearCacheTick使用源unchecked Int32相加语义，不用真实墙钟猜帧。
- `reloadWorldMapDataIfStale(state,p)`→state，ticks>=nextClearCacheTick才重载。缓存期限是tick而不是一天/现实一分钟；不自动重建数据。
- `getWorldMapRegions(state,p)`→{state,value:regions,intents:[]}，调用前过期刷新。返回纯snapshot，不隐藏修改原manager。
- `getWorldMapPositionDataWithoutFallback(state,location,tile,p)`→{state,value:position|null,intents}；location null立即返回，不刷新、不调用region。其余按顺序调用真实getMapRegionPositionData，收回region cache state，命中第一个位置即停止。其他region不越界求值。
- `getWorldMapPositionData(state,location,tile,p)`先上述无fallback；无命中才getContainingBuilding(location)。null不再查；真实building需tileX/tileY/tilesWide/tilesHigh Int32，中心按整数除2计算，使用**同一个location**和中心tile再无fallback查找。源码没有在此调用building父外景location，未擅自改成地图传送/父场景。异常中心超Int32在目标明确拒绝，不伪造坐标。

p继续透传给MapRegion/Area/Position运行时用于真实位置、条件、图层缓存；缺这些实际providers会明确拒绝，不造NPC/未知地图/假位置。getContainingBuilding只在第一轮查询无匹配时调用。region result必须明确state/value，意图有序累计，没有奖励/金币/健康效果。

## 全成员表

| 源行 | 签名 | 对应 |
|---:|---|---|
|21|static WorldMapManager()|createWorldMapManager，3600/cache/list初始并Reload|
|29|ReloadData()|reloadWorldMapData，清list→逐region构造→nextTick|
|40|GetMapRegions()|getWorldMapRegions，先stale刷新后返回regions|
|49|GetPositionData(GameLocation,Point)|getWorldMapPositionData，null/直接命中/建筑中心fallback|
|74|ReloadDataIfStale()|reloadWorldMapDataIfStale，>=边界|
|85|GetPositionDataWithoutFallback(GameLocation,Point)|getWorldMapPositionDataWithoutFallback，逐region首匹配|

## 验证与实际接入状态

唯一实际组合链PASS：真实复用同批MapRegion/Area/Position模块，自有目录加载→tile首命中缓存不重载→tick3600精确边界重载→同location原tile99/99不匹配后，以真实building中心6/7匹配→nextTick7200；null location不访问任何provider；原manager快照未变。未扩测试矩阵，无真实健康数据。

状态：**可执行核心已交、等待root当前农场概览接线**。需宿主提供真实当前farm region与actor tile，不能把Manager对象与VM当作新场景/warp/在线伴侣已上线。Region/Area/Position/Texture依赖来自同批独立模块，条件、纹理、真实player位置仍须真实provider。本文件未修改main/UI/宿主/台账，未commit。
