# Hoe / WateringCan 正式触屏按住接线

源逐成员与 SHA 沿 BATCH_01，不额外将本批 UI 包装计为新源文件完成。

本批实际修改 main.js 与 source-soil-input.mjs：已将**可见的地图浮动 context 开垦/浇水按钮**绑定既有源工具核心。基础工具按下立即挥；已拥有升级工具按住，原600ms轮询每次增长一级，松手使用。source power范围只由真实farm.tools决定，不开放收费升级，不伪造健康体力扣费。

- 使用现有 male-hoe/male-water 首帧做持工具姿态，再用现动画挥动；没有声称原16/32帧原人物动作已复刻。地图canvas继续拖镜头/点行走，不注册长按工具冲突。
- 显示实际source tilesAffected经真实map/legacy及占地过滤的范围格；按钮文字提示轻触或按住，aria-label与data-source-power随power更新。
- 松手的sourceSoilTool命令只在现动画结束后进入同farm锁，复核保存修订、上下文generation、目标、站位、是否隐藏/室内/模态、世界占地，水量与农田由已有正式store一次写。旧9格batch不得用于till/water。
- 按住/释放动画中关闭context、外点、切目标/工具、移动、blur、隐藏或进入室内都使同一generation失效；pending释放也会通知onCancel并停止该动画。正常click被捕获避免pointer和click双写；远距离按钮仍沿现走近流程走基础单格。
- 空水壶沿现正式缺水提示，不误报浇水成功；补水沿既有池边事务入口。

配合另agent鱼塘批，仅按root指定顺手接main清塘接口：panelSnapshot.clearing、onManage接受clearPond并保留原lock/revision/capability。

验证：一次定向输入链证明基础0只提交一次→真实拥有等级1按住600ms得到power1→已释放但动画未完成时取消不提交；npm run build通过397模块。未重复跑浏览器矩阵，真实手机拖镜头/浮动按钮手感仍需用户一起验收。无健康数据修改。

主端补充：初始工具字段可缺省，已按基础0只读投影，避免首个上下文读取崩溃。实际Chromium鼠标在可见地图点选合法地面→可见浮动开垦按钮→实际走近/挥动后farm单次保存土壤成功，source水壶40，pageErrors0；证据 `/tmp/couplefit-source-soil-ui.log`。这证明基础入口可用，不代表实际手机蓄力/手感与所有动画验收。
