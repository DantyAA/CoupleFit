# MapPage 第 01 批

完整读取本地 `Stardew Valley/StardewValley.Menus/MapPage.cs`：370行，SHA-256 `10ddf80975b530963bdd8f7ac6d48120193d3ff201128d63658437c130eceeee`。**1构造器+13方法=14行为成员**，另保留 WorldMapDebugLineType None0/Areas1/Positions2/Tooltips4/All-1、静态debug开关的显式参数和地图运行态字段。来源沿用反编译目录审计，不称为开源，无原世界目录/地图图像复制。

产物 `game/ported/world-map/map-page.mjs`。与 WorldMaps 数据agent协调，复用其 `normalizeWorldMapRegionData/getWorldMapNeighborAlias`（含6种nested数据schema）；不另写区域目录、条件求值或地图定位。先核查既有地图入口，当前农场可由host投影为唯一region，**不新增场景**。原MapPage没有warp/拖动/地图滚轮行为；drawScroll是底部地名文字条，未凭空添加传送。

## 稳定运行态/宿主契约

`createMapPage({x,y,width,height,player},p)`→`{state,intents}`。player需真实tilePoint/TilePoint{x,y}与location/currentLocation。依次reloadData()、getPositionData(location,normalizedTile)；无匹配才getFarmLocation()并在{0,0}查询，农场fallback仍无则明确异常，不造新地图。

p.getRegion(position.regionId)须提供**已由真实WorldMapManager等价宿主求值**的纯运行态：

```
{id, data: RegionData, mapBounds:{x,y,width,height}, baseTexture:null|TextureRuntime,
 areas:[{data:AreaData,tooltips:[{namespacedId,text,pixelArea,data:TooltipData}],
         textures:[TextureRuntime],worldPositions:[{pixelArea}]}]}
TextureRuntime={pixelArea,sourceRect,texture|textureDependency,artAvailable}
```

pixelArea均为宿主实际GetPixelArea/GetOffsetMapPixelArea对应的**已缩放局部像素**，本层只加mapBounds偏移，不把tile当屏幕坐标。图像只接受实际provider handle，artAvailable必须明确true，不伪造纹理。RegionData经过已有完整schema，Area的条件、层图、position缩放选择仍是runtime provider依赖。

- getScrollText(position,normalizedTile)来自真实区域数据；state保留mapPosition/mapRegion/mapAreas/scrollText/mapBounds/defaultComponentID/points/hoverText。默认ID1000，tooltip依次1001…；恰为Farm/Default时设置默认ID。points同源OrdinalIgnoreCase，重复namespacedID覆盖value但保位置；非ASCII比较需显式foldOrdinalIgnoreCase，避免JS Unicode大小写扩展误匹配，复用alias helper同约束。
- `tryMapPageNeighborId(state,keys,{isAlias=false,foldOrdinalIgnoreCase})`→{found,id,foundIgnore}：逗号备选、ignore不区分大小写、优先真实point、只允许alias展开一层。没有递归alias链/环。`setMapPageNeighborId(state,name,direction,keys,p)`→state/intents，空值不改；匹配失败且无ignore才警告；未知direction仅warn。
- `populateMapPageComponents`返回points组件与base/add intents；`dispatchMapPage`支持snap/leftClick/hover/key。snap用defaultID。点击tooltip只对源两个特殊namespacedId发stoneCrack/shadowpeep，其余无warp；点地图之外且activeMenuIsGameMenu true才changeGameMenuTab(lastOpenedNonMapTab)。Map键且readyToClose才exit，之后仍保留baseMenuKeyPress顺序。
- `mapPageMiniPortraits`从getOnlineFarmers()真实在线快照生成；本机用缓存mapPosition，远端重新getPositionData。仅同regionId绘制，实际坐标getMapPixelPosition(position,location,tile)；加mapBounds再减32。同一基准点依顺序偏移48*(count%2),48*floor(count/2)，防重叠；未造伴侣在线/头像资源。
- `mapPageScrollView(state,{viewport})` 地名条中心与底部越界修正；`mapPageMapView`按base texture/各area overlay顺序depth0.86逐层+0.001；debug tooltip蓝2/area黑4/position红2，AreaData原PixelArea用×4。边框保源特殊公式。
- `mapPageTooltipView`空文本不画；`getMapPageView`按map→miniPortraits→scroll→tooltip组合。只是渲染VM，不是精细地图已完成。getNormalizedMapPlayerTile仅把负tile分量夹0，其他provider坐标不擅改。

## 全方法对应

| 源行 | 签名 | 可执行对应 |
|---:|---|---|
|57|MapPage(int,int,int,int)|createMapPage，刷新/定位/fallback/区域/tooltip两次遍历/neighbor|
|106|populateClickableComponentList()|populateMapPageComponents，先base再所有points|
|117|SetNeighborId(ClickableComponent,string,string)|setMapPageNeighborId，四向/ignore/warn|
|157|TryGetNeighborId(string,out int,out bool,bool)|tryMapPageNeighborId，一级alias和ignore传播|
|191|snapToDefaultClickableComponent()|dispatch snap|
|197|receiveLeftClick(int,int,bool)|dispatch leftClick，两个声音彩蛋/地图外回tab，不warp|
|220|performHoverAction(int,int)|dispatch hover，首命中label|
|233|draw(SpriteBatch)|getMapPageView四阶段draw order|
|241|receiveKeyPress(Keys)|dispatch key，map键/ready退出后base|
|250|drawMiniPortraits(SpriteBatch)|mapPageMiniPortraits，真实online/本地缓存/重叠偏移|
|272|drawScroll(SpriteBatch)|mapPageScrollView，仅地名文字条|
|286|drawMap(SpriteBatch,bool)|mapPageMapView，边框/图层depth/debug flags|
|351|drawTooltip(SpriteBatch)|mapPageTooltipView，空白分支|
|361|GetNormalizedPlayerTile(Farmer)|getNormalizedMapPlayerTile，负数夹0|

## 唯一证明与边界

一次纯链PASS：自有农场/菜田tooltip→默认ID1001→大小写无关邻居/一级alias正确、alias链不递归→hover地名→真实两actor重叠偏移48→地图外回原tab intent→底部条越界修正；负tile夹0。没有warp、地图写入或私人数据。完成后对非ASCII点名比较补同schema的显式provider约束，没有扩测试矩阵。

本批 **可执行MapPage VM/输入已交，正式当前农场概览由root接**。WorldMapManager/MapAreaPosition/MapAreaTexture等运行态定位和条件选择、字体/图像/真实在线身份、基类键盘/手柄控件仍需真实providers；不能把数据schema和VM当作原世界目录/所有场景已上线。未改共享台账/main/UI、未commit，健康记录与评分不涉及。
