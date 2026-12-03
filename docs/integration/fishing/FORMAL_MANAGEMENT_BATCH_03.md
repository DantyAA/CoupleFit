# 正式鱼塘请求、扩容及鱼卵用途（2026-12-04）

本批延续统一农场鱼资源权威，复用已交付的 `pond-habitat`、`pond-management-transactions`、`pond-management-controls`、`projectPondPanel`、`createFishPondPanel` 和真实机器运行时。没有第二套鱼数量，也没有新增存储键。

## 正式循环

- 鱼塘初始4格。满4条成鱼时，向实际农场库存请求胡萝卜3个，确认后同一次保存扣菜并扩至6格；满6条时请求南瓜2个，扩至8格。材料和阶段是CoupleFit自有配置，不是原版掉落表。
- `fishery`内部schema2新增 `habitats`。旧schema1按空扩容投影读取，首次成功鱼交易才保存新结构；不赠鱼或请求材料。转移、幼鱼、日切、场景及回收都使用同一真实容量。管理回调重新计算请求并核对塘、栖息地、设施、材料和农场修订；不足或旧报价不保存。
- 鱼卵仍在同一次日切中产生，手动领取到 `fishery.produce.pond_roe`。现成腌制罐新增自有「熟成鱼子酱」：1份鱼卵、2个游戏日、1份成品。通过已有MachineData load/advance/collect执行，鱼卵实际消耗和机器持有输出在同一农场写入。
- 熟成鱼子酱可从既有工坊出售，获得40经营币。`WORKSHOP_PRODUCTS` 动态投影进入现ObjectData registry，因此机器输出的基础价格来自同一产品目录。没有健康积分支出。
- 工坊schema2的九产品只读迁移为schema3，新增 `aged_roe:0`；原机器任务和已持有输出完整保留，不重抽、不再扣原料。旧schema1的已付固定任务仍走原兼容恢复逻辑。

## 源证据与数据层消费

实际源 `Stardew Valley/StardewValley.Buildings/FishPond.cs`，SHA-256 `317fbc181deabe5aa1ea39a7fa9e194a84dad4f48022faee8c9ed078699be6d9`：

| 源位置 | 实际行为 | 本批状态 |
| --- | --- | --- |
| 206–226 `GetRawData` | 匹配全部tags，更小Precedence优先，同值保留首项 | peer `selectPondSpeciesProfile`已修复相反规则，并委托正式 `selectFishPondData`；原相关断言保留并改为验证源语义 |
| 149–167 `UpdateMaximumOccupancy`；779–817 `TryGetNeededItemData` | 满塘时检查max+1门槛，挑选请求物品及数量 | 本批自有4→6→8请求使用正式schema的PopulationGates派生；不声称移入原版完整门槛表 |
| 288–323 交物；408–428 `ResolveNeeds` | 原版逐件交付，完成后解门槛、重置繁殖计时并奖励钓鱼经验 | 本批复用peer一次性交齐真实材料的原子确认；逐件部分交付、经验及原版庆祝对话尚未接入 |
| 228–250 `GetFishProduce` | 按表顺序挑首个满足人口且概率通过的产物，特殊鱼卵使用鱼种实例，ItemQuery解析 | 自有每鱼种至多一个鱼卵候选来自正式Reward schema；原版多项查询、风味鱼卵实例尚未接入 |
| 586–649 `dayUpdate` | 实际游戏日推进、生成产物、繁殖及请求 | 沿用现有明确的季节点数繁育及稳定日生产；原版按价格推断SpawnTime、额外鱼卵滚动和金动物饼干倍增尚未接入 |

主端新增 `game/ported/data/fish-ponds/` 两个数据schema由本批正式宿主消费。`POND_PROJECT_DATA`以真实自有六鱼种生成7字段profile和5字段Reward，包含tags、门槛、产物和明确的生长扩展标记；扩容材料由PopulationGates派生，日生产调用源优先级选择器后读取规范化ProducedItems。没有捏造不存在的原版目录数据。`SpawnTime:-1`当前仅规范化保留，尚不替代项目已保存的季节点数成长。

## 必要证据

- 一条统一农场守恒链通过：旧鱼6→投4→胡萝卜3扣至0扩6→再投2→南瓜2扣至0扩8→真实日切产卵2→领取→机器实际耗卵1、2日完成→收1成品→售出获40经营币；旧鱼键和健康哨兵未变。旧工坊schema2读取补0但原始字节不写。日志 `/tmp/couplefit-pond-management-proof.log`。
- Vite构建通过4.92秒，日志 `/tmp/couplefit-pond-management-build.log`。
- 原优先级相关3条用例验证保留，日志 `/tmp/couplefit-pond-precedence-proof.log`。
- 唯一Chromium手机尺寸室内实际链通过：真实门口进屋→点击缸自动靠近→选择第1格与银光小鱼→放入后鱼篓1→0→关闭查看缸→再点击并取回→重载，鱼篓1、三槽空、fishery schema2、健康哨兵keep、pageerror0。日志 `/tmp/couplefit-fish-tank-live.log`，截图 `/tmp/couplefit-fish-tank-live.png`（已目视）。未追加矩阵。

FishPond整个类尚未完整转译，本批只能标正式管理和真实加工用途接入。多级原版请求、特殊鱼事件、水色、金饼干、钓鱼经验、ItemQuery多产物和真正跨设备事务仍是后续缺口。
