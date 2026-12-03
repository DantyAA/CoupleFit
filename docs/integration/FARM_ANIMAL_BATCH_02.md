# FarmAnimal 成熟、生产与品质账本批次 02

2026-12-04。源为此前完整读取/审计的FarmAnimal.cs（2408行，SHA-256 `6517466e05d9d2bbf7377f98f1adc1d8d51d54a53e09df49ce537ebc01517054`）。本批重新逐分支读取880–1271，**仅交付第一段可正式接入的生产链，不宣称68个可调用成员或完整文件完成**。源可读不等于开源许可；没有加入原版美术或真实用户健康资料。

## 实际转译范围

新增 `game/ported/animals/farm-animal.mjs`，复用上批FarmAnimals完整schema与GetProduceID筛选器。

|源成员|可执行实现与真实边界|
|---|---|
|GetProduceID 880–922|复用selectFarmAnimalProduce；普通/deluxe列表、友情门槛、条件过滤、空结果、真实随机选择|
|dayUpdate 925–1111|生产段：daysOwned/daysSinceLastLay；饱腹概率成熟；友情/职业生产速度；成年/饱腹/心情生产检查；豪华品概率；品质；HarvestType路由；金饼干DropOvernight数量；统计产生计划。地图移回家、地面hay扫描、漏照护/漏喂处罚、物理落地/自动采集器**未混称实现**|
|getSellPrice 1125–1130|SellPrice×(friendship/1000+.3)，向零截断；现UI没有动物出售入口|
|isMale 1132–1140|Female/Male固定，否则按id偶数为Male；显式BigInt id，不猜测非数字ID性别|
|isAdult/isBaby 1182–1197|age与数据DaysToMature比较|
|CanGetProduceWithTool 1199–1208|tool非空、baseName非空、数据HarvestTool相等；当前收集UI尚未提供工具，不宣称工具操作已上线|
|GetHarvestType 1210–1214|实际数据enum|
|growFully 1249–1263|age<=DaysToMature时设成年；ProduceOnMature按真实GetProduceID设置；daysSinceLastLay=99；纹理更新输出由宿主另接|

`farmAnimalProduceQuality`按源顺序执行：chance=friendship/1000-(1-happiness/225)，符合品质职业额外+.33；chance>=.95且roll<chance/2→4，否则gold roll<chance/2→2，否则silver roll<chance→1，否则0。不用平均品质或固定quality0吞掉原规则。源.NET浮点/RNG按项目显式归一化RNG适配，不宣称同seed跨引擎位级复现。

核心状态：age、daysOwned、daysSinceLastLay、friendship[0..1000]、happiness/fullness[0..255]、produceQuality[0/1/2/4]、hasEatenAnimalCracker、currentProduce。函数均复制快照；没有全局定时器、网络事件或健康积分发放。

## schema2与正式纯宿主

新增 `game/farm-animal-lifecycle-host.mjs`；`animal-care.mjs`保留旧schema1逻辑，只有调用者第4参显式`{supportsFarmAnimalLifecycle:true}`才在成功命令内升级/执行新宿主。createAnimalCare仍创建schema1，load/validate不写。schema2无capability写入明确拒绝`ANIMAL_LIFECYCLE_CAPABILITY_REQUIRED`，旧代码本来就拒绝非1版本，不会降级覆盖。

schema2保留原day/homes/animals；每只animal保留species/name/homeId/fedDay/caredDay/progress/stored/careDays并追加：

```
lifecycle: {age,daysOwned,daysSinceLastLay,friendship,happiness,fullness,
            produceQuality,hasEatenAnimalCracker,currentProduce}
storedProduce: [{itemId,quality,count}, ...]
```

顶层`collectedProduce:{'egg@0':数量,'egg@2':数量,...}`是外部animalCare.inventory物品总数的**品质索引，不是可重复花费的另一份背包**。uncollected的storedProduce总和严格等于原stored；收取时真实批次转入collectedProduce，同时原legacy collect向外层inventory加同数量，同一返回值由farm事务一起保存。

API：

