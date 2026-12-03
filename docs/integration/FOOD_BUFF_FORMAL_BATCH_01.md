# 整日料理效果正式接线批 01

基于 `9faae97e98cc5657d7a9eeee8c13da7acbb4954c`。新增 `food-buff-host.mjs`，实际复用 BuffData/BuffEffects、Buff.ENDLESS、BuffManager.Apply/GetValues/Clear。现成农场、厨房、物品和Phaser运动已足够承载，不再引入另一套状态/动画引擎或背包。代码来源为本地反编译参考，不称为开源授权，没有复制原版食物目录、贴图或故事。

## 实际流程

玩家先用收获做料理（原厨房普通cook或多工序收盘后的同一dishes库存），背包“料理”中主动享用一份。真实扣除1份，获得本游戏日屋外行走轻快8%的效果；可继续做饭、种植、探索。睡觉换日时结束。同日再次享用同一food ID先移除再应用，不叠加，按钮文案提前说明替换。没有健康积分或经营币奖励，没有现实营养或减脂效果承诺。

主场景在唯一物理速度出口乘1.08，草地缓速仍保留，不影响室内；行走动画在原跟踪速度封顶处补相应速率。HUD只在既有日历牌上显示被动“今日轻快8%”，无额外常驻按钮；料理图标继续复用项目现有汤/果酱图。尚没有实际吃东西专属人物动画，不将按钮操作冒充该动画。

## 存储和源边界

- 同一farm快照可选 `foodBuffs` schema1，revision及food={recipe,dayOrdinal}或null。只接受两个项目配方与当前游戏日期，无自定义倍率入口。正式客户端需 `supportsFoodBuffs:true`；旧客户端拒读，不能删除字段降级。
- consumeDish严格command+expectedRevision，料理数量和效果同farm锁/CAS/一个setItem保存。advanceDay最后用源Clear清理效果，与日期同事务，保存失败不扣菜、不丢当天效果。
- 使用源ENDLESS=-2整日模式，而不是每帧写farm revision；频繁计时写入会使正在播放农事动作时捕获的revision过期，因此毫秒计时宿主保留待接，没有为了这一种食物破坏原有操作协议。源update/暂停/过期模型仍已纯适配，不代表正式限时效果已完成。
- local-farm-avatar只是本机游戏角色，不是已认证夫妻账号。现无装备系统，getEquippedItems真实为空。现无stamina玩法，显式零投影只产生未消费clamp意图，不制造体力表；仅Speed实际接线。未执行触发动作/原特殊debuff/Glow/多人同步。

## 必要证据

一次纯桥接：源ENDLESS、同food ID替换、Speed始终1→项目1.08、同日保留、换日Clear，PASS。

一条实际farm定向检查 `tests/food-buffs-farm.test.cjs`：真实cook消耗食材→consume扣料理1→保存失败raw不变→汤/果酱替换不叠→缺菜拒绝→重读保留→旧客户端拒读→过日写失败保留→成功过日清除且料理/经营币守恒→合成健康sentinel不变，PASS。未运行整套长回归。

一次隔离手机430×932真实浏览器操作：背包享用→料理数量0→HUD显示→关闭后实际Phaser行走→刷新保留效果。测量实际body.velocity（除实际草地系数）从175到189，严格对应8%；无pageerror、经营币未变、合成健康sentinel未变。实际截图 `screenshots/food-effect-active.png` 已人工查看。不是概念图或仅纯函数的速度声明。

一次只读审查未发现物品重复扣除、叠加或日期/倍率错误。所有数据为合成，无私人健康数据。

本批新增Buff/BuffManager/BuffsDisplay/BuffAttributeDisplay共4源处理记录，累计202/1078；前两者部分正式接入，后两者仅纯VM/描述适配。此前BuffData/Effects接入本批食物但不重复新增计数。不能称完整增益/装备/战斗或全部文件转译完成。

最终生产构建通过（4.20秒），`git diff --check`通过。没有新增依赖、生产数据库迁移或真实数据测试。
