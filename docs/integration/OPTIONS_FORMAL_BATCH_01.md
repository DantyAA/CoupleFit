# 设置基础正式接线

现主场景方向键开关消费 OptionsCheckbox 的构造、禁用态、反转及真实设置回调；现视野按钮消费 OptionsButton 的测量、命中及原生回调。两者复用 OptionsElement/ClickableComponent，不增加HUD入口或替换当前美术。字体宽度用当前DOM字体的真实canvas.measureText，点击/触屏/键盘可访问性仍由原生button承接。

每次激活读取真实direction-pad.hidden或camera.zoom，不缓存另一份设置状态；隐藏方向键保留原有清除directionPointers/directionKeys/world.dirs行为。未写游戏/健康存档。按钮异步回调结果不被宣称已完成。

此接线没有使用原绘制图集、音效或完整Options目录。Checkbox的声音回调仅产生未播放请求，当前没有原音频，不能标有声音。DropDown/PlusMinus/Slider仍只有适配器；实际输入接线不代表整个设置页完成。复用现DOM/Phaser与已适配菜单模块，无需引入新的设置框架。

必要验证：生产构建通过；合成数据实际主场景菜单中鼠标与键盘操作方向键/视野，同次检查存档不变和无页面异常。无扩大测试矩阵。
