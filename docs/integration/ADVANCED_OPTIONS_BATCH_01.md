# AdvancedGameOptions.cs 完整流程适配

状态：adapter-only；仅新增 `game/ported/menus/advanced-game-options.mjs`，不改主端/共享台账/存档，不生成地图或新世界。优先复用已有OptionsElement、Checkbox、DropDown、TextEntry、ClickableComponent；无重复OptionsPage目录。原反编译源可读不等于开源授权；不复制字体、图集、新游戏数据或原文资源。

源：`../StardewValleyDecompiled/Stardew Valley/StardewValley.Menus/AdvancedGameOptions.cs`，657行21426字节，SHA256 `522ee4c60bcf92cc7e927e1703b451299ef134d868ae81209c88814891a6dc84`。30行为（1构造器、29方法），17实例字段、2静态字段、3常量；无属性。

## 逐行为映射

|源行|源成员|执行API / 精确流程|
|---|---|---|
|55|ctor|createAdvancedGameOptions(p)：真实UI viewport整数居中800×500、scrollbar与7slot源几何/IDs/immutable；Populate后创建ok46号源矩形；populateClickableComponentList计划，effective Snappy两次snap调用如源。|
|91|customSnapBehavior|customAdvancedSnapBehavior：先基类计划；row6向下可翻页则down+shiny4，否则选ok并设置其up邻居；row0向上可翻则up+sound，否则snap。|
|130|PopulateOptions|populateAdvancedOptions：清options/tooltips/callbacks；完整原15行/9配置入口见下节；不足7时补空行。|
|218|CloseAndApply|closeAndApplyAdvancedOptions：按注册顺序读取当前control值并调用真实setter，全部成功后清callbacks、exitThisMenu计划。失败不谎称原子回滚；未调用世界生成。|
|228|AddHeader|addAdvancedHeader：已有OptionsElement；无tooltip。|
|233|AddTextEntry|addAdvancedTextEntry：可拆style OptionLabel，configure→set真实TextBox文本→登记读取当前文本的原生setter闭包→加入control。|
|255|AddDropdown<T>|addAdvancedDropdown：可拆label；真实Value.ToString/provider与ValuesEqual、null比较；逐项加display/value；Recalculate；找首个同值否则0；close使用当前selected映射原typed value。|
|295|AddCheckbox|addAdvancedCheckbox：真实Checkbox(-999)→get bool→登记close setter。|
|307|readyToClose|advancedOptionsReadyToClose：恒false，不绕过确认应用。|
|312|snapToDefaultClickableComponent|snapAdvancedDefaultComponent：基类计划，选ok并snap。|
|319|applyMovementKey|applyAdvancedMovementKey：激活dropdown时吞movement，否则真实base导航计划。|
|327|setScrollBarToCurrentIndex|setAdvancedScrollBarToCurrentIndex：源整数除法Height/Max(1,count-7)×index；末页特殊贴downArrow上方。|
|339|snapCursorToCurrentSnappedComponent|snapAdvancedCursor：dropdown右按钮、PlusMinusButton左64、InputListener右48、其他左48，源Y偏移；其他组件交base导航计划。|
|373|SetScrollFromY|setAdvancedScrollFromY：Float32比例/clamp/Lerp截断、更新scrollbar、仅Y变化shiny4；不另改源“按轨道总高”算法。|
|385|leftClickHeld|holdAdvancedLeftClick：forcePreventClose时禁；base计划，scrolling拖条，否则原slot相对坐标派发真实leaf。|
|401|getCurrentlySnappedComponent|getAdvancedSnappedComponent：当前component。|
|406|setCurrentlySnappedComponentTo|setAdvancedSnappedComponent：按真实本页组件ID查找，未找到null，再snap。|
|412|receiveKeyPress|receiveAdvancedKeyPress：raw snappy+gamepad优先当前snap对应leaf，否则held slot；保持完整源index判断，最后base key计划。|
|428|receiveScrollWheelAction|receiveAdvancedScrollWheel：force/dropdown阻断；base→有界上/下→shiny4→effective Snappy snap。|
|450|releaseLeftClick|releaseAdvancedLeftClick：锁未阻断才base→held leaf release→清held/scrolling。|
|464|IsDropdownActive|isAdvancedDropdownActive：原held index有效且kind dropdown；不自行改为clicked布尔。|
|473|downArrowPressed|pressAdvancedArrow(state,'down',p)：dropdown禁，scale还原、index++、退订textbox、设置scrollbar；外层负责边界。|
|484|UnsubscribeFromSelectedTextbox|unsubscribeAdvancedSelectedTextbox：真实Subscriber存在且等于本页某TextEntry handle才置null，不清其他界面的输入。|
|500|preWindowSizeChange|preAdvancedWindowSizeChange：缓存当前myID或-1、currentItemIndex到模块静态字段。|
|506|postWindowSizeChange|postAdvancedWindowSizeChange：effective Snappy时先对实际active menu发恢复ID计划，再恢复item index、scrollbar；保持源顺序。|
|516|upArrowPressed|pressAdvancedArrow(state,'up',p)：同down但index--。|
|527|receiveLeftClick|receiveAdvancedLeftClick：force锁直接return；下箭/上箭/条/轨道拖动并释放；clamp index；ok CloseAndApply并return；退订textbox后七slot双重几何命中派发并置held。source playSound参数未实际用于分支，保留未使用。|
|571|receiveRightClick|receiveAdvancedRightClick：源空方法无op。|
|575|performHoverAction|hoverAdvancedOptions：ok先hover；leaf或轨道内freeCursorDrag计划，即使force锁也保留；锁外清文本、非dropdown选hover index、同索引累计真实elapsed totalms≥500才parse tooltip、最后箭头/条hover。|
|628|draw|drawAdvancedOptions：实际graphics viewport dim→box→ok→End/FrontToBack AlphaBlend PointClamp→7leaf→End/Deferred→箭/轨道/条→可选tooltip→mouse，VM保留batch边界。|

