# ResourceCollectionQuest 第 01 批

完整读取本机 `Stardew Valley/StardewValley.Quests/ResourceCollectionQuest.cs`，245 行，SHA-256 `eae0789b82d4a74a9281884b329ff78cf3190a779775430682718e7c0be837dc`。1 构造器、5 方法，共 **6 行为成员**，另 9 个子类 Net 字段。来源为既有本地反编译目录，许可边界沿用来源审计，不称为开源。未复制任务文本、NPC 对话或素材。

实现 `game/ported/quests/resource-collection-quest.mjs`。先调查项目已有任务模块，直接复用 `quest.mjs` 的状态/完成/领取语义和 `description-element.mjs` 的嵌套文本解析，不新增第三套任务存储、钱包、文本器或任务库。现有模块缺此“先采集再找发布者”的子类流程，因此补纯规则层。

## 字段与 API

`createResourceCollectionQuest(fields)` 在 base Quest 默认值上设置 `subclass:'ResourceCollectionQuest'`、`questType:10`，原子类字段：

| 源行 | 字段 | 默认及语义 |
|---:|---|---|
| 12 | target | null，任务发布 NPC 内部名；非所有者账户 ID |
| 16 | targetMessage | null，回交时对话文本 |
| 20 | numberCollected | 0，本任务已采集量，不是背包总量 |
| 24 | number | 0，所需采集数 |
| 28 | reward | 0，回交才转入 base moneyReward |
| 32 | ItemId | null，qualified ID；XML 名 resource，不另建 resource 字段或余额 |
| 35 | parts | []，DescriptionElement 列表 |
| 38 | dialogueparts | []，发布者回复 DescriptionElement 列表 |
| 42 | objective | null，DescriptionElement 引用值 |

- `checkResourceCollectionQuest(state,{n|npc=null,item,amount=-1,probe=false},providers)` 返回 `{state,intents,matched}`。item 使用真实 `qualifiedItemId` 或源 `QualifiedItemId`；不将未限定裸 ID 自动当资源。源 number1/monsterName 未被使用，不虚构行为。
- 采集匹配：未完成、没有 NPC、item ID 相符、amount != -1、尚未达标；非 probe 时 `numberCollected=min(number,old+amount)`，发 pingQuest。达标后调用 `getCharacterFromName(target)`，设置“回交 NPC”目标元素，发 jingle1。**本分支即使达标仍返回 matched=false**，不完成、不发金币、不扣背包材料。宿主仅可传真实合法采集正数；核心不擅自改变源 amount 负数（除 -1 哨兵）行为。
- 回交匹配：NPC 是村民、Name 等于 target、已达标。probe 只返回 true；正常时有序 pushNpcDialogue→reward 赋 moneyReward→复用 base questComplete→drawNpcDialogue。已 completed 时再次调用无 intent，matched=false。
- `loadResourceCollectionQuestInfo(state,p)`：完整随机模板计算、奖励计算、嵌套 DescriptionElement 构建，非空 target 或 gameMode6 立即返回。其余必须传真实 gameMode、nextInt（匹配 C# Next 的 0/1/2 参数）、nextBool、getAllFarmers、createItem、loadString，矿深分支还需 getAllPlayerDeepestMineLevel。缺依赖明确异常，不生成假玩家、矿深或 NPC 世界。
- `reloadResourceQuestDescription` / `reloadResourceQuestObjective` 重用真实 DescriptionElement provider。`resourceQuestProviders(p)` 返回可合并给基类 lazy 属性的 reload hooks。
- `RESOURCE_QUEST_NET_FIELDS` 为基类15+子类9字段列表，仅描述，不声称提供 Netcode。

## 逐方法映射

| 源行 | 源签名 | 可执行对应 / 分支 |
|---:|---|---|
| 45 | ResourceCollectionQuest() | createResourceCollectionQuest；原默认与 type10 |
| 50 | initNetFields() | RESOURCE_QUEST_NET_FIELDS；24字段描述；联网依赖未接 |
| 62 | loadQuestInfo() | loadResourceCollectionQuestInfo；target/gameMode 早退、随机调用序列、最高技能、6资源分支、奖励、文本/目标构建 |
| 171 | reloadDescription() | reloadResourceQuestDescription；空描述触发初始化；parts 或 dialogueparts 空则保持；各自按序拼接 |
| 195 | reloadObjective() | reloadResourceQuestObjective；未达标创建 item 与数字目标，已达标保留回交目标，再复用文本加载 |
| 208 | checkIfComplete(NPC,int,int,Item,string,bool) | checkResourceCollectionQuest；completed/采集/probe/达标/回交及 base 完成顺序全部保留 |

### 随机模板细节

初始化先 Next(6)*2，随后源循环 **每次条件都重新 Next(1,100)** 并在循环体 Next()；未擅自缓存循环次数。数字计算保持源“部分先计算 reward 再调整 number”的顺序。

| randomResource | 原 item ID / 发布者 | 配额与 reward |
|---:|---|---|
| 0 | (O)378 / Clint | 20+mining*2+Next(-2,4)*2，先 reward=*10，再配额向5余数取整 |
| 2 | (O)380 / Clint | 15+mining+Next(-1,3)*2，先 reward=*15，再 float32 0.75 和向5调整 |
| 4 | (O)382 / Clint | 10+mining+Next(-1,3)*2，先 reward=*25，再 float32 0.75 和向5调整 |
| 6 | 深度>40 为 (O)384，否则378 / Clint | 8+mining整数除2+Next(-1,1)*2，先 reward=*30，再 float32 0.75 和向2调整 |
| 8 | (O)388 / Robin | 25+foraging+Next(-3,3)*2，先向5调整，reward=*8 |
| default | (O)390 / Robin | 25+mining+Next(-3,3)*2，先向5调整，reward=*8 |

矿石描述含 Next(4) 分支、rand3 三段对话，其余随机 Choose/NextBool 嵌套；木石描述含另一组嵌套和 Choose。只保存源翻译键与替换参数，真实内容由宿主提供。原世界 item ID 仅用于显式 provider 初始化，不强行映射为项目 driftwood/pebble。

## 必要证明、真实接入状态

唯一合成链 PASS：自有任务 (O)driftwood/数量3/reward15 → probe 保持0 → 真实采集4封顶3且不完成 → 自有发布者村民回交才完成 → moneyReward15 → 再次回交无 intent → base 领取后不可再取；输入快照未改。无私人数据，无真实原版 NPC 文本，无扩展测试矩阵。

本批 **纯规则已交付，root 负责正式 explorationGather 与任务回交宿主**。未修改 store/main/全局台账。随机模板函数可执行但当前没有原矿深/Clint/Robin/原资源目录世界，属于 adapter-not-integrated；没有将其算成正式原版日常任务。NPC/对话、奖券、统计等 base intents 也需明确宿主。每日推进、到期移除不属于此文件，不凭空添加漏玩惩罚。项目入口必须校验真实资源事件、数额、CAS 与同快照金币领取；健康评分与积分不参与此子类奖励发放。
