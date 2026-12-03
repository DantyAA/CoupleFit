# 水产交易的正式存档接线预案

本机首批由现有钓鱼存档统一持有鱼篓、养殖塘鱼和展示缸鱼。正式农场负责游戏日期和物品库存，建造与装修负责设施身份及位置。每条命令在同一写锁内读取全部依赖，把需要一起改变的数据交给同一个存档所有者，一次保存。下列新接口和字段是整合建议，当前鱼塘和展示缸仍待正式接线。

## 生产读写点

| 位置 | 当前行为 | 接线时的最小变化 |
| --- | --- | --- |
| [钓鱼存档快照和写入](../../../game/fishing-store.mjs#L47) | `load()` 读现有两个鱼篓键并校验；`commit()` 支持抛竿、收线、取消和放生。先校验修订与候选状态，再比较读到的原始值，最后一次 `setItem`。 | 扩展同一个存档所有者和验证器，以单份当前快照保存鱼篓及真实设施鱼。保留现有 `load()/commit()` 的钓鱼入口和行为。钓鱼及水产的提交均保留其他未参与命令的已存字段。 |
| [南岸钓鱼入口](../../../game/main.js#L1187)与[收线资格](../../../game/fishing-attempt.mjs#L2) | 打开、渲染和重开读钓鱼快照。命令在 `withFarmWriteLock` 中重读当前钓鱼修订、界面上下文及农场日期。实际完成收线并匹配这次存档内的竿后，才通过 `fishing.commit` 入账。 | 使用同一个正式存档。保存水产操作时保留原 `pending` 和 `released`。现有渔竿绑定含整体修订，水产转移导致的修订变化应延续现有过期提示与重新打开流程。 |
| [农场背包](../../../game/main.js#L1138) | 打开时用 `createFishingStore().load().inventory` 读取鱼，背包只展示。 | 鱼仍读该投影；缸或塘里的鱼只在相应设施显示。 |
| [跨标签与回到页面](../../../game/main.js#L489) | 当前通用刷新重读农场、地形、建造等快照，监听列表无钓鱼键。钓鱼面板自身渲染时重读钓鱼快照。 | 把正式水产快照纳入监听与变化判断，沿用读取失败时暂停操作、恢复后重读的流程。关闭过期面板或以确认的新快照重绘；监听和重新聚焦只读。 |
| [本机备份入口](../../../game/main.js#L1287)与[备份键清单](../../../game/farm-export.mjs#L16) | 导出原始存档，尽量持有共用锁，连续两次读取以检查变化；现有清单含两个钓鱼键，无自动恢复入口。 | 若水产版本沿用当前钓鱼存档键，键清单无需扩展。验收导出包含已保存的设施鱼，并保留现有隐私边界。 |
| [建造和装修保存](../../../game/building-store.mjs#L339)与[农场日期推进](../../../game/farm-calendar-store.mjs#L260) | 建造与装修同属建造存档；农场快照处理正式日历和自身库存，各自现有一次保存。 | 设施类型与稳定身份来自建造或装修；水产模块在锁内只读其位置、身份和修订。产物、栖息地升级及拆除使用下文分配的事务。 |

具体场景挂接见已有说明。固定的南岸钓位沿用当前入口，玩家建造的养殖塘从实际设施取得 ID。 [场景挂点](aquaculture-scene-mount.md) · [鱼塘、展示缸、鱼篓事务](aquaculture-host.md)

## 最小所有权接口

| 操作 | 一次保存的内容 | 锁内读取但无需写入的依赖 |
| --- | --- | --- |
| 抛竿、收线、取消、放生 | 现有钓鱼快照上对应的竿、鱼篓或放生计数 | 农场日期、天气及南岸交互资格 |
| 塘投放、取回、领取成熟幼鱼；缸放入、取回 | 同一钓鱼快照内的鱼篓和准确目标的塘或缸；原竿和放生记录保留 | 建造或室内身份和修订、权限、当天日期以及同塘授权容量 |
| 栖息地升级 | 同一次事务保存鱼塘规则状态、栖息地记录与实际扣减库存。扩容可能重启塘的繁养周期，因此三项都要写入 | 稳定塘 ID、权限、现有门槛、合法目录和鱼塘、栖息地、材料库存的预期修订 |
| 休息产生独立产物，或显式领取 | 日切保存农场日历与各塘的产物日标、待领槽；领取保存同一农场快照内的待领槽与正式入库数量 | 对同一塘验证设施权限、已存成鱼及修订，按权威日期处理一次 |
| 空塘、空缸回收 | 既有建造或室内回收记录及正常返还，保留与旧设施 ID 关联的空记录直到有原子清理路径 | 同锁确认真实鱼、成熟幼鱼、待领产物及缸中各类实物全部为空 |

钓鱼所有者只需增加一个受控设施转移入口。它接收已核对的目标、鱼篓修订、设施内容修订和一份由纯规则计算的候选；再次核对当前已存鱼篓和目标，验证候选，保留不相关数据，原子替换一个快照。鱼篓修订增加一次。目标鱼塘以稳定塘 ID 定位，展示缸按住所与家具双键定位。新设施的空规则状态只在宿主能确认真实存在并明确可初始化时建立。继续保留原有鱼量、待收竿和放生数据，首批沿用当前钓鱼存档键的版本校验。 [既有钓鱼版本说明](aquaculture-host.md)

已有 `createAquacultureCommands` 提供查询、权限、修订、同锁调用、回读确认的外层接口。以下是正式鱼塘面板的调用建议，展示缸用其对应面板和双键。示例中的 `farmHost` 和 `fishingSave.commitTransfer` 由正式整合端实现，物理写入只能在后者执行。

```js
const aquaculture = createAquacultureCommands({
  // 从真实建造、室内、农场和钓鱼快照同步组合出已存状态。
  read: target => farmHost.readAquaculture(target),
  isCurrent: (target, lifecycle) => farmHost.isCurrentInteraction(target, lifecycle),
  authorize: (target, before) => farmHost.canUseFacility(target, before),
  commit: ({target, before, next}) => fishingSave.commitTransfer({
    target,
    expectedInventoryRevision: before.inventoryRevision,
    expectedRevision: before[target.kind].revision,
    next,
  }),
});

const panel = createFishPondPanel({
  async onAction({pondId, ...request}) {
    const confirmed = await aquaculture.execute({
      ...request,
      target: {kind: 'pond', pondId},
      lifecycle: activeFacility.lifecycle,
    });
    return farmHost.readPondPanelAfterTransfer(pondId, confirmed);
  },
  async onManage(request) {
    const saved = await pondManagement.execute({...request, lifecycle:activeFacility.lifecycle});
    return projectPondPanel(saved);
  },
});
panel.render(farmHost.readPondPanel(activeFacility.target));
```

事务的 `read` 返回宿主核实的 `{facilityRevision,inventoryRevision,inventory,pond,calendar,pondCapacity,habitatRevision}` 或 `{facilityRevision,inventoryRevision,inventory,tank}`。容量或栖息地修订从正式状态得出，客户端传预期版本。启用管理时，`projectPondPanel` 将同一份实存记录投影成 `{pond,inventory,facilityRevision,inventoryRevision,habitat,production}`。它使用现有鱼塘、扩容和产物规则，按实际库存显示材料名称、数量及领取资格。未启用的功能传 `null`。产物已在塘里但库存满或登记暂不可用时，仍显示待领数量。 [面板投影](../../../game/ported/fishing/pond-panel-state.mjs)

`onManage` 用 `request.command.type` 分发 `confirmUpgrade` 或 `collect`。两种回调在锁内检查信号、权限、稳定 ID 与预期修订。关闭面板时调用 `panel.close()`，由面板发出取消信号。锁应该在 `execute` 或已经持锁的正式提交路径进入一次。未确认保存时重新打开读取，避免自动重放有可能已落库的动作。 [正式转移命令](../../../game/ported/fishing/aquaculture-commands.mjs) · [鱼塘面板](../../../game/ported/fishing/pond-view.mjs) · [展示缸面板](../../../game/ported/fishing/tank-view.mjs)

`pondManagement` 使用 `createPondManagementTransactions({read,commit,authorize,isCurrent})`。同一锁内 `read(pondId)` 重读 `{pond,calendar,facilityRevision,habitat,habitatConfig,production,materials,products}`。`materials` 和 `products` 分别提供该操作所需的 `{catalog,counts,revision}`，产物库存另需 `canAdd`。`commit({pondId,type,before,next})` 由整合端一次落盘，只有真实写入成功时返回 `true`。扩容的 `next` 包含 `{pond,habitat,counts,inventoryRevision}`，领取的 `next` 包含 `{pond,production,counts,inventoryRevision}` 并保持鱼塘状态。命令执行后验证已存的塘、库存与该项数据，才把完整实存对象交由 `projectPondPanel` 更新。 [管理事务](../../../game/ported/fishing/pond-management-transactions.mjs) · [合成事务证据](../../../tests/ported-fishing-pond-management-transactions.test.cjs)

若鱼塘规则状态、栖息地记录、升级材料或产物接收库存仍分属不同存档，先由整合端分别为升级和领取指定能一次确认相关记录的权威事务，再启用对应命令。当前本机方案可先启用统一鱼篓转移，保留扩容操作待接状态。鱼篓不会作为普通道具库存。建造回收、日切和领取各自按已有接线合同复用锁内纯规则。 [栖息地升级规则](../../../game/ported/fishing/pond-habitat.mjs) · [拆除合同](aquaculture-removal-host.md) · [独立产物合同](pond-production-host.md)

## 本机与跨设备

本机写锁协调同源、同浏览器内遵守同一锁协议的标签页。写一个键只能保证该份快照一次替换，无法令分开的写入原子化。锁不可用时停止正式修改；备份沿用现有只读行为。 [农场写锁](../../../game/farm-write-lock.mjs)

跨设备接入需要服务端在同一次事务内核对成员权限、农场或住宅归属、正式设施及相关修订，并由服务端计算可信日期和资源变动。并发请求按修订或事务隔离决定唯一提交，网络重试使用同一操作标识返回原确认结果。客户端以服务器最新快照为准。现有浏览器存档、备份与账号功能各沿自身路径运行，当前没有正式水产跨设备存档。

## 正式端到端验收

1. 在正式农场从南岸实际抛竿并完成收线。背包显示同一鱼种只增加一条，重载仍在。取消、失焦中断和写入失败均检查鱼篓、保存的竿及放生记录。
2. 在真实建造鱼塘存入此鱼种，放入与鱼篓扣减应是一次写入；重载和第二标签页显示同一数量。再用足量同种成鱼和正式休息推进到幼鱼成熟，显式领取一次。核对逐鱼种数量及只新增一次幼鱼，旧请求重试无额外领取。
3. 从同一鱼篓把鱼放入正式室内展示缸指定槽，移动与旋转后仍是同一住所和家具 ID，重载仍在。精确取回后背包恢复，缸内该槽为空。
4. 用两个标签页从只剩一条的同种鱼篓同时向真实塘和缸投放。只有一次成功。另测排队后取消、切换住宅或改变设施修订，以及注入单次持久化失败。记录设施内容、鱼篓、竿、放生与库存的保存前后值，核对无半次转移。
5. 在具备正式物品入库的版本补验栖息地材料只扣一次，以及日切产物与道具领取。按对应合同测试满仓、重载、跨日和拆除阻挡。导出后核对当前已存状态，使用合成数据分别在 Android 和 iPhone 跑真实入口。

现有跨模块合成用例使用正式收线并写进鱼篓，随后使用模拟宿主应用塘和缸的规则。它验证了规则组合和数量守恒，正式场景、真实单快照写入及跨设备仍需按上述步骤验收。 [跨模块合成用例](../../../tests/ported-fishing-flow.test.cjs)
