# ISittable / Furniture 逐成员与首批执行核心

2026-12-04。完整读取 `Stardew Valley/StardewValley/ISittable.cs` 27行，SHA-256 `ef9be90c87715f25d3b1a22de8f91a29e1f694dda39fe0efb49238a61d724c00`；`Objects/Furniture.cs` 2025行，SHA-256 `a67d31219065554eabab7c296a41d43e5668b760d677868e0042902ec79cacf9`。Furniture按1–310、310–760、760–1220、1220–1650、1650–2025完整读取，含全部后半绘制与copy方法。来源不是开源授权，没有引入原版目录或图集。

目标 `game/ported/furniture/furniture.mjs`，不是新存档。优先交付坐席、投放/取回、不可回收、旋转及碰撞/摆放规则；大文件剩余engine依赖逐项列明。以下88个方法/构造签名全部覆盖到映射（不等于88项均正式实现）。

## 状态/流程

```mermaid
flowchart LR
  R[真实room家具与actor/surfaceItems] --> P[瞬时Furniture投影]
  P --> S[近座/朝向/起身计划]
  P --> T[单heldObject投放/取回计划]
  P --> G[旋转/占地/移除预检]
  S --> H[宿主既有快照一次提交]
  T --> H
  G --> H
  H --> V[现Phaser人物/家具渲染]
```

createFurnitureState只接已解析几何/type，不虚构rawData尺寸/旋转数量/价格。cellSize默认源64；正式scene可显式48，座位距离96按1.5格等比。sittingFarmers是从现actors投影的临时引用映射，不新建持久账本。source defaultSourceRect为空时渲染意图保持null，不拿碰撞尺寸伪装美术高度。

