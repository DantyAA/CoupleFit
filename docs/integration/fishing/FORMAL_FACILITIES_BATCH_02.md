# 正式鱼塘与展示缸统一农场接入（2026-12-04）

本批将另一开发端已交付的养殖、展示、面板、拆除及生产模块挂到正式农场与室内，保留原公共池塘抛竿。鱼塘从现有建造菜单用木4石8制作，展示缸从室内装修用木5石2制作，不赠送设施。塘体暂复用项目现有池塘图的缩小版本，缸体复用已有 `family-aquarium.webp`。

## 唯一鱼资源权威

原鱼篓独立键不能与农场产物安全地分两次写。本批采用统一 `FARM_CALENDAR_SAVE_KEY` schema10，新增 `fishery`：

```
{schemaVersion:1, revision, inventory, pending, released,
 ponds:[], tanks:[], production:[], produce:{pond_roe:0},
 seed, legacy:{v1,v2}}
```

- `readFarmFishery` 只读旧两个鱼篓键并保存其原始字节候选。查看背包、场景或设施不触发迁移写入。首次成功鱼命令才把鱼篓、原待收竿、放生记录及空设施账本保存进同一次农场事务；没有先减旧键再加新键。
- 旧鱼键保留原值，之后每次读取和保存都核对两个指纹。旧客户端更改任一键，统一农场停止操作并报告冲突；不自动覆盖、合并或再迁一次。旧农场客户端不能理解schema10并会拒写。
- `createFarmFishingStore` 让现有钓鱼UI继续使用 `load/commit`。抛竿、领取、取消、放生的计算通过内存storage调用原 `fishing-store`，复用实际鱼种、随机、修订及数量校验，真实物理写入只有农场键一次。
- 设施转移通过原 `createAquacultureCommands`、`aquacultureSaveRules` 与 `mountFishFacilityPanel`；持锁重读真实建造对象/住所家具、双身份、修订和角色距离，重新计算命令后一次保存鱼篓与塘/缸。源面板只传意图，不接收预测数量作为权威。

## 真实设施及场景

户外 `fish_pond` 具稳定建筑ID、132×70世界碰撞及144像素塘体。点击塘岸弹出照料入口，远处先寻路靠近；塘里游动只来自该ID保存的成鱼和成熟幼鱼。搬动仍保留ID，水域随实际位置重算。普通公共池塘继续单独抛竿。

室内 `fish_tank` 使用新layout schema4的2×1占格与旋转，旧房间原库存不改、旧版能力拒写。复用原家具靠近路径和独立鱼缸事件，由main打开同一权威面板；保存后通过 `renderFishFacilities({room,ledger})` 刷新实际缸层。鱼种、定槽、移位、旋转均保留住所与家具双ID。

拆除通过 root 建造存储的 fresh farm读取、`checkFarmFishFacilityRemoval` 与 farm原始值CAS。真实存在但尚未登记的空设施按peer契约生成同ID空态，只读、不赠鱼；非空鱼塘、成熟幼鱼、待领产物或缸内鱼均拒回收。空记录暂保留，不复用已拆ID。

## 每日产物与库存

复用 `advancePondProductionBatch` 与现有鱼卵配置，同一农场日切保存日期、各塘日标及产物槽。随机由持久化seed、规则版本、稳定塘ID和游戏日序决定，同日失败重算不会换结果。看面板、重载和跨标签刷新均不生成产物。

`fishery.produce.pond_roe` 是同一快照内的正式鱼卵库存。实际有待领产物时，塘面板允许一次领取；候选清空与数量增加一起保存。背包展示同一库存。成熟幼鱼独立使用原成长规则和主动领取，不占用鱼卵槽。

## 验证与边界

- 唯一合成事务链通过：材料12木8石→建塘扣4木8石→旧鱼篓2条只读→投放1条首次schema10单写、旧鱼键不变→非空回收拒绝→取回恢复2→空塘回收恢复原材料→旧鱼键变动时拒读；健康哨兵保留。日志 `/tmp/couplefit-fish-facility-proof.log`。
- Vite build通过4.32s，日志 `/tmp/couplefit-fish-facilities-build.log`。
- Chromium 390×844唯一实际链通过：真实建造菜单选养殖塘、放置并扣材→真实塘岸管理菜单→选择银光小鱼并投放→关闭面板查看世界塘→重新打开取回→重载。farm schema10、鱼篓恢复2、塘内0、旧鱼键仍2、材料木8石0、健康哨兵保留、pageerror0。日志 `/tmp/couplefit-fish-facility-live.log`，截图 `/tmp/couplefit-fish-facility-live.png`。临时脚本首轮漏选鱼种，peer控件正确拒绝，补上真实选项操作后通过；未改运行代码绕过控件。
- 室内叶模块另有一条布局+peer规则守恒证明；本批未追加室内浏览器矩阵，完整装修进缸点击链尚未实际复测。

本机锁与CAS只约束本机遵守协议的写者，真实跨设备联机水产事务尚未接入服务端。栖息地扩容、鱼缸底景/饰品仍未启用；现面板保留已接的定槽鱼转移和塘繁育/产物。鱼卵尚无出售或加工配方，不标作完整经济闭环。
