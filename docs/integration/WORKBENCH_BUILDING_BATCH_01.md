# 制作工作台：正式建筑事务与占地第一批

状态：建筑侧可执行支持已冻结，主端负责实际建造入口/自有素材映射与 CraftingPage 加工接线。本批不宣称完整制作菜单已完成，不重复登记任何已适配源文件。

仅修改 `game/building-store.mjs`、`game/furniture-collision.mjs`；`farm-furniture-geometry.mjs` 现有统一接口已适配，无需改动。不改 main、farm store、ItemRegistry、共享台账或健康数据，不自行提交。

## 接口与数据

- `BUILDINGS.workbench = {name:'制作工作台',cost:{wood:6,stone:2}}`。这是明确自有、暂定配方，不是原版 Workbench 价格或物品目录。复用现建筑 BuildingData 材料消费，不单独新建制作库存或钱包。
- `createBuildingStore({...existingCapabilities,supportsWorkbench:true})` 开启工作台能力。所有实际会读取同一建筑存档的 main/farm/校验只读工厂需由 root 一起传 flag；不传的客户端遇到已放工作台明确 `WORKBENCH_NOT_READY`，不会丢对象后覆盖。
- 复用原建筑 `objects` 项 `{id:'object-N',kind:'workbench',tileId}`，无新 schema 字段、无额外 localStorage key、无赠送背包工作台。
- 放置：`store.commit({type:'place',kind:'workbench',tileId},{expectedRevision,occupiedPlots,...})`。
- 移动：`store.commit({type:'move',id,tileId},{expectedRevision,occupiedPlots,...})`。
- 收回：`store.commit({type:'remove',id},{expectedRevision,...})`，返同6木2石，不新造可出售道具。
- 工作台相关命令必须有真实非负安全整数 `expectedRevision` 且匹配当前建筑 revision；沿用既有最终 raw CAS 与farm占地快照读后复验。无能力客户端新放也明确拒绝。拒绝不写材料或对象。

本地 `FARM_FACILITY_FOOTPRINTS.workbench={width:48,height:28,offsetY:0}`：48世界单位基座宽，28脚部深度；基于当前48格网与既有家具脚部碰撞规则，非原素材尺寸。只加本地农场设施目录，不改 `FURNITURE_FOOTPRINTS` 的旧共享房屋/SQL目录。normal/未指定方向支持，side保持原仅bench支持。

`furnitureObstacles`、`farmFurnitureOverlap`、导航与地块占用统一消费同一footprint。放置/移动走原 `requirePlacement` 与 `checkBuildingPlacement`：原地形/道路、原树、当前家具、果树、草、资源块、种植树与传入真实occupiedPlots继续生效。root现allPlots包含箱子中心，所以工作台不能压箱；不是把箱子误作物品材料。主端仍应在农场锁内获取fresh占地并保证所有角色/地图校验，不能把本模块视作独立联机权威。

工作台显示由 root 将现合法自有 `kitchen_counter` 素材映射到新kind；本批不生成或复制原图，不将现厨房操作自动改为制作。ItemGrab/CraftingPage 的材料容器、配方可用性和输出归属仍由各自源核心与同farm事务接入，不在建筑key另建第二套物品账本。

## 唯一必要证明

`node /tmp/couplefit-workbench-building-proof.mjs` → PASS：单链从12木8石放置后6木6石；本地48×28碰撞且共享目录不变；旧能力客户端拒读取；移到模拟真实箱中心被 `FARM_OCCUPIED` 拒绝且raw未变；过期revision拒绝；合法移位不再扣费；收回恢复12木8石；健康哨兵保持不变。只有合成存储与位置，没有私人数据。

两修改模块 `node --check` 通过。未跑矩阵、未新增永久重复测试。当前是现有源 BuildingData 消费路径的项目设施扩展，不增加源方法已转换计数，不冒称原版全部 Workbench 行为或资产授权已具备。
