# ResourceClump 第一批：已解析文件立即实现纯核心

2026-12-03。本批在完整读取 ResourceClump.cs 后立即编写代码，不等待其他源文件解析完成。用户输入源500行，SHA-256 `920e5220c3b25dec1227530f1190de88fc63ede9f3566ea289bdfaec0d4e8ba5`；逐方法原行为见 RESOURCE_CLUMP_SOURCE_METHOD_MAP.md。

实际交付：

- `game/ported/terrain/resource-clump.mjs`：可直接由正式地图/事务宿主调用的纯模块，不建独立演示，不读写任何存储，不导入健康模块。
- `tests/ported-resource-clump.test.cjs`：14项真实Node测试通过。
- 本报告：源码成员→可调用接口、来源、适配差异及主端接线契约。

**本批实现了资源块机械核心；正式地图/建造账本、真实工具操作、素材/音效及联网桥尚待主端接线，不算整个源文件完整接入。** 本代理只拥有上述三个文件，没有修改main、存储、全局台账或其他文档，也未提交。

## 复用选择

先检查现有固定RESOURCE_NODES、tool-rules、Phaser地图/碰撞和ported/farming纯规则接口；不存在已有的多格资源块血量/掉落状态机可直接调用。保留现有Phaser与单事务宿主作为渲染/存储接口，不引进新引擎或依赖；新增部分仅为用户指定源文件的规则适配，避免重复造场景、渲染、持久化和联网轮子。此模块未声明原输入是开源、未新增第三方授权素材；许可核查、原输入来源继续沿既有总台账记录。

## 主端可直接接线的契约

```js
import {
  createResourceClump, performResourceClumpToolAction,
  resourceClumpBoundingBox, resourceClumpOccupiesTile,
  tickResourceClump, resourceClumpDrawState,
} from './ported/terrain/resource-clump.mjs';

const clump = createResourceClump({
  parentSheetIndex: 672, width: 2, height: 2,
  tile: {x: 4, y: 7}, textureName: 'couplefit/large-stone',
});
const result = performResourceClumpToolAction(clump, {
  type: 'pickaxe', level: 2, swingTicker: 1,
  ownerId: 'self', professions: [], shaving: false,
}, {
  rng: gameplayRandom, seededRng: locationDayRandom,
  meteoriteRng: locationMeteoriteRandom,
  resolveItem: (sourceItemId, count) => resolveActualInventoryItem(sourceItemId, count),
});
// 先校验附近、权限、目标修订、工具真实性、库存容量。
// 再将 result.state / result.drops / stats / experience 一次事务提交。
// result.removed 为 true 时，同一事务移除正式地图实体并释放碰撞。
// 成功提交后播放 result.effects，失败不发物、不改地图、不发经验。
```

状态形状：

```js
{
  parentSheetIndex, width, height, tile: {x, y}, textureName,
  health, lastToolHitTicker, shakeTimer, needsUpdate, destroyed,
}
```

主端可在外层记录稳定id、revision、owner；当前校验不要求固定key集合，所以可附加稳定id。GiantCrop builder已协调：几何函数只要求`tile,width,height`，支持其 `{id,kind:'giant-crop',dataId,tile,width,height,health}` 派生结构，无需经过base种类校验；巨型作物专属斧伤害不能误用ResourceClump基础伤害。

工具：`{type,level,swingTicker,ownerId,professions?,shaving?}`，type限定axe/pickaxe/hoe/wateringCan/melee/other；level与ticker非负安全整数，ownerId非空字符串。工具缺省null。输入不能由客户端任意宣称等级，正式宿主必须从真实工具账本取值。

返回：

```js
{
  state, removed, reason,
  drops: [{itemId, count, ownerId, item}],
  experience: [{skill:'foraging', amount, ownerId}],
  stats: [{key:'StumpsChopped', amount:1, ownerId}],
  effects: [{type, ...parameters}],
}
```

`resolveItem(sourceId,count)`必须返回实际目录的物品对象，未解析返回null/异常将中止整次计算；不自动将陌生原ID放进现库存。秘密笔记为可选宿主`createSecretNote({ownerId,tile})`，返回实际物品对象或null。所有注入函数必须为无副作用计算：不得在resolver/callback中扣材料、写笔记完成标记或发经验，否则核心无法撤销宿主提前写入。结果drops拥有解析后的item，不是仅假设存在的物品名字。

