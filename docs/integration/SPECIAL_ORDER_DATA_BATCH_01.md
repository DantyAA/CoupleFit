# 特殊订单与讨伐目标数据批次 01

本批及紧接补批完整读取 7 个本地反编译源文件，共 215 行、37 个字段及 6 个枚举项；这些来源不是开源授权。只创建 `game/ported/quests/special-order-data.mjs`，未接正式宿主、未修改存档或台账。复用已有 `shape` / `nullableList` / `enumValue`，不建立新库存、钱包、任务目录或世界。

## 来源证据

路径均相对 `../StardewValleyDecompiled/StardewValley.GameData/`。SHA-256 按原文件字节计算。

| 源文件 | 行数 | SHA-256 | 范围 |
| --- | ---: | --- | --- |
| StardewValley.GameData.SpecialOrders/QuestDuration.cs | 18 | `16c07d7070339fad017a49322bcd33c85b15ae78f44fedbc6c30e04fbe393f39` | 完整枚举 |
| StardewValley.GameData/MonsterSlayerQuestData.cs | 57 | `3230318b592939b8ab1596815f19c1aa7ee64d63223a8ccb71aa84f47d76982e` | 全 12 字段 |
| StardewValley.GameData.SpecialOrders/SpecialOrderData.cs | 76 | `44262f5281ae329801190e76383849e47b50fb2e300471bfd61f3ea56293473c` | 全 15 字段；随机元素默认使用本批完整类型适配 |
| StardewValley.GameData.SpecialOrders/SpecialOrderObjectiveData.cs | 22 | `863bd1f70551e41ce1b732df54b3303b7520621a6716073fb545ccb988949e7e` | 全 4 字段 |
| StardewValley.GameData.SpecialOrders/SpecialOrderRewardData.cs | 14 | `af40ebf78296debb52a794dde07b608861984120cb7a56055f8299e65e0ce5e4` | 全 2 字段 |

源类没有自定义构造器、方法或行为属性。无初始化器的引用字段为 null，int 为 0，bool 为 false；不把列表默认改成空数组，也不把 optional 误作必须非空。现有共享 schema 按 Int32 检查整数，字符串及字典值允许源 null，默认拒绝未知字段。

## 枚举

`QuestDuration` 源 7–17 行：Week=0（本周末）、Month=1（本月末）、TwoWeeks=2（下周末）、TwoDays=3（明天末）、ThreeDays=4（后天末）、OneDay=5（今天末）。`normalizeQuestDuration` 接受精确枚举名或 0–5 数值并输出数值。默认 Week；没有伪造运行时截止日期计算，实际日历/周界定由订单宿主负责。

## 逐字段映射

| 类 / 源行 | 字段 | 类型与默认值 | 执行适配及边界 |
| --- | --- | --- | --- |
| MonsterSlayerQuestData:10 | DisplayName | string null | 保留 token 文本，未翻译 |
| :13 | Targets | List<string> null | 复制并校验字符串列表；不造怪物 ID |
| :16 | Count | int 0 | Int32，不擅自补正目标数 |
| :20 | RewardItemId | string null | 保留 qualified ID，不发物品 |
| :24 | RewardItemPrice | int -1 | -1 代表禁售；不是免费售价 |
| :29 | RewardDialogue | string null | 保留 token 对话 |
| :34 | RewardDialogueFlag | string null | 已看对话 flag，不能当寄信 |
| :39 | RewardFlag | string null | 当前玩家完成 flag |
| :44 | RewardFlagAll | string null | 全玩家完成 flag |
| :48 | RewardMail | string null | 当前玩家次日信件 ID |
| :52 | RewardMailAll | string null | 全玩家次日信件 ID |
| :56 | CustomFields | Dictionary<string,string> null | 复制自定义字段，不解释模组行为 |
| SpecialOrderData:10 | Name | string null | 保留 `[key]`；需 Strings/SpecialOrderStrings provider |
| :13 | Requester | string null | 内部 NPC 名，未创建 NPC |
| :16 | Duration | QuestDuration Week=0 | 上述严格枚举适配 |
| :20 | Repeatable | bool false | 数据保存；不执行接单资格 |
| :24 | RequiredTags | string "" | 保留旧硬编码条件串 |
| :28 | Condition | string "" | 保留 GameStateQuery，不把未知条件默认成功 |
| :33 | OrderType | string "" | 源为任意字符串，不擅自限制 Qi/空值 |
| :37 | SpecialRule | string "" | 任意规则 ID，未执行 |
| :41 | Text | string null | 保留翻译及随机 token |
| :45 | ItemToRemoveOnEnd | string null | 源为 unqualified ID；不清除世界物品 |
| :49 | MailToRemoveOnEnd | string null | 不清除玩家 mail |
| :65 | RandomizedElements | List<RandomizedElement> null | 默认完整 normalizeRandomizedElement；可显式扩展 provider |
| :68 | Objectives | List<SpecialOrderObjectiveData> null | 调用下述完整字段适配 |
| :71 | Rewards | List<SpecialOrderRewardData> null | 调用下述完整字段适配 |
| :75 | CustomFields | Dictionary<string,string> null | 复制保存 |
| SpecialOrderObjectiveData:10 | Type | string null | 源运行时拼接 StardewValley.{Type}Objective，未反射实例化 |
| :14 | Text | string null | 保留翻译/token 文本 |
| :18 | RequiredCount | string null | 必须保留字符串，可能含 `{token}`，不提前转 int |
| :21 | Data | Dictionary<string,string> null | 各 Objective 解释自己的 data；本批只保存/校验 |
| SpecialOrderRewardData:10 | Type | string null | 源运行时拼接 StardewValley.{Type}Reward，未反射实例化 |
| :13 | Data | Dictionary<string,string> null | 保留奖励参数；不发金币、经验、物品或健康积分 |

