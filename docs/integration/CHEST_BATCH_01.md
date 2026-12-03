# Chest.cs：完整纯箱子状态与宿主事务计划

完整读取本地 `../StardewValleyDecompiled/Stardew Valley/StardewValley.Objects/Chest.cs`：**1390行、45983字节、38个显式构造器/方法，另1个局部递归方法、5个行为属性和6项SpecialChestTypes枚举**。

SHA-256：`662c24b4a594a4856de4bc0b2e4b197cc0a3cc27ac626ffd27caaf2ef1f1093c`。

交付 `game/ported/objects/chest.mjs`。复用已存在Item克隆/metadata安全堆叠、ManagedInventory空槽整理与ParsedItemData渲染查询，不另造堆叠算法或第二钱包。没有现成完整Chest模块；Object、网络Mutex、世界/菜单/队伍回调以明确provider或有类型intent适配，未用空函数假装实现。源码为用户本地反编译参考，不能据公开可见性宣称开源授权；没有复制原箱子/礼盒/光标图集、原物品目录、剧情或NPC素材。

## 构造与全部显式方法

| 源行 | 成员 | 可执行对应 |
| --- | --- | --- |
| 192 | initNetFields | CHEST_NET_FIELDS描述20字段；open事件→performOpenChest、kick字段回调→onChestKickStartChanged；实际网络订阅由宿主。 |
| 224 | Chest() | createChest constructorKind=default，Name Chest/type interactive；未伪造物品目录。 |
| 230 | Chest(bool,Vector2,string) | constructorKind=playerAtTile；实际Object base provider、Crafting、玩家startingLid=ParentSheetIndex+1/可摆放，非玩家lidCount3，最后SetSpecialChestType。 |
| 249 | Chest(bool,string) | constructorKind=player；零tile，但**源此重载不调用SetSpecialChestType**，保留差异。 |
| 267 | Chest(string,Vector2,int,int) | constructorKind=sprite；显式lid/start/count，玩家bigCraftable/可放，保留base名称/类型。 |
| 277 | Chest(List<Item>,Vector2,bool,int,bool) | constructorKind=contents；interactive、礼盒标志/样式/新手礼物；非gift lidCount3，克隆实际items。 |
| 295 | resetLidFrame | resetChestLidFrame，current=starting。 |
| 300 | fixLidFrame | fixChestLidFrame；初0归start，mini shipping早返；外人锁强制打开、未锁玩家箱闭盖；非玩家仅特定闭盖+外人锁时开。 |
| 327 | getLastLidFrame | getChestLastLidFrame=start+count-1。 |
| 334 | HandleChestHit | handleChestHit；master守卫、真实RequestLock续体、空箱移除/掉物/SignalDelete；有物首击kick，连击递归移动/SignalMove；最后ReleaseLock。 |
| 377 | performToolAction | performChestToolAction；远程使用者拒绝、玩家重工具/近战排除、Object base分支/实际工具位置/HitTimer/网络同步；非玩家空开箱镐击碎片并返回destroyed=true。 |
| 470 | TryMoveToSafePosition | tryMoveChestToSafePosition；完整下述深度3递归及实际摆放/通行provider。 |
| 538 | placementAction | placeChest；清local kick，再调用真实basePlacementAction，不伪造成功。 |
| 546 | SetSpecialChestType | setChestSpecialType：BigChest/BigStoneChest→Big；248→MiniShipping；256→Junimo；275→AutoLoader；未匹配不重置已有type。 |
| 566 | destroyAndDropContents | destroyChestAndDropContents；仅Location存在，掉local Items+mini全部分账Items；逐实际实例与随机方向，不复制global库存。 |
| 599 | performObjectDropInAction | performChestObjectDropIn；不同ID且双方swappable_chest、Location存在；probe不换箱，锁住普通提交拒绝；仅netItems转移，旧箱掉落；否则真实base回调。 |
| 622 | dumpContents | dumpChestContents；同步/主机/持锁守卫、starter归属、434/mail、drop/Volcano/菜单收物/Caldera、经验与礼盒动画/移除全分支。 |
| 731 | GetMutex | getChestMutex descriptor：explicit global ID优先，再JunimoChests，否则实例local mutex。 |
| 745 | checkForAction | checkChestForAction；activity probe恒true；礼盒halt/dump，玩家真实rightClick+lock→开盖/mini菜单；非玩家event/open/逐件领取，空礼盒/非玩家移除与碎片。 |
| 833 | OpenMiniShippingMenu | openMiniShippingMenu，shwip→ShowMenu。 |
| 839 | performOpenChest | performOpenChest，frameCounter5。 |
| 844 | grabItemFromChest | grabChestItemFromChest，真实farmer接收能力→按精确slot实例移除→clearNulls→ShowMenu，不再额外给一份物品。 |
| 854 | addItem | addChestItem；resetState、clearNulls，依既有Item metadata堆叠，再按实际capacity追加或返回余物。 |
| 878 | GetActualCapacity | getChestActualCapacity：mini/junimo9、enricher1、big70、其他36。 |
| 896 | CheckAutoLoad | checkChestAutoLoad，实际Location下方对象若存在调用AttemptAutoLoad计划。 |
| 906 | ShowMenu | showChestMenu；五类型highlight/整理开关/AutoLoader退出回调、fridge source、旧玩家背包声音/highlight保留。 |
| 941 | grabItemFromInventory | grabChestItemFromInventory；零stack源回调需授权、addItem、实际farmer remove/return库存计划，刷新菜单/held和旧snapID。 |
| 967 | GetItemsForPlayer() | getChestItemsForPlayer默认context当前玩家ID。 |
| 972 | GetItemsForPlayer(long) | 同函数显式第三参ID；explicit global/Junimo/team分账/普通local唯一权威。 |
| 996 | isEmpty | isChestEmpty；mini分账检查所有wallet，不只当前玩家；其他查实际selected inventory。 |
| 1012 | clearNulls | clearChestNulls，复用ManagedInventory RemoveEmptySlots，只整理所选权威。 |
| 1017 | updateWhenCurrentLocation | updateChestCurrentLocation；同步open事件、kick、lid、local mutex、shake/HitTimer、mini附近动画、玩家开盖菜单/释锁、非玩家开盖dump。 |
| 1153 | UpdateFarmerNearby | updateChestFarmerNearby；真实farmer tile的切比雪夫距离<=1；状态变化5帧、animate=false立即lid、gameMode6静音。 |
| 1199 | actionOnPlayerEntry | chestActionOnPlayerEntry；base意图→fixLid→mini附近立即状态→清kick→空非玩家箱展示末lid。 |
| 1215 | SetBigCraftableSpriteIndex | setChestBigCraftableSpriteIndex；显式start或index+1、默认lidCount3。 |
| 1229 | draw(SpriteBatch,int,int,float) | chestWorldDrawPlan；kick插值/跳起/影子，普通可染箱/其他玩家箱/gift/宝箱全部绘制层计划。 |
| 1334 | draw(SpriteBatch,int,int,float,bool) | chestCompactDrawPlan；仅playerChest；local像素或world tile坐标、黑色单base/彩色四层及不同depth。 |
| 1382 | ForEachItem | forEachChestItem；真实baseForEachItem成功才真实forEachItemList(Items)，不擅把global/钱包全部当local遍历。 |

