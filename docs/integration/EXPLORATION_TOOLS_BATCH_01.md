# Pan / Wand / Raft 可执行转译：批次 01

完整读取三源（相对本地 StardewValleyDecompiled）：

| 源 | 行 / bytes | SHA-256 |
| --- | --- | --- |
| `Stardew Valley/StardewValley.Tools/Pan.cs` | 260 / 7355 | `b11c2f5180a948c5615339c8d5a036aee30044eaa64e04737aa9ace462153c13` |
| `Stardew Valley/StardewValley.Tools/Wand.cs` | 87 / 2625 | `9db9620f458ef9e63ef690b7793eae8623641d8d68c220a5ca4c625b2c96b7e7` |
| `Stardew Valley/StardewValley.Tools/Raft.cs` | 48 / 1354 | `33b1111d0c195bb6a13b1a3e297a7b81cb58b96405cbe4423025ab968750f1cd` |

总395行/11334bytes；Pan2构造器/10方法/1事件字段，Wand1构造器/5方法，Raft1构造器/4方法，逐成员全覆盖。来源为反编译项目，不称开源。另仅部分读取 `StardewValley/Tool.cs` 287–322构造/SetSpriteIndex，确认旧工具构造没有设置ItemId；全文件1496行/38817bytes、SHA `edbd5744301a62f3c1fb46ba7e146f6269fb2908e465ab277e86f47196558158`，不计为新全文转换。

仅新增 `game/ported/tools/{pan,wand,raft}.mjs` 与本文，无共享/台账/提交，无目录素材或健康写入。

## 公共真实依赖

构造复用`createSourceTool`，Item克隆/复制复用公共Item；Pan/Raft基础使用复用`useSourceToolBase`并必须提供真实`p.rng`，不采用Math.random默认。由于源旧Tool构造不赋ItemId，三个构造明确要求 `p.getToolItemFields(kind)` 返回真实项目registry基础Item字段（itemId/typeDefinitionId/count/quality/maxStack/modData），不猜原版id填进目录。kind为Pan/Wand/Raft。Wand真实legacy迁移另有源明确ReturnScepter。

source getOneNew与项目便利getOne均有真实baseToolGetOneCopyFrom provider；不以整个工具克隆冒充源基类附件/附魔copy。源enchantment查询复用`sourceToolHasEnchantment`，真实附魔record.type须对应源码类名；未提供派生类型系统时不能声称mod子类已自动处理。

## Pan 全成员与奖励流程

| 源行/方法 | 可执行 API / 语义 |
| --- | --- |
| 18 finishEvent /40–45 initNetFields | `panNetFields`声明真实finish事件与doPanFinish回调，isNetworked:false；没有假NetEvent |
| 20–29 两构造 | `createPan(upgradeLevel=1,p)`：Copper Pan、sprite/menu12、真实level；保留legacy−1输入（共用构造先正常建立后显式该源level） |
| 31–38 GetOneNew | `getOnePanNew→{tool,item}`：源原工具level−1先改1，再构造副本。纯实现同时返回更新的原tool，不能丢掉这一源副作用；getOnePan走真实base copy |
| 47–83 beginUsing | `beginPanUsing`：level<=0修1；sprite12；基础reach4/Reaching+1；真实orePanPoint扩大rect、鼠标与StandingPixel距离override；lastClick先0再真实toolLocation整数；矿点非零且override或actor bounds相交才face2/303帧50ms×4，否则forceCanMove。源都返回true，额外canPan只表示实际可淘 |
| 85–88 playSlosh | `playPanSlosh`真实本地nearby slosh意图 |
| 90–95 tickUpdate | `tickPan`lastUser=who.id→base tick→finish poll顺序 |
| 97–120 DoFunction | `planPanUse`真实base tool→toolLocation音→奖励/库存交付→orePoint0→升级重刷→finish事件；整个奖励与矿点原子计划，详下 |
| 122–132 finish/doFinish | `finishPan`只fire真实事件意图；`doPanFinish`从实际lastUser提供canMove/UsingTool/canReleaseTool恢复flags |
| 134–138 drawInMenu | `panMenuDrawPlan`强制menu12，再交真实base Tool renderer，不复制工具图集 |
| 140–259 getPanItems | `getPanItems`完整种子/奖励分支，不只schema或空奖励，见下 |

