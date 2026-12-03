# BuffsDisplay / BuffAttributeDisplay 可执行 VM

完整读取两个本地反编译文件，348 行、17 个构造/方法。新增 `game/ported/buffs/buffs-display.mjs`，复用 `buff.mjs` 的 `buffTimeLeft` 与既有 BuffEffects 字段；不持久化、不复制原版图集、不操作健康时间或健康积分。来源不是 OSS 授权。

## 来源

路径相对 `../StardewValleyDecompiled/Stardew Valley/`。

| 文件 | 行数 | 原字节 SHA-256 |
| --- | ---: | --- |
| StardewValley.Menus/BuffsDisplay.cs | 296 | `1fea91566baf5fbc86d8a1a7a90c3069cb0c995adc64fe9fcbd823ac7b9e4b8f` |
| StardewValley.Buffs/BuffAttributeDisplay.cs | 52 | `15b860a71cb2ea84e6f8367805e05402be9955a0093dc28c8dd3139a3b6b66d3` |

另部分读取 `StardewValley.Menus/IClickableMenu.cs` 145–180、720–765 行，确认继承点击/手柄行为；全文件1366行、SHA `24c3644e598afad80a8d8702cbbdc9aafe3f39f77ac1c1f085a43f8fe3518f41`，**不计完整适配**。Buff.cs 的计时文本复用同批 agent 完整交付，不在这里复制实现。

## 全字段及成员映射

| 源成员 / 行 | 实际行为 | 可执行对应 |
| --- | --- | --- |
| displayAttributes :16–28 | 10组属性及sprite index/翻译key | BUFF_DISPLAY_ATTRIBUTES；顺序和索引原样保留，纹理由provider给 |
| buffs :30 | ClickableComponent→Buff有序字典 | VM.icons持buffId关联；同Buff可有多个icon |
| updatedIDs :33 | HashSet，新增/续期后脉冲 | VM.updatedIDs（JSON数组表示集合） |
| dirty :35 | false，更新时重建icons | VM.dirty |
| hoverText :37 | 初始"" | VM.hoverText |
| BuffsDisplay() :39 | 调updatePosition | createBuffsDisplay |
| updatePosition :44 | title-safe right−300−**当前旧width**，top+8，width288/height64；改变则reset | updateBuffDisplayPosition；初始旧width=0保留 |
| isWithinBounds :61 | 逐图标containsPoint，非整个大面板 | isWithinBuffDisplayBounds；左上含/右下不含 |
| getNumBuffs :73 | 返回图标数，可能不同于Buff数 | getNumDisplayBuffs |
| performHoverAction :82 | 清hover，首个命中图标tooltip，非-2追加剩时，string.Format，scale每次+.02上限base+.1 | hoverBuffsDisplay，复用buffTimeLeft/formatComposite |
| getBuffDescriptionTextReplacement :99 | 仅statue_of_blessings_3取blessingOfWaters stat文本 | 同名导出，getStat provider；其它返回[] |
| arrangeTheseComponentsInThisRectangle :108 | 双向布局；x>列单位才换行 | arrangeBuffDisplayComponents，保留source边界 |
| resetIcons :132 | Clear后按sortedbuffs可见项生成、updated脉冲+.2、清updatedIDs、RTL布局 | resetBuffDisplayIcons |
| update :169 | dirty重建，鼠标不可见清hover，scale每次−.01；临期alpha timer每Buff每draw周期至多推进一次 | updateBuffsDisplay，返回新buff数组，不扣duration |
| draw :193 | 更新位置，icon alpha cos闪烁/layer .8，清alreadyUpdated；若仍hover命中则更新tooltip并drawHoverText | drawBuffsDisplay返回icons绘制plan及tooltip intent |
| GetSortedBuffs :208 | food优先，drink其次，余项稳定原顺序 | getSortedDisplayBuffs |
| getDescription(Buff) :215 | 名称长度>1加入名称/[line]，描述长度>1，全部非零属性行，来源行，TrimEnd | getBuffDisplayDescription |
| getDescription(Buff,attribute,bool) :245 | 0→null；否则属性description，可追加来源 | getBuffAttributeDescription |
| getSourceLine :264 | displaySource??source；空白忽略；翻译508前缀 | getBuffDisplaySourceLine |
| getClickableComponents :274 | invisible无icon；专属icon一个合并描述；否则每非零属性一个icon | getBuffClickableComponents；16×16 sheet语义/scale4，不造sourceRect |

标准属性映射：Farming0/key480、Fishing1/483、Mining2/486、Luck4/489、Foraging5/492、MaxStamina16/495、Attack11/504、MagneticRadius8/498、Defense10/501、Speed9/507。翻译key前缀 `Strings\\StringsFromCSFiles:Buff.cs.`。未加Combat/Immunity/Multiplier图标，原display列表没有这些项。

