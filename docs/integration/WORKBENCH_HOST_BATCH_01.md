# 正式工作台本地原子事务宿主

新增 `game/workbench-host.mjs`，只消费主端传入的真实建筑snapshot、farm.storageChests ledger和itemInstances bank；不读写storage、不创建新wallet/schema、不修改main/store/全局台账。已有来源映射见WORKBENCH_BATCH_01.md，本批不新增反编译源文件计数。

这不是Source NetMutex网络模拟。正式authorityMode为`local-farm-atomic`：主端必须在现有farm共享写锁内重读同一farm的ledger/bank/当前buildingSnapshot，执行此纯计划并一次保存farm。lockHeld只由可信宿主在实际锁回调内置true，不能透传客户端字段。跨设备服务器/网络锁仍未实现，不能标为多人防作弊已完成。

## API（与root确认）

```js
getWorkbenchMaterialView({ledger,bank},buildingId,{
  buildingSnapshot,actorPosition,
});
// → {buildingId,buildingRevision,ledgerRevision,bankRevision,
//    nearbyChestIds,nearbyChests:[{id,tileId,itemStacks}],authorityMode}

applyWorkbenchCraft({ledger,bank},{
  buildingId,recipeId,
  expectedLedgerRevision,expectedBankRevision,expectedBuildingRevision,
},{
  buildingSnapshot,actorPosition,lockHeld:true,
  recipeCatalog,registry,clockTicks,
});
// → {ledger,bank,output,consumed}
```

只接受这五个command字段，不接受客户端recipe/产物/材料清单/倍数。Readonly material view不写库存、没有默认赠送材料；返回revision供用户预览后确认制作。真正craft再次验证三revision、距离/实体/真实材料，不把旧预览当实际余额。

## 目录与注册表契约

recipeCatalog是可信项目代码传入的`[{id,recipe}]`，recipe为现`createRecipeDefinition`产生的结构，包含name/recipeList/itemToProduce/numberProducedPerCraft/bigCraftable/isCookingRecipe等；id必须唯一。未allowlist recipeId拒绝，不加载原版recipe目录。

首批只接受一个输出、非烹饪配方；不绕过当前多日workshop机器。单输出为确定性选择，复用createRecipeItem的选择provider恒0，不声称原source随机状态已接入。输出可为源风格unqualified ID，或与bigCraftable标志相符的qualified `(O)`/`(BC)` ID，宿主规范成源CraftingRecipe的输出格式；类型不一致拒绝。多个随机输出未来需明确真实RNG，不在本批开放。

registry沿现`createProjectItemRegistry`实例，必须提供getData/createItem，错误/缺失data不当真物品。输出由真实registry创建，validateItemInstance检查全部元数据；实际count必须等于recipe.numberProducedPerCraft，避免工厂截断后仍扣全材料。

root已确定首个项目配方storage_chest_kit：4个真实(O)driftwood→1个真实(BC)storage_chest_kit。其目录和注册表由root新leaf提供，本模块不硬编码/复制它，更不把exploration count临时镜像成实例。原采集count→实际转移箱子由主端单事务负责；工具包→建造储物箱亦由主端原命令消耗真实实例。

## 实际材料范围与规则复用

- 对传入buildingSnapshot.objects，必须恰有一个指定id且kind===workbench；tileId使用现farm-grid规范校验。actorPosition为主端真实世界像素，距工作台格中心不超过96px（48格的2格交互范围），不接受远程预览直接消费。
- 以真实工作台tile投影调用**源findWorkbenchAdjacentChests**，按原8邻顺序发现；farm当前没有冰箱，getFridgePosition明确null，未编造室内冰箱。
- storageChests ledger的真实普通箱投影现createChest，类型None；只收8邻格箱，工作台本格/距离两格/远箱排除。每个真实chestId只一次材料来源，不把items列表复制成另一个余额。
- 实际扣料使用现planConsumeIngredients：bank优先，再按源发现序邻箱；bank反向slot消耗，额外箱仅源规则删空时compaction；品质/颜色/modData等全部保留在remaining和consumed中。
- 此本地宿主不调用completeWorkbenchLock并假称source NetMutex已成功。整个过程用真实farm原子锁/CAS代替网络交互阶段，属于明确项目执行环境适配。