| 源行号 / 签名 | 目标与真实覆盖状态 |
| --- | --- |
| 164 `protected override void initNetFields()` | 未接NetFields；字段以纯状态映射，无假联机 |
| 177 `public Furniture()` | createFurnitureState投影构造；source raw/贴图初始化仍需真实provider，不冒充原构造资产已具备 |
| 183 `public Furniture(string itemId, Vector2 tile, int initialRotations)` | createFurnitureState投影构造；source raw/贴图初始化仍需真实provider，不冒充原构造资产已具备 |
| 193 `public virtual void OnAdded(GameLocation loc, Vector2 tilePos)` | 未接完整入口；source人物临时穿透/window雨图与minutesElapsed由world/灯光宿主接 |
| 216 `public void OnRemoved(GameLocation loc, Vector2 tilePos)` | remove-light-glow意图；实际lightGlows缓存依赖场景 |
| 221 `public override bool IsHeldOverHead()` | furnitureIsHeldOverHead=false |
| 227 `public virtual bool IsTable()` | furnitureIsTable：11或5 |
| 237 `public static Rectangle GetDefaultSourceRect(string itemId, Texture2D texture = null)` | furnitureDefaultSpriteSize/AtlasRect提供尺寸和真实纹理宽度计算；raw[2]选择及registry异常路径尚需provider |
| 260 `public Furniture SetPlacement(int x, int y, int rotations = 0)` | furnitureSetPlacement：已解析几何一同移位+rotate；不合成缺失source raw/texture |
| 269 `public Furniture SetPlacement(Point tile, int rotations = 0)` | furnitureSetPlacement：已解析几何一同移位+rotate；不合成缺失source raw/texture |
| 278 `public Furniture SetPlacement(Vector2 tile, int rotations = 0)` | furnitureSetPlacement：已解析几何一同移位+rotate；不合成缺失source raw/texture |
| 291 `public Furniture SetHeldObject(Object obj)` | furnitureSetHeldObject：完整item克隆及位置意图；实际Object.Location与worldbox由宿主 |
| 310 `public void InitializeAtTile(Vector2 tile)` | 未接原纹理+raw字段读取；必须真实source/provider；现host从room实际几何投影 |
| 338 `public Furniture(string itemId, Vector2 tile)` | createFurnitureState投影构造；source raw/贴图初始化仍需真实provider，不冒充原构造资产已具备 |
| 348 `public override void RecalculateBoundingBox()` | furnitureDefaultBounds/UpdateRotation；raw[3]尺寸解析和tile变更监听仍由宿主 |
| 355 `private void RecalculateBoundingBox(string[] data)` | furnitureDefaultBounds/UpdateRotation；raw[3]尺寸解析和tile变更监听仍由宿主 |
| 380 `protected string[] getData()` | 未缓存原Data/Furniture；前批definition显式getDataSheet provider，不引入原版表 |
| 385 `protected static string[] getData(string itemId)` | 未缓存原Data/Furniture；前批definition显式getDataSheet provider，不引入原版表 |
| 395 `protected override string loadDisplayName()` | 前批project furniture provider读真实catalog名称；未知保持kind，不编造Token翻译 |
| 400 `protected virtual string loadDescription()` | 未接catalogue特例/描述翻译；需要source translation及restriction provider |
| 426 `public override string getDescription()` | 未接实际字体wrap；Parsed description不可用保持null |
| 432 `public override Color getCategoryColor()` | furnitureCategoryColor(100,25,190) |
| 438 `public override bool performDropDownAction(Farmer who)` | drop-in effects给held-object-position；实际entry/light/base action待宿主 |
| 444 `public override void hoverAction()` | 未接UI grab光标，依赖真实库存容量 |
| 454 `public override bool checkForAction(Farmer who, bool justCheckingForActivity = false)` | furnitureCheckForAction：location/probe/座位/held pickup/fireplace；特殊catalogue/cauldron/music必须specialAction，不默认成功 |
| 554 `public virtual void setFireplace(bool playSound = true, bool broadcast = false)` | toggle/fireplace-light/声音/ambient意图；world lightSource共享表待宿主 |
| 588 `public virtual void AttemptRemoval(Action<Furniture> removal_action)` | 由宿主先CanBeRemoved再执行现单快照remove；本批不绕过校验直接回调 |
| 593 `public virtual bool canBeRemoved(Farmer who)` | furnitureCanBeRemoved：AllowLocalRemoval/location/坐人/持物/通行家具覆盖物逐格provider检查 |
| 634 `public override bool clicked(Farmer who)` | furniturePickHeldObject：addItemToInventory纯计划失败保留原heldObject；成功返回remove/sound意图 |
| 656 `public virtual int GetSeatCapacity()` | furnitureSeatCapacity：chair1/bench2/couch默认宽-1/armchair1/piano1 |
| 681 `public virtual bool IsSeatHere(GameLocation location)` | furnitureIsSeatHere：真实containsFurniture provider |
| 686 `public virtual bool IsSittingHere(Farmer who)` | furnitureIsSittingHere按actorId |
| 691 `public virtual Vector2? GetSittingPosition(Farmer who, bool ignore_offsets = false)` | furnitureSittingPosition按seat索引（ignore_offsets在源也未使用） |
| 700 `public virtual bool HasSittingFarmers()` | furnitureHasSittingFarmers |
| 705 `public virtual void RemoveSittingFarmer(Farmer farmer)` | furnitureRemoveSittingFarmer纯状态 |
| 710 `public virtual int GetSittingFarmerCount()` | furnitureSittingFarmerCount |
| 715 `public virtual Rectangle GetSeatBounds()` | furnitureSeatBounds：像素→tile整数 |
| 721 `public virtual int GetSittingDirection()` | furnitureSittingDirection：Stool使用实际facing，钢琴0，其余rotation映射 |
| 741 `public virtual Vector2? AddSittingFarmer(Farmer who)` | furnitureAddSittingFarmer：空座中距离严格<1.5格最近，完整actor座位映射 |
| 768 `public virtual List<Vector2> GetSeatPositions(bool ignore_offsets = false)` | furnitureSeatPositions：bench遍历旋转bounds，couch/armchair方向offset；不自创座位 |
| 834 `public bool timeToTurnOnLights()` | furnitureTimeToTurnOnLights：实际雨/天黑time provider |
| 847 `public override void DayUpdate()` | furnitureDayUpdate清座位+base/light/glow意图；冬25礼物变换仍需原item/mail/provider，未赠物 |
| 879 `public virtual void AddLightGlow()` | 效果意图，world光晕数组/缓存未接 |
| 893 `public virtual void RemoveLightGlow()` | 效果意图，world光晕数组/缓存未接 |
| 908 `public override void actionOnPlayerEntry()` | 鸟屋/蝴蝶/日随机/永恒农场邮件未接，必须真实critters provider |
| 943 `public virtual void actionOnPlayerEntryOrPlacement(GameLocation environment, bool dropDown)` | 原环境安装/灯光刷新/特殊蝴蝶未接；不可把drop效果称完整entry |
| 975 `public override bool performObjectDropInAction(Item dropInItem, bool probe, Farmer who, bool returnFalseIfItemConsumed = false)` | furnitureDropIn：table空台/O或1x1家具/非BC非Wallpaper；probe不扣，完整getOne+split；actorPresent=false为source调用者自付份额契约 |
| 1011 `protected virtual int lightSourceIdentifier()` | furnitureLightPlan内tile.x*2000+tile.y，scene需按现权威id防重 |
| 1016 `private bool isLampStyleLightSource()` | furnitureLightPlan：type7/17或1369 |
| 1025 `public virtual void addLights()` | furnitureLightPlan on=true：lamp/1440/window/fish tank及held灯意图；实际source texture/light对象provider未接 |
| 1075 `public virtual void removeLights()` | furnitureLightPlan on=false，对应remove-light/glow/window状态意图 |
| 1116 `public override bool minutesElapsed(int minutes)` | 已有timeToTurnOnLights+LightPlan可组合，非独立时间账本；尚未接场景minutes钩子 |
| 1133 `public override void performRemoveAction()` | furnitureRemoveAction：关灯/清坐席/移除光晕/base/music意图 |
| 1157 `public virtual void rotate()` | furnitureRotate：2向加2或4向加1，mod4 |
| 1168 `public virtual void updateRotation()` | furnitureUpdateRotation：special offsets/table/rug/EndTable、bounds/atlas frame/flipped；无atlas时仅几何，drawPosition=null |
| 1248 `public virtual bool isGroundFurniture()` | furnitureIsGround排除painting/window/sconce |
| 1258 `public override bool canBeGivenAsGift()` | furnitureCanGift=false |
| 1263 `public static Furniture GetFurnitureInstance(string itemId, Vector2? position = null)` | furnitureSubtype返回TV/fish tank/bed/storage/randomized plant/base类型意图；真实子类factory仍需provider |
| 1305 `public virtual bool IsCloseEnoughToFarmer(Farmer f, int? override_tile_x = null, int? override_tile_y = null)` | furnitureCloseEnough：rect扩1.5格；明确使用传入standingPosition，修正源忽略f参数而读Game1.player的耦合 |
| 1320 `public virtual int GetModifiedWallTilePosition(GameLocation l, int tile_x, int tile_y)` | furnitureGetModifiedWallTile：ground保留，decoratable真实wallTopY |
| 1341 `public override bool canBePlacedHere(GameLocation l, Vector2 tile, CollisionMask collisionMask = CollisionMask.All, bool showError = false)` | furnitureCanBePlacedHere：可摆地、source单台桌接纳、家具/对象/world占用/crop检查，真实函数provider必须存在 |
| 1418 `public virtual void updateDrawPosition()` | UpdateRotation/SetPlacement内实现bounds.y-(sourceRect.height*4-bounds.height)，缺atlas不假高度 |
| 1423 `public virtual int getTilesWide()` | SeatBounds/SeatPositions/placement使用bounds.width/cellSize整除 |
| 1428 `public virtual int getTilesHigh()` | 同上bounds.height/cellSize |
| 1434 `public override bool placementAction(GameLocation location, int x, int y, Farmer who = null)` | 提供CanBePlaced/SetPlacement/DropIn纯片段；原场景placementAction/桌面自动接受事务仍由root接 |
| 1480 `public virtual int GetAdditionalFurniturePlacementStatus(GameLocation location, int x, int y, Farmer who = null)` | furnitureAdditionalPlacementStatus完整0/1/2/3/4/-1原因，真实wall/NoFurniture/Buildings/Island特例provider |
| 1541 `public override bool isPassable()` | furnitureIsPassable：rug恒true，其余baseIsPassable宿主扩展，当前默认base solid |
| 1550 `public override bool isPlaceable()` | furnitureIsPlaceable=true |
| 1555 `public virtual bool AllowPlacementOnThisTile(int tile_x, int tile_y)` | furnitureAllowsPlacementOnTile=false（本基类源默认） |
| 1561 `public override Rectangle GetBoundingBoxAt(int x, int y)` | furnitureBounds：invisible空矩形，否则当前bounds，忽略传入x/y如源 |
| 1570 `protected static Rectangle getDefaultSourceRectForType(ParsedItemData itemData, int type, Texture2D texture = null)` | furnitureDefaultSpriteSize，完整类型默认宽高，不提供原图片 |
| 1648 `protected static Rectangle getDefaultSourceRect(ParsedItemData itemData, int spriteWidth, int spriteHeight, Texture2D texture = null)` | furnitureAtlasRect；spriteIndex/真实textureWidth必须合法，像素16网格 |
| 1654 `protected virtual Rectangle getDefaultBoundingBoxForType(int type)` | furnitureDefaultBounds完整默认类型几何，可cellSize48适配 |
| 1732 `public static int getTypeNumberFromName(string typeName)` | furnitureTypeFromName及18类型常量 |
| 1761 `public override int salePrice(bool ignoreProfitMargins = false)` | furnitureSalePrice需knownSalePrice，不将未知价格冒充0 |
| 1766 `public override int maximumStackSize()` | furnitureMaxStack=1，与前批F实例一致 |
| 1771 `protected virtual float getScaleSize()` | furnitureMenuScale完整宽高阈值 |
| 1806 `public override void updateWhenCurrentLocation(GameTime time)` | furnitureTick：master离线座位清理/真实delta shake；cauldron特殊计时粒子暂需provider |
| 1849 `private void addCauldronBubbles(float speed = -0.5f)` | 未接source粒子图集；specialAction明确外部，不引入原sprite |
| 1865 `public override void drawWhenHeld(SpriteBatch spriteBatch, Vector2 objectPosition, Farmer f)` | 源方法空；不创建虚假举头渲染 |
| 1869 `public override void drawInMenu(SpriteBatch spriteBatch, Vector2 location, float scaleSize, float transparency, float layerDepth, StackDrawType drawStackNumber, Color color, bool drawShadow)` | RenderPlan/菜单缩放纯几何；sourceDrawMenuIcons/纹理渲染未接 |
| 1878 `public override void draw(SpriteBatch spriteBatch, int x, int y, float alpha = 1f)` | furnitureRenderPlan前后层/held/fire意图；无source纹理/抖动RNG/Front资产，不宣称完整画面 |
| 1977 `public virtual void drawAtNonTileSpot(SpriteBatch spriteBatch, Vector2 location, float layerDepth, float alpha = 1f)` | RenderPlan可显式传位置使用；实际SpriteBatch/texture未接 |
| 1989 `public virtual int GetAdditionalTilePropertyRadius()` | furnitureAdditionalTilePropertyRadius=0 |
| 1994 `public virtual bool DoesTileHaveProperty(int tile_x, int tile_y, string property_name, string layer_name, ref string property_value)` | furnitureDoesTileHaveProperty=false，基类无额外属性 |
| 1999 `public virtual bool IntersectsForCollision(Rectangle rect)` | furnitureIntersects矩形严格交集 |
| 2005 `protected override Item GetOneNew()` | 共享Item.clone/getOne与前批F provider；Furniture子类世界初始化未接 |
| 2011 `protected override void GetOneCopyFrom(Item source)` | 共享Item元数据复制可用，源完整world rotation重建/isOn=false复制尚未独立接入，不能冒充完整Furniture.getOne |

