# Quest 基类与 IQuest：第 01 批

本批完整读取本机 `Stardew Valley/StardewValley.Quests/Quest.cs` 和 `IQuest.cs`。来源为既有本地反编译目录，许可证边界沿用仓库来源审计；不将 GitHub 可见或反编译内容称为开源授权。本批不复制原任务数据、剧情、对话或图像。

| 源文件 | 行数 | SHA-256 | 核查成员 |
|---|---:|---|---:|
| Quest.cs | 744 | ca0d2d3274b2d49c26e17c0802757541186ec50865a6909a68dc361ee19ba512 | 1 构造器 + 31 方法 + 6 属性 = 38 |
| IQuest.cs | 36 | eb59539ad8c902f41928dfe3cc0dea774cb074076e8de5e29c8bd0e94071a217 | 15 接口方法 |

合计 53 个成员（接口重复签名单独计入接口覆盖，不当作新增玩法）。产物：`game/ported/quests/quest.mjs`。调查复用：项目尚无通用任务状态机；复用当前 structuredClone 纯快照/有序 intent 和单快照宿主模式，不引入第二事件库、钱包或任务存储。没有适配此源具体数据格式的现成项目模块，因此只补这个纯规则层。

## 状态、宿主契约

`createQuestState(fields)` 保存原字段 `_questTitle/_questDescription/_currentObjective`、两 loaded 标记、rewardDescription/completionString（默认 null）、accepted/completed/dailyQuest/showNew/canBeCancelled/destroy（默认 false）、id（null）、moneyReward/questType/daysLeft（0）、dayQuestAccepted（-1）、nextQuests（[]）、modData（{}）。不建独立存档键、不发金币或健康积分。源的随机对象未被基类实际使用，未伪造新的随机序列。Netcode 注册改为 `QUEST_NET_FIELDS` 的 15 字段描述，不冒充网络同步已完成。

- `acceptQuest(state)` / `markQuestAsViewed(state)` / `onMoneyRewardClaimed(state)` 返回新 state。最后一个忠实执行金额清零、destroy=true；调用方须先检查 `hasMoneyReward`，读取 `getMoneyReward`，把钱包与该新 state 同事务提交，核心不付款。
- `questComplete(state,context={})` 返回 `{state,intents}`，已 completed 时 intents 为空。普通自有任务可直接调用；daily 需要最新 `billboardQuestsDone` 和 `mailReceived`（Array/Set），缺失明确拒绝，不猜测玩家数据。
- completion intents 顺序覆盖统计、首榜单信件、第 3 次奖券/第 6 次信件、地点回调、合法后继任务、HUD、无奖励移出日志、声音、任务 126 信件/严格 Add 对话事件、脏标记和自动对话事件。`awardItemOrDebris` 由宿主用真实目录构造并在容量不足时落地；本模块不创建虚假 PrizeTicket 库存。无真实 NPC/世界宿主时这些是待接 intent。
- `checkIfQuestComplete(state,{str,probe,...},context)` 返回 `{state,intents,matched}`；只实现源基类 completionString 判定，未声称实现各子类条件。probe 不完成。n/number1/number2/item 在源基类未使用，不虚构行为。
- `getQuestTitle/getQuestDescription/getQuestObjective` 返回 `{state,value}`，调用方显式采用新缓存。三个 setter 不设置 loaded 标志（与源相同）。`createQuestInterface(providers)` 提供 15 个 PascalCase IQuest 方法；GetName/GetDescription/GetObjectiveDescriptions 为上述纯返回形式，不隐藏写入。
- `getQuestFromId(id,providers)` 接 `questData` Map/对象或 `getQuestData()`，真实读取斜线数据，全部 10 种源分支均解析。Basic/Building 可直接建立基类；其余必须提供 `subclassFactories[type](parsedArgs)`，工厂需执行实际子类构造与必要 loadQuestInfo，不将普通对象冒充完整子类。Crafting 未限定类型时需要 isQualifiedItemId/qualifyItemId 真实 registry；h 前缀后继需要明确 isMasterGame。
- 标题的原本地化键保留为 provider key；`loadString/npcDisplayName/monsterDisplayName/getItemDataOrError` 缺失明确异常，无复制文本。可覆写 reloadObjective/reloadDescription/isSecretQuest/adjustGameLocation，但源基类默认 no-op/false 合法保留。

## Quest.cs 逐成员映射

