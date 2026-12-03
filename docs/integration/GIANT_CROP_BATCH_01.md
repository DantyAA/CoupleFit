# 巨型作物第一批：生成事务计划、工具核心和宿主契约

日期：2026-12-03。源对应完整解析表 `GIANT_CROP_SOURCE_METHOD_MAP.md`。本批实际新增 `game/ported/farming/giant-crop.mjs` 和 `tests/ported-giant-crop.test.cjs`；不新增试玩，不修改主场景/共享存储/台账，不写游戏或健康数据。**纯核心已实现，主端尚需正式接线；不能将本批标为整个GiantCrop.cs已接入。**

现有开源复用调查沿用本项目Phaser与同批ResourceClump适配：Phaser承担渲染/输入，`game/ported/terrain/resource-clump.mjs`已提供多格占地helper，因此直接导入复用，没有另建碰撞框架。现有Phaser并不包含用户指定GiantCrop目录和Crop.newDay判定；本批在明确依赖注入边界上补齐该玩法核心，不宣称原参考输入已获开源许可。本批未复制原版纹理或提供原版数据目录。

## 实际完成范围

- `normalizeGiantCropData`：支持源FromItemId、HarvestItems、Texture/TexturePosition、自定义TileSize/Health/Chance/Condition/CustomFields，默认3×3/3血/1%候选概率；产物条目默认Chance1、附魔过滤null、缩放min/max各2，完整通用ItemQuery字段保留并交宿主处理。
- `giantCropCandidates`：按规范产物ID查有序候选，缺数据不虚构；不硬编码原版巨型种类。
- `createGiantCrop`：左上角实例，目录尺寸/生命；无目录创建3×3/3血错误数据实例；所有坐标与尺寸安全检查。
- `planGiantCropGrowth`：在锚点每日生长后调用；核查室外枯死/季节、当天是否可推进、末阶段、地点资格；候选概率与条件；逐格比相同**原始产物ID**，不要求邻格另行成熟/浇水/品质一致；首次成功返回一次多格转换计划。
- `applyGiantCropGrowthPlan`：同world revision、原crop完整快照、防重占地和覆盖格数检查；一次不可变输出清覆盖crop并新增clump，保持soil和其他字段不变；无存储副作用，失败原输入不变。
- `giantCropBoundingBox`、`giantCropOccupiesTile`：直接重导出ResourceClump对应helper，支持本项目48格或默认64格。巨型是实际多格实体，不是单株放大。
- `performGiantCropToolAction`：仅斧，floor(level/2)+1伤害；真实扣血缩放附魔、普通掉落、附魔/破裂所有条目顺序执行、条件/ItemQuery、品质保留、经验/秘密纸条请求/任务例外/effects输出，输入不变。
- `adjustGiantCropShavingStack`：双界闭区间、单界夹取、真实扣血乘数、保留物品metadata与品质。
- `giantCropIdFromLegacySpriteIndex` 与 `giantCropDrawState`：legacy ID映射及自有纹理源区域/世界位置/深度描述；没有访问原素材。目录缺失显式missingData，需主端错误纹理。

## 主端正式接线契约

### 生成与原子世界更新

```js
const world = {
  revision,
  crops: [{id, x, y, harvestItemId, /* 其余字段可保留 */}],
  clumps: [{id, tile:{x,y}, width, height, /* base或giant字段 */}],
  soil: soilSnapshot // 本模块不读取、删除或重建soil
};
const plan = planGiantCropGrowth(world, {
  anchorId,
  anchorState: {
    phase, phaseCount, dead, inSeason, needsWatering, watered
  }, // 必须是锚点当天已生长后的阶段；watered是刚过去那日真实水态
  location: {outdoors:true, isFarm:true, allowGiantCrops:false},
  catalog: [{id:'our-giant-squash', data:{
    FromItemId:'squash', TileSize:{x:3,y:3}, Health:3,
    Chance:.01, HarvestItems:[{ItemId:'squash'}], Texture:'our-sprite'
  }}],
  nextId,
  randomForCandidate: (dataId, anchor) => deterministicDailyRandom,
  checkCondition: (condition, context) => explicitBoolean
});
const next = plan ? applyGiantCropGrowthPlan(world, plan) : world;
```

**示例目录仅说明宿主形状，不是生产目录或已生成素材。**本模块不通过Date.now/Math.random制造默认结果；daily RNG由主端按世界种子、日期、锚点、目录ID提供。`Chance=1`不调用候选RNG；Chance<1必需随机provider。条件非null时必需resolver，未知或非bool抛错，不能当true。候选顺序以catalog数组顺序为准。

