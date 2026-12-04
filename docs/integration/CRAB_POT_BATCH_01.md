# CrabPot.cs：水域放置、投饵、按日捕获与收取

完整读取本地 `StardewValley.Objects/CrabPot.cs` **525行、16106字节**，SHA-256 `49106735784b91108342e41f981d06c3a4ef630a8ec568020efccd5e626d0123`。**18构造器/方法、10字段、1常量**全部核查。本地反编译参考不称开源授权；未复制原Fish目录、图集/鱼名/概率表。

新增 `game/ported/objects/crab-pot.mjs`，不改main/store/台账。先调查现fishing-store、pond-production、fish-facility-host与现Item/Parsed：鱼塘有自己的FISH目录和生产账本，但不能替代此源有序trap slash表、原GameLocation岸边几何与DaySaveRandom，故不冒充复用概率规则。复用Item的clone/getOne/qualifiedId/runtime判别、现注册构造和渲染provider；不另建玩家/素材/金币账本。

## 稳定接线契约

- `createSourceCrabPot({baseState?},p)`：给真实baseObject快照，或 `p.createObject('710',1)`；保源regular Object `(O)`身份、CanBeGrabbed=false、type='interactive'、初始tileIndex=parentSheetIndex。`createObject`必须真构造，不凭空授予玩家。源自身无BC类型覆盖。
- `validCrabPotLocation(location,x,y,p)`需要真实 `isWaterTile(location,x,y)`、`hasObjectAt`、`getTileProperty(location,x,y,'Passable','Buildings')`。Caldera/VolcanoDungeon/MineShaft直接拒（真实runtimeType或isRestrictedLocation provider）；当前格是水、水平两邻或垂直两邻为水、无Object、无Buildings.Passable属性才通过。
- `placeCrabPot(state,overlayCounts,{location,x:pixelX,y:pixelY,who:{id}},p)`返回 `{state,value,overlayCounts,intents}`。先按源记录owner（包括位置不合法的失败路径），再整数/64，合法才位置、addLocationObject/水声/offset/overlay。返回意图不是已放进真实地图；宿主同事务验证权威水域、空位和工具库存扣除。
- `crabPotOverlayTiles/changeCrabPotOverlay/crabPotPlayerEntry/removeCrabPot`消费真实当前场景overlay引用计数（plain key'x,y'→int）。需要 `isCurrentLocation/getTileIndexAt`，未当前场景不改计数；add/remove只对实际重叠岸边格。位置偏移由 `updateCrabPotOffset/checkCrabPotOffsetLocation` 用相同真实水/Passable接口计算。
- `dropBaitInCrabPot(state,input,{probe,who,returnFalseIfItemConsumed},p)`需要真实location与 `getFarmerById(owner)→null|{professions:[]}`。Object.category=-21、无既有bait、owner非Luremaster11才成功；非probe设置owner、getOne饵视觉/实际持有槽、盖子动画/Ship。**源方法不扣caller库存，且忽略returnFalseIfItemConsumed**；主端成功非probe同事务扣1，不能再按flag推断false。probe不写。
- `crabPotDayUpdate(state,p)`返回新state。需要实际owner职业（owner0还需localPlayer.professions）、真实有序 `getFishData()→Map<unqualifiedID,slashRecord>`（建议Map确保与源Dictionary枚举顺序一致）、`getFishAreaForTile(location,tile)→null|{CrabPotJunkChance}`、`getCrabPotFishForTile→string[]`、真实注册 `createObject(id,count,{isRecipe:false,price:-1,quality})/createItem(qualifiedID)`。
- 日更RNG `createDaySaveRandom(...seeds)→{nextDouble(),nextInt(minInclusive,maxExclusive)}` 必须来自实际source-seed adapter。日更三参数为float32(tile.x*1000)、float32(tile.y*255)、float32(offset.x*1000+offset.y)；本模块不重写PRNG。概率及targetAreas/鱼种由真实传入目录，不能套别的鱼塘概率。普通浮点字段可注入parseSourceDouble处理文化；默认只接受普通有限十进制，不宽松吞脏字符串。
- `checkCrabPotAction(state,{who:{id,isLocalPlayer,facingDirection},justCheckingForActivity},p)`收取状态为tileIndex714。真实 `addItemToInventoryBool(item,who)→{accepted,intents,...actualInventoryPlan}`；false须零部分写入，模型恢复完整held并保ready/bait。需要uniqueIDForThisGame、daysPlayed、getLocalPlayerStat('Book_Crabbing')、getFishData、全局randomInt(min,max)；捕获登记/XP/动画/声音均意图，不发健康分。
- 空笼拾回分支另需 `didPlayerJustClickAtAll({ignoreNonMouseHeldInput:true})`、`getOneCrabPotItem(state)`（完整继承copy）、`addItemToLocalPlayerInventoryBool(item)`。它按源使用当前localPlayer而非who收取；成功发removeLocationObject意图。宿主必须确认真实世界还存在对象后CAS扣除再入包，不能对旧同一pot快照反复回放。
- `newCrabPotItemCopy`只对应源GetOneNew：返回**普通Object(itemId,1)**，不是带bait/held副本的CrabPot新实例。完整基类GetOneCopyFrom由已有Item/Object provider处理，不复制第二份捕获。
- `updateCrabPot`仅源盖子/摇动/750ms移除保护，不自行产物；`crabPotView`返回 `{state,plans,intents}`，source draw会改tileIndex/yBob及可能添涟漪，必须显式消费这些视觉变化。真实水tile可见性/动画/颜色、坐标转换/registry渲染数据依赖provider。

