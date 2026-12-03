# 特别订单：交付、捐赠、送礼目标

完整读取本地 `../StardewValleyDecompiled/Stardew Valley/StardewValley.SpecialOrders.Objectives/` 下三文件：**396行、21个显式方法、11个自有字段，另Gift LikeLevels枚举6项**。三类没有显式构造器，使用基类构造和字段初值。

| 文件 | 行数/方法数 | SHA-256 |
| --- | --- | --- |
| DeliverObjective.cs | 123/6 | `2837af868d59b1f76d144420f85c7f1c117c463b055aaac3085e168b4fce834e` |
| DonateObjective.cs | 160/10 | `a97f533a6a5f4e77806c8f282419722cc76b1fee13ef1527ab45c9c07eef9031` |
| GiftObjective.cs | 113/5 | `9d8a9896ae9b267370e217c2157f2ab39f7715ccf9a2c318c465d5aff0a3cb82` |

交付 `game/ported/quests/order-transfer-objectives.mjs`，正式import共用 `order-objectives.mjs` 的创建/计数/注册/完成机制，复用现有Item实例、splitItemStack、ItemContextTagManager和QuestContainerMenu。没有另造计数基类、钱包或库存。源码作为用户本地反编译参考，不据其可见性声称具备开源许可证；无原版NPC、好感表、地图、文本或美术随模块提供。

## 全方法映射

| 文件:源行 | 成员 | 实现与实际分支 |
| --- | --- | --- |
| Deliver:19 | Load | loadTransferOrderObjective；AcceptedContextTags追加parse后的整条query；TargetName缺省实际requester；Message缺省空串。这里不trim源未trim的输入。 |
| Deliver:43 | InitializeNetFields | ORDER_TRANSFER_NET_FIELDS.deliver三字段，加共用基类字段；未声称Netcode网络已接。 |
| Deliver:49 | ShouldShowProgress | transferObjectiveShouldShowProgress：deliver恒false。 |
| Deliver:54 | _Register | registerTransferOrderObjective，订阅itemDelivered后调用基类注册完成检查计划。 |
| Deliver:61 | _Unregister | unregisterTransferOrderObjective，产生精确orderId/objectiveId取消订阅，清空基类注册状态。 |
| Deliver:68 | OnItemDelivered | onOrderItemDelivered；已完成/非指定NPC/tag不符/单stack不够全部剩余→0；probe只返回可交数；普通交付按源顺序扣物/入捐赠/增计数/对白。 |
| Donate:30 | GetDropboxLocationName | getDonateDropboxLocationName；Trailer仅在真实MasterPlayer hasOrWillReceiveMail(pamHouseUpgrade)时变Trailer_Big。 |
| Donate:39 | Load | loadTransferOrderObjective；tags/box/location先trim再parse；indicator两浮点坐标、MinimumCapacity真实int解析；不填假位置。 |
| Donate:64 | GetAcceptCount | getDonateObjectiveAcceptCount；有效物品返回min(max-current,stackCount)，否则0。 |
| Donate:73 | OnCompletion | onDonateObjectiveCompletion；基类为空，产生真实location存在时隐藏dropbox indicator意图。 |
| Donate:86 | CanComplete | canDonateObjectiveComplete返回confirmed，不以数量自动替代。 |
| Donate:91 | Confirm | confirmDonateObjective；confirmed=count>=max；只有值变更才走OnConfirmed。 |
| Donate:103 | CanUncomplete | canDonateObjectiveUncomplete恒true。 |
| Donate:108 | InitializeNetFields | 六自有字段与confirmed变更回调映射，不伪网络字段订阅。 |
| Donate:118 | OnConfirmed | onDonateObjectiveConfirmed；非忽略callback时走共用CheckCompletion，保留可反完成。 |
| Donate:126 | IsValidItem | isDonateObjectiveValidItem；null拒绝、空tag列表拒绝、AND/OR/NOT查询与ColoredObject父原料color特殊早返回，见下。 |
| Gift:26 | Load | loadTransferOrderObjective；tag追加parse，MinimumLikeLevel按源Enum.Parse解析原值（不order.Parse）。 |
| Gift:38 | InitializeNetFields | tags/minimumLikeLevel字段。 |
| Gift:44 | _Register | 订阅giftGiven，顺序在基类CheckCompletion之前。 |
| Gift:51 | _Unregister | 取消giftGiven订阅。 |
| Gift:58 | OnGiftGiven | onOrderGiftGiven；tag匹配后若需最低喜好读取真实NPC taste映射，合格只IncrementCount(1)，不再消耗已经送出的礼物。 |

