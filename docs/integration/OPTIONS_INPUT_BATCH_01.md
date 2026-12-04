# OptionsInputListener / OptionsTextEntry 完整适配

状态：adapter-only，独占新增两个叶模块；未改主端、台账、健康/减脂数据或真实玩家设置。复用OptionsElement/ClickableComponent及source-options输入配置，不另写键位数据库。原源码来源可读不等于开源授权；原光标、TextBox贴图及字体只保留provider请求/源矩形描述，不复制素材。

## 源计数

| 文件（本地StardewValley.Menus） | 行 / 字节 | SHA256 | 行为 |
|---|---|---|---|
|OptionsInputListener.cs|110 / 3559|`e49242f5411bc66320094f9b76c6fe8a335fe856cd6f62267c88ba50525e77e6`|4含ctor|
|OptionsTextEntry.cs|32 / 900|`5a0d0a1c4cdd021ba73a434ae44e49f3b04e36e6eff8f2563cd4ebe36279b113`|3含ctor|

合计142行4459字节、7行为（2构造器5方法）、5实例字段、1常量、1静态源矩形。所有源成员如下，无遗漏输入/绘制分支。

## InputListener 逐成员

- L11 buttonNames → state.buttonNames；L13 listenerMessage→同名初值null；L15 listening→false；L17 setbuttonBounds→同名Rect；L19 setButtonSource→OPTIONS_SET_BUTTON_SOURCE(294,428,21,11)。不附送原图集。
- L21 ctor → createOptionsInputListener({label,whichOption,slotWidth,x=-1,y=-1},p)。保留源用原始x计算slotWidth-x、原始y+12设按钮；base才把x/y=-1替32/16，因此默认源bounds.width=slotWidth+1，按钮Y=11，并未“修正”此行为。非-1才真实setInputListenerToProperValue。额外kind='optionsInputListener'仅供纯snapshot表达源instanceof判定，不是新增游戏状态。
- L31 receiveLeftClick → receiveOptionsInputListenerLeftClick。灰/已listening/未命中不处理。which=-1先真实setControlsToDefault；仅实际GameMenu→OptionsPage上下文存在时刷新其中所有输入listener，其他控件保留。普通项listening=true→breathin→forcePreventClose=true→真实本地化提示的顺序。
- L61 receiveKeyPress → receiveOptionsInputListenerKeyPress。仅非灰且listening；实际OptionsPage先lastRebindTick=真实ticks，即使ESC或冲突都记录。ESC先bigDeSelect、停止监听、解锁关闭；其他键依据真实source-options的isKeyInUse或当前首项同名放行；真实changeInputListenerValue后更新buttonNames[0]→coin→停监听/解锁。冲突只改listenerMessage，不偷偷绑定。缺源首项时明确异常，不凭空新增键位。
- L90 draw → drawOptionsInputListener。文本按源显示last名称在前、若多项再first，reset只label；文字/按钮不随grey降alpha（源行为），无base.draw。listening画满真实UI viewport黑色0.75层，再192×64居中提示，depth .999/.9999。

## TextEntry 逐成员

- L8 pixelsHigh→OPTIONS_TEXT_ENTRY_PIXELS_HIGH=11；L10 textBox→真实TextBox handle保存在WeakMap，state.textBox只带width/x/y/nativeBound描述，不复制焦点系统。
- L12 ctor → createOptionsTextEntry({label,whichOption,x=-1,y=-1},p)：small font真实量Windowed Borderless Mode三尾空格，宽+48、高44。真实createTextBox({texture,highlightTexture:null,font,color:black})；真实setTextBoxProperty(handle,'width',bounds.width)。无handle明确拒绝。
- L19 draw → drawOptionsTextEntry：先设真实handle.x=slotX+bounds.x-8、y=slotY+bounds.y，再真实drawTextBox生成计划，最后base.draw；返回snapshot保留WeakMap绑定，未倒置覆盖顺序。
- L27 receiveLeftClick → receiveOptionsTextEntryLeftClick：无灰态/坐标门槛，真实selectTextBox(handle)后updateTextBox(handle)，源如此，不自行增加禁用/命中规则。实际字符输入、IME、光标与键盘焦点归TextBox宿主，未把OptionsElement空按键方法声称为输入编辑器。

## 可接线API与真实能力

两类构造返回state，click/key返回{state,intents:[]}，draw返回{state,draws,intents:[]}。本模块不存档、不自行写库。

InputListener需要真实setInputListenerToProperValue(control)、setControlsToDefault()、isKeyInUse(key)、changeInputListenerValue(which,key)、inputButtonToString(canonicalInputButton)、getActiveOptionsPage()->null|{options:[controls]}、replaceOptionsPageOptions(page,options)、setOptionsPageLastRebindTick(page,tick)、getTicks()、setForcePreventClose(bool)、playSound(name)、loadString(key)。null表示真实非OptionsPage；不能用伪数组声称操作了当前菜单。

导出sourceOptionsInputListenerProviders({readState,writeState,applyIntents,...p})，真实复用source-options的initializeSourceInputListener/changeSourceInputListener/sourceIsKeyInUse/setSourceControlsToDefault四入口。实际菜单焦点、页面、时钟与本地化仍由上述provider提供，不默认为存在。所有control复制为snapshot；replaceOptionsPageOptions必须实际应用才算reset刷新完成。

TextEntry需要getTextBoxTexture('LooseSprites\\textBox')、getSmallFont()、createTextBox(opts)、setTextBoxProperty(handle,'width'|'x'|'y',value)、drawTextBox(handle)->draws[]、selectTextBox(handle)、updateTextBox(handle)。drawTextBox须返回可实际消费的合法绘制计划，不以空provider自称完成。WeakMap handle不可JSON保存/任意克隆后复原；未绑定明确OPTIONS_TEXT_BOX_NOT_BOUND，宿主需要重新构造绑定。

共同绘制需要真实measureFont/getTextColor等base providers，InputListener还需getCursorTexture/getStaminaTexture/getUIViewport/getTopLeftPositionForCenteringOnScreen；只描述源资源，不提供原素材。

## 唯一必要证明

`node /tmp/couplefit-options-input-proof.mjs` PASS：一次合成生命周期包含源默认几何、键位冲突保持监听、成功绑定保留第二鼠标项、ESC释放关闭锁、reset通过真实source state刷新页面、TextBox实际bounds→draw→select/update顺序（源灰态与外部坐标不阻断）。两个模块node --check通过。未新增矩阵、未用真实私人数据。

尚未接真实OptionsPage和TextBox/native焦点/平台IME；本批不是玩家实际设置菜单完成声明。
