# SpecialOrder 与状态批次 01

实际完整读取 `Stardew Valley/StardewValley.SpecialOrders/SpecialOrder.cs`，1218 行、52 构造/方法，SHA-256 `2f3697830dedfe9158396d299954dadaebf33aecbe21f60bdcfe6947416d2412`。另完整读取同目录 SpecialOrderStatus.cs，8行/3枚举，SHA-256 `ba6f8102b7cfdb23b10c2f597d55728f6dba2618dc7c9f2dacf8a62f91e1df4f`。这些本地反编译来源未提供开源授权，不称为开源游戏引擎，没有复制原版美术/任务数据。

产物 `game/ported/quests/special-order.mjs`。复用已接入 WorldDate、7份严格数据 schema，以及本批目标/奖励模块；纯状态和有序世界意图，没有新钱包、网络权限或自动写盘。`objectiveCall`、`rewardCall`、item/tag/query/localization/seeded RNG 都是显式 provider。unsupported 不默认成功。

## 逐成员

|源行|成员|可执行适配|
|---:|---|---|
|145|SpecialOrder|createSpecialOrderState|
|150|SetDuration|setSpecialOrderDuration|
|187|OnFail|failSpecialOrder|
|211|GetCompleteObjectivesCount|specialOrderCompleteObjectivesCount|
|224|ConfirmCompleteDonations|confirmSpecialOrderDonations|
|235|UpdateDonationCounts|updateSpecialOrderDonationCounts|
|270|HighlightAcceptableItems|highlightSpecialOrderAcceptableItems (derived, no identity cache)|
|292|GetAcceptCount|getSpecialOrderAcceptCount|
|308|CheckTags|checkSpecialOrderTags|
|340|CheckTag|checkSpecialOrderTag|
|422|IsIslandOrder|isIslandSpecialOrder|
|432|IsSpecialOrdersBoardUnlocked|isSpecialOrdersBoardUnlocked|
|437|RemoveAllSpecialOrders|removeAllSpecialOrders|
|443|UpdateAvailableSpecialOrders|updateAvailableSpecialOrders|
|497|CanStartOrderNow|canStartSpecialOrderNow|
|525|GetSpecialOrder|getSpecialOrder|
|636|MakeLocalizationReplacements|makeSpecialOrderLocalizationReplacements|
|660|Parse|parseSpecialOrderText|
|752|GetData|getSpecialOrderData|
|765|TryGetData|tryGetSpecialOrderData|
|775|InitializeNetFields|SPECIAL_ORDER_NET_FIELDS / explicit snapshot; no transport|
|808|_UpdateObjectiveRegistration|updateSpecialOrderRegistration|
|828|UsesDropBox|usesSpecialOrderDropBox|
|844|GetMinimumDropBoxCapacity|minimumSpecialOrderDropBoxCapacity|
|857|Update|updateSpecialOrder|
|915|RemoveFromParticipants|removeSpecialOrderParticipant|
|921|MarkForRemovalIfEmpty|markSpecialOrderForRemovalIfEmpty|
|929|HostHandleQuestEnd|hostHandleSpecialOrderEnd|
|944|_AddSpecialRulesIfNecessary|rules(add=true) through updateSpecialOrder|
|966|_RemoveSpecialRuleIfNecessary|rules(add=false) through completion/fail/update|
|988|AddSpecialRule|addSpecialOrderRule|
|1006|RemoveSpecialRuleAtEndOfDay|removeSpecialOrderRuleAtEndOfDay|
|1037|RemoveSpecialRule|removeSpecialOrderRule|
|1046|HasMoneyReward|specialOrderHasMoneyReward|
|1055|Fail|specialOrderFail (source empty)|
|1059|AddObjective|addSpecialOrderObjective|
|1064|CheckCompletion|checkSpecialOrderCompletion|
|1100|ToString|specialOrderToString|
|1115|GetName|specialOrderName|
|1124|GetDescription|specialOrderDescription|
|1133|GetObjectiveDescriptions|specialOrderObjectiveDescriptions|
|1143|CanBeCancelled|specialOrderCanBeCancelled|
|1148|MarkAsViewed|markSpecialOrderViewed|
|1153|IsHidden|specialOrderIsHidden|
|1158|ShouldDisplayAsNew|specialOrderDisplayNew|
|1163|HasReward|specialOrderHasMoneyReward (same source branch)|
|1168|GetMoneyReward|getSpecialOrderMoneyReward|
|1184|ShouldDisplayAsComplete|specialOrderDisplayComplete|
|1189|IsTimedQuest|specialOrderIsTimed|
|1194|GetDaysLeft|specialOrderDaysLeft|
|1203|OnMoneyRewardClaimed|removeSpecialOrderParticipant|
|1209|OnLeaveQuestPage|leaveSpecialOrderQuestPage|

