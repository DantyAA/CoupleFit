# InventoryIndex 与 managed Inventory 正式索引，第 1 批

2026-12-04。完整读取真实 `Stardew Valley/StardewValley.Inventories/InventoryIndex.cs`，173行，SHA-256 `a898fbf5c9466bb54570cf65a938f8d87ffe5b17cfeff1a8464895329d8ec2c0`。来源为本地反编译项目，不是开源授权。复用标准Map及上一批managed list，未复制bank或计数库存，无新增key/钱包/存储。

## 全成员映射

目标 `game/ported/inventory/inventory-index.mjs`：

| 源行号 | 成员 | 可执行目标 |
| --- | --- | --- |
| 10/13/16 | Index / AddImpl / RemoveImpl | 闭包Map与真实add/remove delegates，values为引用列表 |
| 21 | InventoryIndex(addImpl,removeImpl) | createInventoryIndex；缺delegate拒绝 |
| 29 | ById(IList<Item>) | inventoryIndexById；注入qualifiedItemId，跳过null，不推断未知ID类型 |
| 46 | CountKeys | countKeys，Map.size |
| 52 | CountItems | countItems，累加各key引用列表长度，不累加物品count |
| 64 | Contains | contains，null不匹配 |
| 76 | TryGet | tryGet，缺key返回null；只读Proxy保持底层引用可见，不复制物品 |
| 91 | TryGetMutable | tryGetMutable，真实可变引用列表；只影响index不影响原inventory |
| 104 | Add | add，非null委托AddImpl |
| 116 | AddWithKey | addWithKey，null key拒绝；同key追加引用，允许重复引用如源 |
| 134 | Remove | remove，非null委托RemoveImpl |
| 145 | RemoveKey | removeKey，null key拒绝 |
| 158 | RemoveItem | removeItem，按引用移除第一个，列表空则删key |

## 实际接线

`game/ported/inventory/inventory.mjs` 已替换全局slot扫描查询：getIndex懒建ById；HasAny读key count；CountItemStacks懒缓存index引用数；ContainsId/GetById/CountId读指定bucket。CountId/ContainsId(minimum>1)仍逐该bucket确认当前QualifiedItemId，保留源对象ID被会话修改时的行为，不把索引误称自动监听元数据。

set/add/insert/removeAt在真实slot引用变化时更新已有index并使stack count缓存失效；overwrite/clear清索引。仅null槽增删不会改变item索引或ticks。部分Reduce只减原对象count，保留引用和LastTickSlotChanged；减空设null时同步remove并更新时间。Reduce使用同bucket引用游标快照避免移除造成跳项；物品本身仍同引用，返回实际减少量。

上一批INVENTORY_BATCH_01中“扫描代替索引”已被本批实际替换。source NetObjectList批量事件内部顺序、NetFields联机、XML未接且没有stub成功；原bank/farm/machine未改。本批是managed inventory实际消费index，不是仅解析文档。

## 必要证明

一次定向合成链（修正为与source相同的bucket ID复查后最终运行）：首次建索引后GetById不重新遍历或调用全体item ID；同ID两堆按顺序部分减少/清槽，stack count、引用、ticks一致；set/overwrite/clear后索引正确；TryGet只读但返回同item引用，RemoveItem删除空key。PASS。未跑矩阵或浏览器。