字段：Deliver acceptableContextTagSets/targetName/message；Donate dropBox/dropBoxGameLocation/dropBoxTileLocation/acceptableContextTagSets/minimumCapacity(-1)/confirmed(false)；Gift acceptableContextTagSets/minimumLikeLevel(None=0)。工厂 `createTransferOrderObjective(kind,fields)` 与三个create*Objective别名复用基类customKind创建。currentCount/maxCount/description/failOnCompletion/_complete/_registered/orderId全部沿用共用基类，未另维护一套。

## 交付与送礼的事务API

`onOrderItemDelivered(state,{npc,item,probe=false},order,providers)` 返回 `{state,order,remainingItem,donatedItem,amount,intents}`。order必须含真实donatedItems数组。NPC仅名称匹配（本类源不额外要求IsVillager）；item必须来自实际交付单stack。一次必须足够**全部剩余数量**，不跨槽拼凑或部分完成；probe不变更捐赠、物品或计数。实际交付 split 保留品质、颜色、preservedParent、modData等元数据，源顺序为 donatedItems.Add → item.Stack减 → IncrementCount及完成回调 → 可选push/drawDialogue。宿主必须同一库存/订单事务消费结果，不能只应用完成状态。

当未注册且max/current产生非正可交数时，源可能创建非法零stack；本项目有效Item约束明确拒绝 `ORDER_TRANSFER_POSITIVE_DELIVERY_REQUIRED`，不写非法物品。正常已注册正目标由IsComplete分支返回0。此是目标持久化边界，非伪造源产物。

`onOrderGiftGiven(state,{npc,item},providers)` 返回 `{state,intents,matched}`。最低喜好None时不要求taste查询；需要时 `getGiftTaste(actualNpc,actualItem)` 提供真实整数：6→Hated1、4→Disliked2、8→Neutral3、2→Liked4、0→Loved5，其他→None0。最低level的源Enum.Parse保留大小写敏感名称、int32数字与逗号组合名称语义。无NPC好感表时不编造喜好；它是实际送礼事件的观察者，**绝不再次扣礼物**。

## 标签、品质与特殊颜色行为

标签复用共用doAnyTagsMatch：一个列表项内逗号为AND、斜线为OR、叹号为NOT，列表项之间OR。真实getContextTags(item)提供Set或字符串数组，数组按共用CaseInsensitiveTagSet适配；不假造品质标签。

- Deliver/Gift：列表为空时初值valid=true，接受任意物品。
- Donate：列表为空直接false；其余普通组遵从AND。
- Donate ColoredObject且preservedParent非null时，某组原字符串StartsWith("color")会改查getBaseContextTags(parent)。**若该组匹配立即return true，跳过该列表项后续其他组**；不将源“看起来奇怪”的早返回改成普通AND。反之立即使当前列表项失败。ColoredObject由实际runtimeType/className或显式isColoredObject判断，不仅凭任意color字段猜测。
- 三文件无额外数值MinimumQuality字段；品质门槛来自实际quality_* context tags。物品元数据仍由现有Item/stack处理。

## 捐赠容器、确认、撤回与容量

桥接源依赖额外核对：`SpecialOrder.cs:224 ConfirmCompleteDonations`、`:235 UpdateDonationCounts`、`:292 GetAcceptCount`、`:844 GetMinimumDropBoxCapacity`，以及 `GameLocation.cs:9492 DropBox`的真实锁/补null槽/QuestContainer回调段。仅适配下列已读片段，不将整个SpecialOrder/GameLocation登记为完成。

