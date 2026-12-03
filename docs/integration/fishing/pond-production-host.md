# 鱼塘每日产物的正式接线建议

纯规则已有候选、日序、单槽和领取合同。CoupleFit 原创鱼卵规则及图标已准备。正式物品目录、库存路径、地图入口和原子存档仍由整合端接线。本文列出的新增选项和宿主命令均为建议。

## 当前正式入口与写入边界

| 实际位置 | 当前行为及接入含义 |
| --- | --- |
| [休息按钮](../../../game/main.js#L1075) 与 [modalFarmWrite](../../../game/main.js#L1015) | 按钮提交 `{type:'advanceDay'}`。`modalFarmWrite` 在现有写锁内重读，检查页面、对话框代数和农场修订，再调用一次 `store.commit`。从这里传递可信设施上下文，生产规则在 store 计算，不把写入加在按钮成功后的回调。 |
| [farm-calendar-store 的 `advanceDay`](../../../game/farm-calendar-store.mjs#L260) 与 [最终写入](../../../game/farm-calendar-store.mjs#L327) | `advanceGameDate` 更新 `state.calendar`，同一快照推进探索、工坊、动物、作物，最后校验修订与旧键，向 `FARM_CALENDAR_SAVE_KEY` 写一次。鱼塘按更新后的权威日期计算，保留整个已有日切流程。 |
| [跨标签刷新及重新聚焦](../../../game/main.js#L489) | `refreshLocalState` 先重读全部监听快照，关闭过期面板，再用已存状态 `sync()`。`storage` 事件、重载和重新聚焦均是读路径。接入后应展示新日期和已存待领槽，不从监听器调用日生产、领取或旧档补发。 |
| [现有水产事务外壳](../../../game/ported/fishing/aquaculture-commands.mjs) | 已提供共享锁、设施归属、实际塘和鱼篓修订、写后回读；正式的组合存档尚未由宿主挂接。水产库存不同于一般游戏物品。日切已经持有锁时应复用纯规则及锁内快照，避免在锁回调内再调用会自行取同一把锁的 `execute`。 |

权威日期始终是成功保存的 `save.calendar`。推进中的事务使用其拟保存的下一日 `state.calendar`。墙钟、场景帧或 `DAY_CLOCK_KEY` 只用于现实时间或当日显示；探索自己的累计日也不作为鱼塘日序。一个 Web Lock 只能协调同源写者，不能令分开的 `localStorage` 写入成为原子操作。 [共享日期算法](../../../game/ported/world-date.mjs) [农场写锁](../../../game/farm-write-lock.mjs)

## 先补齐的宿主接口

1. 由农场端给 `createFarmCalendarStore().commit(command, options)` 增加受控的 `pondProductionContext` 选项。调用方是 `main.js` 内现有的 `modalFarmWrite`。选项从**已持锁**且确认当下场景/农场修订后构造，提供真实已建造且稳定的塘 ID、当前授权和同步可信的塘状态读取能力，另含已启用的候选配置及稳定随机函数。只从面板读取操作意图，不能把面板传来的成鱼数量、日期、库存或随机结果当权威。
2. `createFarmCalendarStore` 的版本和能力检查中增加宿主认可的产物字段，例如 `pondProductionById`。它只保存各塘 `{schemaVersion,pondId,revision,lastDay,pending}`，按稳定塘 ID 关联当前已建造设施。实际成鱼、幼鱼和鱼篓继续从批准的水产存档读。增加同一个写锁下的拆除检查，待领产物仍在时先让玩家领取或走已有明确处理流程，避免拆除后无归属的待领记录。移动或跨页刷新不能用新塘 ID 覆盖旧塘。
3. 在 `farm-calendar-store.mjs` 的 `case 'advanceDay'` 完成日期推进之后、最终 `validate(state)` 和唯一 `setItem` 之前调用纯产物规则。首版只允许产物入库到**同一农场快照内**现有的正式物品库存。为收取添加 `store.commit({type:'collectPondProduce',pondId}, {expectedRevision, expectedPondRevision, expectedProductionRevision, expectedInventoryRevision, pondProductionContext})` 的明确宿主命令。实现前先选定库存投影。若批准的产物只能入另一个存档键，暂停这一配置，待整合端提供一个真实的合并写入接口。

同一农场有多个养殖塘时，`advancePondProductionBatch({entries,previousCalendar,nextCalendar,catalog,rollForDay})` 直接返回当次需保存的 `[{pondId,state}]`。`entries` 来自设施权威清单，逐项传 `{pond,authorized,state,rules}`。传入原先已保存日期和本次将保存的下一日期。它拒绝重复或跨塘状态，明确无权限的设施不抽签，同一日期重试没有新增提案。新塘传 `{initialize:true,state:null}` 只建立空待领基线，下一次正常日切才可生产。宿主把返回状态和新农场日历一次保存。跨年、同日重试及显式初始化已有一条定向检查。 [批处理实现](../../../game/ported/fishing/pond-production-batch.mjs)

现有 `farm-calendar-store` 的验证器有快照字段范围检查。产物按新规则确定字段和能力范围。批准启用之日若需建立无追补起点，由一次明确的写事务用 `rules:[]`、当天日期和 `createPondProduction({pondId})` 调 `advancePondProduction`，写入无产物的新日标记。从随后正常的日推进开始生产。现有待领记录无法验证时暂停对应设施操作，保留原内容。 [当前快照字段验证](../../../game/farm-calendar-store.mjs#L53)

## 同一日序与稳定随机

- `ordinal = totalDays(calendar)`。`calendar` 取事务将保存或已确认保存的完整 `{year,season,day}`。`advancePondProduction` 也用共享计算核对日期，并把同一序号传给宿主 `rollForDay(pondId, ordinal)`。取实际塘对象调用 `fishPondView(pond, {calendar})`，规则只读 `species`、`adults`、`id` 与 `revision`，候选参数来自宿主。
- 宿主为提案实现固定的随机键 `(同一永久农场种子或农场编号, 产物算法版本, pondId, ordinal)`，返回 `[0,1)`。同一键用于同一天、同一个塘、同一票失败写入的重算及另一端恢复。建议同一权威配置版本下验证回放结果。账号激活时钟、现实时间与每次重打开重新调用无状态 `Math.random()` 都不能充当此种子。
- 如果权威日期已由另一端推进且收到已保存的组合快照，只刷新。当确实需要为旧的权威日期修复遗漏时，应是整合端明确批准的锁内修复命令，以刚重读的 `state.calendar` 为准，只计算该日一次并一次保存日标记和状态。不能按间隔循环追算离线日。对于从未启用产物的旧设施优先用无产物基线，避免打开面板就不经确认发放。

示意。`existingProduction`、`readOwnedPond`、配置和 `stableDailyUniform` 由该次事务宿主提供。

```js
const calendar = state.calendar;
const ordinal = totalDays(calendar);
const currentPond = readOwnedPond(pondId);
const pond = fishPondView(currentPond, {calendar, capacity: verifiedHabitat.capacity});
const profile = selectPondSpeciesProfile({species: pond.species, tags: hostTags, profiles});
const enabledRules = pondProductionRulesFor(registeredPondProducts).filter(rule =>
  rule.species === pond.species && profile?.productionItemIds.includes(rule.itemId));
const nextProduction = advancePondProduction({
  state: existingProduction,
  pond, catalog: registeredPondProducts, rules: enabledRules,
  rollForDay: (id, day) => {
    if (id !== pond.id || day !== ordinal) throw new Error('Pond date changed');
    return stableDailyUniform(farmSeed, 'pond-production-v1', id, day);
  }
}, {calendar, expectedRevision: existingProduction.revision, expectedPondRevision: pond.revision});
// 把 nextProduction 和权威日期装入同一个正式快照，统一校验后写一次
```

## 库存与领取

- 正式背包是投影。作物与种子来自 `save.inventory`，采集品来自 `save.exploration.inventory` 并用 `EXPLORATION_ITEMS` 校验，工坊产物在 `save.workshop.products` 中由自身固定目录和校验器管理。`createInventoryView` 当前接收前两项和其他专用投影。建筑材料与 `createFishingStore().load().inventory` 来自其他快照，真实鱼篓按 `FISH` 的六个鱼种键校验。核对这些正式入口后，暂未找到 `pond_roe` 可用的库存字段或提交命令。整合端须指定可在农场快照内原子更新的物品路径，并让背包显示其已保存数量。 [背包调用](../../../game/main.js#L1150) [采集品投影](../../../game/inventory-view.mjs#L183) [农场库存校验](../../../game/farm-calendar-store.mjs#L53) [工坊商品和库存](../../../game/life-workshop.mjs#L28) [鱼篓校验](../../../game/fishing-store.mjs#L31)
- `pond_roe` 已定义为候选物品 ID。目前只出现在候选数据和合成测试。`pondProductionRulesFor(catalog)` 在宿主目录有自有 `pond_roe` 键且条目的 `name` 非空时才返回配置，否则返回空列表。库存路径、目录和 `canAdd` 一起确认后再启用。设施仍可独立展示真实鱼种、成鱼数量和成熟幼鱼。已有保存的待领产物在目录变更时保持原值，直至恢复有效入库入口。 [产物配置](../../../game/ported/fishing/pond-production-data.mjs)
- 显式领取在现有写锁中重新确认设施权限、距离、对话框生命周期，以及农场、塘、产物与目的库存修订。用现有目录和实际背包计数调用 `applyPondProductionCommand`，`canAdd` 提供此库存真实容量条件。同一快照中的库存可用该快照版本作为库存修订来核对。一次保存同时清空待领槽并加到同一个目的库存，提交成功并回读后才刷新数量。取消、冲突、未知商品和库存满不修改存档，也不清空待领槽。当天已经存在或领取了上一批产物不会再生成另一批。
- 同种幼鱼仍由 `fishPondView` 依照日历推导成长，通过 `applyFishPondCommand(...,{type:'collect'},...)` 进入实际鱼篓。产物只按成鱼数量，使用独立 `pending` 与 `collectPondProduce`。产物槽不占鱼位，鱼位满不代替产物入库判定，两次领取与权限分别核对。 [幼鱼规则](../../../game/ported/fishing/pond-rules.mjs) [产物规则](../../../game/ported/fishing/pond-production.mjs)

## 原创鱼卵配置与美术

| 鱼种 | 当日成鱼下限 | 达门槛后概率 | 一份产量 |
| --- | ---: | ---: | ---: |
| 银光小鱼 `silverMinnow` | 2 | 44% | 1–2 |
| 金斑鲤 `goldenCarp` | 3 | 31% | 2–3 |

均产出 `pond_roe`。规则在同鱼种选达到的最高门槛，命中后由同一次稳定随机值确定数量。已有产物时保留待领槽。其它鱼种当前没有产物配置。 [候选数据](../../../game/ported/fishing/pond-production-data.mjs) [分配规则](../../../game/ported/fishing/pond-production.mjs)

鱼卵图标用内置 ImageGen，以 CoupleFit 自有的金斑鲤和花溪鲮鱼图参考暖色水彩笔触。提示指定单个宽扇贝壳托浅琥珀小鱼卵、透明背景、无角色和文字。原图为 1254 × 1254，SHA-256 `c2e86ea11986ad7ff8955838661f61d55ca8f005ee0a90482d19ac5434caa42a`。用 libwebp 1.6.0 的 `cwebp -lossless -z 9 -crop 17 252 1220 740 -resize 144 0` 输出 144 × 88 的透明无损 WebP，17,128 字节，SHA-256 `d635afd8fff735972ca2d1d580526db34ba5eafe664db5877a3e366b32a35753`。浏览器以 28 CSS 像素在奶油、浅绿、深绿底色查看，贝壳及鱼卵仍可辨，四角 alpha 为 0。该验收针对素材，小图尚未在正式背包中接入。 [鱼卵图标](../../../assets/2d/fishing/pond-roe.webp)

正式鱼塘图层可在 `entry.production` 接同一塘已保存产物的 `pondProductionView`。只有真正可领取的鱼卵才在池边显示小图标。场景恢复、移动、领取或离开时按已保存结果同步，保留水中的幼鱼显示。图层不接收点击或写入，玩家仍从正式鱼塘上下文进入领取面板。 [场景挂点](aquaculture-scene-mount.md)

## 正式验收与当前证据

- 走地图和真实日期按钮，在同一次日期保存中看到一个候选当天产物。重载和第二标签刷新均不开新抽取。将权威日期跨数日，验证不补往日产物。
- 用真实已登记商品及背包容量，验证原库存满时产物仍在。清理空间后只领取一次，随后重载核对库存增加量和空槽。分别验证领取前取消、过期修订、锁后失去权限与写入失败。
- 在同一塘同时保存一个成熟幼鱼和一份待领产物，按两个独立操作领取，验证鱼篓与目的物品库存各自守恒。没有可用产物配置时仍展示该设施的真实状态。
- 本轮复核产物定向 Node 测试 4 项通过。[纯规则合成用例](../../../tests/ported-fishing-pond-production.test.cjs) 覆盖成鱼条件、跨年不追发、单槽和容量。[配置用例](../../../tests/ported-fishing-pond-production-data.test.cjs) 用合成目录验证开关、准确概率边界和产量。正式日切、真实入库及场景领取待接线后验收。
