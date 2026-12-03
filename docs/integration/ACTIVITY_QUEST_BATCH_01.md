# 活动任务四文件：可执行检查与宿主边界

本批完整读取并适配四个实际源文件，合计 **269 行、19 个构造器/方法**。交付 `game/ported/quests/activity-quests.mjs`，只生成纯状态和效果计划；正式农田采收、工坊制作事件与统一农场 journal 的事务接线由主端负责。此记录不将纯模块、NPC 数据缺失或未执行的场景登记为整套任务已完成。

## 来源与复用决定

使用用户提供的本地源码 `../StardewValleyDecompiled/Stardew Valley/StardewValley.Quests/` 对应流程，复用项目现有物品 qualified ID、可注入任务基类完成逻辑、统一农场事务，不新增任务钱包或另一份物品库存。此源码目录是反编译参考，不能据 GitHub 可见性声称其具备开源授权；本批不引入原版图集、文本或 NPC 表。

| 源文件 | 行数 | SHA-256 |
| --- | ---: | --- |
| CraftingQuest.cs | 46 | `2648a949ec39a5b409692fbe0152a98b0e60aeb1a024410f38453004d3397809` |
| ItemHarvestQuest.cs | 55 | `ba0da3529769d895f470271ecde7b4fabed2828771c512ca32cdc76f1429b71f` |
| GoSomewhereQuest.cs | 43 | `d054fd3c8eec41c6c0aff5d065870e9823f2736a54aea1481d57d5145dd4ebc4` |
| SocializeQuest.cs | 125 | `9b3b3be4213d57e3561fe802efab7434db4e4255c08c38742c56cf70bf1d1a3c` |

辅助核对 `Quest.cs` 构造及 `questComplete`、`DescriptionElement.cs` 文本加载、`SocialTabBehavior.cs`（`AlwaysShown=1`）。不复制基类奖励引擎或其全局游戏状态。

## 逐成员对照

下表包含源文件全部可调用成员；普通字段另列于后。

| 文件:源行 | 签名 | 实际行为、依赖与对应实现 |
| --- | --- | --- |
| Crafting:17 | `CraftingQuest()` | 无参默认 ItemId=null；`createCraftingQuest()`，不自行设置 questType。 |
| Crafting:23 | `CraftingQuest(string itemId)` | `ItemRegistry.QualifyItemId(itemId) ?? itemId`；构造器注入 `qualifyItemId`，已限定 ID 可直接使用。 |
| Crafting:28 | `initNetFields()` | 基类字段加 ItemId；`ACTIVITY_QUEST_NET_FIELDS.crafting` 描述，不假造 Netcode 网络层。 |
| Crafting:34 | `checkIfComplete(NPC,int,int,Item,string,bool)` | 仅比较 `item?.QualifiedItemId == ItemId`；不检查 completed，非 probe 调用基类完成；`checkCraftingQuest`。 |
| Harvest:17 | `ItemHarvestQuest()` | 空构造，ItemId=null、Number=0、基类默认类型；`createItemHarvestQuest()`。 |
| Harvest:24 | `ItemHarvestQuest(string itemId,int number=1)` | qualify 或原 ID，Number=目标，questType=9；同名工厂。 |
| Harvest:31 | `initNetFields()` | 基类 + ItemId/Number；NetFields 描述映射。 |
| Harvest:37 | `checkIfComplete(NPC,int,int numberHarvested=1,Item,string,bool)` | 仅未完成任务，精确 ID 或以 `-` 开头的类别匹配；减实际本次数量，<=0完成；probe不减；`checkItemHarvestQuest`。 |
| Go:11 | `GoSomewhereQuest()` | whereToGo=null；`createGoSomewhereQuest()`。 |
| Go:15 | `GoSomewhereQuest(string where)` | 保存目标地名；同名工厂。 |
| Go:20 | `initNetFields()` | 基类 + whereToGo；NetFields 描述映射。 |
| Go:26 | `adjustGameLocation(GameLocation location)` | 将 location.name 交给检查；`adjustGoSomewhereLocation` 接 name/Name。 |
| Go:31 | `checkIfComplete(NPC,int,int,Item,string,bool)` | 非 null 地名精确且区分大小写比较，非probe完成；`checkGoSomewhereQuest`。 |
| Social:22 | `SocializeQuest()` | questType=5；`createSocializeQuest` 初始化列表、描述、目标。 |
| Social:27 | `initNetFields()` | 基类 + whoToGreet/total/parts/objective；NetFields 描述映射。 |
| Social:34 | `loadQuestInfo()` | whoToGreet非空立即返回，否则重新加载标题/随机描述、枚举 characterData、生成目标；`loadSocializeQuestInfo`。 |
| Social:62 | `reloadDescription()` | 空描述时load，parts空返回，逐 DescriptionElement 加载拼接；`reloadSocializeDescription`。 |
| Social:80 | `reloadObjective()` | 先load，objective空且名单非空时重建，然后加载目标文本；`reloadSocializeObjective`。 |
| Social:93 | `checkIfComplete(NPC,int,int,Item,string,bool)` | 先load，非probe移除首次匹配 NPC 并ping；名单空且未完成时对所有已存在友情<2729者+100，然后基类完成；否则非probe更新目标；`checkSocializeQuest`。 |