## 行为与边界

- 周/月截止使用现 WorldDate ordinal，Week 到本周末，ThreeDays 不是三个现实日。订单是否到期失败由实际日历宿主调用，不在源 Update 里额外发明隐含计时。
- GetSpecialOrder 保持 seed 先取、random元素候选顺序与PICK_ITEM顺序；加载 unknown objective/reward 工厂可返回null（原反射未找到会跳过）。实际工厂缺失时明确失败；不复制原目录。project host 使用显式固定定义，目前未走随机板生成。
- Parse 使用方括号本地化与最内花括号迭代、PICK_ITEM的Text/Plural/Tags/Price与pipe子键。目标添加1000次展开上限防循环；不吞缺provider。标准物品tag描述需要明确 provider，不能用自造ID当原版tag。
- Complete 先检查 failOnCompletion，再检查所有普通目标，再仅master结算；将participants投影到unclaimedRewards，world completion/chat/结束清除输出intent。Update移除unclaimed后才Grant；MoneyReward.Grant不发钱，明确领取才移participant。这些世界意图不等于已经在网络或数据库执行。
- 捐赠计数/确认/容量/失败返还保留独立接口。身份缓存只是源优化，目标Highlight按当前快照计算以避免失效引用；尚未有正式容器CAS持久化。目标身份用显式id而非C#引用，相同id复用须由宿主保证。本机订单只有固定不同id且每次重建，不声称任意动态目标替换已验收。
- NetFields22项以元数据保留；donateMutex只有维护/释放计划，网络互斥、世界规则难度/清理、全局聊天、信件、跨设备参与者与全部NPC/矿洞/板生成未正式接入。原source的Fail空方法保留，真正失败走OnFail。

## 正式接线与必要证据

`game/special-order-host.mjs` 实际使用状态、时长、目标注册/事件、完成、MoneyReward金额及参与者领取；自有周末筹备订单覆盖现成的采集/作物收获/成功鱼获三个正式事件，保存于同farm快照。`local-farm-participant`仅本机农场，不代表真实夫妻账号或服务器授权。金币仅为经营币，减脂评分与健康积分不动。

一次定向farm测试覆盖真实锄地→种植→浇水/过日→收获、真实采集两次、真实cast/ready/reel（仅合成species）、三个目标完成、保存失败不发币、领取60一次、旧客户端拒读、过期重接不扣币。最初夹具遗漏锄地而失败，补真实锄地命令后通过，没有放松农事断言。另一次纯桥接证明与关键源日期/参与者/完成/钱款只读审查通过。没有运行整套长回归。

不能将这一个本机订单称为原作全部特殊订单、完整多人玩法或原版代码全面转换完成。

本批生产构建通过（4.19秒），`git diff --check` 通过；手机实际接单/持久化/手记分类往返一次检查通过，无pageerror，合成健康sentinel保留。实际截图 `screenshots/island-order-active.png` 已人工查看。一次只读宿主审查未发现重复领奖/过期重接或旧客户端误写问题；跨设备服务端未验收。
