# 补给篮正式接线批 01

基于 `5aceb5ce36182da85af130091a817e2c5f45d282`，主端新增 `quest-delivery-basket-host/view.mjs`。实际复用已交付的 QuestContainerMenu 堆叠/部分收取/退余数、DonateObjective 注册/计数/确认与 ItemDelivery 的现有结算 planner。没有另写物品堆叠、另建钱包或原版 NPC。

## 实际玩家流程

菜单 → 委托手记 → 小岛的一篮新鲜蔬菜 → 接下委托 → 整理补给篮。

放入时物品立即离开真实普通背包，进入真实篮子；点篮中物品取回1个，右键取回整叠；关闭或刷新保留篮中物品。数量齐后明确确认，消耗篮中3个胡萝卜并完成委托，返回详情后才可领取一次45经营币。原直接deliver事务在篮非空时明确拒绝，防止旁路结算和遗留篮内物品。篮空时旧合法直接交付路径保留兼容。

源cleanup会触发确认计划；本宿主将篮子作为持续存放点，DOM关闭不派发cleanup确认，只有“确认交付”才消费。此为项目明确交互选择，不能说关窗就是原版一模一样。物品图标复用既有 `assets/2d/inventory-carrot.webp`，没有复制原图集。

## 数据与守恒

- 同一农场快照可选 `questDeliveryBasket` schema1，固定9格、一个明确pantry_delivery归属、独立revision。启用 `supportsQuestDeliveryBasket:true` 并要求supportsQuestJournal；旧客户端拒读/拒写，不能删字段降级。
- 普通count背包仅代表普通quality0胡萝卜；canonical Item快照只在事务中用作source planner输入。不是实例背包的影子，也不从instance bank发复制物。篮中只接受该canonical类型，其他quality、modData等不允许混入。
- 背包1005时投影最多999算planner移动量，最终库存按原1005±moved回写，未丢余量。篮容量最多所需3个。withdraw检查安全整数，confirm不再扣背包，只消费已经移出的篮内3个。
- 物品、篮子、完成状态同farm锁/revision/CAS/一个setItem保存；写失败三者都不变。完成后篮清空，禁止再次取回/确认，经营币仍走现有一次claim。健康、评分与私人记录键不读取、不写入。

## 必要证据

一次纯source桥接证明：1005→放3→撤回1→再放1→确认，最终1002、完成且篮空，重复确认拒绝，PASS。

一次定向实际farm检查（`tests/quest-delivery-basket.test.cjs`）：未接单拒放、存档重读不变、放2/取回1、超额放入只补齐3、直接deliver旁路拒绝、放入/确认保存失败不改raw、确认只消费一次、领取45一次、旧capability拒读及合成健康sentinel不变，PASS。

一次隔离手机实际操作：接单→放1→取回→补齐→关窗→刷新→重开保留3→确认→返回详情→领取45，持久化与无pageerror检查通过。初次预览脚本在每次reload重复写初始夹具，导致测试重开未接单；改为只在空存储首次播种后重跑通过，没有改正式代码或降低断言。实际截图 `screenshots/quest-basket-staged.png` 已人工查看，非概念图。

一次只读定向审查未发现双扣/丢余量/重复领奖或旧客户端误写入口。没有运行整套长回归。多人服务器锁、真实账号共享容器、任意物品与原版捐赠场景仍未接，不能称完整捐赠系统完成。

本批另增加InventoryMenu、SpecialOrdersBoard、BuffData、BuffEffects共4源处理记录，总计198/1078有处理记录；这些新模型暂未正式接入，不能与上面的实际篮子接线混算。

最终生产构建通过（4.15秒），`git diff --check`通过。未增加依赖或改生产数据库，素材使用既有胡萝卜图标。
