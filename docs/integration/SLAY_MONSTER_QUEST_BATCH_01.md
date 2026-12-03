# SlayMonsterQuest 纯流程，第 1 批

2026-12-04。完整读取本地 `Stardew Valley/StardewValley.Quests/SlayMonsterQuest.cs`，340行，SHA-256 `4692587f6c95557a9b9b7b4630a0495f3e3ce51f862cf05e3a79d19decbd777f`。来源不是开源授权。仅新 `game/ported/quests/slay-monster-quest.mjs`；没有怪物世界、战斗系统、NPC/翻译表或新奖励钱包，未改Quest/Description/其他runtime/store/台账。

## 精确字段与逐成员（7 个签名）

早报“8方法”是人工计数误差，实际源为以下7签名：

| 源行号 / 成员 | 可执行映射与状态 |
| --- | --- |
| 13–38 targetMessage、monsterName、target、monster、numberToKill、reward、numberKilled、parts、dialogueparts、objective | 完整plain字段；前三描述字符串/monster/objective默认null，三个数0，两个列表[]；继承createQuestState、subclass=SlayMonsterQuest、questType4 |
| 40 SlayMonsterQuest() | createSlayMonsterQuest(fields)，不生成怪物/任务/奖励 |
| 45 initNetFields | 9 Net字段plain映射；targetMessage不是Net字段，不伪造Netcode/XML |
| 57 loadQuestInfo | loadSlayMonsterQuestInfo：动态RNG预热→target已知早退→原mine阶梯候选→生成数量/reward→真实monster描述provider→三模板组/特殊对话→跨玩家Wizard邮件资格回退→reward末段/objective |
| 228 reloadDescription | reloadSlayMonsterDescription：空描述才load；parts/dialogueparts逐项用现Description拼接；没有dialogue且有Quest id时实际raw字段9非空回退 |
| 259 reloadObjective | reloadSlayMonsterObjective：有进度或无id才处理；未够数量更新13770描述，现objective非null才渲染，不覆盖id静态0进度目标 |
| 274 isSlimeName | isSlimeName，大小写敏感包含Slime/Jelly/Sludge |
| 283 checkIfComplete | checkSlayMonsterQuest：kill进度/目标NPC结算/probe/共享questComplete；真实返回值与进度匹配分开 |

## 随机/生成与描述分支

`warmSlayQuestRandom` 忠实保留源for条件 **每轮重新** Next(1,100)，循环体再Next()，不能提前抽一次循环数。该预热发生于target早退之前。源判断是只读NetRef本身`monster != null`，该容器构造后恒非null，所以实际只要target非null就返回；本模块不会错误地因monster值null重新生成整份任务。

slayPossibleMonsters读取真实getAllPlayerDeepestMineLevel：<39 Green Slime，>10追加Rock Crab、>30追加Duggy；39..78 Frost Jelly、>70追加Skeleton、Dust Spirit；>=79 Sludge/Ghost/Lava Crab/Squid Kid。这只是源候选常量，不是原版怪物目录或已生成地图实体。没有mine provider即拒绝。

数量与reward仅在monsterName为空或numberToKill==0时按源生成：三种slime4..10向下取偶数、单价60/85/125；Rock/Lava Crab2..5单价75/180；Duggy/Ghost2..3单价150/250；Squid Kid1..2单价350；Skeleton6..11单价100；Dust Spirit10..20单价60；default3..6单价120。已提供monsterName且数量非0时保留原数量/reward。Duggy临时Clint/13711随后被默认Wizard模板覆盖，按实际源执行，不把不可达叙述误接Clint。

Frost Jelly/Sludge调用createMonster('Green Slime',{x:0,y:0})后重命名描述；其他直接对应名字，生成结果仅为可序列化描述模型，标runtimeType=Monster交给Description读取真实本地化。没有createMonster provider时明确拒，不创建战斗怪物。

模板key分支全部实现：slime组Lewis/13723+13725/27/28与随机13730..44对话；crab组Demetrius/13747/13750；其他Wizard/13752+随机13755..57/13760。Wizard须doesAnyFarmerHaveMail真实跨玩家资格，否则Lewis/13764/13767。尾部FishingQuest.13274奖励说明及SlayMonsterQuest.13770初始'0'目标均保留。实际所有文本必须loadString，未包含原版译文。

随机API支持nextInt三个源overload：()、(max)、(min,max)，以及nextBool()；或显式rng[0,1)便携回退。若需与源种子序列一致须注入真实对应adapter，不能声称Math.floor随机与.NET二进制序列相同。

## 完成/奖励/探测语义

checkSlayMonsterQuest(state,{npc?,monsterName?,probe},context)→`{state,matches,returnValue,completed,intents}`。

- 无NPC时事件monsterName缺省Green Slime；源大小写敏感substring匹配，id='15'额外接受任意slime名。每事件只+1并clamp到numberToKill，number1/number2/item参数不用于此子类。
- **击杀分支原bool总是false**，即使最后击杀已触发自动questComplete；matches表示确实命中进度，不能把returnValue=false当成未记数。probe命中仅matches=true，原state和intents不变，不造monster、不发奖励。
- 够数且target为null或字符串'null'时直接共享questComplete；源这里不把reward赋给moneyReward，本模块不偷偷补发钱。
- 够数且有目标时只生成“找NPC”objective和jingle1，不完成；实际getNpc必须存在。未够数且monster描述为空时才补描述provider。
- NPC姓名吻合、IsVillager严格true且够数，probe返回true但不修改；实际结算先reloadDescription/对话，把reward赋给既有moneyReward，再共享questComplete，最后draw-npc-dialogue。moneyReward是原Quest待领取值，**不是**直接给现经营币，更不是健康分。
- 所有Quest/stat/mail/PrizeTicket/new quest均保持原共享Quest intents；daily context要求真实authority，不能通过本纯核心自行落实或二次发奖。完成后重复事件返回false且没有intent。

## provider与剩余范围

基础纯进度只需已有state及事件；补描述需要createMonster；等NPC需要getNpc；生成另需RNG、mine级别、loadString、跨玩家邮件资格。reload需要Description的loadString/getNpcDisplayName等（npcDisplayName可作为别名）；未知provider明确抛SLAY_PROVIDER_REQUIRED。已配置fixed任务可使用自己的description/targetMessage与真实NPC名字，无需导入原NPC世界。

root后续需将一次真实杀敌事件/事件ID幂等、任务状态及Quest奖励intent与农场既有快照同事务。当前没有正式战斗、地图怪物、击杀事件源、NPC联机、XML/Net字段同步；本文件不能登记为已能在游戏打怪或领取赏金。Source字体/原图集从未引入。

## 唯一必要证明

一次纯生命周期链PASS：probe命中不加进度/不发intent；两次实际Green Slime事件从0→1→2，满额只产生找自有NPC目标且moneyReward仍0；自有villager对话后完成且moneyReward=120，原输入不变、重复完成无intent。附同条证明已有target时预热调用精确为Next(1,100)、Next()、再次Next(1,100)，而后早退。未跑生成矩阵/浏览器，不把source模板key或monster描述provider称为真实怪物世界。