### BuffAttributeDisplay 全成员

| 源行 | 成员 | 可执行对应 |
| --- | --- | --- |
| 11 | Texture Func<Texture2D> | descriptor.Texture，会话provider，非存档字段 |
| 14 | SpriteIndex int | descriptor.SpriteIndex |
| 17 | Value Func<Buff,float> | descriptor.Value |
| 20 | Description Func<float,string> | descriptor.Description |
| 27 | 自定义四参数构造器 | createBuffAttributeDisplay，校验实际delegates |
| 39 | 标准构造器 | createStandardBuffAttributeDisplay，字段来自buff.effects、纹理来自getAttributeTexture |

标准Description正数前加+；ja/es/ko为“属性译文+数值”，其它语言“数值+属性译文”。非整数数值需formatFloat provider保真实文化格式。属性getter缺实际值时明确拒绝，不能假为0。纹理getter由host给当前已有合法项目图标，不回退原版图集。

## API 与正式宿主契约

```js
let display = createBuffsDisplay({buffs, titleSafeArea:{right,top}, updatedIDs}, providers);
const tick = updateBuffsDisplay(display,buffs,{
  elapsedTotalMilliseconds, wasMouseVisibleThisFrame:true,
},providers);
const frame = drawBuffsDisplay(tick.state,tick.buffs,{
  titleSafeArea:{right,top},mouseX,mouseY,
},providers);
// frame.state用于下一帧；frame.icons给renderer；frame.intents只含drawHoverText。
```

providers：`loadString(key)`、`getAttributeTexture()`、按需 `formatFloat(value)`、`formatComposite(text,args)`、`getStat(name)`、`language`、`newline`（默认Mac/Linux换行）。可通过 `attributes` 提供自有descriptor集合。专属iconTexture是Buff核心传入可序列化handle。图标plan只含texture handle和 `{index,width:16,height:16}` sheet意图；实际图集列数/裁剪、绘制、字体、触屏tooltip由正式renderer提供。无原图集时可由host映射项目已有食物图标；这不代表原图集已转换。

与Manager协调后的接口：`getAppliedManagerBuffs(manager)`→顺序Buff数组；将 tick/frame.buffs 交 `replaceManagerBuffDisplayState(manager,buffs,{updatedIds:frame.state.updatedIDs})`，只回写displayAlphaTimer/alreadyUpdatedIconAlpha。Manager的 `buffDisplayUpdatedIdAdd/Remove` intents分别映射Display的updatedIDs集合增删，`setBuffDisplayDirty`映射dirty；不可另设一套永不清理的更新集合。Buff时间只由Manager/tree updateBuff扣，本模块不碰效果/实际持续时间。

## 闪烁、源差异及交互边界

- 临期阈值：remaining < min(10000,total/10)，且remaining != -2；快闪阈值remaining < min(2000,total/20)。displayAlphaTimer增加elapsed TotalMilliseconds / (快闪1，否则2)，float32；同Buff多个图标只增加一次。
- draw alpha为 `(cos(timer/100)+3)/4`，范围 .5–1；timer0时1。draw结束清alreadyUpdatedIconAlpha，下一周期可再增加。更新无draw时不重复累加，遵循source。
- source resetIcons先buffs.Clear再尝试获取prevIconScales，所以prev字典实际永远空。本VM保留实际行为，不虚称保留旧scale；新更新ID仍+.2。
- source换行条件x>widthUnits而非>=，width288/64整数为4，却可排5图标再换行；RTL第5图标会落在原逻辑矩形之外。此处保源，移动端项目布局调整应显式在host适配，不能暗称原逻辑无此边界。
- 源没有点击移除Buff或点击领取行为，也没手柄覆写；基类gamepadImplemented=false、receiveGamePadButton空、右击空、左击仅处理close按钮，而本类不创建close按钮。`buffDisplayInput`对leftClick/rightClick/gamepad返回consumed:false/空intent，绝不发取消/奖励。项目若把tap变为tooltip，属于host触屏适配，应明确区分。
- composite包含花括号时必须给真实formatComposite，不能把未支持.NET format当普通字符串悄悄输出。getStat返回值由项目真实统计提供，本模块不造祝福统计。

## 唯一必要证明

一次Node纯检查通过：`PASS buffs-display source layout/hover/one-alpha-per-buff/VM JSON/no duration mutation`。使用Buff核心构造food五属性图标+drink一图标，验证稳定排序、5个再换行的source边界、同Buff五icon仅一次alpha、draw清标志/alpha范围、第二次位置重算、hover剩时“0:01”、ja文字顺序、左击无动作、VM JSON往返及源Buff duration不变。未截图或接正式宿主，未跑矩阵。
