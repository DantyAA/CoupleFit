# SpecialOrder 奖励 7 文件可执行批次

完整读取本地反编译 `Stardew Valley/StardewValley.SpecialOrders.Rewards/` 下以下 7 源文件，共 276 行、22 个构造器/方法、12 个实例字段与 1 个 NetFields 属性。来源不是开源授权。本批只交付 `game/ported/quests/order-rewards.mjs` 和本文档，不修改钱包/存档/健康数据/台账，不包含原游戏物品目录、NPC/剧情文本或贴图。

## 来源与完整性

| 文件 | 行数 | 原字节 SHA-256 |
| --- | ---: | --- |
| OrderReward.cs | 36 | `521b74074b4f56dda5d9b8e6fc2db2bb6af3bfa26e0f52d74101f69e58fd88d1` |
| MoneyReward.cs | 31 | `5f8873db645a4a22f550694c977fcdac8567f80e52242eda36a6f7b72e85e164` |
| GemsReward.cs | 25 | `f21e9125ecafb3600431f61bb706848822790923349e63b8fb5a285868adfb28` |
| ObjectReward.cs | 34 | `a9602059abc3e99e50429a7bb90965e43a4816340adde3128d4a032671e236dd` |
| FriendshipReward.cs | 45 | `255e2e7ccba89ed7ea672e30b0ce705c96cbf109d64b70acc50e72d9fe9e5ee3` |
| MailReward.cs | 74 | `c373488390d90fb2055d5622af78e429e711b634bc568efe591e24b19df24ff1` |
| ResetEventReward.cs | 31 | `6f049d4454956d3af9a87fa920b20c6bc481c02d8155e68382e6f28af7c0812c` |

补充依赖只**部分读取**，不计完整转换：

- `StardewValley.SpecialOrders/SpecialOrder.cs` 全文件 1218 行，SHA `2f3697830dedfe9158396d299954dadaebf33aecbe21f60bdcfe6947416d2412`；本批看 1168–1218 行（GetMoneyReward/OnMoneyRewardClaimed 等），未声称全类完成。
- `StardewValley/ArgUtility.cs` 全文件 757 行，SHA `e8633e91d1c0d11d8e1d3a8f9ff5f75cf2cbd875cc5c5dfccf2b8c060e6ef741`；本批看 1–30 行，实际依赖 SplitBySpace:15–18（只按 ASCII 空格拆分并丢空项，不把 tab 当空格）。

## 接口

```js
const initial = createOrderReward('Money'); // 也接受 MoneyReward
const state = loadOrderReward(initial, order, {Amount:'101', Multiplier:'1.25'}, {
  parse: (text, order) => order.parse(text),
});
getRewardMoneyAmount(state); // 126，float32 计算后截断
const {state: unchangedCopy, intents} = grantOrderReward(state, context);
// Money 的 intents=[]，领取金币须由订单宿主单独处理。
```

导出 `ORDER_REWARD_TYPES`、`ORDER_REWARD_NET_FIELDS`、`getOrderRewardNetFields`、`createOrderReward`、`loadOrderReward`、`getRewardMoneyAmount`、`grantOrderReward`。状态 discriminator 为 `Order/Money/Gems/Object/Friendship/Mail/ResetEvent`。所有流程返回独立数据；没有自行标记奖励已领，宿主必须在正式订单单事务中校验参与者/完成/防重领并应用 intents。

Load 文本复用宿主实际 `context.parse(text,order)` 或 `order.Parse/parse(text)`，缺失明确拒绝，不把未知 token 当解析成功。Int32 为严格有符号十进制，float32 使用 fround；`context.parseFloat` 可注入实际源文化格式解析，默认只接受小数/指数文本，不默许 JS hex/空串。源溢出浮点转 int 的运行时未定义区域明确拒绝，未编造金额。

## 全成员映射