## 行为属性/接口与宿主边界

- 家具18类常量、F前缀、Name、placementRestriction、description缓存、sourceIndexOffset、drawPosition、source/default rect/bounds、rotations/currentRotation/flipped、heldObject/isOn的语义均已核查。AllowLocalRemoval是会话字段，不能存成联机权限。source NetFields/sittingFarmers网络同步未接，不声称有多人权威。
- ISittable 10签名全部有可执行对应：IsSittingHere、HasSittingFarmers、RemoveSittingFarmer、GetSittingFarmerCount、GetSeatPositions、GetSittingPosition、AddSittingFarmer、GetSittingDirection、GetSeatBounds、IsSeatHere。
- 源table只有一个heldObject；项目真实table已有4个surface slots。这是自有扩展：root必须按现slot各自投影单heldObject规则，保留4槽，不能强制迁移为1槽或清物。
- furnitureDropIn保留完整品质/颜色/flavor/modData，probe不扣；实际成功从输入split1。actorPresent=false对应源who=null不自动扣持有人，调用者必须从自己的已有来源扣这1份，不能拿作免费复制入口。
- furniturePickHeldObject必须注入addItemToInventory纯事务计划；accepted=false返回原heldObject，不能先清桌再发现满包。accepted=true由root把bank/台面一起保存；本批不存bank或room。
- 坐席纯算法不是成员授权：root仍验证home/member/revision、人物距离与占用。世界放置所有wall/tile/crop/objects/actor规则必须从真实场景provider读取；缺函数拒绝，不把未知世界视为空地。原房间门/分区/occupied kitchen/pot/fish校验应继续保留。
- furnitureCanBePlacedHere以collisionMaskWithout和ignorePassableCategories描述源mask意图，不能将其误解为忽略全部建筑/地形；world provider负责真实位掩码含义。