- `createOrderDonationContainer({objectives,donatedItems,playerSlots,dropBoxId,minimumCapacity?,rows=3})` 返回 `{objectives,container}`；container.containerSlots就是原order.donatedItems唯一快照，不额外复制成第二钱包。空位按源补null到至少该实际dropBox容量（基础9、匹配minimumCapacity正值取max）。跨订单全局容量由宿主先求真实max后传minimumCapacity。宿主必须实际验证UsesDropBox/订单进行中及获得真实donateMutex/对应farm锁，纯模块不假装已有网络互斥锁。
- `applyOrderDonationContainerAction(bundle,{type:'place'|'grab',slot,amount},p)` 直接复用QuestContainer实际分槽转移。capacity callback按所有Donate目标顺序分摊可接受数量，与源GetAcceptCount一致；不擅自按dropBox再过滤回调。
- 容器onItemChanged计划产生后才调用 `updateOrderDonationCounts`；每个目标从同一containerSlots重新计算所有合法物品数量，走基类SetCount/字段变更/完成检查，不用“本次moved”维护另一份可能漂移的计数。数量新满的目标比旧满更多才发newArtifact。
- `confirmOrderDonationContainer`复用cleanupQuestContainerBeforeExit；onConfirm时按目标顺序 `Confirm()`，完成回调后才baseCleanupBeforeExit。未readyToClose不确认/不关闭，已closed不重复确认。
- 未确认即便数量满也不完成；confirmed=true后撤回令数量不足会通过CanUncomplete反完成，**不会自动把confirmed改false**。源只有Confirm时更新confirmed，所以撤回后关闭再确认才归false；此分支保留。重新打开容器必须从真实persisted目标与donatedItems重建。

Donate OnCompletion返回 `setDropboxIndicatorIfLocationExists {locationName,show:false}`：真实场景存在性和画面变更交宿主，不造Trailer场景。Trailer分支没有真实mail provider时明确拒绝。source failOnCompletion仍由共用order completion计划消费，本模块不跳过订单全局状态检查。

## 失败返还片段与回调顺序

`failOrderTransferDonations(order,{returnedDonations,isMasterGame,onFailObjective?})` 精确适配已读 `SpecialOrder.OnFail:187..212` 的捐赠返还段：逐objective.OnFail（实际回调或显式intent）→逐donatedItems先置null再将非null原实例加入returnedDonations并置newLostAndFoundItems→master才HostHandleQuestEnd→状态Failed→RemoveSpecialRule。源 `SpecialOrderStatus.cs` 确认Failed=2，输出questState2并提供setOrderStatus语义意图。null槽保留，不压缩，不重roll品质/风味，不直接返入玩家背包，避免与团队失物招领重复领取。

必须提供真实returnedDonations数组和isMasterGame boolean；返回 `{order,returnedDonations,intents}` 不写存储。若objective.OnFail有实际副作用，宿主必须消费回调意图/注入纯回调并与全部快照同事务应用。未实现订单全局HostHandleQuestEnd/特殊规则引擎，仅提供明确宿主意图，不能据此将完整SpecialOrder生命周期标完成。

## 唯一必要守恒证明

`node /tmp/couplefit-order-transfer-proof.mjs` **PASS**：单stack不足拒交/整额交付/probe；金品质、颜色、parent、modData不变；捐赠5只收所需3、确认才完成、撤回1后反完成且玩家3/容器2；真实Gift taste阈值；失败剩余2返失物招领且玩家3合计原5。`node --check game/ported/quests/order-transfer-objectives.mjs`通过。没有扩展测试矩阵。

本批仅纯执行与现QuestContainer协调，不改台账、主UI、NPC、订单持久宿主，不提交。实际双人订单创建/事件总线、donate锁、DropBox场景/indicator、NPC送礼消费、失败/失物招领存储均待主端明确接入，健康数据不碰。