随机按用途注入`rng`、`seededRng`、`meteoriteRng`函数，每次返回[0,1)有限数；只有对应概率分支才要求provider。宿主根据源gameID/day/tile条件创建PRNG；本模块不虚构源游戏ID、职业、任务状态或物品目录。context还可注入`multiplayer,isLocalPlayer,secretNotesUnlocked,qiBeanRule`布尔；默认均false，isLocalPlayer默认true。

## 源13成员与实现逐项对应

| 源成员 | 已实现目标 | 本批覆盖与剩余 |
|---|---|---|
| 73 `ResourceClump()` | `createResourceClump`默认瞬态/needsUpdate | 合并为参数构造，无Netcode/TerrainFeature实例。 |
| 78 参数构造 | `createResourceClump` | 宽高/左上格/textureName/自选或默认health；参数校验比源严格，见差异。 |
| 90 `initNetFields` | 无网络替身 | 由宿主存储/网络桥负责，本批未接，不把JSON状态当Netcode。 |
| 99 `GetDefaultHealth` | `resourceClumpDefaultHealth` | 全部源分组与未知默认1。 |
| 120 `isPassable` | `resourceClumpIsPassable` | 恒false；正式导航实体尚需主端注册/移除。 |
| 125 `performToolAction` | `performResourceClumpToolAction` | 空工具/重复挥次、先记ticker、工具和等级门槛、伤害、多击、Shaving额外硬木、粒子意图、致死分派与幸存100ms摇动。 |
| 236 `destroy` | `destroyResourceClump` + 共用内部 `appendDestroy` | 支持所有命名种类与44/46；硬木/石/陨石/苔藓掉落、职业、经验统计、任务/笔记、稀有种子、视效意图；必须真实解析物品。 |
| 426 `getBoundingBox` | `resourceClumpBoundingBox(state,{tileSize=64})` | 全宽高占地；支持宿主48px网格与派生实体。 |
| 432 `occupiesTile` | `resourceClumpOccupiesTile(state,x,y)` | 左上含、右下不含；支持巨型作物。 |
| 442 `draw` | `resourceClumpDrawState` | 当前摇动offsetX、原排序值、宽高/纹理/可见意图；不搬原图集，不声称Phaser贴图完成。 |
| 460 `loadSprite` | `resourceClumpTexture` | textureName或objectSpriteSheet语义描述；实际自有资源加载宿主负责。 |
| 465 `performUseAction` | `resourceClumpUseAction` | 只有新右键且602/672/622返回description；触屏输入适配宿主实现，其他false。 |
| 488 `tickUpdate` | `tickResourceClump` | 扣计时且下一tick停止needsUpdate；不自动删实体。 |

Tile行为属性由纯状态`tile`表达；setter不额外模拟网络副作用。ResourceClump源没有日更新或刷新生成，本批未为石块凭空增加冷却重生。当前固定两日拾石仍为旧玩法，不算此核心接入。

## 实际规则与明确适配差异

- 覆盖600/602/622/672/148/752/754/756/758/44/46。基础health、斧/镐等级、`max(1,(level+1)*.75)`伤害按源；忽略源未使用的damage参数，不拿Tree另一套伤害表替代。
- 同一swingTicker在错误工具/等级不足时也被记录；初始ticker0与工具0会被视为重复，保持源行为。正式双人宿主必须发全局唯一安全整数挥次，或按actor隔离实例命中去重，不能让两个玩家独立ticker1相互吞动作；这部分联网身份契约尚未实现。
- 源矿石/苔藓分支先500ms，但幸存覆盖100；致死保留原分支值。wrong-tool不会被提前置500。tick按传入有限毫秒delta，不使用.NET TimeSpan.Milliseconds分量（源>1秒时只看分量），此为避免长帧异常的明确适配。
- 源destroy只返回应移除且本身可被重复调用发物；本批额外`destroyed`标志阻止重复输入结果再次产生掉落。这只是纯状态层幂等，宿主不原子提交时仍可能重复，不能冒充联网权威账本。
- 原未知种类默认health1、可扣血但destroy=false，可能停在负血；本批构造/状态校验拒绝未知parentSheetIndex，`resourceClumpDefaultHealth`仍可查询原默认1。需要新目录时必须明确接规则，不静默当石头处理。
- 原位置宽高不校验、tile可能浮点；本批要求整数格、正宽高、有限health，避免非法导航与NaN；不强行支持无意义的半格或负尺寸。
- 原视觉粒子数量/轨迹与Game1.random混用；本批输出粒子/声效意图，由Phaser随机渲染，不消费此处规则随机。因此保留分支概率/顺序与注入可重放性，**不宣称与源全局视觉随机流逐次等价**。书面要求全复现时需要引擎完整随机轨迹适配，不能伪装已完成。
- 原单双人掉落有不同Debris路径、归属和位置；本批统一为宿主drop计划，保留数量与ownerId，由宿主决定实际拾取/归属。硬木seededRng需宿主按单双人源播种规则构造；multiplayer布尔本身不凭空创建PRNG。
- 原秘密笔记/任务规则/职业/附魔/物品定义不在ResourceClump文件，本批注入而不编造。source itemIDs仍为匹配键，不等于已加载原素材或所有物品已集成。

