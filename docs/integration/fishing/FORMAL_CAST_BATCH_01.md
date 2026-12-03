# 正式公共池塘投竿与收线接入（2026-12-04）

本批复用另一电脑已经交付的钓鱼组件，直接挂到正式 `/game/`，没有另建试玩或第二套鱼篓。范围是公共池塘实际水点、蓄力投竿、世界演出及鱼种收线差异。养殖塘、展示缸和设施库存暂未接入，不能把这些组件存在等同于正式完成。

## 实际路径

- 点击池塘图的真实开阔水面，通过 `createFarmPondCastWater` 得到已选水点；沿用现有靠近南岸和场景上下文入口。固定南岸入口仍可直接点击抛竿。
- 已选水点时，由 `bindFishingCastHold` 接管当前投竿控件，长按并松手决定距离；短按距离不足时拒绝，不会吸附到另一个落点。角色所在岸边、落点、水距与沿线遮挡在输入时和实际持锁写入前分别检查。
- 初阶竿 95–320 世界像素、1000ms 满蓄力是 CoupleFit 自有适配配置，不声称为原作工具数值。沿线检测复用正式寻路几何，允许落点位于水中，但仍检查建筑、家具、树干、巨作物、资源块及关闭围栏。
- 成功提交现有 `cast` 后才调用 `createFishingCastSceneLayer.launch`：同一个 Phaser 世界里的鱼线、真实 cork 浮漂及落水涟漪。演出不产生鱼获或第二次写入，关闭、失焦或取消会清理。
- `createFishingAttempt` 把同一笔 `pending.fish` 传给已有 `reel-session`，采用 `fishFightProfile` 的六种自有拉力节奏。鱼种选择、天气、季节和最终数量仍归原鱼篓存储决定。
- 钓鱼弹层改为屏幕下方的限高面板，保留大部分场景视野；没有新增常驻 HUD 按钮。

## 时间及事务

蓄力、咬钩等待、提竿、收线和1500ms领取排队有效期统一使用同一个注入的单调时钟。新竿在成功写入时建立 `castAt` 与单调时刻的锚点，后续领取提交时间为 `castAt + 单调耗时`，不随系统墙钟跳变。之前会话遗留的待定竿只显示明确收回入口，不自动生成新的可领奖会话。

继续复用 `withFarmWriteLock` 和钓鱼存档原修订检查。真正写入前重新检查弹层、可见性、场景、角色距离、输入代次、鱼篓修订及当前农场/建筑几何；收线需绑定同一 pending 且状态机已经完成。公共投竿不新增设施账本，也没有跨农场键扣物品。真实健康记录不参与本批代码。

## 文件

正式宿主：`game/main.js`、`game/fishing-attempt.mjs`、`game/public-pond-cast-host.mjs`、`game/fishing-world-cast.css`。复用模块：`game/ported/fishing/{farm-pond-cast-water,cast-target,cast-charge,cast-hold-input,cast-scene-layer,fish-fight-profile,reel-session}.mjs`。模块源码来源/方法记录沿用同目录的 peer 接入文档及 `methods/`，本批未复制新的第三方美术。

## 必要验证

- Vite 构建通过（日志 `/tmp/couplefit-fishing-cast-build.log`）。
- 唯一 Chromium 390×844 合成现场流程通过：真实水点短按距离不足拒写；长按投竿写修订1，仅一次实际 launch 且场景有1个真实浮漂；该次 reedPerch 提竿与辅助收线后修订2、鱼篓数量1、pending 清空。健康合成哨兵未变、pageerror 为0。日志 `/tmp/couplefit-fishing-cast-live.log`、截图 `/tmp/couplefit-fishing-cast-live.png`。
- 临时脚本第一次试图覆盖冻结的演出对象方法，观测计数未生效；改成在场景属性上包一层实际调用后通过。未为此修改运行代码，未扩大鱼塘设施测试矩阵。

## 尚未完成

鱼塘建造、投放、繁殖、展示缸及各自回收保护仍待设施与同键事务接线。当前投竿是已有角色旁的浮漂/鱼线演出，尚未补专用握竿骨骼动作及完整竿身美术。池塘有效水域依赖当前已核对图与坐标，换池塘尺寸、纹理、旋转时应重新校准，不能默许旧掩码命中。
