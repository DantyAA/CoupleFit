# Special Order Objectives 第 01 批

完整读取本地 `Stardew Valley/StardewValley.SpecialOrders.Objectives/` 下本批7源。来源为既有反编译目录，许可边界沿用来源审计，不称为开源授权。本批不复制原任务数据、文本、怪物目录或奖励。

| 文件 | 行数 | SHA-256 | 行为成员 |
|---|---:|---|---:|
|OrderObjective.cs|189|0cf80d29c4b361ac16805d1cb3136234733273479edd9b41ec5a5c1411daf37f|1构造+19方法=20|
|CollectObjective.cs|62|be9b80b0b66bb4f92b9fcf9a017c47601c4b26d47a793ed7d4683097cdb54c4e|5|
|FishObjective.cs|62|858a87359f2ca893f4cf99d17936c2285eac52862d3fe685be2fa56a7b96e816|5|
|ShipObjective.cs|75|324594349835f9878da6b7c6be34d5497fa2a5f932c4c888af555ffba64fa4d3|5|
|SlayObjective.cs|58|642da30f51b8c12de0316f6e9aa0a9b3a69ee526973423005caa0e0dd3b35922|5|
|ReachMineFloorObjective.cs|55|bf4e91cbf6c7dd75bfbe31337923ed18e4929ee8938c4b5583b8feb19f4a2327|5|
|JKScoreObjective.cs|25|94cb226663e26fca21173c6ecd2d771bbb37b3fcc95b179903fc0a34f5d16ae4|3|

合计526行、48行为成员，另 OrderObjective.NetFields 1属性，共49核查成员。产物 `game/ported/quests/order-objectives.mjs`。先核查现有 ItemContextTagManager / Quest 模块：直接复用 `doAnyTagsMatch/CaseInsensitiveTagSet`，不另造标签语言、余额或任务存储。现有 Quest 普通任务类型不提供特殊订单目标的注册/可撤销完成流程，因此补纯目标层，不引入第三事件总线。

## 稳定宿主契约

`createOrderObjective({kind,maxCount,currentCount,description,failOnCompletion,...})` / 别名 createOrderObjectiveState 返回 snapshot。kind：base/collect/fish/ship/slay/reachMineFloor/jkScore。后续叶模块 customKind:true 可以扩展，不假称本批已有其他源行为。

保留 currentCount0/maxCount0/description null/failOnCompletion false，_complete false/_registered false；原 _order 引用用 orderId 纯标识代替，不把整个原游戏世界塞入存档。_registered/_complete 原为非XML运行态，宿主若持久化必须明确重建/验证订阅，不能以 JSON 字段声称Netcode已完成。子类 acceptableContextTagSets[]、Ship.useShipmentValue false、Slay.targetNames[]、Reach.skullCave false，初始化字段由 ORDER_OBJECTIVE_NET_FIELDS 完整列出。

- loadOrderObjective(state,data,p)→{state,intents}，data接受Map/对象；文本必须由 parseOrderText 对应真实 order.Parse。AcceptedContextTags反复Load追加而非清空。Ship UseShipmentValue 用 ToLower+Trim，Reach SkullCave仅ToLower不Trim；false不重置既有true，保留源行为。Slay TargetName经Parse后逗号拆分逐项Trim。
- registerOrderObjective(state,orderId,p)→{state,intents}：先_registered/引用，再 subscribeOrderEvent，再 CheckCompletion(playSound=false)。unregister先置_registered=false，unsubscribe后清orderId。source事件名映射见表。
- incrementOrderObjective(state,amount,p) / setOrderObjectiveCount(state,count,p)→{state,intents}。Increment先加法、夹0与max；Set只夹max，不把直接Set负数改为0。只有值变化才走 onOrderObjectiveCurrentCountChanged，忽略回调开关 shouldIgnoreValueChangeCallback 生效。原 Int32 溢出属于目标明确拒绝边界，不用 JS 大整数制造超源余额。
- checkOrderObjectiveCompletion(state,p)→{state,intents}。未registered立即返回；达标且 canComplete（默认true）时只在首次触发 onCompletion，随后_complete=true；未达标仅 canUncomplete（默认false）时撤销。p.onCompletion 如提供需返回{state,intents}；默认源空方法合法不虚造奖励。
- 注册时与计数变化后，存在orderId则发 orderCheckCompletion intent；首次刚完成且允许声音时，后跟 **playSoundUnlessOrderComplete**。宿主必须先执行真实订单 CheckCompletion，再检查订单结果决定jingle1；不能在父订单可能刚完成前先发jingle。这里只建有序intent，无金币或物品发放。
- dispatchOrderObjectiveEvent(state,event,p)→{state,intents,matched}，是具体源事件handler适配，**直接调用不会自动检查_registered**（源方法也没有该检查）。真实宿主仅向已订阅目标派发；Subscribe/Unsubscribe是可见intent，重复注册的委托Combine/Remove语义由真实事件宿主管，未偷偷合并成幂等注册。
- getOrderObjectiveCount/getOrderObjectiveMaxCount/isOrderObjectiveComplete/getOrderObjectiveDescription/orderObjectiveShouldShowProgress/canOrderObjectiveComplete/canOrderObjectiveUncomplete/failOrderObjective 对应源读取/虚方法。

