# 普通箱子正式事务宿主第一批

状态：可执行纯事务宿主已交付，等待 root 将返回值接入同一 farm 快照保存与实际场景。**仅真实 itemInstances 实例可存取**；普通计数物资库存、工具投影、图鉴/诊断条目尚无所有权转移桥，不伪装成箱中物品。不是完整 Chest 引擎或完整存储系统验收。

本批唯一代码：`game/storage-chest-host.mjs`。不改 main、farm store、建筑存档、台账或健康数据，不提交。普通箱源容量为36格；不新增钱包、不镜像普通库存，不读取其他 localStorage key。

## 已有代码调查与复用

- `game/ported/objects/chest.mjs`：复用 `createChest`、`getChestActualCapacity`、`addChestItem`、`isChestEmpty`；保留已有 metadata-safe Item 比较与源先合并、再放新格的逻辑，不重新实现堆叠。
- `game/item-instance-bank.mjs`：复用真实 bank schema/实例所有权校验与 `applyInstanceBankCommand`。只移交已有槽位中的实例，readOnlyProjection/diagnosticOnly/工具投影等拒绝入箱。
- `game/ported/items/item.mjs`：复用 clone、max stack、split、metadata 比较，品质与风味/价格/modData 等字段逐实例保留。
- `game/farm-grid.mjs`：复用当前48单位网格与真实世界边界，tileId 必须规范且可解析。
- `game/exploration-rules.mjs`：复用实际材料键目录。**farm 的 `exploration.inventory` 没有 wood；真实 wood 在另一个 building key。** 本批采用用户授权的自有配方 `driftwood:4`（枯木4），由同 farm 探索库存扣除，避免跨 key 假原子。不是原版箱子配方。空箱回收返还同4枯木；移位不重复扣料。

源依据：既有 Chest.cs 适配，源文件 1390 行/45983 字节，SHA-256 `662c24b4a594a4856de4bc0b2e4b197cc0a3cc27ac626ffd27caaf2ef1f1093c`；其完整方法映射见 `CHEST_BATCH_01.md`，本批不重复登记源文件转换数量。原图集/原版物品目录未复制；本机反编译参考的可见性不等于开源再分发授权。场景自有开/闭两帧素材由 root 负责，不能描述成源5帧完整动画。

## 数据与 API

```js
createStorageChestLedger()
// {schemaVersion:1,revision:0,nextId:1,chests:[]}
// chest: {id:'chest-1',tileId:'tile-16-18',items:[itemInstance|null,...]}

validateStorageChestLedger(ledger,itemContext={})
applyStorageChestAction({ledger,bank,materials},command,{
  clockTicks:()=> '123',
  canPlace:({type,tileId,chest,ledger})=> true,
  // Item provider如 getMaxStack 可按真实项目目录注入
})
// → {ledger,bank,materials,outcome}；失败抛带code的错误
```

`materials` 必须直接来自当前 fresh farm 的 `save.exploration.inventory`。返回值三个 snapshot 必须由 root 在同一个 farm 写锁、同一次保存中回写；宿主不做持久化，也不声称自身具备网络 authority。root 必须同时校验 farm revision、角色距离/地图和箱子所有权，防其他命令覆盖。不得只保存箱子而不保存 bank。

|命令|字段|实际行为|
|---|---|---|
|create|`{type:'create',tileId}`|合法实际可放置土地、非已有箱格，扣枯木4，分配单调id，新增空箱|
|deposit|`{type:'deposit',chestId,slot,count}`|从真实 bank slot 取指定数量，经 source Chest.addItem 合并；箱满但有部分可合并时，仅扣实际存入量，余数保留原bank，`outcome.moved/remainder`明确|
|withdraw|`{type:'withdraw',chestId,slot,count}`|源 split 原实例，真实 bank add；bank 不能装下全笔时抛错，箱与 bank 均保持原输入不变|
|move|`{type:'move',chestId,tileId}`|真实 canPlace 核验，保持id/items，更新tileId|
|reclaim|`{type:'reclaim',chestId}`|任何非null物品均拒绝；空箱实际 canPlace 检查后删除，返枯木4，不生成假箱道具|

每条命令可带 `expectedRevision`（ledger revision CAS），其余未知字段严格拒绝。成功命令 ledger revision+1；只有实际转移才由已有 bank API 推进 bank revision；不以 ledger revision 代替 root farm revision。bank 槽位变化时 clockTicks 必须返回已有规范的非负十进制字符串。

`canPlace` 必须返回严格 boolean true 才通过；收到的是克隆值，不能修改事务内部。create 时 chest=null；move/reclaim 时为实际箱。root 应提供 fresh 土地/道路/建筑/农田/草/大作物/其他箱/角色占用与可达性校验，reclaim 可以使用移除专用规则；本模块不信任 caller 宣称已有材料。deposit/withdraw 的地图与距离授权由 root 调用入口负责。

## 守恒与校验边界

- ledger精确字段、schema1、非负安全整数revision、单调nextId，重复id或tile拒绝；上限1000个箱，普通箱最多36格。
- chest id为 `chest-N`，N为正安全整数且小于nextId。tile严格使用现farm-grid，未知字段拒绝。
- bank与箱内每实例使用现所有权/JSON metadata/质量/Item校验，并拒绝超过实际最大栈大小的坏档，避免超栈绕容量。
- 槽位与count使用安全整数，count≥1，不允许透支。原实例 count不变之外的metadata没有重建/标准化掉色/降品。
- deposit 复用源Chest空槽压缩顺序，因此完成后箱中slot索引可能变化；UI应依据返回快照刷新，不保留旧slot做第二次命令。
- 模块只操作克隆。失败（包括bank满、时钟失败、材料溢出、未知命令、placement拒绝）不返回半完成的新状态，不改调用者输入。
- 本地 mutex/intents不冒充多人锁；源箱高级全球库存、分钱包、礼盒、运输箱、自动机等不在这个普通箱ledger中伪装支持，后续应走各自真实权威/源接口。

## 唯一必要证明

`node /tmp/couplefit-storage-chest-proof.mjs`：PASS。单个组合生命周期覆盖实际枯木扣费、36格箱可合并9但请求20时bank保留11、取回数量与metadata逐字段相同、bank满整笔拒绝且输入不变、有物不能回收、移位保内容及placement拒绝。fixture仅合成实例与地块，不使用私人健康数据，不访问健康存储。

`node --check game/storage-chest-host.mjs`：通过。未跑矩阵、未新增永久重复测试。正式 farm 保存、箱场景绘制、只读背包/箱面板由 root 后续接入；普通计数库存与实例银行的显式转移仍待后续完成。

## Formal integration 2026-12-04

Main enables supportsStorageChests. Ground context creates a chest for 4 exploration driftwood; placed chest supports approach/open and 36-slot instance storage. Ledger, instance bank and materials save in one farm write. Organize consumes ItemGrabMenu.organizeItemGrabItems preserving metadata. Full chest only takes accepted quantity; full bank rejects withdrawal; nonempty reclaim rejects, empty reclaim refunds 4. Real layout revisions/actors authorize placement and access. Chest collision and soil/grass occupancy connected. Missing old field is a read-only empty projection.

One bounded real farm/mobile lifecycle passed: create, deposit, organize, withdraw, reload; synthetic failed write retains ownership; health sentinel unchanged. Build passed. Interface screenshot inspected. Count inventories, multiplayer mutex, color, original lid animation and complete ItemGrab session remain unconnected.