局部方法 `TryMoveRecursively`（TryMoveToSafePosition内部）完整实现，不另登记源文件。NetFields中的openChestEvent、kickStartTile匿名回调不是遗漏：分别映射显式event快照和onChestKickStartChanged(gameMode!=6且两轴非-1000)；相同kick值不重复产生变更事件。

## 五个行为属性与字段

| 源行 | 属性 | 适配 |
| --- | --- | --- |
| 116 | HitTimerInstance private getter | getChestHitTimer；缓存，默认0/-1，farmhand有Location时真实saved timer查询/消费，按TotalGameMilliseconds补扣SavedTime并设-1。 |
| 153 | SpecialChestType get/set | state.specialChestType / setChestType。 |
| 167 | GlobalInventoryId get/set | state.globalInventoryId / setChestGlobalInventoryId。 |
| 181 | Tint get/set | state.tint / setChestTint。 |
| 189 | Items get | getChestLocalItems，仅本箱netItems，不偷换所选global库存。 |

20个同步字段在CHEST_NET_FIELDS逐一列出；currentLidFrame、mailToAddOnItemDump、shippingBinFrameCounter、farmerNearby、localKickStartTile/kickProgress、hitTimerInstance也保留。base Object字段通过真实baseState/createObjectBase提供。default/contents只构造所需空Object字段，不假造原物品价格、纹理或可售状态。

## 立即可用存储契约：不复制owner库存

```js
const chest=createChest({
  constructorKind:'playerAtTile',playerChest:true,
  itemId:actualChestItemId,tileLocation:actualTile,
  instanceId:actualWorldInstanceId,locationId:actualLocationId
},{createObjectBase:actualObjectBaseFactory});
const result=addChestItem(chest,actualDetachedHeldItem,{
  playerId:actualPlayerId,team:actualSameTransactionTeam
});
// 同一个实际farm/team事务应用result.state / result.team / remainingItem；
// 原held来源同时扣除，不能只保存箱子部分而再保留held副本。
```

