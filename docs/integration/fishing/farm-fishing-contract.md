# 正式钓鱼接线

`createFarmFishingAdapter` 位于 `game/ported/fishing/farm-fishing-adapter.mjs`。它让新收线玩法复用现有鱼篓和原子写入。正式农场还需把当前钓鱼界面和生命周期交给适配器，原入口仍运行原有流程。

## 接法

- 每次靠近池塘并打开钓鱼入口时创建一个适配器。传入原有 `createFishingStore` 实例、同步返回布尔值的 `isCurrent()` 和 `getConditions()`。前者要确认当前仍是这次对话框与场景、页面可见并有焦点、玩家仍在池边。后者在写锁内读取当前天气和季节。
- 读取 `state()` 的 `phase`、`tension` 和 `progress` 来渲染。用 `dispatch({type})` 投递抛竿、提竿、按住、松手以及前台 `tick`。`status` 为 `settling` 时显示正在保存，只有 `status` 为 `committed` 后才展示 `committedFish` 和新鱼篓数量。
- 关闭对话框、离开池边、被取代、失焦或切到后台时立即调用 `close()`，先撤销这次会话的有效性，再尝试在写锁内取消自己的待处理竿。冲突或写入错误后重新读状态，留给用户显式处理遗留竿。
- 现有存档中的旧竿或另一个标签页的竿属于原创建者。适配器返回 `existing-pending`，正式端可通过既有确认流程在写锁内取消它。取消前要重新校验鱼种、抛竿时间、咬钩时间和修订。打开面板本身不取消任何竿。

## 写入规则

抛竿用现有存档命令一次决定鱼种和 `readyAt`。新状态机通过 `biteDelayMs` 使用同一次抛竿的延时，使用单调时钟推进；系统时钟跳变不会重抽鱼或提前收线。等待、提竿和收线均不持有写锁。

收线判定成功后，适配器在既有 `withFarmWriteLock` 中重读存档，核对抛竿生成的修订及 `pending` 鱼种、抛竿、咬钩时间，并核对当前会话仍有资格。收线结果排队超过 1.5 秒只取消当次竿。单次有效尝试只提交一次 `reel`，失败后保留清理入口。读写锁按项目原有策略，可协调同浏览器同源的已更新标签页。仍打开旧代码的标签页能调用旧收线入口，跨版本过渡需要整合端协调存档协议。 [Web Locks 规范](https://w3c.github.io/web-locks/)

## 验证

`node --test tests/ported-fishing-adapter.test.cjs tests/ported-fishing-session.test.cjs tests/ported-fishing-tank.test.cjs tests/fishing-store.test.cjs` 共 24 项通过，其中六项适配器检查覆盖原存档鱼种与时间、系统时钟跳变、异步生命周期误用、晚锁取消、旧竿或并发冲突及写入失败清理。验证使用真实钓鱼存档模块和合成存储。正式场景仍待选择新入口和跨版本策略。