计划为 `{expectedRevision, removeCropIds, sourceCrops, addClump}`。宿主必须将crop删除、clump新增、世界revision和必要库存等放**同一个正式快照提交**，不允许先清田后单独保存巨型。已有farm store的单格plot key需通过真实网格索引转换到x/y，而不是从图片坐标猜。旧游戏存档可按用户授权重置，但健康键不参与。

宿主跨日迭代应在前一次plan应用后的当前快照上处理下一个锚点；若锚点已合并不存在则跳过，避免旧循环对象回写复活。当前纯计划只处理一个锚点，不擅自控制整日遍历顺序。

### 工具、物品与共享base

工具采用与ResourceClump相同形状：`{type:'axe',level:0,shaving:false,swingTicker,ownerId}`。本核心需要另传 `{actor:{id,luckLevel},rng,data,resolveItem,checkCondition,location}`：

```js
const hit = performGiantCropToolAction(clump, {
  tool, actor, data: actualCatalogData,
  rng: deterministicHitRandom,
  checkCondition: (condition, {actor,location,isShaving}) => explicitBoolean,
  resolveItem: (dropData, {random,actor,location,isShaving,special}) =>
    ({id:'our-produce',stack:actualCount,quality:actualQuality}) // 或null无产物
});
```

结果与base统一外层 `{state,removed,drops,experience,stats,effects,reason}`。每个drop为 `{itemId,count,ownerId,item,reason:'shaving'|'broken'}`，其中item保留宿主所有metadata，绝不从周围小作物自动继承品质。经验 `{skill:'foraging',amount,ownerId}`。无法解析ItemQuery返回null，未知条件/非法随机/不安全数量抛错，整次输出不会被宿主提交。

宿主resolveItem负责通用ItemQuery的Quality、数量、条件以外通用修饰以及具体物品是否合法；本模块没有假装实现整个ItemQueryResolver。rng在纯核心中按源共享随机次序消费：初始视觉碎屑数、削木机会、条目Chance、缩放数量、附魔落物水平偏移随机、最终视觉碎屑数；效果具体布局/贴图/音频由Phaser负责。返回掉落结果后，宿主仍须做背包/地面物容量和幂等校验，不能把effects回调作为再次发物入口。

源GiantCrop override未调用base防同swingTicker重复；本模块也**不伪称继承了base防重**。主端每次真实人物挥斧只发一个命令，带世界/实体revision或命令ID保证重放不再结算。本模块禁止对非正生命输入再次命中，击破结果state.health可≤0，removed=true要求宿主移除实体，而不是再次存成可挥击实例。

`request-secret-note`、`qi-message`、`rich-presence`、`giant-crop-shatter`等为宿主effect请求；并不证明具体秘密纸条、任务/通知、粒子动画已实现。特殊源ID QiFruit可传 `qiChallengeActive:false`测试例外，将普通匹配产物改交宿主解析MysteryBox；生产若采用自有事件必须明确配置/替代，不能给网页自动添加原版剧情。

## 与源差异及仍未完成

- 不复制NetFields/XML/C#类继承，改为纯快照和显式依赖。尚无权威联机账本、事务服务或跨端权限。
- 源按tick缓存目录，本批候选每次从显式目录建立有序列表；无全局可变目录缓存，避免热更/测试串状态。原legacy Id读取时写回netId，本批为纯映射，加载存档应用由宿主决定。
- 非法目录尺寸0/超过256、非正生命、非法概率/不安全整数拒绝；这是浏览器资源与精度保护，非原源所有输入行为。生成额外拒绝已有clump矩形重叠，防宿主占用快照不一致。
- 秘密纸条仅请求；没有把未知位置权限假装为已解锁。原源若tool.lastUser为空会在部分分支崩溃，本适配要求显式actor，不复制空引用崩溃。
- 还未接正式跨日/存储schema/真实斧工具/玩家动画、地图点击/碰撞、建造限制、资源掉落拾取、完整ItemQuery/技能/附魔/任务、多人去重。
- 没有生成巨型作物新素材、没有视觉验收；draw descriptor不是游戏截图或完整渲染。

## 本批验证

执行 `node --test tests/ported-giant-crop.test.cjs`：**12项通过，0失败**。覆盖默认/自定义目录、有序候选、邻格未成熟/未浇水仍能合并的源分支、地形与日期门槛、矩形/缺格/错产物/重叠、土壤保留、陈旧或被篡改计划、斧升级伤害、附魔按真实扣血且同击最终掉落、所有匹配条目、品质不伪造、无目录不发物、条件/RNG/数量异常、legacy/渲染描述和任务例外。

这些是纯规则与不可变计划测试，**不等于正式手机/网页接入、存储故障恢复或视觉验收通过**。父端接线后应继续运行真实农田跨日与挥斧链、库存容量失败回滚、多页并发、合成健康记录不变等测试。

