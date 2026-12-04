# HUDMessage 正式提示接线

现主场景toast和初始提示通过source-notice-host.mjs消费源createHUDMessage/updateHUDMessage，保留项目DOM提示条、文字和样式。默认3500ms后按源每步0.02淡出，包含淡出段，不再由旧setTimeout硬清除。固定60Hz使用16/17ms分摊，避免高刷新率设备提前淡完；后台停帧按展示暂停处理，恢复最多补100ms。减少动态效果时保持不透明直到过期。

每帧先检查实际localStateUnavailable，存档阻塞信息保留。其他代码写入不同文字时，旧提示立即停止并恢复透明度，不能清除后来出现的错误。新toast取消上一回调，不会被旧到期任务清空。无存档、奖励、邮件或库存写入。

本批只接文本显示和生命周期；物品图标、计数、完整源绘制、成就和彩蛋未接。状态为partial-runtime-connected，不代表完整HUD完成。继续复用原生DOM和现有样式，无额外UI框架、按钮或原图集。

必要证明：纯60/120Hz对照、提示替换、外部错误保护和阻塞fallback；一次实际合成手机页面设置动作→提示→淡出→消失，农场和健康哨兵未改；生产构建通过，日志/tmp/couplefit-notice-build.log。没有扩展全套测试。
