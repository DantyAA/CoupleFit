# Options 基础元素四文件第一批

完整读取本地 `Stardew Valley/StardewValley.Menus/` 四源；仅新增 `game/ported/menus/options-{element,checkbox,slider,button}.mjs` 与本文。不新增实际设置、不改主端UI/共享宿主/台账，不提交。状态为可执行配置/事件/绘制VM适配，未假称原菜单或图集已上线。

|源|行|字节|SHA-256|行为|
|---|---:|---:|---|---:|
|OptionsElement.cs|109|2794|c8163ccb9a9721665c99454914102b1d7862ce38e9c68f150da0716f7fd0da59|8（3构造+5方法）|
|OptionsCheckbox.cs|42|1229|6f99b26b25951f6de8fd99eeeebc533e8605453ece7dd7dcf47e105d7d7c17a6|3|
|OptionsSlider.cs|84|2297|17a8d9371d798448c812c5e854a831cf8c461d42ff6666b8f4105c7b655bd56b|5|
|OptionsButton.cs|38|1385|6613d046ccf7a3fa4ff8c5dfd5eb5f3699992c7008a3f94cef9e46e4fd2f9f8a|3|

合计273行/7705字节/19行为，全部9实例字段、8常量、4静态Rectangle、1静态selected、1双值Style枚举映射。源码参考可读不代表开源或原美术授权；原cursor/font未复制。

## API与复用

`createOptionsElement(label,geometry?)`合并三个构造：无geometry→label重载；`{x,y,width,height,whichOption?}`→坐标重载；`{bounds,whichOption}`→Rectangle重载。其他工厂：

```js
createOptionsCheckbox({label,whichOption,x=-1,y=-1},providers)
createOptionsSlider({label,whichOption,x=-1,y=-1},providers)
createOptionsButton(label,nativeActionOrNull,providers)
```

事件分别`receiveOptionsCheckboxLeftClick`、`holdOptionsSliderLeftClick/receiveOptionsSliderLeftClick/receiveOptionsSliderKeyPress`、`receiveOptionsButtonLeftClick`；返回`{state,intents}`。按钮native action有返回值（包括Promise）时原样放`actionResult`，不擅自宣称异步动作已完成；调用者可等待真实结果。所有draw函数返回`{state,draws,intents}`，不直接绘DOM/Canvas。

源OptionsElement继承关系不包含ClickableComponent。本适配仅复用现`createClickableComponent` Rectangle字段校验与`clickableContainsPoint`命中结果，明确丢弃其非源`setFreeCursorDrag`意图，避免把无关副作用引入按钮。基类4输入方法源为空，适配明确no-op，不自造键盘Enter/空格激活规则。

实际设置provider必须来自现Options映射：

- `setCheckBoxToProperValue(optionState)`→实际初始化后的snapshot（含boolean isChecked/greyedOut），`setSliderToProperValue`→含实际int value/greyedOut snapshot；无provider拒绝，不把默认false/0当读取成功。provider可保留源设置映射的灰显/label更新。
- `changeCheckBoxOption(whichOption,isChecked)` / `changeSliderOption(whichOption,value)`调用真实设置修改入口，本模块不创建或保存设置key。初始化及设置改动按源同步接口，异步持久化确认须实际宿主处理，不能据纯state宣称已写磁盘。
- Checkbox `playSound('drumkit6')`真实provider先执行，再设static selected、toggle、调用设置provider、最后selected=null；设置回调可用`getSelectedOptionsCheckbox()`看到本元素。源无try/finally，若provider抛错selected不强行清除，保留源失败顺序，不在背后重试。
- Slider `getNavigationSettings()`→真实`{snappyMenus,gamepadControls,moveRightButton,moveLeftButton}`，`doesInputListContain(list,key)`映射源绑定键；不将所有左右键无条件处理。
- Button action保留native closure于WeakMap，snapshot只含actionRegistered，函数不进JSON。返回state经模块事件/draw保留绑定；手动JSON还原会丢action绑定，此时明确`OPTIONS_BUTTON_ACTION_NOT_BOUND`，不能假动作成功；宿主应重建真实按钮实例。
- 绘制需要实际`getCursorTexture/getTextColor`、`measureFont('dialogue'|'small',text)`、`parseText(label,font,allowedSpace)`、`getSpriteTextHeight(label)`。font字段是实际引擎依赖名，不捏造字体度量；没有可用图集时不假截图。

## OptionsElement 全成员