## 滚动复核补充

独立复核修复零数量掉落、有效负摇动计时的误拒、工具归属错配与非法输入边界，巨型作物现有15项测试通过，三核心联跑58/58通过。正式农场跨日和库存仍待接线，不因纯核心复核标记完成。

## 正式 Crop.newDay / farm schema9 接线（2026-12-04）

### 复用与实际获得路径

新增 `game/giant-crop-host.mjs` 和 `game/giant-crop-scene.mjs`，正式main/farm/building消费。直接复用本核心、ResourceClump的48px多格几何、正式renderer/hit-test/feedback/approach helpers、既有 Crop lifecycle、共享 ItemQueryResolver / catalog queries、Phaser、角色动作与农场写锁；没有另造伤害、随机数量、物品解析或寻路框架。

真实南瓜已在CROPS、pumpkinSeed、初始背包2种、种子交换、种植/浇水/收获/出售路径中存在。正式自有巨作物目录只加入庭院巨型南瓜：3×3、3血、每次合资格newDay候选概率1%、破裂15–21个普通南瓜。它是明确的自有临时目录，不宣称完整原版GiantCrop目录已导入，也不靠合成fixture提供生产入口。

### 同一持久事务

- farm schema9.giantCrops 为 `{schemaVersion:1,nextId,lastSwingTicker,entities,foragingExperience,lastOutcome}`。同一个farm快照原子移除覆盖作物、保存多格实体、后续斧头损伤/删除/产物；不在建筑矿石ledger假装执行GiantCrop override。schema8 Grass、茶、盆栽全部保留；旧客户端显式拒绝schema9。
- 正式advanceDay逐株调用 `advanceCropLifecycle` 后，在水态重置前立即调用 `planGiantCropGrowth`；锚点实际wet/dead/season/terminalphase传源核心，邻株仅比原产物ID，不额外要求邻株成熟/浇水。确定日/锚点/目录随机不因刷新重抽；非湿润未成长日不能独立免费抽概率。非网格旧field保留原玩法，不伪造3×3等距田。
- 转换保留所有soil.tiles/水态，不删耕地；实体9格加入农事、Grass生长/种植、建筑/道路/树/搬屋占地及实际导航碰撞。形成前再验证原道路、自铺路、家具、原树/玩家树/果树、围栏、矿石、草簇和主屋地形，不侵占这些实体。
- 建筑/道路上下文在锁内读取真实建筑store与道路store并检查revision/raw。Giant作物与库存本身同farm key一次写；外部几何检查不是跨key原子，也不是联机服务器权限。
- 真实基础斧三击，每击一次角色动作完成后按预期farm revision/递增swingTicker提交；前两击不提前发物，第3击清实体、入现有pumpkin库存。重放旧ticker或已删除目标拒绝，不能重复掉落。数量/随机/GenericSpawn修正走共享 `resolveSpawnItem`，真实pumpkin registry maxStack999/quality0；实例metadata/配方/非普通品质不丢弃，当前背包不能存时明确拒绝整个写入。

### 正式交互及边界

- 点击实体多格占地出现“用斧头收获”；角色通过已有navigator找到边缘站位，播放现有手工动作，再提交。没有新增固定HUD按钮。显示真实剩余生命，破裂后9土可继续播种。
- 画面暂借合法在库pumpkin透明纹理放大并复用ResourceClump阴影与命中反馈，不是最终巨型南瓜美术；现有手工动作不是专用挥斧骨骼。声效、完整碎片、secret-note生产者、rich-presence、Qi任务例外、附魔/职业实际获得路径、原版全目录与多人网络权威仍未完成，核心effects不能当作已播放/已发纸条。

### 最小必要证明

一条实际store链通过：合成9株已有南瓜在真正湿润成熟过日路径触发确定1%候选，schema9、清9作物但留9土、Grass/茶/空盆账本完整；试图在其占地播种拒绝且bytes不变；基础斧三击，前两击库存0，第3击19南瓜、实体移除、9土仍在；同ticker重放拒绝，旧能力拒schema9。数据层委托和共享ItemQuery最终版本已一起经过该链，日志 `/tmp/couplefit-giant-proof.log`。

唯一390×844 Chromium正式场景通过：加载真实形成后的schema9快照→点击3×3巨南瓜→真实context按钮与角色动作→health3→2、pumpkin仍0、9土保留、1个实际渲染节点、导航中心不可穿行、健康合成哨兵未变、pageerror空；截图 `/tmp/couplefit-giant-live.png`，日志同名`.log`。构建4.05s；未扩大测试矩阵，也未使用真实私人健康数据。