`getChestItemsForPlayer(state,context,playerId?)`返回 `{state,team?,items,inventoryRef,intents}`；items是只读投影，**不是再存一份的账本**。inventoryRef可为local(instanceId)、separateWallet(playerId)、global(id)。`addChestItem`返回相同权威快照并增加remainingItem；返回null表示全存。metadata不同的相同ID不误并，使用项目已有更严格canStack规则，而非悄悄丢品质/风味/modData。

team真实形状：`{useSeparateWallets:boolean,globalInventories:[{id,items}]}`。普通箱items只在Chest自身；mini分账保存在Chest.separateWalletItems `[{playerId,items}]`；explicit global或Junimo只使用team.globalInventories，不镜像进箱子items。不存在的global按源GetOrCreate建立空条目，完整返回team给宿主；缺team/分账规则/玩家ID明确拒绝。Junimo名称源为JunimoChests。globalInventoryId只判null，空字符串也是源有效键，不擅改为无键。

destroyAndDropContents源用local **Items** 而非GetItemsForPlayer，且mini额外全部wallet；global不会被该方法复制掉落。swap源只转移netItems，不转染色/分账/global ID等其他字段，替换结果在replacement字段，旧state.items清空用于目标守恒；宿主须retire旧世界实例再采用replacement，不能同时保存两个活箱。共享/特殊类型实际可换与否仍由真实context tag provider决定。

## 锁、主机、世界与hit完整流程

GetMutex只是descriptor；操作读取context.getMutexState(descriptor)或绑定context.mutex实际 `{isLocked,isLockHeld}`。缺能力明确拒绝。RequestLock不被模拟成成功：先输出requestChestLock与continuation；宿主获真实锁后，以返回state和原action参数、`lockGranted:true`及实际isLockHeld=true重新执行handle/check，才走续体。此标记不能来自不可信客户端自报。释锁、SignalMove/Delete、world remove/move等均为同锁宿主计划，不同步写另一份世界。

HitTimer除普通shake使用ms分量外，专用ChestHitTimer.Update读取**ElapsedGameTime.TotalMilliseconds**。完整核对该实际依赖源码默认值/Update，未声称ChestHitSynchronizer整文件已适配。farmhand saved timer查表取出计划与hash位置查询交真实网络宿主；未知source timer不凭空当“刚击中”。

performToolAction需真实lastFarmerId、heavyHitter、isCurrentTool、tool/standing像素位置与facingDirection；近战不触发玩家箱重击。Object base处理是实际basePerformToolAction provider，缺失不能假回true。位置为0时先按实际世界实例查找，找不到才用tool位置/64截断；匹配世界实例后才能Sync hit。master HandleChestHit再获得mutex，空箱经真实canRemoveWorldChest决定掉回箱物品，fragility2不掉；即便remove false源仍SignalDelete，保留。

推箱：每层四方向先真实rng shuffle，然后优先指定方向、反向次之；先试放置/CanItemBePlacedHere，两次shuffle后再经真实point-passable递归，depth<3即最多四步候选。匹配空位但原object key不存在或新位置实际已有对象时，源会return true但不移动，本模块保留moved布尔的这项源语义，不将它冒充保证位置改变。世界对象搬迁始终由一个moveWorldChest事务计划应用。

placementAction、performObjectDropInAction的未命中特例分支、ForEachItem基类部分必须实际provider；未实现Object世界行为不作空成功。basePlacementAction返回 `{state,value,intents}`；baseObjectDropInAction返回 `{state,accepted,intents}`；baseForEachItem/forEachItemList返回新状态/列表及continue，不模拟委托可变ref语义。

## 开盖、菜单、dump所有依赖分支

玩家箱只有真实didPlayerJustRightClick才请求锁；获锁设frameCounter5、开箱/冰箱声音、halt/freezePause1000。每5次更新推进lid一格，末lid再5次才ShowMenu。未持锁不会伪开菜单。MiniShipping按实际附近farmer自动开闭，每次变化设置5帧counter，退出实际菜单后释放锁。非玩家箱每10帧推进lid，到末lid再加5帧后dump；同步箱需真实openChestEvents快照，不伪造网络事件。

ShowMenu输出source ItemGrabMenu语义：mini仅shippable/无整理，Junimo/all、AutoLoader/all且onExit checkBelow、Enricher/fertilizers、普通all；默认可右键/键退出，fridge不传sourceItem，旧玩家inventory moveItemSound/highlight保留。ItemGrabMenu实际renderer/actor库存转移仍由宿主，不因已有InventoryMenu就假称完整ItemGrabMenu已接。