## 唯一必要证明

一次合成核心链PASS：两人分别选择bench两近空座，第三人无座；坐人时禁止回收，全部起身可移除；48px旋转后碰撞尺寸正确。两份品质2/颜色/modData杯子投1份到桌面，输入原件不变且余1份；满包取回失败保留原桌物、成功才清空；持物桌不可回收；缺Location拒绝。后补light/placement/render意图未额外扩大测试矩阵，未声称完整浏览器/美术验收。

本批不修改interior-layout、interactions、building、main或registry，root接入后再记正式操作完成；只纯核心通过不等于全部2025行引擎行为已在游戏出现。

实现检查发现JS对象可能让bounds/defaultBounds共享引用，与源Rectangle值类型不同；createFurnitureState已逐矩形分开克隆。仅补必要4次旋转恢复几何断言PASS，未扩矩阵，避免后续旋转永久改变默认占地。

## 主端正式桌面接线（2026-12-04）

`furniture-source-host.mjs` 将现桌面四个槽位分别投影为单 heldObject，`interior-layout.mjs` 的 surfacePlace/surfaceTake 正式消费 Furniture DropIn/PickHeldObject。只移动一份，满库存拒绝取回，无额外持有账本。原房间距离、厨房占用、版本、人物及统一写锁约束保留。source effects 已保留在纯计划，现UI未消费这些音效意图；未宣称有新动画。现有桌面守恒/旋转/回收、满库存拒绝、store统一存档三项相关验证通过。

ISittable 核心仍未接入场景：64×48投影需统一source64方格转换；现2D角色只有站立帧，真实CC0 3D坐下/坐姿/起身尚未重定向渲染。不得将平移站姿称作坐姿动画。