## 全字段和常量

- L11 itemsPerPage7、L47 WINDOW_WIDTH800、L49 WINDOW_HEIGHT500 → ADVANCED_OPTIONS_CONSTANTS。
- L13 hoverText、L15 optionSlots、L17 currentItemIndex、L19 upArrow、L21 downArrow、L23 scrollBar、L25 okButton、L27 applySettingCallbacks、L29 tooltips、L31 ID_okButton10000、L33 scrolling、L35 options、L37 scrollBarBounds、L43 _lastHoveredIndex、L45 _hoverDuration、L51 initialMonsterSpawnAtValue、L53 optionsSlotHeld=-1 →同名state（后两下划线改为lastHoveredIndex/hoverDuration）。
- L39 _lastSelectedIndex、L41 _lastCurrentItemIndex →模块静态lastSelectedIndex/lastCurrentItemIndex，初值0，窗口变更跨实例恢复源行为。
- callbacks数组只存kind/index可检查描述；实际setter/typed choices保存在每snapshot独立WeakMap，避免序列化函数。options保留叶对象引用，不整页structuredClone破坏TextBox/按钮native绑定；仅实际leaf操作返回替换目标。tooltip用稳定option index表达源对象key。
- extra closed仅表示本适配器已完成close流程，不表示真实界面已退出；exitThisMenu intent仍须实际消费。

## Populate完整原设置内容

原15行（含标题/拆行label），9配置：bundleType Default/Remixed；YearOneCompletable；MineChests Default/Remixed；SpawnMonstersAtNight；difficultyModifier 1/.75/.5/.25；startingCabins（0..真实playerLimit-1）；cabinsSeparate；startingGameSeed；UseLegacyRandom。原enum值由getNewGameEnumValues真实提供，未假设项目已有原任务/矿洞/怪物生成。

怪物初值优先真实newGameSetupOptions存在值，否则全局spawnMonstersAtNight；close仅值变化才写newGameOption，保留原默认策略。

Seed TextBox真实configure numbersOnly=true/textLimit=9。源`val.Trim()`未赋回，适配未自行先改字符串。空串写null；其他从完整字符串开始尝试ulong解析，失败每次删末字符直到成功或空；全部失败保留原seed。`parseAdvancedGameSeed(text,current)`纯辅助返回此值。使用BigInt保证0..18446744073709551615准确，交宿主规范十进制字符串/null，不用JS Number损失64位；支持符号与TryParse合法空白，-0为0。配置seed不表示已经启动世界生成。

## 宿主契约

构造/事件都返回{state,intents}，draw另有draws；普通Add函数同形，native设置仅在CloseAndApply时执行。需要：

- `getNewGameSetting(key)/setNewGameSetting(key,value)`：bundleType、spawnMonstersAtNight、difficultyModifier、playerLimit、startingCabins、cabinsSeparate、startingGameSeed、useLegacyRandom。
- `getNewGameOption/hasNewGameOption/setNewGameOption`：YearOneCompletable、MineChests、SpawnMonstersAtNight。未绑定则明确OPTIONS_PROVIDER_REQUIRED，不虚构已建世界。
- `getNewGameEnumValues()->{bundleDefault,bundleRemixed,mineDefault,mineRemixed}`、`valueToString(value)`、`valuesEqual(a,b)`、loadString真实本地化；源字符串资源没有复制。
- 已有叶控件所有provider；TextEntry还需setTextEntryText/getTextEntryText/configureTextEntry(control,...),必须绑定真实TextBox，不靠snapshot中假文本替代焦点。
- `getMenuSettings()->{forcePreventClose,snappyMenus,rawSnappyMenus,gamepadControls}` 四者须boolean；snappyMenus指派生SnappyMenus，raw指字段snappyMenus，不能混淆。
- `dispatchOption(control,event,args)->{state,intents}`，`drawOption(control,{slotX,slotY,context})->{state,draws,intents}` 调用已适配真实leaf。没有叶分派不返回空成功。
- getKeyboardSubscriber/isTextEntrySubscriber/setKeyboardSubscriber真实焦点接口；hoverClickableTexture实际hover算法，getElapsedTotalMilliseconds真实单帧totalms。
- getUIViewport/getGraphicsViewport、getStandardTileSourceRect(46)、getCursorTexture/getStaminaTexture、parseText实际资源/布局；原素材不提供。

所有baseMenuOperation导航/组件列表/鼠标/freeCursorDrag/音效/exit计划需要真正菜单宿主消费；本批缺少原IClickableMenu基类引擎，不静默伪装该行为完成。JSON恢复会丢原生callback绑定，应重建菜单；不能把未绑定菜单当可应用配置。source CloseAndApply不是事务：前项setter成功、后项失败会留下前项效果，未承诺回滚。

## 唯一必要证明

`node /tmp/couplefit-advanced-options-proof.mjs` PASS：一次合成生命周期构造15行无写配置，验证UInt64截断回退、TextBox数字限制、分页/hover/绘制VM，close后按序真实setter生效、未更改初始怪物项不写、清callback/exit intent。`node --check game/ported/menus/advanced-game-options.mjs` PASS。没有新地图/新钱包/健康数据操作，没有扩展测试矩阵。
