# 本机鱼塘规则交接

`game/ported/fishing/pond-rules.mjs` 复用 CoupleFit 现有 `FISH` 鱼种与 `SEASONS`、`DAYS_PER_SEASON` 日历常量。运行 Vite 后打开 `/game/ported/fishing/pond-preview.html`，可在合成的鱼篓和游戏日历中实际投放、取回与领取。正式设施、建造、鱼篓与持久化由整合端接线。

## 成长和容量

- 一座鱼塘有 4 个位置，同一时刻养一种鱼。投放或取回一次移动 1 条成鱼，在塘内与真实鱼篓间双向转移。
- 塘内至少有 2 条成鱼且至少空 1 格时，从当日开始一轮成长。从之后的已保存游戏日累积成长点，春、夏、秋、冬每天分别为 2、3、2、1 点，满 6 点后有 1 条同种幼鱼待领。日期查看和关闭面板都是纯读取。
- 成鱼与已成熟未领取的一条幼鱼共享容量。成长期间若玩家用成鱼填满池塘，或取回成鱼降到 2 条以下，本轮尚未成熟的进度结束。恢复生长条件时从操作日开启一轮。
- 幼鱼成熟后保留一个位置，取回最后一条成鱼后仍可领取幼鱼。待领幼鱼存在期间，该塘继续归属这个鱼种。
- 准备好的幼鱼通过主动领取加入真实鱼篓，归入已有同种鱼数量。余下成鱼符合成长条件时，领取当日开始新一轮。等待多日仍只准备一条幼鱼。

## 规则接口

| 调用 | 结果 |
| --- | --- |
| `createFishPond({id})` | 建立与稳定设施 ID 绑定的空塘规则快照 |
| `fishPondView(pond, {calendar})` | 读取 `species`、`adults`、`capacity`、`usedSlots`、`availableSlots`、`growthPoints`、`growthRequired`、`readyFish`、`id` 与 `revision` |
| `applyFishPondCommand({pond, inventory}, command, {calendar, expectedRevision})` | 成功时返回新的 `{pond, inventory}`，失败时抛出带 `code` 的 `FishPondError` |

`calendar` 使用农场的 `{year, season, day}`。`inventory` 是现有钓鱼存档鱼篓的完整鱼种计数。命令为 `{type:'stock', fish}`、`{type:'withdraw'}`、`{type:'collect'}`，取回与领取的鱼种由实际塘状态决定。取消界面动作时，宿主丢弃待处理命令即可。

`createFishPondPanel({onAction})` 返回 `element`、`render({pond, inventory})` 和 `close()`。`onAction({pondId, expectedRevision, command})` 由宿主执行事务并返回最新面板快照。正式宿主还要捕获当时的鱼篓修订号，结合命令的塘修订号一起校验。

## 整合端事务

在现有农场写锁内重新读取设施、鱼篓和游戏日历。重检设施存在、当前玩家的所有权或使用权限，以及提交意图对应的鱼塘和鱼篓修订号。成功时将新鱼塘与新鱼篓写入同一原子事务。当前浏览器存档需要同一快照、一次写入，避免鱼塘与鱼篓各写一个键造成半完成的转移。失败或过期后按最新快照重新操作。

拆除前在同一写锁内检查真实鱼塘投影，成鱼数与待领幼鱼均清空后可拆除。展示缸和其他产物将在独立批次接入。

## 复用范围

已核对 [Riak](https://juw12.github.io/p/riak/) 与 [Fishtank Ecology](https://github.com/josephbartlett/sim-emergent-fish)（MIT）。两者分别以自己的水族箱存档和连续生态模拟为主，缺少按 CoupleFit 游戏日历计算并和既有鱼篓共同提交的事务接口。本批复用项目现有日历和鱼种，按独立规则实现上述循环。

## 验证

`node --test tests/ported-crop-harvest.test.cjs tests/ported-fishing-pond.test.cjs tests/fishing-store.test.cjs` 共 22 项通过，覆盖最新收成规则、鱼塘和原鱼篓。Android Chromium 和 iPhone WebKit 均以点按完成投入两条同种鱼、三天成长、一次领取、取回，并核对两套浏览器存储保持原样。使用项目已有池塘与鱼获插图。 [Android 试玩实际截图](pond-preview-mobile.webp)
