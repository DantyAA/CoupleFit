# 鱼塘和展示缸的正式拆除接线

`checkAquacultureRemoval` 已提供纯资格检查。建造、装修继续负责权限、材料返还和一次正式提交。当前正式入口尚未注册鱼塘或展示缸的拆除检查，Node 用例只验证真实规则快照下的资格。 [拆除守卫](../../../game/ported/fishing/aquaculture-removal.mjs) · [合成用例](../../../tests/ported-fishing-aquaculture-removal.test.cjs)

## 正式入口

| 设施 | 当前入口 | 接线位置 |
| --- | --- | --- |
| 户外鱼塘 | 建造入口 `buildCommand('remove')` 选定稳定对象 ID，`commitSceneChange` 检查场景并持有农场写锁，发送 `{type:'remove',id}`。 | 在建造存档的 `remove` 分支根据当前已存设施类型识别鱼塘。完成锁内资格检查后，再进入既有删设施与返还材料分支。其他直接调用该存档分支的入口同样需要这项检查。 [场景入口](../../../game/main.js#L846) · [共享锁内的场景提交](../../../game/main.js#L603) · [建造存档分支](../../../game/building-store.mjs#L339) |
| 室内展示缸 | 装修回收按钮发送 `{type:'reclaim',id}`，`writeInterior` 持有农场写锁，通过 `buildingStore.commit` 与 `applyInteriorLayout` 提交。 | 在装修提交路径根据实际房间已有家具的类型识别展示缸，并在 `applyInteriorLayout` 执行回收变更前运行守卫。一般家具仍走原逻辑。装修预览可提示占用，但正式提交须独立重读和校验。 [装修按钮](../../../game/interior-controls.mjs#L185) · [锁内装修提交](../../../game/main.js#L956) · [布局回收](../../../game/interior-layout.mjs#L112) |

## 一次拆除的事务

1. 打开确认时记录真实目标与当时修订。户外目标为 `{kind:'pond',pondId}`，室内目标为 `{kind:'tank',homeId,furnitureId}`。将建造修订或房间修订作为 `expectedFacilityRevision`，将塘或缸的内容修订作为 `expectedRevision`。塘另记录 `expectedProductionRevision`。装修入口原有的建造修订检查也保留。调用方只携带目标和预期修订。
2. 进入现有农场写锁后，从权威存档确认当前设施仍在、类型和稳定 ID 一致，记录仍属于同一农场或住宅。重新检查玩家权限、距离和界面生命周期。在同一锁内读取以下对应的 `snapshot` 并调用 `checkAquacultureRemoval({target,snapshot,expectedFacilityRevision,expectedRevision,expectedProductionRevision})`。检查函数无需再次取锁。 [农场写锁](../../../game/farm-write-lock.mjs)

   - 鱼塘传 `{facilityRevision,pond,production}`。用当天已保存的农场日期和宿主已确认的容量生成 `fishPondView`。用投影的 `readyFish` 和 `usedSlots` 识别已有成熟幼鱼。独立 `production` 属于同塘，必须能从权威读取获得相同塘 ID、修订和明确的 `pending`。只有 `pending:null` 证明产物槽空。 [鱼塘投影](../../../game/ported/fishing/pond-rules.mjs) · [日产物接线](pond-production-host.md)
   - 展示缸传 `{facilityRevision,tank,tankOccupancy}`。从同一缸内容快照生成 `fishTankView`，再用 `createFishTankOccupancy` 投影实际的鱼、底景和装饰。宿主提供真实持有物及分类目录，当前未开放的类别由宿主确认没有实物。鱼槽数量须与鱼的分类占用一致。 [展示缸投影](../../../game/ported/fishing/fish-tank-rules.mjs) · [展示缸分类占用](../../../game/ported/fishing/fish-tank-occupancy.mjs)
3. `ok:false` 时原样保留设施、库存和材料。成鱼、成熟幼鱼、待领产物或缸内实物分别引导玩家通过现有操作取回或领取。目标、修订或数据异常时，请玩家重新打开设施。在读不到权威占用时暂停该次拆除。守卫不会转移资源。
4. `ok:true` 且宿主原有校验也通过时，按原事务提交一次设施回收和材料返还，保存成功后用正式结果刷新。跨存档键持锁仍不能保证一起落盘。如果整合方案要求删除其他快照中的空内容记录，先由宿主给出真正的原子提交。空记录暂时保留时，只能作为与已拆除稳定 ID 关联的无效历史记录，之后的建造不得复用该 ID。

首批正式设施可以在步骤 2 中调用 `checkFirstFacilityRemoval`。传入当前同锁重读的目标、实际建造或室内设施的稳定身份和修订、钓鱼快照及农场日历。该函数用已保存的鱼和实际附件投影调用现有守卫。只有宿主明确禁用对应功能并确认无已存内容时，才传 `pondProduction:{enabled:false}` 或 `tankAccessories:{enabled:false}`。如果曾保存产物，禁用功能也要提供真实 `state`。正在生产、配置未知、读取缺失或附件未确认时保留设施。 [首批拆除投影](../../../game/ported/fishing/first-facility-removal.mjs)

## 验收

- 通过正式建造回收一座含成鱼的塘、只剩成熟幼鱼的塘和只剩一份待领产物的塘。三次均拒绝回收，材料和持有物保持原值。最终清空后回收成功一次。
- 通过正式装修检查鱼、底景、装饰分别单独占用的缸。移动或旋转保留同一家具身份及持有物。取回最后一件实物后，空缸回收到原有家具库存。
- 在两个标签里试投放或日切与回收竞争，或试旧住宅、旧家具 ID、过期修订、读取失败及写入失败。核对设施存在性、养殖和两个相关库存，失败不出现材料返还或成功提示。多人场景仍由服务端验证权限、修订与原子操作。

本机 Node 的两项合成用例已通过，分别覆盖塘的成鱼、幼鱼和独立产物，以及缸的双键、修订和三类实物。实际场景和持久化验收待整合端接线。
