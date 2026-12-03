# Chest颜色选择与HSV滑条可执行批次

实际rg核查：Chest经ItemGrabMenu使用 `DiscreteColorPicker`；连续颜色选择类实际是 `ColorPicker`，滑条依赖是 `SliderBar`。本地没有ColorPickerBar.cs或ColorPickerSlider.cs。本批完整读取3源共498行、27构造/方法，新增 `game/ported/inventory/color-picker.mjs`，无原图集、UI/存档/账本写入。来源不是OSS授权。

## 来源与调用证据

源路径前缀 `../StardewValleyDecompiled/Stardew Valley/StardewValley.Menus/`。

| 文件 | 行数 | 原字节SHA-256 |
| --- | ---: | --- |
| DiscreteColorPicker.cs | 137 | `2be1ec3d94a6a7bbe0bacf74150e14cdb53d76b98b27d301c7c8e78c1d30d220` |
| ColorPicker.cs | 313 | `8ba89d591edc2f30b85bef7fcae02598d890c0b6b0d093a0feebc1208cf85f69` |
| SliderBar.cs | 48 | `fe2be88ef43ade9aae5d09c3c4cbb890dbc82a051834e2d7eba2a1658f3d3cb5` |

仅定位/部分核查ItemGrabMenu:262–264/737–743/892–903的使用点（不是本批全读/转换）；IClickableMenu:44确认borderWidth=40。ItemGrabMenu并行agent负责整体菜单与真实箱子颜色事务，本文不重复登记这些完整源。

## DiscreteColorPicker完整成员

| 源行 | 字段/方法 | 对应与源语义 |
| --- | --- | --- |
| 9 | sizeOfEachSwatch const7 | DISCRETE_SWATCH_SIZE=7，图标实际绘制×4为28 |
| 11 | itemToDrawColored | 预览项纯snapshot，初始null；不持有/克隆正式箱库存 |
| 13 | visible=true | 构造后立即被真实showChestColorPicker覆盖；输入必须bool |
| 15 | totalColors static21 | DISCRETE_TOTAL_COLORS=21；为保源可配置totalColors，颜色switch仍21项 |
| 17 | colorSelection int0 | state同名 |
| 19 | ctor(x,y,int startingColor,item) | createDiscreteColorPicker直返state；width=totalColors×36+borderWidth，height28+border；starting非0且不是Black才保留，否则0 |
| 34 | ctor(x,y,Color startingColor,item) | startingColor RGBA先getSelectionFromColor，再同int构造；未知色-1最终回退0 |
| 39 | getSelectionFromColor(Color) | 同名导出，完整RGBA精确比较，循环totalColors，未知-1 |
| 51 | getCurrentColor() | getCurrentDiscreteColor(state) |
| 56 | receiveLeftClick(x,y,playSound) | clickDiscreteColorPicker→{state,intents,selected}；不可见无动作；色带36宽点击格内按(x−left)/36选色 |
| 82 | getColorFromSelection(int) | 同名导出，switch 1–20，任何其它int→Black |
| 110 | draw(SpriteBatch) | drawDiscreteColorPicker→plans，隐藏空；外框/21色/选框/Chest预览 |

构造时若预览为Chest，源立即resetLidFrame；本批 `getDiscreteColorPickerConstructionIntents(state,c)` 给该有序effect，create本身不写对象。Chest判别用host `isChest(item)`或既有显式`isChest:true`/`runtimeType:'Chest'`。点击则只修改新的预览snapshot.playerChoiceColor并输出setPreviewChestColor/resetPreviewChestLidFrame；真实sourceChest必须由ItemGrabMenu在现箱子事务中发setSourceChestColor，不因预览改色自动丢失物品或复制箱库存。

源coin音效位于自己的try/catch里，**不受playSound=false影响**（flag只传给base）；本批sound intent携ignoreFailure:true保留这一点。无重绘/hover/update特别覆写，不造动画、反复更新声效或点击撤销。

### 全部颜色数值

每项Alpha=255；下表RGB为源switch数值，没有搬运素材文件。

| index | RGB | index | RGB | index | RGB |
| ---: | --- | ---: | --- | ---: | --- |
| 0/其它 | 0,0,0 | 1 | 85,85,255 | 2 | 119,191,255 |
| 3 | 0,170,170 | 4 | 0,234,175 | 5 | 0,170,0 |
| 6 | 159,236,0 | 7 | 255,234,18 | 8 | 255,167,18 |
| 9 | 255,105,18 | 10 | 255,0,0 | 11 | 135,0,35 |
| 12 | 255,173,199 | 13 | 255,117,195 | 14 | 172,0,198 |
| 15 | 143,0,255 | 16 | 89,11,142 | 17 | 64,64,64 |
| 18 | 100,100,100 | 19 | 200,200,200 | 20 | 254,254,254 |

点击带位于x+border/2,y+border/2，宽36×count、高28，right/bottom不含。色块只画28×28，格间8px仍在点击格中。默认色source鼠标图标/选框是绘制dependency描述，不包含原素材；正式renderer需映射项目合法默认标记和框。Chest预览在x+width+border/2,y+16，local:true。

## SliderBar完整成员