## 已验证与未验证

执行 `node --test tests/ported-resource-clump.test.cjs`，**14/14通过**：全health组、跨网格与派生占地、全部工具门槛和错误挥次、0ticker/空工具、672逐击最终掉石及重试防重、各石颜色/数量、树桩职业种子任务、非致死Shaving、陨石25%边界、苔藓任意工具/空工具直接destroy/500→100、秘密笔记顺序、resolver失败不改输入、tick次序/绘制意图、三种右键说明、坏随机与缺目录拒绝。

无浏览器/正式地图验收，无素材生成，无联机并发证明；未对全项目构建与CI作新的通过声明。下一步主端应将本状态纳入现世界材料事务，在正式地图注册多格碰撞/点击目标、从真实工具账本传等级、人物斧/镐命中时调用、成功提交后播放效果和释放地块。测试只用合成对象，没有真实健康数据。

## 正式宿主与场景接线（滚动批次）

`game/resource-clump-host.mjs` 与 `building-store.mjs` 已接建筑 schema10。显式 `supportsResourceClumps:true` 才允许读取与写入；旧能力客户端拒写，不降级或清空。损伤、命中序号、掉落库存、经验与统计同建筑快照保存。纯加载不写入；首次实际敲击在内存初始化后同时扣血，最终一次保存。默认新矿石是独立的 2×2 自然矿石，不冒充原有定时拾石点。已有土地、道路、房屋或物件占据候选位置时不强插资源块。

正式 `game/main.js` 与 `game/resource-clump-scene.mjs` 已接上下文“使用镐开采”、走近寻路、碰撞、逐击保存和击碎后解除占地。默认基础镐需8击，最后一次将10石材放进既有建筑材料账本。用现有石料图与通用手工动作作临时表现，尚无专用镐击动画或本轮新美术；不宣称视觉达成最终标准。

整合端运行相关宿主、三核心、建造、房屋与园艺规则测试 **121/121 通过**。安卓首轮2项真实浏览器测试通过（23.4秒），覆盖实际上下文点击、动画、损伤、掉落、刷新、取消与导航释放。双平台最终记录和候选动态变化回归另补，不将首轮通过扩展为全部浏览器已验收。

边界：工具升级尚未从正式升级入口进入本账本；非石掉落虽有命名库存，完整物品用途未接；巨型作物和围栏仍为纯核心；多人身份、权威防作弊与联网资源结算未完成。用户的减脂评分及健康记录未改动。

附加回归：室内、房型、合作厨房、统一土壤及农场写竞争的56项 Node 测试全部通过；生产构建成功并确认登记的方法表随构建复制。此验证不代表联机同步或专用美术已完成。

最终固定版本双手机 **8/8 浏览器测试通过（1.0分钟）**，日志 `/tmp/couplefit-resource-clump-live-final.log`。覆盖真实点击与动画、8次命中一次掉落、刷新、移动取消、旧耕地排除以及另一页面土地增删后美术/碰撞同步；合成健康哨兵不变。中间混合热更新测试曾4通过2失败，不作验收；修复候选缓存和动态碰撞，并让取消测试保持真实按键直到收到动作停止后，固定版本重新验证，保留所有原断言。截图已人工查看，既有上下文浮层仍大，未标最终视觉达标。
