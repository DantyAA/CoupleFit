# Inventory / IInventory 与同快照实例bank，第 1 批

更新：机器收取、同农场快照持久化及背包实例展示已在 ITEM_INSTANCE_FORMAL_BATCH_01.md 接入；本文中的未接描述为核心交付时快照，其他缺口仍按正式批次文档记录。
2026-12-04。完整读取本地 `Stardew Valley/StardewValley.Inventories/Inventory.cs`（426行）及 IInventory.cs（69行），总495行。来源不是开源授权。本批新增可执行 managed list 与同farm快照实例bank，不创建钱包、存储key或复制现计数库存。Item copy/stack/max/split由并行Item.cs模块统一提供，不另写同物判断。

## 逐成员覆盖

目标 `game/ported/inventory/inventory.mjs`：

| 源行号 / 成员 | 目标 / 实际状态 |
| --- | --- |
| 16 Items、19 ItemsById、22 CachedItemStackCount | JS slots按源保留对象引用；按需扫描代替Netcode索引/缓存，不改变ID查询结果；未声称转译InventoryIndex类 |
| 25 NetFields | 无网络对象；不伪造跨设备权威 |
| 29 Count / 32 IsReadOnly / 35 indexer / 49 LastTickSlotChanged | count/isReadOnly/get/set/lastTickSlotChanged；计数含null，slot替换才更新ticks |
| 52/55事件及57构造器 | createManagedInventory；onSlotChanged/onInventoryReplaced注入；初始列表是宿主读取便捷入口，时间初始0 |
| 65 HasAny / 71 HasEmptySlots / 77 CountItemStacks | 对应camelCase方法；排除null |
| 89 OverwriteWith / 99 GetRange / 105 AddRange / 111 RemoveRange / 117 RemoveEmptySlots | 对应方法；保留null槽/范围检查/逆序清空；overwrite同引用不替换 |
| 133/144 ContainsId两重载 / 174 CountId / 199 GetById | 同方法可选minimum；qualification使用真实provider，不武断给未知ID加O前缀 |
| 210 ReduceId | 同ID按槽顺序减份额，清空达到0的槽，返回实际减少量；未强制物品足量（源允许partial），bank精确take另检查 |
| 261 RemoveButKeepEmptySlot | 按对象引用定位设null，不压缩槽 |
| 277 GetEnumerator / 283 IEnumerable.GetEnumerator | JS Symbol.iterator遍历含null槽 |
| 289 Add / 295 Clear / 302 Contains / 316 CopyTo / 322 Remove / 332 IndexOf / 338 Insert / 344 RemoveAt | 对应list方法，Contains/Remove保留source引用身份；null不能Contains/Remove，但IndexOf(null)可定位 |
| 350 GetSchema / 356 ReadXml / 374 WriteXml | 未接XML/XNA serializer；实例bank用可审计JSON同快照，不提供假XML stub |
| 384 GetItemsById / 422 ClearIndex | 用扫描替代懒索引；未独立造重复缓存 |
| 393 HandleArrayReplaced / 409 HandleElementChanged | 对应替换/槽事件、只引用变化更新时间；NetObjectList内部批处理事件序列未声称完全相同 |

IInventory69行全部接口签名由上述list覆盖；其继承的IList/ICollection/IEnumerable有上述直接JS对应。时间是宿主注入十进制string（clockTicks），保留.NET Int64 ticks精度，不把19位ticks截成JS unsafe Number。纯list是source引用语义，调用者需clone后再作事务。

## 实例bank宿主契约

`game/item-instance-bank.mjs`：

- createItemInstanceBank(capacity) → `{schemaVersion:1,revision:0,capacity,slots:[],lastTickSlotChanged:'0'}`。
- validateItemInstanceBank/validateItemInstance校验持久快照；完整未知JSON metadata保留，拒绝undefined/function/BigInt/非有限数/循环/非plain对象/稀疏数组，避免JSON存档静默丢字段。
- applyInstanceBankCommand(bank,{type:'add',item},{itemRules,clockTicks,...ctx}) → `{bank,storedCount,taken:null}`。先完整clone输入；用共享Item.canStack/add/max，优先兼容已有堆，再null槽/尾部；容量不足整条失败，原bank和item均不变，不发物。
- `{type:'take',slot,count}` → 同结构，taken为完整独立实例，原槽剩余或null；只按选定slot扣实际份额，不把相同ID的不同品质/风味吞并。数量不足整条失败。
- itemRules注入并行`ported/items/item.mjs`模块，必须提供cloneItemInstance/canStackItemInstances/maxItemStack/addItemToStack/splitItemStack。同ID不代表可堆叠，元数据兼容由该唯一规则控制。
- 容量1..1000是本宿主防异常快照上限，不是源Inventory容量；正式初始容量由farm宿主决定。bank没有默认赠物、金币、自动迁移count库存或存储操作。
- 数量变化本身不更新LastTickSlotChanged；新建/清空槽更新；每次成功bank命令增加revision。宿主必须持锁fresh读后，将机器清产物、bank增加、其他资源变化一次farm写。失败不得先清机器产物。

此批不修改main/farm/machine，因此bank正式持久化与机器collect尚待root接线，不能标记“全部实例库存已正式启用”。也没有装备栏、拖拽UI、实例出售、跨设备服务端或XML兼容。

## 来源指纹与唯一必要验证

Inventory.cs SHA-256 `5b777667551074e6360febed77fc96d251877b3b95376d6b923579863b8d9748`；IInventory.cs SHA-256 `45fd3a252e179b52b0779881d7ecdef650a0679078a821dabd2c371817d86524`。

一次真实共享 Item API → bank 合成链 PASS：3份品质2/草莓风味/颜色/modData/未知嵌套metadata物品入库，再加4份按max5成为[5,2]；两槽已满时加入不同品质失败且原bank完全不改；take整堆5份返回完整metadata并清null槽，原产物输入不变。附同链验证managed Inventory未qualify输入可经真实provider计数、减部分数量不改slot ticks、减空槽才改ticks。未新增矩阵/浏览器/全套测试。
