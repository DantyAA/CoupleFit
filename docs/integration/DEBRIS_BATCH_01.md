# Debris.cs：世界碎片、弹跳、吸附与原子拾取计划

源：本地 `Stardew Valley/StardewValley/Debris.cs`，完整读取 **948 行 / 28491 字节**，SHA-256 `0da04fa554fbcb8a72f6ea46f3075df3200ec7f97a8f6bde83403629454a6940`。**14 构造器 + 14 方法 = 28 行为，8 属性，27 字段，22 常量，1 枚举（7 值）**。用户提供的反编译参考不是开源授权；未复制物品目录、贴图、文字资源。新增 `game/ported/world/debris.mjs`，未改共享宿主/台账。

## 复用与边界

先核查现 Item、ItemRegistry、ResourceClump/BreakableContainer 掉落计划和 WeatherDebris。复用 Item clone/qualifiedId 保全实例 metadata，继续“state+intents、宿主一次提交”而非第二库存。WeatherDebris 是天气装饰，不具备 Farmer 拾取、磁力、弹跳生命周期；不能拿它或 ResourceClump health 冒充该源。读取 Chunk.cs 确认 position/速度/alpha1/scale0/旋转等构造默认，但未将 Chunk.cs 单独计为本批完整适配。

## 稳定 API / 正式接线契约

- `createSourceDebris(options,p) → {state,intents}`：`kind` 为 `resource/itemId/item/cosmetic/numbers/letters/sprite`，省略对应默认构造。origin、playerPosition、count、velocityMultiplier 对应源参数。item 实例调用真实 `resetItemState`；sprite `variant` 为 random/rect/squares/ground。source cosmetic 的 groundLevel 被忽略、squares 的 playerPosition/groundLevel 被忽略；保留，不私改。
- `initializeDebrisItem/Resource/Chunks`、`sourceDebrisEssential`、`debrisColor`、`approximateDebrisPosition`、`debrisPlayerInRange`、`findDebrisPlayer`、`shouldControlSourceDebris`、`updateDebrisHoverPosition`、`debrisTypeName` 为实际可执行叶函数。
- `collectSourceDebris(state,farmer,p) → {state,accepted,intents}`：直接 collect 与 source 一样不移 chunk。调用者成功后必须同事务移除对应 chunk；不可反复独立调用同一个未提交快照。实际持有实例满包失败不清空；成功才 item=null。artifact 分支仅真实 farmerFindsArtifact 请求，不擅自发库存。CHUNKS+8 不加物品。
- `updateSourceDebris(state,{elapsedMilliseconds,location},p) → {state,done,intents,pickups}`：成功 collect 同步移 chunk；done 需宿主同事务移世界实体。`pickups` 是审计说明，与 intents 是同一物理份额，**不能再次发物**。所有丢弃/沉水/消失也只更新返回快照，由宿主提交。
- `planAddItem(farmer,item,previousIntents=[]) → {accepted:boolean,intents:[]}` 必须纯、全进/全拒，模拟真实 Farmer.addItemToInventoryBool。update 多 chunk 时传前面累积 intents，provider **必须从同事务已规划状态继续模拟容量**；不能每次拿同一旧库存计算而超领。`couldAcceptItem(farmer,itemOrIdDescriptor,previousIntents)` 同理。命令成功的物品变动、世界碎片快照/移除、revision 一次落账；任何错误/容量拒绝不执行部分 intents。此模块不维护库存/健康 key。
- 实际 Farmer snapshot：`{id,position,standingPixel,magneticRadius,locationId,isLocalPlayer,hasMenuOpen}`；ID 用十进制 string 比较，避免 Int64 精度损失。实际 location：`{id,isTemporary,farmers,displayWidth,displayHeight}`；`getFarmer(id)`/`getLocalPlayer()` 不可造在线伴侣。`isMasterGame` 必须真 bool，非 authority 仅 temporary 可控制。
- Item dependencies：`getItemData(id)` 真实 Parsed 字段 typeId/category/internalName/objectType，`createItem(id,count,quality)` 真实 Registry，`canBeTrashed(item)`，`resetItemState(item)`；没有来源数据明确 throw。
- 随机：构造速度 `multiplayerRandomInt(min,max)` 是 recentMultiplayerRandom；sprite/弹跳 `randomInt/randomBool` 是 global RNG，不能混同。GoldCoin sparkle 需真实 `randomPositionInRectangle`。
- 地图：`getTileCollision(location,tile) → {building,buildingPassable,back}`；`doesTileSinkDebris`、`planSinkDebris(state,tile,position,priorIntents) → {destroy,intents}`；IslandNorth 特殊分支显式 `isIslandNorthCurrentLocation/isCurrentTileOnMap/getCurrentBackTileIndex`。source 使用 Game1.currentLocation 的分支故意不以传入 location 偷换。缺实际地图不提供恒 false 空函数。
- `debrisSoundInterval` 真实全局计时输入，成功时发 set-debris-sound-interval10/coin；O73 不播 coin。`net-position-extrapolation` 只是网络外推 intent，未伪造 Netcode 联机。
- `getDebrisSpriteSheet(state,p,runtime={})` 懒加载/缓存真实 texture token；runtime 是宿主持有渲染缓存，不写 JSON 库存。缺 loadTexture 明确失败，无图不制造原图。该源自身没有 draw 方法，不虚增“完整世界渲染器”。

## 全成员映射