|源行/成员|适配|
|---|---|
|Style enum|OPTIONS_STYLE.Default=0、OptionLabel=1|
|defaultX/defaultY/defaultPixelWidth|8/4/9常量保留；源实际默认bounds是像素32/16/36/36，不误用8/4/9|
|bounds,label,whichOption,greyedOut,labelOffset,style|6字段完整，greyedOut=false、offsetZero、styleDefault|
|34 OptionsElement(label)|createOptionsElement无geometry，bounds(32,16,36,36)，option=-1|
|41 坐标构造|x/y分别仅-1替换32/16，width/height原值，option默认-1|
|56 Rectangle构造|原矩形直接赋值语义，无-1坐标替换|
|63 receiveLeftClick|optionsElementReceiveLeftClick，无额外行为|
|67 leftClickHeld|optionsElementLeftClickHeld，无额外行为|
|71 leftClickReleased|optionsElementLeftClickReleased，无额外行为|
|75 receiveKeyPress|optionsElementReceiveKeyPress，无额外行为|
|79 draw|drawOptionsElement：OptionLabel在bounds+offset+(0,12)用dialogueFont/.1层深、grey .33；option=-1使用SpriteText，y+56-实际字高，原重载参数characterPosition999/width-1/height999/alpha1/depth.1；其他label从bounds.right+8开始。context存在且超width-64+x时切smallFont真实换行、按多行高度差/2上移；使用真实textColor及grey .33|

## Checkbox 全成员

|源行/成员|适配|
|---|---|
|pixelsWide|9|
|static selected / isChecked|transient模块selected与snapshot.isChecked；selected非新持久设置|
|sourceRectUnchecked/Checked|227,425,9,9 / 236,425,9,9，实际cursor依赖|
|18 ctor|base36×36坐标重载+实际setCheckBoxToProperValue|
|24 receiveLeftClick|非grey才sound→selected→基类noop→toggle→真实change→清selected；源码**不检查bounds**，命中应由外部菜单派发，不擅自加检测|
|37 draw|先cursor勾选/未勾选，4倍、depth.4、grey .33，再base label|

## Slider 全成员

|源行/成员|适配|
|---|---|
|pixelsWide/pixelsHigh/sliderButtonWidth/sliderMaxValue|48/6/10/100|
|value / sliderBGSource / sliderButtonRect|实例value，静态403,383,6,6和420,441,10,6|
|24 ctor|base192×24+实际setSliderToProperValue；不捏造当前音量或设置目录|
|30 leftClickHeld|非grey才处理。x<bounds.x为0、x>bounds.right-40为100，否则按float32 `(x-left)/(width-40)*100`向零取整；source忽略y判定；每次调用实际change，即便值相同|
|51 receiveLeftClick|非grey基类noop后同held流程|
|60 receiveKeyPress|基类noop；仅真实snappyMenus且gamepadControls且非grey时，绑定right优先+10封顶100，else绑定left-10封底0；改动调用真实设置provider|
|78 draw|先base label，再白色4倍BG textureBox无阴影，button位置left+(width-40)*value/100、4倍/.9层深；source**未灰化slider纹理**，只base label灰显，保留此差异|

## Button 全成员

|源行/成员|适配|
|---|---|
|private action|WeakMap native callback，null表示不执行；不是可伪造actionId|
|11 ctor|base label后width=dialogue实际宽向零取整+64，高68，bounds(32,0,width,68)|
|20 receiveLeftClick|非grey、真实bounds Contains、callback非null才调用；然后base noop。没有新增sound/键盘或无条件回调|
|29 draw|TextureBox source432,439,9,9、4倍、有阴影、white×grey .33；depth=.8-(slotY+bounds.y)*1e-6。实际文本measure/2后每轴向零按4像素对齐，按bounds中心居中；文本depth+1e-6。复核实际Utility.drawTextWithShadow参数，horizontalShadowOffset=-1/vertical=-1/**shadowIntensity=0**，不是误映射numShadows|

## 唯一必要综合证明

`node /tmp/couplefit-options-base-proof.mjs` PASS：真实合成设置provider初值/更改、checkbox声音和selected回调顺序、基类长label真实换small换行、slider指针50→绑定右键60、native按钮范围外不执行/范围内一次、绘制VM顺序与源shadow参数。证明不新增实际设置key，也未复制原图，仅显式合成cursor句柄；不是现正式设置UI已改造。

四模块语法检查通过。未扩测试矩阵，不读取私人数据，不更改现配置。后续真实Options/菜单行宿主应消费VM、派发命中和绑定实际Options provider后再称正式接入。
