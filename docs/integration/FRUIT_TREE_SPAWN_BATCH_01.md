# 果树产物接共享物品查询批次 01

2026-12-03。本批修改 `game/fruit-tree-host.mjs`，不改 main/building/farmcalendar、果树数据schema或共享求值器，不新增存档键。反编译文件是用户提供的语义参考，不描述为开源授权代码。

## 原流程与这次实际改动

完整核对本批相关源调用：`FruitTree.cs` 593–645，`ItemQueryResolver.cs` 801–968。源果树按下列顺序：

1. TryAddFruit 检查树桩/成年/季节或雷击例外/最多3份。
2. 顺序遍历 Fruit，Chance → Condition（地点、玩家null、input null，忽略季节时排除对应季节query）→ 显式 Season。
3. `TryResolveRandomItem(drop, new ItemQueryContext(Location,null,null), avoidRepeat:false)`；随机项选择、查询过滤、栈数量、修正器和其余字段由共享 ISpawnItemData 求值。
4. 若解析出物品，**最后用果树 GetQuality 覆盖其品质**。成功第一个条目后停止，不把全部匹配条目累计成奖励。

现 `applyFruitTreeHostCommand` 正式跨日 settle 已将原硬编码 `resolveItem:drop=>({id:drop.ItemId,stack:1,quality:0})` 替换为 `resolveFruitTreeSpawnItem`，直接调用 Tree agent 提供的 `ported/items/item-query-resolver.mjs::resolveSpawnItem`。未复制第二通用解析器。core 保留原 Chance/Condition/Season/首个成功及末尾年龄品质覆盖，host 提供同一果树日 RNG 给查询阶段，实际产物栈会进入既有树上 fruits、摇落计划和同一建筑背包事务。

## API/真实物品目录

- `FRUIT_TREE_ITEM_CATALOG`：现真实自有 cherry，默认 count1、quality0、objectType true、maxStack999。目录不存在的字面ID不制造通用占位物品。
- `createFruitTreeRegistryItem(id)`：只查 own property，克隆真实条目；未知返回null。
- `resolveFruitTreeSpawnItem(drop,{rng,checkCondition,queryResolvers,createItem,location,onError})`：复用共享 ItemId/RandomItemId/MinStack/MaxStack/StackModifiers、Quality/QualityModifiers 等；输出果树 core 的 `{id,stack,quality}`，quality随后由core覆盖。
- 正式 host 新增可选 `itemQueryResolvers` 和 `createFruitItem` provider，给注册的非literal查询和真实物品目录扩展使用。未注册查询/物品不会偷偷退成 cherry。
- 果树source没有formatItemId、inputItem或avoidItems；本适配同样不注入虚构上下文，`avoidRepeat:false`、inputItem:null、player:null。PerItemCondition传真实候选 item 与地点；Literal分支的原特殊处理由共享解析器保留。

## 拒绝丢失实例信息

当前果树背包是 itemId@quality → count，不能保存可学习配方、工具、戒指、ModData、定制内部名或displayNameFormat。共享求值器能执行这些字段，但果树 host 检测这些结果时给出 `FRUIT_INSTANCE_INVENTORY_REQUIRED`，**不去掉字段后冒充完整物品**，不创建奖励。

源解析失败会写错误并让本候选返回null。此处正式 settle 将错误保存为 `lastOutcome.effects` 中的 `fruit-item-query-error`（query、code、message、树id、游戏日），返回null继续下一个Fruit候选；未提供 onError 的独立调用会抛异常供宿主处理。完整原query函数库尚未批量转译，注册provider只负责真实已实现query，不能据此声称任意原查询字符串都能执行。

## 必要验证

仅一条合成链路 smoke：成熟树 → RandomItemId选择真实cherry → MinStack2/MaxStack3采2 → Multiply2 → 树上stack4 → 源末尾GetQuality将配置quality4覆盖为树龄quality0 → 摇落count4 → 再摇0。输入原树不变；未知目录返回null。PASS。未跑矩阵/全套，未触碰真实存档或健康数据。

## 状态

已正式替换旧stack1消费路径；现自有目录只有单份cherry，默认玩家行为仍一日一份，复杂栈数据通过同一执行路径可用。未完成完整物品query函数库、元数据实例仓储、全原数据目录/素材、跨设备上下文。共享求值器文件归 Tree agent；本批不重复计为第二个完整源文件转换。
