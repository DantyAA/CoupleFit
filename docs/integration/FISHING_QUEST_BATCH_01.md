# FishingQuest.cs：真实钓获累计与交回任务

本批完整读取本地 `../StardewValleyDecompiled/Stardew Valley/StardewValley.Quests/FishingQuest.cs`，**229 行、8 个构造器/方法、9 个自有字段**。SHA-256：`79532b69cc509efaf6254720fe365a7560020277f84b6b0c83fe21aee7be6132`。

交付 `game/ported/quests/fishing-quest.mjs`，复用现有 `createQuestState`、`createDescriptionElement/loadDescriptionElement`，基类完成经可注入 `baseComplete` 接入。只返回纯快照/效果计划，不改鱼库存、经营币、健康数据或任何存储。反编译参考本身不因公开可见而成为开源授权；不复制 NPC 内容、原版文本、图集或未取得的鱼目录/价格。

## 完整成员映射

| 源行 | 源成员 | 可执行对应与实际行为 |
| --- | --- | --- |
| 44 | `FishingQuest()` | `createFishingQuest()`；复用基类默认值，questType7/subclass FishingQuest，所有任务字段初态。 |
| 54 | `FishingQuest(string itemId,int numberToFish,string target,string questTitle,string questDescription,string returnDialogue)` | 同名工厂位置参数，末尾额外provider；限定ID、不采用其他类的“失败保留原ID”回退，保存目标/数量/标题描述/_loadedTitle/交回对白。 |
| 66 | `initNetFields()` | `FISHING_QUEST_NET_FIELDS` 保留8字段同步描述；不虚构Netcode网络传输。 |
| 77 | `loadQuestInfo()` | `loadFishingQuestInfo`；target和ItemId均非null即返回；否则按50%两类委托人、四季候选表、真物品价格与FishingLevel产生数量/奖励/描述/对白/初始目标。 |
| 146 | `reloadDescription()` | `reloadFishingQuestDescription`；空描述才load；parts或dialogueparts为空不覆盖；分别拼接描述和目标对白。 |
| 170 | `reloadObjective()` | `reloadFishingQuestObjective`；未够数刷新普通/章鱼/鱿鱼目标，够数保留交回目标，存在目标才渲染文本。 |
| 184 | `checkIfComplete(NPC,int,int number2=1,Item,string fishid,bool probe=false)` | `checkFishingQuest`；真实钓获累计与NPC交回两个分支，probe语义及返回值见下。 |
| 221 | `GetGoldRewardPerItem(Item)` | `getFishingQuestGoldRewardPerItem`；Object用真实Price，其他Item用salePrice转float32乘1.5f后向零截断。 |

自有字段映射保留源名：`target`、`targetMessage`、`numberToFish`、`reward`、`numberFished`、`ItemId`、`parts`、`dialogueparts`、`objective`。NetFields不含targetMessage（源亦如此）。基类moneyReward/accepted/completed/id等沿用Quest。

## 正式接口

```js
const quest = createFishingQuest(
  '(O)our_real_fish', 3, actualGiverName,
  actualTitle, actualDescription, actualReturnDialogue,
  { base: { id: actualQuestId, accepted: true } }
);
quest.reward = configuredRealReward;
const result = checkFishingQuest(quest, {
  fishid: actualCaughtFishQualifiedId,
  number2: actualClaimedCatchCount,
  npc: null
}, {
  getCharacterFromName: name => actualNpcRegistry.get(name),
  baseComplete: state => questComplete(state, actualQuestContext)
});
```

位置参数完整为 `createFishingQuest(itemId?,numberToFish=0,target=null,questTitle='',questDescription='',returnDialogue=null,providers={})`。参数缺省仅表示源无参构造，不会免费发一个可完成任务。`providers.base`提供基类字段。限定ID可直接使用；未限定ID必须提供 `qualifyItemId`，provider返回null时保留null（忠实于本类与Crafting/Harvest不同的源实现）。

检查返回 `{state,matches,complete,completionIntent,effects}`：

- `event={fishid,number2:实际数量,npc:null}` 是钓获事件；也接受numberCaught别名。**只有真实fishery claim成功且其来源是新钓获才发**；购买、鱼塘产鱼、放养取回、背包转移绝不派发。
- 匹配且未够数时累加并 `Math.min(numberToFish,...)`，发quest-ping。本分支源未加completed检查，也不立即完成；宿主应只向已接受且有效任务派发。正整数事件由真实claim校验，纯核心不将源允许的负整数偷偷夹正；超出int32明确拒绝，不依赖JS溢出。
- 达数时建立 `ObjectiveReturnToNPC` DescriptionElement，发jingle1；此时 **complete仍为false、completed不变、moneyReward不变**。`getCharacterFromName`必须返回实际NPC记录（供DescriptionElement识别的name/descriptionType等），缺失明确拒绝，不造Willy或项目NPC。源target null回退Willy分支保留，但正常load会先补target。
- `event={npc:{name, isVillager:true}}`（兼容Name/IsVillager）只有目标名精确相同、已够数、未完成才完成。顺序：pushNpcDialogue(targetMessage) → 设置moneyReward=reward → baseComplete → drawDialogue。
- `baseComplete(state)`可返回新state或`{state,intents/effects}`。未提供时只发quest-complete意图，不擅自完成或发币。宿主必须原子消费进度、完成及奖励效果。
- `providers.probe`或`event.probe`为true时不累计、不发ping/对白/奖励，也不调用baseComplete。钓获probe依然返回complete=false；符合交回probe返回complete=true但不改变状态。首次loadQuestInfo仍可初始化，原输入始终不变。

## 随机生成、真实价格与文本依赖

`loadFishingQuestInfo`显式需 `season`（spring/summer/fall/winter）、整数`fishingLevel`、`createItem(qualifiedId)`、`loadString`、`nextBool()`或`random/rng()`，以及可选`choose(values)`。choose可返回实际候选或零基索引；random须在[0,1)。无隐式Math.random。保留源四季Demetrius/Willy候选ID原顺序，导出冻结 `FISHING_QUEST_SEASON_FISH` 仅作规则，不声称这些鱼在当前目录可获得。

数量：`ceil(90/max(1,真实单价)) + trunc(FishingLevel/5)`；奖励：数量×真实单价。Object识别由 `isObject(item)` 或实际objectType/runtimeType，必须有整数Price/price；其他类型需 `salePrice(item)`。缺价格/provider拒绝，不填原版价格。Willy嵌套对白的内部随机选择发生在外层选择之前，保留C#实参求值顺序；章鱼和鱿鱼的初始特殊目标按各分支源条件保留，reload则对两种都处理。

描述复用现DescriptionElement provider：loadString/getItemData/getNpcDisplayName等负责真实本地化，项目可提供自有文本。没有原版本地化数据时不能声称原标题/剧情已经接入。展示状态用基类 `_questTitle/_questDescription/_currentObjective`，不另外维护一份不同步缓存。

## 唯一必要证明与剩余

`node /tmp/couplefit-fishing-quest-proof.mjs` **PASS**：钓获probe/累加封顶/不提前发奖励、错误NPC/非村民拒绝、交回probe及一次完成、输入不变、两类季节生成与文本/目标、非Object价格float截断及缺真实价格拒绝。`node --check game/ported/quests/fishing-quest.mjs`通过。未跑矩阵。

完成边界：本类全部8成员已有可执行provider适配。主端仍需将真实新钓获claim事件与统一farm journal同事务挂接；实际委托人、NPC交回入口/对白展示/价格表/候选鱼的项目可获得性是显式宿主条件。本模块交付不代表这些目录、NPC或所有原版任务内容已完成。
