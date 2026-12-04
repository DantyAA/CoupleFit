# 时钟HUD正式消费

`DayTimeMoneyBox.projectDayTimeClock` 已通过 `day-time-hud-host.mjs` 被主场景 `renderClock` 消费。读取现calendar和dayClock，不另建时钟/金额/健康积分，不更改原暂停、午夜、结束、跨日或检查点保存。使用现WorldDate.gameWeekday和自有中文星期文字。当前右上角显示“春 · 1日 周一 06:00”，不增加按钮。

项目按单分钟推进；源按十分钟显示，中文minute5原输出:5。本项目明确保留两位分钟:05，小时仍消费源跨午夜投影。formatDayClock校验实际分钟范围/ended一致性。只接日期/时间，完整MoneyDial、任务跳动、金币、邀请/多人及原图集尚未接，标partial-runtime-connected。HUDMessage本批只有适配器，不冒充现提示框已切源消息系统。

验证范围：一次纯实际分钟映射覆盖06:00/06:05/00:05/日终02:00；一次合成移动浏览器实际HUD→日历/天气入口，无页面异常、农场快照与健康哨兵无改写；实际截图见screenshots/source-clock-hud.png，文字无挤占。最终模块修改时间早于成功生产构建完成时间，build日志/tmp/couplefit-clock-build.log（4.37秒）。没有运行额外整套回归。
