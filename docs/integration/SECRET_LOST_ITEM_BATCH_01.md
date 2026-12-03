# SecretLostItemQuest.cs：隐藏失物任务完整子类流程

完整读取本地 `../StardewValleyDecompiled/Stardew Valley/StardewValley.Quests/SecretLostItemQuest.cs`：**112行、6个构造器/方法、5个自有字段**。

SHA-256：`44c243e55ae4174ffb3f485398fc0797825c741dc1311c20c209b9e2aa74bef8`。

交付 `game/ported/quests/secret-lost-item-quest.mjs`。复用项目现有Quest基类快照、GetRawQuestFields、Item qualifiedItemId；本子类没有自有DescriptionElement构造/加载方法，描述沿用基类，并保留真实对白text/key输入，未另造描述引擎。无场景/NPC/邮件/秘密任务数据时只提供规则与效果计划，不声称隐藏收集玩法正式完成。反编译参考不因可见而成为开源授权；没有复制原版文本、图集或NPC数据。

## 全部成员映射

| 源行 | 签名 | 实现与源语义 |
| --- | --- | --- |
| 29 | `SecretLostItemQuest()` | `createSecretLostItemQuest()`；默认npcName/ItemId/exclusiveQuestId=null，friendshipReward=0、itemFound=false；不设置有参构造才赋的questType9。 |
| 38 | `SecretLostItemQuest(string npcName,string itemId,int friendshipReward,string exclusiveQuestId)` | 同名位置参数工厂，额外末尾providers；物品ID按qualify或原字符串回退，设置字段及questType9。 |
| 47 | `initNetFields()` | 导出 `SECRET_LOST_ITEM_NET_FIELDS` 五字段；共享农场事务由宿主提供，未假造Netcode。 |
| 55 | `isSecretQuest()` | `isSecretLostItemQuest()`恒true，宿主应由基类isHidden provider隐藏。 |
| 60 | `checkIfComplete(NPC,int,int,Item,string,bool)` | `checkSecretLostItemQuest`，完整发现/交回/probe/库存/村民/对白/友情/扣物分支。 |
| 95 | `questComplete()` | `completeSecretLostItemQuest`，独立override，幂等完成与移除自身/排他任务destroy/声音；**不调用Quest基类完成**。 |

字段保留源名：npcName、friendshipReward、exclusiveQuestId、ItemId、itemFound。源XML别名 `itemIndex` 对应ItemId，不另造第二份物品ID。基类accepted/completed/id等通过createQuestState和构造器`providers.base`提供。

## 实际行为与接口

```js
const quest = createSecretLostItemQuest(
  actualNpcName, actualQualifiedItemId, actualFriendshipReward,
  actualExclusiveQuestId, {base:{id:actualQuestId,accepted:true}}
);
const found = checkSecretLostItemQuest(quest, {item: actualReceivedItem});
const returned = checkSecretLostItemQuest(found.state, {npc:actualNpc}, {
  containsItemId: id => actualInventoryContainsId(id),
  questData: actualQuestData
});
// 同一宿主事务消费返回state与全部intents，包括实际扣一个物品；不能先完成后异步扣物。
```

- 工厂：`createSecretLostItemQuest(npcName?,itemId?,friendshipReward=0,exclusiveQuestId=null,providers={})`。已限定ID直接可用；其他需`qualifyItemId`，返回null时按源保留原值。friendshipReward为真实int32，未擅自限定为正奖励。
- 检查：`checkSecretLostItemQuest(state,event={},providers={})`。event接受item、npc（兼容n）、probe；provider也可提供probe。item走现有Item ID规则，需真实扁平物品实例。NPC读取Name/name、IsVillager/isVillager。
- 返回：`{state,matches,complete,completionIntent,intents,questLog?}`。原输入不变。matches是额外宿主信息，不能用它当源bool返回；complete才对应源返回。
- 已completed立即false，无效果。未itemFound且item ID匹配，非probe只置itemFound=true并发jingle1，**仍返回complete=false**。即便这次事件同时携带正确NPC，也不会同次直接交回，因为源是if/else if。
- 已itemFound后必须正确村民、精确npcName、真实`containsItemId(ItemId)`为true才可交回。provider必须返回boolean，未提供库存能力或非boolean明确拒绝；不会将“曾找到”当成“现在还持有”。
- 满足交回probe返回complete=true，但不完成、不移除、不发对白/友情/扣物。普通probe亦不置itemFound。

## 完成override与精确效果顺序

子类不是普通Quest奖励流程；`completeSecretLostItemQuest`：

1. 已完成则直接返回原状态副本，无重复效果。
2. completed=true；`removeQuestInstance {self:true,id}`，指当前**实例**，不能按ID删除所有同ID任务。
3. `markQuestDestroyedById {id:exclusiveQuestId,includeNullId:true}`。源循环排除null任务对象，但不排除null任务ID；宿主如不支持空排他ID应在自有任务目录配置处约束，不能静默改源比较。
4. playSound questcomplete。

交回检查接着读取 `getRawQuestFields(id)` 第9字段（零基）。缺少、null或全空白使用 `Data\\ExtraDialogue:LostItemQuest_DefaultThankYou` 源默认key；非空原文本保留原样。然后依次发：setNewNpcDialogue(textOrKey) → drawDialogue → friendship-change(实际friendshipReward) → remove-first-item-from-inventory(count1,activeObjectFirst=true)。没有基类moneyReward、后续任务、统计、邮件或票券副作用。

可选传 `providers.questLog` 实际数组及 `currentQuestIndex`：模块返回移除该精确索引并标记排他destroy的新questLog，输入数组不变。索引必须合法且当前ID匹配，不能猜测同ID实例。未提供数组则仅发上述宿主意图；index/ID校验不替代宿主实例身份权限校验。

扣物依赖核对：源 `Farmer.cs:5066 removeFirstOfThisItemFromInventory`先qualify，优先ActiveObject，仍需数量才调用Items.ReduceId；`Inventory.cs:133 ContainsId`也先qualify。这里复用Item ID读取，并提供明确扣1且activeObjectFirst意图，**不重复另造背包/元数据堆叠planner**；主端应使用实际库存事务消费该计划（保持品质、风味等未消费实例元数据）。未消费intent不算真实扣物完成。

## 证明与剩余

唯一必要纯证明 `node /tmp/couplefit-secret-lost-proof.mjs` **PASS**：发现与probe、不持有拒交/非村民拒交、交回probe、精确自实例移除与排他标destroy、真实自有对白/默认key、效果顺序、扣一个且activeObject优先意图、完成不重放。`node --check game/ported/quests/secret-lost-item-quest.mjs`通过。未新增矩阵或修改其他运行文件。

剩余宿主：真实丢失物生成场景/拾取来源、NPC与交回入口、实际库存/友情/journal同事务、对白本地化及渲染。源本类不生成失物位置、不定义秘密收集总表、不发送邮件，因此本批不补假地图、假NPC、假mail或宣称所有隐藏任务可玩。健康/减脂数据不触碰。