grabItemFromChest只观察真实couldFarmerInventoryAccept并移除精确slot实例、刷新菜单；**不额外发给玩家第二份**，原菜单调用方的接收必须同事务。grabItemFromInventory需实际removeFarmerInventoryItem或addFarmerInventoryItem纯计划（返回intents与remainingItem），actor来源/引用/余物由真实provider处理，拒绝擅猜owner slot。源count0→1回调仅在实际authorizeZeroStackCallback授权时保留，普通用户不能凭零数量铸1。

dump：

- 无Location直接返回；synchronized外人/非master且未持锁拒绝。items非空且持锁或非player箱才处理，但源即使该块未执行也继续gainExperience/gift animation，这个差异保留。
- starter gift +实际FarmHouse需houseOwnedByCurrentPlayer，否则仅SomeoneElse对话；允许者加Meadowlands任务132或普通6及ping。没有对应原地图，locationType必须由真实宿主分类，未凭空创造FarmHouse。
- 每件设置FromStarterGiftBox临时数据。434按实际mailReceived是否新增CF_Spouse/CF_Mines决定eat，源传的是**Items[0] as Object而非当前434**，保留实际对象cast与临时数据，未悄悄改食物/掉落。
- dropContents逐件掉实际物品；VolcanoDungeon的sprite223/227分别请求限量VolcanoNormalChest/VolcanoRareChest nut，不能无全局限量账本就直接发资源。
- 普通收物先onDetached；已有ItemGrab追加，否则需真实planReceiveDumpItem(item)返回 `{activeMenuIsItemGrab,intents}`，保留首件收物可能创建菜单、后续切追加与最后cleanup的状态变化。未提供实际actor/菜单计划明确拒绝。mailToAddOnItemDump与实际Caldera mail按源输出。
- 清local Items、clearNulls、mine chestConsumed，已有/新建ItemGrab最后追加DropRemainingItems cleanup；gainExperience(skill5,25+实际CurrentMineLevel)与礼盒11帧/holdLastFrame动画，只有真实worldChestMatches才移除对象，否则本地临时动画。

这些邮件/任务/经验/nut/矿洞/菜单均为计划，不凭缺原世界数据发假资源；宿主若接用须与物品移除在同一权威事务消费。

## 两套draw、资产与可见性

chestWorldDrawPlan返回 `{state,team?,draws,intents}`，用actual x/y与viewport。kick按localKickStartTile/kickProgress插值，加影子与sin跳起；depth在hop之前计算。可染四种玩家箱保留黑色base/lid两层或彩色body/bottom/white lid/colored lid四层、木箱/大木箱不同index偏移与alpha²；其他玩家箱为tint两层。gift只有所选inventory.Count>0才画盒，影子仍有；非player宝箱/override bigsprite按sourceIndex query出base/lid及501/502/503 Y偏移。

chestCompactDrawPlan是另一重载：非player不画；local按像素x,y和.89/.9/.91 depth，world按tile；黑色只一层base，彩色四层顺序与world不同，均保留。不要把两个draw重载当一个简图。

玩家箱可直接消费既有ParsedItemData.getRenderInfo或真实getItemRenderInfo；无实际texture必须renderable=false，不把矩形当资产。原Shadow/Giftbox/Object/BigCraftable sprite sheet仅保留textureDependency/sourceRectQuery，标requiresProjectTextureAdapter/AtlasFrameProvider；禁止据计划复制原目录。shatter八粒sprite及radial碎片保留真实rng顺序（包括两支相同rect仍消耗的随机数），root可映射自有Cosmetic/Phaser视觉，但不能声称原图已存在。

## 唯一必要守恒证明与真实状态

`node /tmp/couplefit-chest-proof.mjs` **PASS**：17件含金品质/不同modData/普通品质不误堆；team global共享不镜像；mini分账5件全部销毁掉落；RequestLock→实际授锁后25帧开盖菜单；递归推箱保17；销毁精确掉17；starter gift真实收物菜单转态/cleanup顺序与tempData，缺mutex拒绝。仅synthetic物品/位置，无私人健康数据。`node --check game/ported/objects/chest.mjs`通过，未扩矩阵。

本批38显式成员、5属性与局部递归都已有纯实现/provider适配，**不等于Chest整个正式世界/网络玩法已接**。真实Object基类、Team/global持久事务、mutex续体、actor库存来源/接收、菜单renderer、world碰撞/移除/移动、图集/声音/邮件任务与限量奖励需主端挂接；缺项明确拒绝或发要求实际宿主的intent。未改台账/main/共享模块，未提交，健康系统不碰。
