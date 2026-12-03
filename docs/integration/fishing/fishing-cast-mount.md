# 正式钓鱼的蓄力与落点接线

正式入口核对基线 `62530f73a14b63ab577faadeee74921a9d7d13c5`。蓄力、落点与世界图层已准备，正式场景仍用固定南岸入口。A 与 E 给出接法，B、C、D 是可独立评审的正式入口修补。

## A. 接入蓄力和地图落点

### 规则接口与正式边界

- `createFishingCastCharge({minDistance,maxDistance,fullChargeMs})` 使用宿主指定的世界像素范围及毫秒配置，无默认鱼竿数值。`state()` 返回 `idle` 或含 `startedAt` 的 `charging`。同一单调时钟的 `dispatch({type,now})` 接受 `start`、`release`、`cancel`。有效松手只返回一次 `{charge,maxDistance}`，立即释放取值资格。重复开始不会重计，重复松手或取消后的松手返回 `null`。 [蓄力接口](../../../game/ported/fishing/cast-charge.mjs)
- `bindFishingCastHold(button,{rod,getTarget,onRelease,isCurrent})` 可绑定正式 `.fishing-view__action`。`isCurrent` 只在此面板仍有效、当前阶段允许开始抛竿且启用了水点选择时返回 `true`。松手读取此时选定的世界点，给一次 `{charge,maxDistance,target}`，由宿主继续验证。蓄力启用时关闭原点击放竿分支，保留提竿与补领其他阶段。按钮应用 `touch-action:none`，关闭时调用 `destroy()`。已在实际 Chromium 的隔离 DOM 验证手机短长按、键盘重复、失焦和监听销毁。 [输入适配器](../../../game/ported/fishing/cast-hold-input.mjs) · [正式按钮](../../../game/fishing-view.mjs#L85)
- `resolveFishingCastTarget({origin,target,maxDistance,isBank,isFishableWater,isCastPathClear})` 在原始世界像素中判断，同一实际落点不吸附格心。合法时返回 `{ok:true,target,distance}`。拒绝时 `reason` 区分 `invalid-input`、`not-on-bank`、`out-of-range`、`not-fishable-water`、`blocked`。三个查询同步且须明确返回 `true`。 [落点接口](../../../game/ported/fishing/cast-target.mjs)
- 正式场景还需提供真实鱼竿距离标定、按持输入的归属、权威水面、投线遮挡与场景表现。持有指定指针或按键后只允许对应的松手取值。失焦、隐藏、指针取消、切换工具或关闭面板时，立即发 `cancel` 并作废尚在写锁排队的抛竿意图。场景内的等待咬钩、辅助收线和鱼篓事务继续沿用正式入口。

### 现有几何和缺少的查询

- 地图目前在 `(1480,630)` 设池畔目标，玩家离岸点不超过 105 世界像素即可打开正式对话框。`mapTap` 在确认非镜头手势后用指针 `worldX/worldY` 判地图目标，再通过 `showTargetActions` 打开岸边动作。导航应继续以岸点为目标，水中点只用于投线和落点。 [game/main.js](../../../game/main.js#L210) [岸边菜单](../../../game/main.js#L234) [指针与池塘美术](../../../game/main.js#L364) [正式弹窗](../../../game/main.js#L1187)
- `createFarmPondCastWater(world.pondSprite)` 读取现有公共池塘两季图的共通开阔水面，将源矩形 `[252,445) × [174,268)` 映射到世界坐标，可以直接供 `isFishableWater(point)` 使用。地区、贴图或摆放不匹配时返回空，固定南岸入口仍可使用。玩家建造的养殖塘另有独立设施水域。 [公共池塘查询](../../../game/ported/fishing/farm-pond-cast-water.mjs)
- `isCastPathClear(origin,target)` 需要只检查会阻挡投线的地图实体，且允许终点处于水面。现有步行导航的 `segmentClear` 先要求两端都可步行，会拒绝水中终点。宿主可复用现有 `createNavigator` 的线段查询和几何来源，按当前地图障碍快照构建半径为 0 的投线查询，传入宿主认定会挡线的房屋、树木或已放置实体，不传入池水的步行障碍。障碍位置变化时与场景障碍刷新一起更新。 [线段检查](../../../game/pathfinding.mjs#L31) [农场障碍刷新](../../../game/main.js#L432)
- `isBank(origin)` 可复用现有 105 世界像素的岸边入口判定，再用同一人物站位坐标确认满足岸边立足条件。蓄力释放得到的 `maxDistance` 供本次校验使用，单位与世界坐标一致。

### 同一次抛竿的两次完整校验

1. 仅在地图确认选择动作时取实际世界位置。继续沿用镜头手势拦截，确认点击后用当时相机的世界点或该次指针的 `worldX/worldY` 建立临时 `target`，保持原始世界像素。若用户选择有合法水面定义的水中点，携带它走原来的南岸导航和上下文入口。若角色还在路上，只提示候选目标，等到岸后再按真实位置检查。
2. **第一次**在近岸有效松手时保存本次 `target` 和蓄力结果的 `maxDistance`。使用当前位置和当前查询验证。拒绝时显示对应原因，保留在池畔面板。合法时继续当前 `command('cast')` 路径。
3. **第二次**在 `withFarmWriteLock` 回调内，保留对话框、焦点、接近池岸、修订和当前操作仍有效的检查。用当前人物坐标与查询，对同一个 `target` 和同一已释放的 `maxDistance` 重验。等待中走离、换竿、遮挡改变或目标失效时，本次不写入鱼篓。两次通过后只调用一次既有 `fishing.commit({type:'cast'}, ...)`，仍由其产生唯一 `{fish,castAt,readyAt}`。落点可供本次场景演出，现有鱼篓存档不加字段。 [正式写入](../../../game/main.js#L1207) [鱼篓事务](../../../game/fishing-store.mjs#L69)

示意。函数名为宿主接线占位，运行位置由上面的两次校验决定。

```js
const hold = createFishingCastCharge(registeredRodRange);
const now = () => performance.now();
// 这些回调由当前面板和当前指针或按键的生命周期持有。
const start = () => hold.dispatch({type:'start', now:now()});
const cancel = () => hold.dispatch({type:'cancel', now:now()});
function release(selectedWorldPoint) {
  const charged = hold.dispatch({type:'release', now:now()});
  if (!charged) return null;
  return Object.freeze({
    target:Object.freeze({...selectedWorldPoint}),
    maxDistance:charged.maxDistance
  });
}

const resolveCurrentCast = cast => resolveFishingCastTarget({
  origin: currentAnglerWorldPoint(),
  target: cast.target,
  maxDistance: cast.maxDistance,
  isBank: isAllowedPondBank,
  isFishableWater: isCurrentPondWater,
  isCastPathClear: isCurrentFishingLineClear
});

// cast 是上述 release 对当前目标返回的唯一结果。没有结果时不调用放竿。
const preview = resolveCurrentCast(cast);
if (!preview.ok) return explainCastRefusal(preview.reason);
// 在原有写锁回调、当前会话和存档检查之后
const checked = resolveCurrentCast(cast);
if (!checked.ok) return explainCastRefusal(checked.reason);
// 使用当前正式的单次 cast 事务
```

没有装配水面或投线查询的地图继续开放原来的固定南岸操作。如果正式面板从未收到明确水面目标，同样走原入口。已经选中的水面目标后来失效时应拒绝那次目标抛竿，用户仍可明确选择固定南岸操作。保留现有触控、键盘、辅助收线、收竿及鱼篓操作。

建议正式验收短按和长按对同一水面点造成的竿距差异，验证按键重复、指针取消和切后台不会写入鱼篓。另用实际地图指针分别点当前可钓水面、临界竿距、岸地和遮挡处，检查自由镜头移动、触控和冬季图像。等待写锁中改变场景或遮挡，确认鱼篓原始内容不变。无查询场景继续验收原池岸入口和真实收线入账。蓄力与落点的合成用例分别针对规则层，本次文档核对未运行这些用例。 [蓄力测试](../../../tests/ported-fishing-cast-charge.test.cjs) [落点测试](../../../tests/ported-fishing-cast-target.test.cjs) [正式钓鱼浏览器用例](../../../tests/fishing.spec.cjs)

## B. 遗留待定竿只可显式收回

当前打开面板会 `attach(initial)`，而绑定按 `Math.max(0, readyAt - wallNow)` 起算。已过期的待定竿也会在新的会话里拿到完整提竿窗，另一标签页可挂载同一待定竿。现有修订与写锁仍可阻止两笔入账。 [打开面板](../../../game/main.js#L1228) [绑定与等待长度](../../../game/fishing-attempt.mjs#L4)

小补丁是在同一个打开中的面板，只用该面板刚完成的正式 `cast` 返回值创建可领取会话。打开时已存在的待定竿显示收回按钮，不挂载收线、不开新咬钩窗，也不自动取消。明确收回时，在写锁内重读并比较打开时展示的修订、鱼种、抛竿和咬钩时间。修订或身份改变则保留当前存档，让玩家重读。已完成收线且暂存失败的当前会话仍由原 `claim-error` 内联按钮手动重试。

验收可在旧待定竿的咬钩时间之后重开，确认没有提竿入口、没有鱼获或隐式写入。另一个标签替换待定竿后，原面板不能取消新竿。同一窗口发生真实的短暂存储写失败后仍能手动重试。

## C. 用抛竿对应的单调时钟结算

正式入口目前用 `performance.now()` 推进会话，创建会话和提交鱼篓各自读取 `Date.now()`。墙钟回拨可能让已经真实收线成功的请求被存档判为早于 `readyAt`。 [正式时钟调用](../../../game/main.js#L1192) [保存时间检查](../../../game/fishing-store.mjs#L94)

小补丁是在抛竿写锁回调附近成对采样 `wallAt` 与 `monoAt`。`cast` 使用 `wallAt` 写持久时间，把 `monoAt` 连同成功返回的快照留在同一会话。绑定以 `pending.castAt` 作为 `wallNow` 基准，以 `monoAt` 作为会话 `now`，因此咬钩延时仍是同一笔存档产生的 `readyAt - castAt`。锁内结算和失败后的人工重试都把当前单调时间映回 `pending.castAt + Math.floor(monoNow - monoAt)`。只在同一会话、同一时钟和同一待定记录下这样计算，用原存档规则验证整数及就绪时间。

用可控墙钟、单调时钟分别模拟抛竿后的回拨和前跳。回拨不阻止正常钓获，前跳不提前打开提竿机会，也不导致重新随机鱼种。

## D. 限制每次排队领奖的等待时间

正式锁回调已经核对窗口、焦点、岸距、修订和 `canClaim(current)`。只要这些仍匹配，当前代码没有限制一笔已经成功的内部结果在锁队列中等待多久。 [正式领取回调](../../../game/main.js#L1213) [领取资格](../../../game/fishing-attempt.mjs#L14)

小补丁是每次自动领取或显式手动重试入队时记录一次单调 `requestedAt`，取得锁时对同一次请求计算等待长度。例如沿用独立适配器已用的 1500 毫秒阈值。超出时不给鱼、使这次会话失去领取资格，保留明确的收竿操作。有资格并在期限内拿锁、但真实存储写入失败时，仍可显示原有 `claim-error` 和手动重试。手动重试需要同一窗口、同一捕获证明和完全匹配的待定记录，每次有独立的锁等待期限。失败不自动重新排队，成功存档后才标记已领取。 [人工重试按钮](../../../game/fishing-view.mjs#L89) [独立适配器的不同策略](farm-fishing-contract.md)

用真实锁测试先让一笔正确收线完成，再由另一标签持锁超过阈值。释放后验证鱼篓无新增且不能再领取这笔过期鱼。另设未过期的短暂写入失败，放开存储后通过人工按钮成功一次。锁继续只协调同源守约端，旧版已打开的窗口仍需另行处理协议差异。

## E. 在真实农场绘制投线及入水

将 `preloadFishingCastSceneAssets(this)` 放进 `FarmScene.preload()`，在 `create()` 建立 `this.fishingCastLayer = createFishingCastSceneLayer(this)`。图层用现有 Phaser 3.90 的 `Scene` 帧事件和 `Image`、`Graphics` 对象，以及项目已有 111 × 144 浮标。监听自己的场景帧，弹窗时无需改动现有 `FarmScene.update()`。 [图层实现](../../../game/ported/fishing/cast-scene-layer.mjs) · [主场景预载](../../../game/main.js#L362)

首批采取[固定南岸演出补丁](cast-animation-live.patch.md)，在现有 `command('cast')` 成功写入并建立候钩会话后，从角色上身位置向实际开阔水点调用 `launch({origin,target,depth})`。候钩继续按已经保存的时间推进。接上蓄力后，把 A 中两次验证过的同一落点交给这次演出。用可选 `onLand` 触发水面反馈时，只读取该世界点。关闭弹窗、换意图或交互中断时调用 `cancel()`。 [原放竿命令](../../../game/main.js#L1212) · [关闭与中断](../../../game/main.js#L1232)

真实 Phaser Canvas 在 Chromium 和 WebKit 分别验收了约 420 毫秒的弧线、两端可见的浮标、入水涟漪、准确落点及一次回调。取消、场景停止后无额外回调残留。探针只驱动同一图层，正式农场仍待挂接并端到端验收。 [定向规则用例](../../../tests/ported-fishing-cast-scene.test.cjs)