| 源行 | 字段/方法 | 对应 |
| --- | --- | --- |
| 9 | defaultWidth static128 | createSliderBar options.defaultWidth，默认128 |
| 11 | defaultHeight const20 | 高20 |
| 13 | value int | 初值原样保存，不在构造器擅自clamp |
| 15 | bounds Rectangle | 调用方x/y+width128/height20 |
| 17 | ctor(x,y,initialValue) | createSliderBar |
| 23 | click(x,y) | clickSliderBar→{state,value}；命中则按float32(x−bounds.x)/width×100向零截断 |
| 33 | changeValueBy(int) | changeSliderValue，先源unchecked Int32加法，再clamp0..100 |
| 39 | release(x,y) | releaseSliderBar，源真实空实现 |
| 43 | draw | drawSliderBar：DarkGray4px线、光标sourceRect意图，knobX偏移额外+4，depth.86 |

## ColorPicker完整成员

| 源行 | 字段/方法 | 对应 |
| --- | --- | --- |
| 9 | sliderChunks24 | COLOR_SLIDER_CHUNKS=24 |
| 11 | bounds | 全局矩形x/y/defaultWidth/height60 |
| 13/15/17 | hueBar/valueBar/saturationBar | 本地滑条；hue y0、saturation y20、value y40 |
| 19 | recentSliderBar | 用bar字段名而非复制第二个bar保存引用关系；默认null |
| 21 | Name | state.name |
| 23 | LastColor | state.lastColor默认CLR透明零[0,0,0,0]，源此类从未自行更新 |
| 25 | Dirty | state.dirty=false，源此类操作也未改变，不能编造dirty检测逻辑 |
| 27 | ctor(name,x,y) | createColorPicker，各条初值50 |
| 36 | getSelectedColor | getSelectedColor，hue/100×360,saturation/100,value/100→HSV |
| 41 | click | clickColorPicker→{state,color}；全局转本地命中bar，更新recentSliderBar；外点不清recent |
| 66 | changeHue | 同名，clamp值并设recent=hueBar |
| 72 | changeSaturation | 同名，recent=saturationBar |
| 78 | changeValue | 同名，recent=valueBar |
| 84 | clickHeld | holdColorPickerClick，x先限全局bounds两侧再转本地，y用选中bar本地Center.Y；不依赖当前鼠标y |
| 108 | releaseClick | releaseColorPickerClick，三条release后recent=null |
| 116 | draw | drawColorPicker：3×24段渐变+3knob+3数值文字计划；不存在原鼠标贴图回退 |
| 141 | containsPoint | colorPickerContainsPoint，右下不含 |
| 146 | setColor | setColorPickerColor，RGBA前三通道RGBtoHSV后setHsv |
| 152 | setHsvColor | 同名，hue/sat NaN→0，重复hue检查保留，value未被源修正；结果直接赋bar，**不clamp** |
| 178 | RGBtoHSV | rgbToHsv，float32；黑h−1/s0/v0；非黑灰delta0导致hNaN，后续setHsv修为0 |
| 215 | HsvToRgb | hsvToRgb，源每次±1归入0≤H<360、六分支/−1/6/default、RGB×255截断再Clamp |
| 301 | Clamp(int) | clampColorChannel，0..255 |

## 非常规source行为与缺口

- HsvToRgb不是常见hue modulo360。源H=360会只减1到359，返回[255,0,4,255]而非纯红；负数按+1步进，−.5变.5。实现以等价算术减少巨大循环；若浮点大到H−1===H（源将无限循环）则明确拒绝，不伪造颜色。
- setHsvColor的value参数是0..255，不是0..1；源未clamp输入。源第三个NaN检查误查hue，未处理value；非有限/溢出float→int结果不跨平台假定，需显式castFloatToInt32 provider，否则报COLOR_PICKER_UNDEFINED_FLOAT_CAST。正常RGB灰色hNaN修正完整可用。
- 鼠标held x最大right−1，因此默认128宽鼠标最多99，100只能键盘/手柄changeValueBy等增量达到；未偷偷改成包含右边界。
- 所有色段按整数width/24截断宽度，最后一段i=23/24而非1，不填补源剩余像素。ColorPicker knob没有SliderBar单独draw的额外+4，这个差异保留。
- 颜色/HSV运算可执行，图标、光标/边框依赖只交计划，未复制原mouseCursors或预览Chest纹理。填色矩形可用现渲染器原生画；正式菜单缩放/触屏布局可由host明确调整，不能宣称source旧像素布局就是当前UI。

## ItemGrabMenu接线

已告并行ItemGrabMenu agent稳定路径 `ported/inventory/color-picker.mjs`。createDiscreteColorPicker直返state；getConstructionIntents/点击预览effects由ItemGrabMenu消费，真实箱子选择色必须走原Chest/共享库存事务。模块不改真实箱子schema，不设额外颜色存储，不复制items。连续HSV编辑器是另一个真实source类，尚无证据Chest本身使用它，不能为了“丰富功能”把它冒充已接Chest流程。

## 唯一必要证明

一次Node纯检查通过：`PASS color palette/chest preview intents/slider drag/source HSV/JSON`。验证21色完整roundtrip、未知初色回0、宽796、Chest构造reset/点击预览红色与coin、隐藏拒点击/原state不变、色块20个+默认icon、HSV拖动上限99/增量100/释放、H360源特殊蓝4、灰色NaN→setColor正确、绘制78项、滑条clamp和JSON往返。未写真实箱子/存档，未运行矩阵。
