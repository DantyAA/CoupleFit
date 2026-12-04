# OptionsDropDown / OptionsPlusMinus / OptionsPlusMinusButton 完整纯适配

状态：adapter-only，未接实际设置 UI，不改真实设置目录/钱包/存档。仅新增三个菜单模块。开源优先调查结论：复用现 OptionsElement/ClickableComponent 与原生 callback；本批职责是指定源文件的逐成员行为适配，未另造控件引擎。原源码不因可读取就视为开源；不复制原贴图、字体、设置目录，授权状况沿项目既有来源边界记录。

## 来源与计数

源路径均为本地 `../StardewValleyDecompiled/Stardew Valley/StardewValley.Menus/`。

| 源 | 行 / 字节 | SHA256 | 行为数 |
| --- | --- | --- | --- |
| OptionsDropDown.cs |183 / 5829|`f420db7746909feab832a6c8615cf146f7b4080d07c5007c86f3cfd2e4d5305c`|7|
| OptionsPlusMinus.cs |129 / 3900|`b871136182bfbb655ae4f4a6ca76d5034c3e731f253f4f11053d20cc640bac59`|4|
| OptionsPlusMinusButton.cs |63 / 1951|`9d15d9d1a0800f83c55787b37c11b9a225fc1071e76aa6c92891240ce22f6e56`|3|

合计375行11680字节，14行为（含3构造器），17实例字段、2常量、3静态状态（selected、两个snap flags）、4静态源矩形。继承基类无操作held/release等继续由已有 OptionsElement 提供。

## 逐成员映射

### OptionsDropDown

- L11 pixelsHigh → OPTIONS_DROP_DOWN_PIXELS_HIGH=11；L14 selected →模块状态/getSelectedOptionsDropDown。
- L16/18 dropDownOptions/dropDownDisplayOptions，L20 selectedOption，L22 recentSlotY，L24 startingSelected，L26 clicked，L28 dropDownBounds →同名state字段。
- L30/32 dropDownBGSource/dropDownButtonSource → OPTIONS_DROP_DOWN_SOURCES.background/button，仅源矩形描述，不提供实际图集。
- L34 ctor → createOptionsDropDown({label,whichOption,x=-1,y=-1},p)。真实small font量初宽，调用setDropDownToProperValue，再Recalculate。
- L41 RecalculateBounds → recalculateOptionsDropDownBounds(state,p)。逐显示文本达到阈值就扩大宽度，列表高度按实际选项数量；不擅自把选项与显示项截齐。
- L54 leftClickHeld → holdOptionsDropDownLeftClick(state,x,y,p)。置clicked，菜单底部越界只向上移动；非snappy按单精度y/行高求选择、截断，无x判定。
- L68 receiveLeftClick → receiveOptionsDropDownLeftClick。记startingSelected，第一次shwip，held后设置静态selected；源依赖外层菜单派发，不自行加bounds门槛。
- L83 leftClickReleased → releaseOptionsDropDownLeftClick。非灰且有选项才处理，drumkit6在清clicked前；selected在change回调期间可见；列表内或真实gamepad非鼠标运动确认，否则恢复原选择，再清selected。
- L106 receiveKeyPress → receiveOptionsDropDownKeyPress。snappy且非灰：关闭时左右循环并立即真实change；打开时上下循环仅shiny4，等待release确认。无选项却触发确认按源非法索引明确失败，非静默忽略。
- L158 draw → drawOptionsDropDown。先基类、保存recentSlotY，开态背景/选中Wheat/逐文本/按钮各源depth，闭态非法显示索引空文本。Wheat高亮不随grey alpha衰减（源行为）。

### OptionsPlusMinus