getPanItems：

1. 真实TimesPanned按uint32先+1；seed为ore.x、ore.y×1000、实际DaysPlayed、更新后的TimesPanned×77（uint32溢出）；createRandom真实实现，所有NextDouble/Next与查询返回推进的rng。
2. 首roll减原luckLevel×.001、DailyLuck、(upgrade−1)×.05，决定386/384/380/默认378；非386再按.1/Archaeologist+.1换881。orePieces和extraPieces完整源随机/幸运公式；ore+upgrade−1；保留随后源中未使用的随机roll消费。
3. 额外chance=(upgrade−1)×.04，有任意附魔再×1.25；Generous加2次。while先消费随机再检查numRolls>0（不改变源随机次序）。每轮完整钻石72/宝石60+2n/749减半/82,84,86选择/默认382；extraPieces跨轮沿源保留修改。
4. 基于LuckLevel的859戒指最多一次；随机cosmetic；Fisher的location.getFish（只category−4收取）；Archaeologist的location artifact；真实tryRollMysteryBox与真实localplayer Foraging mastery决定两种箱；每轮extra。原luckLevel与属性LuckLevel分别由实际actor提供，不擅自当同字段。
5. 源最后独立几何循环产生275数量；最终总会添加ore。真实IslandNorth+bridgeFixed的822概率分支，否则IslandLocation的831数量分支，保留短路和随机次序。

源物品id仅作为流程请求交真实`createItem(id,count)`，本模块没有原物品数据/售价/图像；provider未注册必须拒绝，不能返回空物品或以其他奖励冒充。若项目显式映射自有矿物，映射责任在真实registry adapter并需记录，而非本模块默默猜目录。

### Pan 原子交付契约

`planPanUse`需fresh `expectedOrePanPoint`与实际非零orePoint一致；另 `authorizePanUse({tool,who,location})===true` 验证真实玩家/工具持有/距离/世界锁权限，源流程本应由有效begin动画触发，项目加强边界防跳过begin复制奖励。失配或空矿点拒绝；调用者仍须farm/world revision CAS，不能仅坐标相等就多领。

`getPanItems`返回真实items/更新timesPanned/rng/seed/统计set意图。`planAddItemsByMenuIfNecessary(who,items)`必须返回 `{player,deliveredItems,pendingItems,intents,...真实库存快照}`，不得仅true。全部delivered+pending按ID、品质、颜色、未知metadata分组后count必须与奖励完全相等，否则拒绝。可复用现实例bank；满背包可走真实待领取菜单，不可丢弃或再生成一份。返回player.timesPanned同步更新，奖励、统计、原矿点清除与新矿点快照须同事务；rewards/统计intent是结果视图，不可再次入库/加次数。

升级重刷：每次先真实`planOrePanTenMinuteUpdate(location)→{location,success,intents?}`，成功即break；失败再真实world random<.5才二次尝试，二次成功且非IslandNorth才break。它使用世界随机流，不混入奖励seed RNG，且不凭空生成矿点。

随机/query provider：`createRandom(...seed)`，`randomNextDouble(rng)→{value,rng}` / `randomNext(rng,min,max)→{value,rng}`；`getRandomCosmeticItem(rng)` / `tryGetRandomArtifactFromLocation(location,who,rng)` / `tryRollMysteryBox(.05,rng)`均返回 `{value,rng}`；`getFish(location,args)`实际世界鱼规则（waterDepth随机仍来自seed）；`getLocalPlayerForagingMastery`真实uint；`isLocationType`真实类型；`worldRandomNextDouble`真实world流；DaysPlayed、timesPanned/luckLevel/LuckLevel/dailyLuck/tile均游戏actor值，不使用私人健康数据。

## Wand 全成员与阶段