|源行|成员|实现|
|---|---|---|
|14–25|DebrisType 7枚举值|DEBRIS_TYPES，保留缺编号2|
|27–69|22常量|DEBRIS_CONSTANTS，white=10000 与 green=100001 原值|
|71–123|27字段|state 一一 lowerCamel；netItem→item、netPlayer→playerId、Net包装值平坦化；sprite缓存独立runtime|
|125–171|itemQuality/chunkFinalYLevel/chunkFinalYTarget/chunksMoveTowardPlayer|state 可执行数值字段|
|173–195|spriteChunkSheet/item|真实懒取缓存、metadata clone|
|197–200|NetFields/Chunks|注册意图与 state.chunks，未冒充真实Net同步|
|202–205|Debris()|createSourceDebris()，默认零/白/透明/1200ms|
|207–227|InitNetFields()|18 Net字段注册、player delayed interpolationWait:false intent|
|230–233|Debris(int,origin,player)|resource count1|
|236–241|Debris(resource,count,origin,player,mult)|resource映射+实际速度抽样|
|244–251|Debris(cosmetic,count,origin,player,ground,color)|cosmetic；源不使用ground|
|254–257|Debris(string,origin,player)|itemId count1|
|260–265|Debris(string,count,origin,player,mult)|itemId+chunks|
|267–292|InitializeItem(string)|CHUNKS→OBJECT；已有实例早退；O fish/Mussel排除/Arch；非O真实create|
|294–342|InitializeResource(int)|铜铁金铱木石煤双ID映射、其余O前缀|
|345–352|Debris(Item,origin)|clone/reset，真实local StandingPixel目标|
|355–362|Debris(Item,origin,target)|clone/reset、显式目标|
|365–376|Debris(number,origin,color,scale,hover)|1chunk/globalNext(-1,2)/立即hover|
|379–388|Debris(message,count,origin,color,scale,rotation)|letters、仅chunk0旋转缩放，源count0同样非法|
|391–404|Debris(sheet,count,origin)|sprite随机56×88区域|
|407–420|Debris(sheet,rect,count,origin)|rect width/height减4范围|
|423–440|Debris(sheet,rect,count,origin,player,ground,squareSize)|实际localPosition/.6速度、2×2格、±旋转、速度×1.2、scale4，源忽略player/ground|
|443–457|Debris(sheet,rect,count,origin,player,ground)|显式player/ground、rect抽样|
|459–470|isEssentialItem()|O73或不可丢弃实例，真实canBeTrashed|
|472–493|collect(farmer,chunk)|artifact/实例保留恢复/ID+quality/金币碎片特殊，纯原子计划|
|495–509|getColorForDebris(type)|全部8特殊色和白色默认|
|512–567|InitializeChunks(...)|反射playerPosition、三方向速度范围、finalY移动目标、原点-32、真实recent RNG|
|569–577|approximatePosition()|求均值；空chunk得到NaN（update先处理空列表）|
|579–592|playerInRange(...)|essential无限范围；方形磁力半径而非欧式圆|
|594–616|findBestPlayer(location)|temporary真实local；距离平方和排除dropping-player优先级|
|618–625|shouldControlThis(location)|master或temporary，禁止未知authority|
|627–887|updateChunks(time,location)|下面完整生命周期分支|
|889–908|updateHoverPosition(chunk)|相对X/跟随StandingY/scale1..2/alpha-.033；非Farmer非黄绿正弦RGB字节截断|
|910–947|getNameOfDebrisTypeFromIntId(id)|0..15配对/28..31两配对真实loadString；其余???|

## updateChunks 完整分支

空chunks立即done；Milliseconds分量计时，fish2500/数字或sprite1800/其余600；letters/sprite/numbers过期，非coin cosmetic过期，物品/资源/coin开始吸附并重置计时。无farmer且非temporary早退。essential可不等bounce选player；普通掉落总毫秒1200返还保护、离开磁力/不同location释放target、authority重新择近；不伪造远端拾取。

逐chunk逆序：外推intent、600后visual alpha、地图边界清除；GoldCoin总毫秒700闪光；按类型检查真实容量、O102有菜单禁止。authority写目标，只有local player才加速度±.8上限8、移动、64方形拾取。成功只移该chunk，O73静音，其余sound interval限流；所有物品metadata保真。

非吸附：数字hover、帧移动、移动finalY目标；普通gravity.4/sprite.25；普通最多2次弹跳、鱼65次，IslandNorth无Back深落48；shiny4、鱼随机横移/.6或.9反弹、普通2/3反弹/旋转/横速减半；真实sink计划；Buildings非Passable或无Back反射；跨restingLine记标、超bounce停止；旋转继续、真实sink结果才移。没有可移动target且authority清player；空列表才done。

## 一次必要证明 / 未接入

唯一综合 Node 证明 PASS：满包失败完整实例恢复且无入账intent；真实local磁吸→一次全metadata拾取→同返回状态删chunk；再次空状态更新不发物；原输入不变；sprite真实texture缓存只加载一次。`node --check` PASS。

**状态：可执行 source adapter，尚未正式世界宿主接线。** 未实现原 NetPosition 外推网络、Farmer真实库更新、artifact发现、原世界/地图/纹理目录、原音效/temporarySprites渲染。数值用JS Number，C#float逐算舍入未做位级模拟；实例metadata clone复用现Item校验，宿主需保证源类型数据可表示。不能将intent生成统计成真实多人/场景已上线。宿主若外显实体必须为每个Debris持久化独立ID/revision并在同事务消费拾取，不能把纯collect API当幂等服务。