- `upgradeAnimalCare(state,inventory)`：显式纯升级。旧stored按各物种实际产品映射为quality0，既有inventory的egg/milk/wool仅一次记为quality0索引；不凭空增加inventory。既有成年动物以当前data成年年龄/旧progress初始化，保留全部fedDay/careDays。
- `validateAnimalCare(state)`可只读校验1和2；schema2先校验品质账本与core，再投影原schema1验证其原有字段/住所/容量，**不把该投影保存回磁盘**。
- `applyAnimalCareCommand(state,inventory,command,{supportsFarmAnimalLifecycle:true,grazing?,rng?,professions?,dailyLuck?,checkCondition?})`：普通喂食/照护/领养/移动等复用原规则；advanceDay使用新source核心，collect/collectAll保存真实品类品质数量。返回仍为`{animalCare,farmInventory}`，原farm同锁提交。
- `reconcileAnimalProduceTotals(state,inventory)`：farm任意加工/出售操作保存前调用。若外部库存总数下降，按quality0→1→2→4确定性消费品质索引；这是明确项目消费策略。若总数增加而没有真实生产收取记录先入索引，拒绝`ANIMAL_PRODUCE_UNTRACKED_INCREASE`；不能悄悄补成quality0。所有索引和总量同一农场快照落盘。
- `assertAnimalProduceTotals(state,inventory)`：load边界严格要求外层总数与品质索引相等，否则ANIMAL_PRODUCE_TOTAL_MISMATCH；读取不能调用reconcile把坏档“修好”。storedProduce亦检查每批必须在该物种真实普通/deluxe产物列表内，鸡存羊毛拒绝ANIMAL_SPECIES_PRODUCE_MISMATCH。已作必要守卫核查：合法真实生产ledger通过，降低存档egg总数及鸡存羊毛均拒绝。

Grass接线必须将临时喂食库存从`{hay:1}`改为`{...真实animalCare.inventory,hay:1}`并显式capability；喂食只用临时hay，不得将其余品质物品误认为全被消费。返回state和原外层inventory同存。root负责这一正式调用点，本批不改Grass文件；grazing独立ledger不搬家、不丢字段，宿主接入grazing可将已记录friendship/happiness用于生产，取不下降值。

## 产品政策适配与未完成部分

漏玩、漏喂、漏照护日明确暂停，不执行源友情/心情损失或饥饿惩罚。现“喂过且陪伴过”作为host eligible门槛保留；不是声称源要求二者共同达成。真实喂食设fullness255、照护设happiness255为现温和经营策略；尚未移植源pet友情细则。满99暂停，不销毁已产出；累计storedProduce与原source工具持有单产物/地面掉落不同，是保护收成的显式存储适配。

现目录只有egg/milk/wool，注册外产品入品质索引会明确拒绝，待正式扩展真实注册表；不吞掉未注册豪华品。金饼干、豪华品、品质职业等core分支可执行，但当前UI/目录没有解锁入口，不能标成玩家已可使用。core返回stat计划尚未接统计账本；不拿它发健康积分。夜间门/地图转移、碰撞/寻路/游泳/动物建筑实体、孵化/怀孕、自动采集器、工具动画、图集和联机仍后续批次。

## 唯一必要守恒链路

一次Node：显式capability升级、真实目录领鸡→feed/care/day（注入可重现rng）→egg品质2存入storedProduce→collect同时保存外层egg1与品质索引egg@2=1；外部egg减0后索引归0；无源增加与旧writer拒绝；漏日core不变化；数据DaysToMature=1时源码成熟分支生效。只用合成游戏输入，未使用私人健康数据。

结果：`FarmAnimal schema2: real feed/day -> egg@2 saved+collected; low-quality reconciliation conserved count; untracked increase/old writer rejected; missed day paused; source maturity passed`。root尚须完成farm保存前索引对齐与capability正式调用点；本批不将仅纯函数通过说成浏览器UI已验收。

## 正式farm与Grass接线（主端）

原farm store新增supportsFarmAnimalLifecycle能力，main已选入；schema2读取先严格校验数量与品质索引相等，旧客户端拒读写。成功animal操作/过日用source生命周期核心；保存前对加工/销售消费按低品质优先同步索引。Grass临时饲草上下文保留其余真实库存且转发能力，过日把真实grazing友情/心情传入，原草与hay不复制、不搬账本。

一次实际持久store组合链通过：原egg2首个成功命令迁品质0→草簇采食后egg/index仍2→机器蛋酱耗1/index1→成品收1→卖最后蛋/index0。加入无来源egg后load拒绝，旧能力客户端拒绝，健康合成哨兵未改变。日志`/tmp/couplefit-animal-farm-proof.log`。该证据是持久化流程检查，不冒充已在动物UI显示各品质或已完成动物工具动画。