## 全成员图

|源行|源成员|实际执行与关键分支|
|---|---|---|
|15|lidFlapTimerInterval=60|`CRAB_POT_LID_INTERVAL`|
|18–44|10字段：yBob/directionOffset/bait/tileIndexToShow/lidFlapping/lidClosing/lidFlapTimer/shakeTimer/shake/ignoreRemovalTimer|state原lowerCamel字段，shakeTimer覆盖父float；动画不是另一个物品账本|
|47–51|initNetFields()|`initCrabPotNetFields`，base后NetVector2与NetRef<Object>注册意图|
|53–59|CrabPot():base('710',1)|`createSourceCrabPot`真实Object构造与interactive/不可grab；默认字段不发物|
|61–81|getOverlayTiles()|`crabPotOverlayTiles`，offsetY<0当前格、下一行、offsetX左右下一行；全经实际addIf|
|83–90|addOverlayTilesIfNecessary(x,y,list)|`addCrabPotOverlayIfNecessary`，Location=current、Buildings索引>=0、该格下方非水才加入|
|93–108|addOverlayTiles()|`changeCrabPotOverlay(remove:false)`，真实计数缺键0再+1；非当前无动作|
|111–132|removeOverlayTiles()|同函数remove:true，存在键减1，<=0删；非当前无动作|
|134–147|IsValidCrabPotLocationTile(location,x,y)|`validCrabPotLocation`，三个特殊地点/水平或垂直水邻/对象/本格水/Passable全部条件|
|150–155|actionOnPlayerEntry()|`crabPotPlayerEntry`：offset→addOverlay→base意图；不伪造入场世界|
|157–175|placementAction(location,x,y,who)|`placeCrabPot`：owner先写、合法性、tile、地图注册意图、水声+150ms声、offset/overlay|
|177–201|updateOffset()|`updateCrabPotOffset`，左右±32、斜侧下方-42、上岸+32、下岸-42，累加顺序保留|
|203–211|checkLocation(float,float)|`checkCrabPotOffsetLocation`，取整数格，非水或Passable有值视为障碍|
|214–217|GetOneNew()|`newCrabPotItemCopy`普通Object，不含bait/catch复制|
|220–248|performObjectDropInAction(item,probe,who,returnFalse)|`dropBaitInCrabPot`，Location/null类型/owner职业/类别/已有bait/probe/owner/动画，源不扣库存且未使用returnFalse参数|
|251–324|checkForAction(who,checking)|`checkCrabPotAction`，714检查/Book独立dayRNG/重设quantity、local真实接收失败恢复、Fish尺寸/globalRandom/caughtFish、XP5、清状态/盖子/279+facing/声音/750保护；空笼检查/真实click/当前local收普通Object/移地图/满包提示|
|326–330|performRemoveAction()|`removeCrabPot`，overlay先减、base意图后，不独立删除真实世界|
|332–433|DayUpdate()|`crabPotDayUpdate`，Luremaster/Mariner/owner0特殊逻辑、bait或Lure且held空才推进、714/ready、源坐标DaySaveRandom、area junk默认.2、DeluxeBait/774/targetBait、trap有序area筛选、target概率乘数、mariner列表抽选或168..172 junk注册item；不清bait、不调用base.DayUpdate|
|435–481|updateWhenCurrentLocation(time)|`updateCrabPot`，盖子每次仅一帧/60ms复位/713封盖；ready摇timer、2800..3199随机、shake.X、ignoreRemoval用TotalMilliseconds。源这里没有base.update调用，不添新处理|
|483–524|draw(batch,x,y,alpha)|`crabPotView`，无Location空；held→714、初始frame回父sprite；正弦yBob/低点Ripple、objectSheet/岸线深度、可见水波或隐藏水色乘色、ready bob/registry物品；源忽略alpha，此处不擅自乘。缺图provider明确无素材|

## 忠实源差异与尚未formal边界

原捕获数量存在差异：日更774可造quantity2，但收取会按独立Book_Crabbing随机**覆盖**held.Stack为1或2；Mariner fallback CreateItem默认quality0/count1，不沿前面的bait质量/数量。本批保留并明确，不谎称这些分支守恒。主端若要修要独立标注项目适配。

源owner0+localPlayer.professions11设置的是isMariner=true（不是isLuremaster）；源收取非localPlayer仍清held并记caughtFish/XP，由真实多人authority宿主决定何时允许调用。固定鱼表ID/junk168..172只是源代码选择范围，不等于项目已具备原物品记录。当前项目自有trap数据/provider由主端配置，不在本模块偷带。

world对象注册/移除、instance owner/CAS、真实饵扣除、按日唯一日历调用、捕获入包、渔获经验/事件、Net字段、water renderer和原素材均未在本批新建宿主。必须把返回state/实际物品变动/world intents同事务处理。overlay是场景引用计数，重复entry仍会按源累加，宿主需按真实场景生命周期清理，不能每render调用。

## 唯一必要纯生命周期证明

一次Node真实provider夹具PASS：有限水域合法位置(2,2)、岸格overlay+1→饵probe不改/非probe存getOne（caller余3不偷偷扣）→自有有序trap Fish记录+明确dayRNG捕获1→已有held日更不再产→满包false恢复held并保bait→成功收1、清bait/held、750ms保护阻止立即拔笼→1000ms盖子用分量0但ignoreRemoval用总量变-250→缺真实图集VM仍明确asset.renderable=false、有caughtItem计划→remove overlay回0。原输入未改，无真实私人数据。语法检查通过；未扩矩阵/浏览器测试，不声称已formal上地图。
