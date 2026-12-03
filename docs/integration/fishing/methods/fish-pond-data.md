# FishPondData.cs 数据台账

来源路径 `StardewValley.GameData/StardewValley.GameData.FishPonds/FishPondData.cs`。从本机 ZIP 对应条目直接计算的 SHA-256 为 `625496deead08e4907407848ae59da0ea6be5fc2d3948ae4c1e821e83405fd67`，与领取清单一致。

文件为数据声明，无显式构造、行为方法和自定义访问器。需要逐项核对的行为由 [FishPond.cs 对应方法](fish-pond.md) 消费。当前 CoupleFit 使用自有鱼种目录、对所有鱼种统一的季节进度和合成验证的分段扩容规则。

| 原位置及字段 | 消费位置和行为依赖 | 当前对应与验收缺口 |
| --- | --- | --- |
| 10 `Id` | 配置条目的唯一标识，支持多来源数据整理。它和场景中的设施编号分别标识配置与实例。 | `createFishPond({id})` 只标识设施实例，`FISH` 键标识鱼种。目前尚无独立养殖配置条目和版本验证。 |
| 13 `RequiredTags` | `GetRawData` 要求鱼物品包含配置所需的标签，再选择适用规则。 | 纯规则以自身 `FISH` 键逐条验证。需明确哪些自有鱼适合哪些设施，配置匹配和拒绝理由尚无。 |
| 17 `Precedence` | `GetRawData` 在多个标签匹配项之间结合配置优先顺序与列表顺序进行确定性选择。 | 当前无规则覆盖层或同鱼多个匹配项，未来需定义明确排序与歧义校验。 |
| 21 `SpawnTime` | `GetFishPondData` 读取繁殖周期或根据鱼的价值推导缺省值，`dayUpdate` 据此推进人口或请求。 | `pond-rules.mjs` 按共享游戏日期和四季积分惰性计算。跨季与跨年已用合成用例覆盖，尚无每鱼种周期、每日落盘或价值派生路径。 |
| 24 `ProducedItems` | `GetFishProduce` 消费有顺序的产物候选记录，检查人口、资格及物品解析。 | 当前仅能主动领取同种幼鱼，有单次领取和库存溢出证据。独立产物候选表缺口详见 [产物台账](fish-pond-reward.md)。 |
| 27 `PopulationGates` | `UpdateMaximumOccupancy` 与 `TryGetNeededItemData` 读取按目标人口组织的门槛和请求候选。`ResolveNeeds` 完成后更新容量。 | `pond-habitat.mjs` 支持按成鱼门槛和项目登记物品分阶段解锁。测试覆盖 4→6、未达门槛、重复确认、库存冲突和幼鱼占位；正式配置及统一库存写入仍待整合。 |
| 31 `CustomFields` | 可选扩展字段，基础鱼塘行为未使用。 | 当前已知状态采用显式校验。扩展能力可待实际授权插件接口确定后再设计。 |

正式设施接线后，可先做项目自有的小型养殖配置，使用现有鱼种键、明确容量阶段、已存在的材料和单一可解释的容量升级请求。配置验证与正式事务验证分别覆盖未知鱼种、重复 ID、未取得材料、重复提交和满池回滚。