| 源行 | 签名 / 属性 | 对应与实际语义 |
|---:|---|---|
| 102 | modData | JSON 状态 modData，复制保留 |
| 107 | modDataForSerialization get/set | getQuestModDataForSerialization / setQuestModDataForSerialization；不提供 XML Netcode |
| 119 | NetFields get | QUEST_NET_FIELDS 描述；联机 owner/field 实体未接 |
| 121 | questTitle get/set | getQuestTitle/setQuestTitle；动态 3/4/5/7/10 类型标题、物品错误名 ???、原数据列 1 覆盖、lazy 一次；需显式 subclass 字段确认实际类型 |
| 202 | questDescription get/set | getQuestDescription/setQuestDescription；先虚 reload，再原列 2 覆盖，lazy 一次 |
| 226 | currentObjective get/set | getQuestObjective/setQuestObjective；每次列 3 非空覆盖再虚 reload，无 lazy |
| 245 | Quest() | createQuestState；原默认值与注册描述 |
| 251 | initNetFields() | QUEST_NET_FIELDS 15 项；没有假网络注册 |
| 269 | GetRawQuestFields(string) | getRawQuestFields；null/missing→null，原始 `/` 切分 |
| 283 | getQuestFromId(string) | getQuestFromId；必需/可选/空白/Int32/bool 参数检查与错误日志；见下分支 |
| 469 | reloadObjective() | reloadQuestObjective；基类空实现，provider 扩展 |
| 473 | reloadDescription() | reloadQuestDescription；同上 |
| 477 | adjustGameLocation(GameLocation) | adjustQuestGameLocation；基类空实现，可注入纯结果 |
| 481 | accept() | acceptQuest；仅 accepted=true |
| 486 | checkIfComplete(NPC,int,int,Item,string,bool) | checkIfQuestComplete；字符串判定、probe 分支，重复完成幂等 |
| 499 | hasReward() | hasQuestReward；正金额即可，不要求 completed（不同于大写） |
| 513 | isSecretQuest() | isSecretQuest；源基类 false，子类 provider |
| 518 | questComplete() | questComplete；完整基类分支与有序世界 intent，重复完成不重复奖励 |
| 578 | GetName() | facade→getQuestTitle |
| 583 | GetDescription() | facade→getQuestDescription |
| 588 | IsHidden() | isHidden→isSecretQuest |
| 593 | GetObjectiveDescriptions() | facade→getQuestObjective，包装一元素列表 |
| 598 | CanBeCancelled() | canBeCancelled；只返回字段，源没有取消操作 |
| 603 | HasReward() | hasReward；completed 正现金或长度 >2 奖励描述 |
| 617 | HasMoneyReward() | hasMoneyReward；completed && moneyReward>0 |
| 626 | MarkAsViewed() | markQuestAsViewed；showNew=false |
| 631 | ShouldDisplayAsNew() | shouldDisplayAsNew |
| 636 | ShouldDisplayAsComplete() | shouldDisplayAsComplete；完成且非隐藏 |
| 645 | IsTimedQuest() | isTimedQuest；daily 或剩余天数>0；不新增离线倒计时 |
| 654 | GetDaysLeft() | getDaysLeft |
| 659 | GetMoneyReward() | getMoneyReward；源无完成条件 |
| 664 | OnMoneyRewardClaimed() | onMoneyRewardClaimed；仅清额和 destroy，宿主负责原子付款 |
| 670 | OnLeaveQuestPage() | onLeaveQuestPage→{state,removed,intents}；完成且无现金即 destroy，即使仍有描述奖励 |
| 685 | HasId() | hasQuestId |
| 692 | IsValidId(string) | isValidQuestId；null/-1/0 无效，7 对 MeadowlandsFarm 无效；空串在源是有效，忠实保留 |
| 713 | TryParseConditions(string[],out...,bool) | tryParseQuestConditions；列4、literal 空格分割、不擅自支持引号 |
| 729 | LogParseError(string,string) | logQuestParseError；注入 logError，返回 null |
| 739 | LogConditionsParseError(string,string) | logQuestConditionsParseError；单独条件错误上下文，返回 null |

### 工厂分支（283–467）

| 分支 / 行 | 已执行解析 / 子类依赖 |
|---|---|
| Crafting 298 | itemId、nullable isBigCraftable；已 qualified 保留，否则 true→BC/false→O/未给由真实 registry qualify；工厂负责 CraftingQuest |
| Location 325 | locationName；工厂 GoSomewhereQuest；源显式 questType=6 |
| Building 339 | completionString；直接基类 questType=8 |
| ItemDelivery 354 | npcName/itemId/numberRequired 默认1/列9 targetMessage；真实工厂，源显式 type3 |
| Monster 371 | monsterName `_`→空格、必需 numberToKill、targetNpc 默认字面 "null"、loadQuestInfo 标记；真实工厂负责 Monster 实例 |
| Basic 391 | 直接基类 type1 |
| Social 395 | loadQuestInfo 标记；工厂必须设真实子类 questType，源此分支不显式设置 |
| ItemHarvest 402 | itemId/numberRequired 默认1；工厂负责其类型/行为 |
| LostItem 415 | npcName/itemId/locationOfItem/tileX/tileY；工厂负责对象/世界行为 |
| SecretLostItem 428 | npcName/itemId/friendshipReward/exclusiveQuestId；工厂负责秘密条件 |
| 公共收尾 444 | 标题描述目标 setter、h 仅主机后继、showNew、moneyReward==-1 时 rewardDescription=null、canBeCancelled |

## IQuest.cs 全接口

行 7/9/11/13/15/17/19/21/23/25/27/29/31/33/35 对应 GetName、GetDescription、GetObjectiveDescriptions、CanBeCancelled、MarkAsViewed、ShouldDisplayAsNew、ShouldDisplayAsComplete、IsTimedQuest、GetDaysLeft、IsHidden、HasReward、HasMoneyReward、GetMoneyReward、OnMoneyRewardClaimed、OnLeaveQuestPage，均在 `createQuestInterface` 提供。纯快照返回差异已明确，无隐式日志/钱包 mutation。

## 必要证明与实际边界

一次 Node 合成链 PASS：项目自有 Building 原始数据→accept→probe 不修改→真正完成→钱包示例取金额后 OnMoneyRewardClaimed→不可再次 HasMoneyReward；输入快照保持不变；daily 第6次仅一个奖券 intent，重复完成没有 intent；特殊 farm 任务 ID 分支正确。仅合成自有数据，无私人健康记录。

本批状态：**可执行核心已交付，正式宿主接线由 root 进行**。没有修改 main/store/全局台账，没有宣称 NPC 子类、原任务数据、真实日常奖券、剧情、网络日志、任务渲染已全部接入。后续 CraftingQuest/ItemHarvestQuest 等应逐文件补真实事件条件；宿主必须持有 questJournal capability、CAS 和领取幂等同事务保护，不能用调用核心代替资源账本验证。