## OrderObjective.cs 全成员

| 源行 | 签名 | 对应 |
|---:|---|---|
|40|NetFields get|ORDER_OBJECTIVE_NET_FIELDS，纯字段描述，不伪造Netcode|
|43|OrderObjective()|createOrderObjective|
|48|OnFail()|failOrderObjective，默认空，可注入|
|52|InitializeNetFields()|字段表currentCount/maxCount/failOnCompletion/description与回调适配|
|60|OnCurrentCountChanged(NetIntDelta,int,int)|onOrderObjectiveCurrentCountChanged；ignore开关|
|68|Register(SpecialOrder)|registerOrderObjective，先订阅再无声Check|
|76|_Register()|基类空；子类subscribe intent|
|80|Unregister()|unregisterOrderObjective|
|87|_Unregister()|基类空；子类unsubscribe intent|
|91|ShouldShowProgress()|orderObjectiveShouldShowProgress=true|
|96|GetCount()|getOrderObjectiveCount|
|101|IncrementCount(int)|incrementOrderObjective，0/max夹值|
|115|SetCount(int)|setOrderObjectiveCount，仅上限，不相同不回调|
|127|GetMaxCount()|getOrderObjectiveMaxCount|
|132|OnCompletion()|check内默认空，p.onCompletion可提供真实叶行为|
|136|CheckCompletion(bool)|checkOrderObjectiveCompletion；可完成/可撤销/父订单检查/有序条件声音|
|166|IsComplete()|isOrderObjectiveComplete|
|171|CanUncomplete()|canOrderObjectiveUncomplete默认false|
|176|CanComplete()|canOrderObjectiveComplete默认true|
|181|GetDescription()|getOrderObjectiveDescription|
|186|Load(SpecialOrder,Dictionary)|loadOrderObjective base空，子类按kind扩展|

## 子类逐成员与事件

| 文件 | 全部成员源行与签名 | 实际对应 |
|---|---|---|
|Collect|13 Load /21 InitializeNetFields /27 _Register /34 _Unregister /41 OnItemShipped(Farmer,Item)|load/字段表/register/unregister/dispatch type itemCollected；源方法虽叫OnItemShipped，订阅的是onItemCollected，未误接为售卖|
|Fish|13 InitializeNetFields /19 Load /27 _Register /34 _Unregister /41 OnFishCaught(Farmer,Item)|同基础API，type fishCaught；按匹配fish_item.Stack增加|
|Ship|16 Load /28 InitializeNetFields /34 _Register /41 _Unregister /48 OnItemShipped(Farmer,Item,int)|type itemShipped；useShipmentValue则event.shippedPrice，否则item.count/Stack；不读取假售价|
|Slay|14 InitializeNetFields /20 Load /33 _Register /40 _Unregister /47 OnMonsterSlain(Farmer,Monster)|type monsterSlain；Name包含任一targetNames的大小写敏感子串则+1，空target源仍匹配；首次匹配break|
|ReachMineFloor|11 InitializeNetFields /17 Load /26 _Register /33 _Unregister /40 OnNewValue(Farmer,int)|type mineFloorReached；skullCave时value减120，否则>120直接忽略；value>0才取max(新值,旧count)再夹max|
|JKScore|7 _Register /14 _Unregister /21 OnNewValue(Farmer,int)|type jkScoreAchieved；取max(新值,旧count)再夹max，不发虚假分数/小游戏奖励|

Collect/Fish/Ship标签：每个acceptableContextTagSet是备选；字符串逗号组之间AND、每组`/`之间OR，!否定复用已有Manager。getContextTags必须来自真实item/provider；空列表不会全匹配。Collect/Fish某组失败立即break；Ship按源继续检查余组。每个事件命中首个备选仅增加一次，不因多个tagset匹配重复计数。主机必须从成功采集/钓鱼/售卖事务派发item真实数量，不从UI点击推断发奖。farmer参数在这些源handler中未使用，不虚构玩家限制。

## 必要证明与实际状态

唯一纯生命周期PASS：Load自有tag表达式→Register先subscribe+无声orderCheck→采集2→下一事件2封顶3并首次完成，intent顺序orderCheckCompletion→条件jingle；再次达标不重复变化、不发奖励；错误event不计数；Unregister退订；原输入不变。无实际物品/金币发放，无私人健康数据，无新测试矩阵。

本批为 **可执行核心已交付，root滚动接真实farm采集/钓鱼**。order completion/奖励/Netcode/真实事件总线、售卖/怪物/矿井/JK宿主尚未接，本文件不能当作全部特殊订单正式玩法完成。没有改共享台账、main、store或健康评分，没有commit。依赖未提供时明确异常；不随意生成itemtags/怪物/矿层/价格或原订单数据。