源字段均保留意义：Crafting `ItemId`→`itemId`，`obsolete_isBigCraftable` 仅旧数据 nullable 占位，不参与新判断；Harvest `ItemId/Number`→`itemId/number`；Go `whereToGo` 原名；Social 四个字段保持原名。completed/dailyQuest/questType/questTitle/questDescription/currentObjective 是基类投影，可通过 `options.base` 提供。已有 `_questDescription/_currentObjective` 时同时更新；没有这些私有字段时不创建假字段。

## API 与统一事务接法

```js
const state = createItemHarvestQuest('(O)carrot', entry.remaining, {
  base: { completed: entry.completed }
});
const result = checkItemHarvestQuest(state, {
  item: { qualifiedItemId: '(O)carrot', category: actualCategory },
  numberHarvested: actualReceivedCount
}, { baseComplete: state => questComplete(state, baseOptions).state });
// 仅在真实采收成功的同一 farm 事务内反写 result.state.number/completed。
```

`createCraftingQuest(itemId, options={})` / `createItemHarvestQuest(itemId, number=1, options={})` 的 itemId 必须来自实际物品定义；未限定 ID 必须注入 `qualifyItemId`，返回 null 时保持原字符串（包括类别目标）。`createGoSomewhereQuest(where, options={})`、`createSocializeQuest(options={})` 提供对应初态；反序列化已存在任务可直接传持久 state 检查，不重新构造抹掉进度。

所有 check 返回 `{state,matches,complete,completionIntent,effects}`。原输入不变；`complete` 对应源返回 bool，`matches` 是额外宿主信息，不能将“匹配但未够数量”误当完成。`options.probe=true` 抑制扣计数/基类完成/友情效果；社交的 loadQuestInfo 在 probe 仍会执行并可能初始化名单/消耗注入随机，忠实保留源行为。`checkActivityQuest` 仅按 activityType 分派。

`baseComplete(state)` 可返回新 state 或 `{state,effects}`；若不提供，模块只产生 `quest-complete` 效果计划，不擅自改 completed 或发奖励。Crafting/Go 源本身没有 completed 守卫，因此宿主基类必须幂等；实际 journal 应只派发已接受且未完成的目标，且只有真实事务成功后派发。

Harvest remaining 可为负数，源未夹到0；本模块保留。journal若用非负剩余字段，宿主可显式 `Math.max(0, state.number)`，不把此自有存储约束说成源规则。数量输入必须真实收获的正整数；纯模块保留源整数计数语义，拒绝 int32 溢出，避免 JS 与 C# 数域差异。

## 社交数据、文本与可见效果

- `characterData` 或 `getCharacterData()` 提供实际 Map/object。是否加入按 `IntroductionsQuest ?? HomeRegion==='Town'`；显式false不被Town覆盖。total统计所有符合者，名单排除 `AlwaysShown`（字符串或源枚举1），dailyQuest则仍加入。
- `choose(['13787','13788','13789'])` 或注入 `[0,1)` 的 `random/rng` 决定描述，不使用隐式 Math.random。
- 标题/描述/目标保留源 localization key；`loadString(key,...substitutions)` 或 `renderDescriptionElement` 负责真实文本。无文本provider明确拒绝，不造译文或声称原版资源已加载。
- 完成时 `friendshipData/getFriendshipData` 提供实际已存在好友；效果计划只含所有 Points<2729 的 +100，不造NPC、不直接改其他钱包。宿主应原子消费与完成状态，避免重播。
- 问候动画保留源 `LooseSprites\\Cursors`、rect(387,497,3,8)、800ms、1帧、moneyBox偏移(228,244)、layerDepth1、alphaFade.01、白色、scale4、scaleChange.3、scaleChangeChange-.012 与quest-ping意图。实际图集/HUD锚点未接时只认意图，不算可见动画完成。

## 验证与剩余

一次必要纯证明：`node /tmp/couplefit-activity-quests-proof.mjs` 通过，覆盖制作probe/完成、类别采收累计与越零/已完成不再扣、场景名大小写、社交筛选/描述/目标/问候/友情阈值/dailyQuest与缺provider拒绝。`node --check game/ported/quests/activity-quests.mjs` 通过。不新增测试矩阵，不修改健康数据。

交付边界：四类子类方法已有可执行适配；主端负责真实采收/工坊领取事件接线和同农场 journal 存储、基类幂等奖励。场景切换事件、真实NPC关系系统/本地化内容/问候渲染仍需宿主，不能据本文件记录将这些实际玩法标完成。