## 全部提交与失败守恒

所有计算在克隆snapshot上完成。先真实registered output，再做材料计划，再把output通过共享applyInstanceBankCommand/add写入消耗后的bank。

若bank剩余容量/严格metadata堆叠规则不允许输出，抛INSTANCE_BANK_FULL，外部ledger/bank没有任何写入，材料不减少、箱子不compaction、不生成kit。不得为了成功而丢弃输出、把品质/颜色揉成普通stack或改写数量。

返回ledger中只替换实际消耗过材料的邻箱items；仅有邻箱变化才ledger.revision+1。bank通过现add命令revision+1。材料移除bank槽但输出只并入既有stack时，也更新lastTickSlotChanged；clockTicks调用共享一次并验证.NET ticks字符串格式。只减count但未移除slot，不捏造新的slot事件。

consumed条目为`{source:'bank'|'chest',chestId:null|string,slot,item}`，item为实际被消耗份额且完整元数据保留。output是本次创建实例的纯报告，已经入返回bank；**不可再将output第二次add**。

主端必须将返回ledger/bank一次赋回**同一个farm snapshot**，再执行一次farm写。expectedBuildingRevision校验传入snapshot；该building snapshot必须由同共享权威锁下新读并在写前保持有效，pure函数本身不能阻止外进程改另一个key。root负责现building-store并发策略与CAS，不能把传入snapshot校验冒充文件系统/服务器级互斥。

## 边界与未完成

实际工作台建造费用/目录、材料从采集count转实例、kit放箱消耗、UI预览/确认、正式farm入口、构建和浏览器验证均由root独占文件接线；本批只交纯事务。没有新增常驻按钮或新场景。未接多输出随机/批量制作/机器计时捷径/远程库存。没有触碰健康数据。

## 唯一必要证明

一次focused Node纯链通过：`PASS formal workbench 8-neighbor craft/metadata/CAS/lock/full atomic conservation`。合成真实ledger形状近箱3 driftwood+bank1→kit，远箱10不动；材料原品质4/2在consumed保留、输出modData保留、原输入数量不变、ledger/bank各revision1；未持farm锁/过期building revision拒绝；满bank且材料全来自邻箱时输出失败，原4材料和原bank完全不变。没有真实私人数据、额外矩阵或独立预览。

## Formal integration 2026-12-04

Main/building fresh readers enable supportsWorkbench:true. Building catalog adds project-owned wood6/stone2 construction, 48x28 footprint; placement/move/reclaim keep the same building material transaction. Workbench art reuses the original project kitchen_counter atlas frame, not original game art or a new Lux3D model.

CraftingPage constructor/view and craftCraftingPageRecipe now drive availability and the actual transaction. Output cursor is settled into bank before the single farm write; no detached item persists. Farm CAS plus fresh building/path raw guards and actor proximity reject stale operations. Workbench context explicitly carries local lock ownership; no network mutex callback is simulated.

One own instant recipe: four registered exploration driftwood instances -> one storage_chest_kit. Real counts transfer into chests with corresponding debit; canonical material can return to exploration bag, while variants must keep instance metadata. Kit placement consumes the kit instead of four more materials. Existing multi-day workshop recipes keep their source processing. New exploration catalog entries have no invented sell prices/art.

Actual synthetic farm chain and mobile canvas click/material-store/workbench craft/reload passed; tests/storage-chest.test.cjs adds one bounded combined transaction/failed-write check. Screenshot inspected: /tmp/couplefit-workbench-view.png. Build passed. Full catalogs, original renderer, all multiplayer mutexes and world side effects remain incomplete.

The final actual mobile chain also passed kit placement: canvas chest -> deposit all real exploration material -> canvas workbench -> craft kit -> ground context place -> two chests after reload, zero remaining kit and no second material charge. Initial placement was correctly rejected when the following cat occupied the footprint; the interaction now walks to a wider side stance and waits for actors to clear, with a bounded no-charge message on timeout. Physics/authority occupancy checks were retained.