| 源成员 / 行 | 行为与字段 | 可执行对应 / 边界 |
| --- | --- | --- |
| OrderReward.NetFields :16 | 名称 OrderReward，XmlIgnore | getOrderRewardNetFields 返回本地描述与 `isNetworked:false`；不是 Netcode/XML |
| OrderReward() :19 | 调 InitializeNetFields | createOrderReward |
| OrderReward.InitializeNetFields :24 | SetOwner(this) | 字段描述 owner；不伪造网络对象 |
| OrderReward.Grant :29 | 空实现 | 基类 intents=[]；这是源真实 no-op |
| OrderReward.Load :33 | 空实现 | 基类保持状态；不假需数据 |
| MoneyReward.amount :8 / multiplier :10 | NetInt 0 / NetFloat 1 | 纯 amount / float32 multiplier |
| MoneyReward.InitializeNetFields :12 | 注册两字段 | ORDER_REWARD_NET_FIELDS.Money |
| MoneyReward.GetRewardMoneyAmount :18 | `(int)((float)amount * multiplier)` | getRewardMoneyAmount；两次 fround，向零截断 |
| MoneyReward.Load :23 | Amount 必填 order.Parse→int；Multiplier 可选 Parse→float | load；缺 Multiplier 保留当前值，不重置 |
| GemsReward.amount :8 | NetInt 0 | amount=0 |
| GemsReward.InitializeNetFields :10 | 注册 amount | descriptor |
| GemsReward.Load :16 | Amount 必填 Parse→int | load |
| GemsReward.Grant :21 | 当前玩家 QiGems += amount | `{type:'addQiGems',amount}`；不改健康积分 |
| ObjectReward.itemKey :9 / amount :11 / objectInstance :14 | "" / 0 / null；objectInstance 标 NotNetField | 保存对应纯数据，实例复用 cloneItemInstance；不注册非 net 字段 |
| ObjectReward.InitializeNetFields :16 | itemKey/amount | descriptor |
| ObjectReward.Load :22 | Parse Item/Amount；new Object(itemKey,amount) | 必须 createObject(itemKey,amount)，创建真实普通 Object 类型实例；不复制 ItemQuery 或物品目录 |
| ObjectReward.Grant :29 | 重新 new Object，addItemByMenuIfNecessary | 同 provider 重新构造，输出 `{type:'addItemByMenuIfNecessary',item}`；不用 Load 缓存替代；背包溢出交宿主处理 |
| FriendshipReward.targetName :10 / amount :13 | NetString 默认 null / NetInt 0；XML targetName/amount | 纯同名字段；无 XML 兼容承诺 |
| FriendshipReward.InitializeNetFields :15 | targetName/amount | descriptor |
| FriendshipReward.Load :21 | TargetName 缺失用 order.requester；Amount 缺失用 "250"；均 Parse | load；无 NPC/数值编造 |
| FriendshipReward.Grant :37 | 查 NPC，非 null 才 changeFriendship | 必须 getCharacterFromName(name)；返回 null 则真 no-op，否则 changeFriendship intent |
| MailReward.noLetter :9 / grantedMails :11 / host :13 | true / [] / false | 同名纯字段 |
| MailReward.InitializeNetFields :15 | 注册三字段 | descriptor |
| MailReward.Load :21 | MailReceived 必填 Parse→SplitBySpace→AddRange；NoLetter/Host 可选 Convert.ToBoolean | load；重复 Load 累加而非清空；bool 大小写不敏感/trim，null→false |
| MailReward.Grant :35 | Host 门控、新日同步即发/普通次日发、ClintReward 特判 | 详见下节，逐项有序 intents |
| ResetEventReward.resetEvents :10 | []；XmlArrayItem("int") 但实际 NetStringList | string[]，不把 ID 强转 int |
| ResetEventReward.InitializeNetFields :12 | 注册 resetEvents | descriptor |
| ResetEventReward.Load :18 | ResetEvents Parse→SplitBySpace→AddRange | 重复 load 保留累加 |
| ResetEventReward.Grant :24 | foreach Remove(eventsSeen) | 每项 `{type:'removeEventSeen',eventId}`，保留重复调用顺序 |

## Money 与多人语义

MoneyReward **没有覆写 Grant**，因此 Grant 不发金币。不是“每次完成直接 Amount 入账”。GetRewardMoneyAmount 也没有按玩家数乘除。部分读取的 SpecialOrder.GetMoneyReward:1168–1182 是遍历所有 MoneyReward 加总并缓存；OnMoneyRewardClaimed:1203–1207 只移除当前玩家 UniqueMultiplayerID 并触发空参与者清理。参与者是否有领取资格、实际钱如何支付由订单/任务 UI 宿主负责，本模块不新增多人均分规则或独立领取账本。

## Mail 分支精确规则

- `host=true` 时必须提供 `isMasterGame`；非 master 直接跳过所有邮件，无副作用。
- 获准执行且列表非空时必须给 `newDaySyncHasInstance`。true 输出 `addMail`；false 输出 `addMailForTomorrow`。
- **即使 host=false，源所有 addMail 仍 sendToEveryone=true**，不可擅自改为当前玩家。
- 普通次日分支遇到 `ClintReward` 且当前 player.mailReceived 已含同名：先输出 `removeMailReceived('ClintReward2')`，再以 ClintReward2 寄出；此时必须给真实 mailReceived（array/Set）。同步即发路径不做此转换。
- 所有邮件 intent 保留 noLetter，禁止把旗标自动做成可读信件；宿主应用顺序与原调用一致。

## 真实边界

source Object 构造器、NPC 查找、订单文本解析、Netcode、XML、齐钻余额、邮件次日队列与完成领取事务均依赖现有正式宿主。createObject 应使用现 registry 的普通 Object 实例工厂并保留元数据；provider 返回未知/缺失实例会由共享 cloneItemInstance 拒绝，不假造报错物品或无声吞物。奖励 intents 不是已应用奖励，不能 UI 标记已到账。本批不自带游戏数据或引入战斗/剧情世界。

## 唯一必要证明

一次 Node 纯检查通过：`PASS order-reward load/plans/money/mail source branches; no wallet mutated`。覆盖 Money 101×1.25→126 且 Grant 不发钱、Object load/重新构造输出数量守恒、Friendship 默认 requester/250、Mail 非 master 跳过与 ClintReward 次日分支、ResetEvent 重复顺序、Gems intent、base no-op。未改真实余额，未跑矩阵。