- L11 pixelsWide → OPTIONS_PLUS_MINUS_PIXELS_WIDE=7；L13/15 options/displayOptions、L17 selected、L19 isChecked、L27/29 minusButton/plusButton →同名字段。
- L22/25 snapZoomPlus/snapZoomMinus →模块静态flags/getOptionsPlusMinusSnapState，draw按源只消费一个；非每控件独立flag。
- L31/33两源矩形 → OPTIONS_PLUS_MINUS_SOURCES。
- L35 ctor → createOptionsPlusMinus(opts,p)。实际setPlusMinusToProperValue；dialogue字体按options[0]及displayOptions求最大宽；源minus/plus的Y固定16，即使自定义控件Y也不跟随，保留。空options构造原本索引异常，此处明确拒绝。
- L61 receiveLeftClick → receiveOptionsPlusMinusLeftClick。限界、相应snap flag、音效、最终clamp与仅选择改变才真实change，未创造循环。
- L93 receiveKeyPress → receiveOptionsPlusMinusKeyPress。真实snappy+gamepad才把左右映射到按钮中心；灰态由click拒绝。
- L109 draw → drawOptionsPlusMinus。减/文字/加/可选setMousePosition intent/基类的顺序；文字不随灰态降alpha，按钮边界降半亮；加号边界比较displayOptions数量而不是options，保留源差异。非法负显示索引明确拒绝。

### OptionsPlusMinusButton

- L10/12 _buttonBounds/_buttonRect → buttonBounds/buttonRect；L14 _buttonTexture、L16 _buttonAction →WeakMap原生资源与回调绑定，state中仅buttonActionRegistered声明，不序列化函数。
- L18 ctor → createOptionsPlusMinusButton({...plusMinusOpts,buttonTexture,buttonRect,buttonAction},p)。源Rect整数除法，扩展plus/minus的X和总宽，图标较高时上下居中及labelOffset调整。
- L38 draw → drawOptionsPlusMinusButton。图标先于基类；返回state保留WeakMap绑定。
- L44 receiveLeftClick → receiveOptionsPlusMinusButtonLeftClick。非灰且命中图标就仅执行真实回调，参数为合法options[selected]否则空串；null回调仍吞此点击，非图标才走基类。返回actionResult（若为Promise由宿主等待，不假称完成）。补继承key wrapper receiveOptionsPlusMinusButtonKeyPress 保留绑定。

## 宿主契约

所有交互 `{state,intents}`，绘制另有 `draws`，输入state不改。真实修改在provider `changeDropDownOption(whichOption,string)`；源非事务设置流程，不伪造保存原子性。

- `setDropDownToProperValue(state)` / `setPlusMinusToProperValue(state)` 返回填入真实设置值的新state。
- `measureFont('small'|'dialogue',text) -> {x,y}`；`getCursorTexture/getStaminaTexture/getTextColor` 返回真实合法资源；绘制VM不包含原素材。
- `getNavigationSettings() -> {snappyMenus,gamepadControls,lastCursorMotionWasMouse,moveRightButton,moveLeftButton,moveDownButton,moveUpButton}`；`doesInputListContain(binding,key)`；`getUIViewport()->{height}`；`playSound(name)`。release的gamepad分支必须提供真实鼠标运动标志。
- PlusMinus draw的setMousePosition是命令计划，必须宿主实际执行；无native cursor则保留未消费状态说明，不宣称完成。
- 静态selected仅用于源native callback协调；纯state每次调用应使用返回快照。源回调异常无try/finally，因此不擅自清selected。Button任意JSON恢复需重新构造绑定，未绑定显式报错，不假成功。
- 尚缺真实Options菜单布局、焦点派发、实际图集/字体/声音与DOM/Phaser消费；本批不新增设置、不篡改当前UI。

## 唯一必要证明

`node /tmp/couplefit-options-controls-proof.mjs` PASS：一次生命周期覆盖dropdown释放确认/取消/键盘循环及selected回调、plus-minus键盘与鼠标snap计划、带图标按钮原生回调与绘制后闭包仍有效。三个模块node --check通过。纯合成配置，未读写健康数据，未新增测试矩阵。
