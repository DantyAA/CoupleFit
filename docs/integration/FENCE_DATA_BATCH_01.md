# FenceData 完整目录数据批次 01

2026-12-04。先读取全局来源台账确认 `StardewValley.GameData.Fences/FenceData.cs` 为pending-analysis，再列目录：实际只有 **1 个源文件，58行 / 4057字节**；SHA-256 `232601a93e211fad19b60e89894251da5b990b37bf30f14ad2f9303b3dbb59d5`。已完整读取。用户提供的是反编译参考，不称开源授权。

输出 `game/ported/data/fences/fence-data.mjs`、index；既有 `game/ported/terrain/fence.mjs::normalizeFenceData` 已正式委托新runtime adapter，保持FenceError/INVALID_FENCE_DATA错误契约。没有改全局台账或fence-host/main/stores/动物/鱼塘文件。

## 全字段与默认/null

|源声明行|字段|源默认/验证|
|---:|---|---|
|11|Health|Int32 CLR默认0；不把源默认误记为100|
|16|RepairHealthAdjustmentMinimum|float默认0，有限数|
|21|RepairHealthAdjustmentMaximum|float默认0，有限数|
|24|Texture|string null|
|27|PlacementSound|string null|
|31|RemovalSound|string null；实际移除声回退仍由现core消费|
|36|RemovalToolIds|显式new List，即[]，允许源引用null|
|41|RemovalToolTypes|显式[]，允许源引用null|
|45|RemovalDebrisType|Int32默认14|
|49|HeldObjectDrawOffset|Vector2(0,-20)；source shape映射{x,y}|
|53|LeftEndHeldObjectDrawX|float默认-1|
|57|RightEndHeldObjectDrawX|float CLR默认0|

字段验证复用现Machines shape和WildTrees scalar，未复制另一通用框架。此源类无显式方法/构造器/行为属性，所有12数据字段均执行校验，不是空interface。

## 正式既有core兼容

源Health默认0是CLR空对象默认，现真实围栏玩法/已有normalizer在缺省时使用100，不能直接把空目录配置变成已坏的围栏。`normalizeFenceDataForRuntime` 明确保留Health100兼容默认，并执行现health>1、修理范围/总血量约束。

源Vector2对外data层映射{x,y}；既有core/render契约使用大写{X,Y}，runtime adapter校验既有shape并转回大写，不改挂灯或门绘制位置。null移除工具列表按旧runtime视为空[]；真实字符串ID/类名继续用原identifier限制。source Health/RemovalDebrisType严格Int32，此前假想浮点Health虽被旧finite校验放过，现不再当合法源元数据；实际目录整数100等没有行为变化。

唯一必要smoke PASS：当前真实FENCE_CATALOG木栏/门全部配置与{}，新runtime结果和旧normalizer deepEqual；源Health0、runtime默认100、Vector2映射明确验证。随后只替换委托并检查语法，不跑矩阵/全套。

**本批1/1数据文件已正式消费，不把Fence.cs全部玩法/资产/联机因此标全完成。** 无新库存/收费/奖品/纹理；既有围栏拓扑、门、维修、损伤、掉落和碰撞仍由原core/host处理。未写真实健康或游戏存档，未提交。