| 源行/成员 | 可执行 API / 行为 |
| --- | --- |
| 9–13 构造 | `createWand`Return Scepter、sprite2、instantUse true，真实registry基础字段 |
| 16–19 MigrateLegacyItemId | `migrateLegacyWandId`设source明确ReturnScepter/(T)前缀 |
| 22–25 GetOneNew | `getOneWandNew`真实新构造；getOne走base Tool provider |
| 27–63 DoFunction | `planWandUse`只非bathing、本地、非onBridge；12个354真实sprite broadcast参数/随机位置、wand附近全员声音、隐藏玩家、invincible/timer−2000/Halt/face2/停步/freeze2000/flash1；1000ms fade callback；17个横向tile sprite delay0..400与motion−.25；最后sprite索引。源无用的临时Inflate rectangle不伪装碰撞作用 |
| 66–70 actionWhenPurchased | `planWandPurchase`读取真实localplayer mail，Add ReturnScepter意图，随后base purchase结果明确provider，不擅自标已购买或增加永久能力 |
| 72–86 wandWarpForReal | `completeWandWarp`延迟后fresh localPlayer→真实home→frontDoor→真实Farm目标→实际lastUser；真实authorizeWarp才warp/恢复可见与控制/取消临时无敌，fade.99/screenGlowfalse |

返回player与所有世界intents需同一真实玩家/地点事务。`resolveLocation('Farm')`未知必须拒绝，不造新场景；`authorizeWarp`是项目额外权限守卫，不能硬写true当已验证。源home=null时完全不执行恢复，核心明确返回`sourceLeavesPendingVisibility:true`；若产品需要超时恢复，主端应显式增加差异，不能默称源已恢复。source lastUser由真实Tool生命周期维护，callback不凭who参数假定它。

不复制warp特效图像或真实声音，broadcast/fade/warp都明确需要世界/调度/多人renderer。`getHomeOfFarmer/getFrontDoorSpot/getLocalPlayer/getFarmer/getLocationIdentity`不可由固定空函数替代有效场景能力。

## Raft 全成员

| 源行/方法 | 可执行 API |
| --- | --- |
| 7–11 构造 | `createRaft`真实registry字段、base Raft、sprite1、instantUse |
| 14–17 GetOneNew | `getOneRaftNew`，getOne复用实际base Tool copy |
| 19–27 loadDisplayName/loadDescription | `raftDisplayName/raftDescription`只真实loadString键，不复制文案 |
| 29–47 DoFunction | `planRaftUse`base Tool先；尚未rafting且实际水格才设temporary rafting=true传真实碰撞器。碰撞时恢复false立即返回（保持源early return，不强制重设sprite）；成功方向速度±3与x−32/y−64/上方再−64，附近多人water音；末尾恢复currentIndex=menuIndex |

`isWaterTile`与`isCollidingPosition`必须返回真实boolean，未知不能当false/成功。实际who位置、standingPixel、facing、raft权限源由主端真实actor提供。返回新player与世界效果同事务，失败不修改原who或位置；工具没有自己创建水域或浮水物理引擎。后续实际rafting推进/上下岸规则属Farmer/world，不假称本工具已包含整套水上玩法。

## 一次必要综合证明

一次合成生命周期复用真实Item实例bank：Pan实际seed生成5份自有catalog矿物→唯一bank交付守恒，stats10→11、矿点清0而原输入不变，错误orePoint CAS拒绝；legacy−1归1。Wand29条sprite计划、停步，延迟fresh真实home授权warp，home=null源pending标记。Raft真实水格成功方向速度/位置，碰撞取消且原位置不变。初次证明脚本误把bank命令结果当bank本体，修正为其真实`.bank`接口后同链通过，未改产品代码降低标准。最终输出 `PASS Pan seeded rewards+real bank conservation/CAS + Wand staged authorized warp + Raft collision/actor atomic plans`。三模块语法检查通过；无新增矩阵/预览。

这些是完整源流程可执行计划；真实盘点/矿点生成、库存待领UI、声音与动画、warp与多人事件尚需主端接线，未宣称已正式上线。没有新钱包/镜像count库、没有真实健康评分写入。