## 可调用接口

- `normalizeMonsterSlayerQuestData(input={}, options={})`
- `normalizeSpecialOrderObjectiveData(input={}, options={})`
- `normalizeSpecialOrderRewardData(input={}, options={})`
- `normalizeSpecialOrderData(input={}, options={})`
- `QuestDuration`、`normalizeQuestDuration(value=0)`

均返回独立纯数据记录，不改变输入；复用共享 schema 的 `extraFields` / `preserveUnknown` 显式扩展策略。特殊订单嵌套目标/奖励采用严格字段 schema。

`normalizeSpecialOrderData` 默认调用实际 `normalizeRandomizedElement`，其 Values 默认调用实际 `normalizeRandomizedElementItem`。调用者仍可通过 `{normalizeRandomizedElement}` 提供显式扩展适配；默认路径逐层拒绝未知字段及错误类型，自定义 provider 必须返回记录，不能返回布尔值冒充。所有适配只解析数据，不进行抽签或 token 替换。

## 随机元素补批（目录剩余两文件）

| 源文件（同 SpecialOrders 目录） | 行数 | SHA-256 | 完整字段映射 |
| --- | ---: | --- | --- |
| RandomizedElement.cs | 14 | `5b3cd7cef644be143dafaab75dd561c3a731b7150677129d8bbb2067488aa253` | :10 Name string=null；:13 Values List<RandomizedElementItem>=null |
| RandomizedElementItem.cs | 14 | `2fc10a740fd0f548ceaf38b7841d316513b977dbdc025f933d9271b511b2c9d0` | :10 RequiredTags string=""（Optional）；:13 Value string="" |

两类均无自定义构造器、方法或行为属性；源 Remarks 说明多项匹配时随机取一个，但类本身不执行过滤或随机。现导出 `normalizeRandomizedElement(input={}, options={})`、`normalizeRandomizedElementItem(input={}, options={})`；Values=null 与 [] 保持区别。RequiredTags/Value 只校验 nullable string，保持源显式 null 语义，不擅自将条件认作已满足。至此 SpecialOrders 目录实际 6 文件全部完成数据类型适配；目录外 MonsterSlayerQuestData 另计 1 文件。

## 未接入范围与后续

数据适配已可执行；正式特殊订单板、接单/重复资格、截止时间、Objective/Reward handler、联机共享任务、旗标/信件/结束清除、NPC/本地化与随机元素运行流程均未接入。MonsterSlayerQuestData 是公会累计目标定义，不等同已有 SlayMonsterQuest 的每日讨伐任务，不能直接混算进度或奖金。本批没有将健康评分混入战斗/任务奖励。

随机元素两类已补齐，非空数据不再缺默认类型 provider。下一步在真实 quest 宿主接随机候选条件/抽样与目标/奖励 handler。未知条件或任意类型不得伪造成功。

## 必要验证（每批一次）

执行一次 Node 合成默认值/序列化 smoke，结果 `PASS special-order defaults/enum/nested serialization/provider boundary`：验证 6 枚举、Week/false/空串/null 默认、RewardItemPrice=-1、RequiredCount token 字符串、嵌套数据 JSON 往返、输入无别名修改、首批缺 provider 拒绝（补批现已由默认完整类型适配替代）、未知字段/非法枚举拒绝。未运行测试矩阵，未测试原版目录/世界或真实私人数据。

补批仅执行一次纯检查，结果 `PASS randomized-element source defaults/nested schema/serialization/extension`：验证两个类型全部默认值、非空 Values 默认逐层适配、JSON 往返、输入独立、错误字段/值拒绝及显式扩展 provider。未新增测试矩阵或宿主改动。
