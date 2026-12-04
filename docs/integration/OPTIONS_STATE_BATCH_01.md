# Options.cs 完整设置状态与依赖适配

状态：纯 adapter-only。新增 `game/ported/options/source-options.mjs`；未改主端、真实设置存储、台账、健康评分或数据库。父端先前已消费控件不等于本类所有平台能力上线。复用已有 Options 菜单统一 provider 与状态/VM 模式，不新造菜单或浏览器设置。源反编译可读不等于开源授权；不复制原字体、图集、文字目录或平台网络实现。

源：`../StardewValleyDecompiled/Stardew Valley/StardewValley/Options.cs`，2146行、48167字节，SHA256 `cc2a0f9c2ef1d683eebf00a8879c96bdbbd1d636f0dc860b740fc9c38d77fc6c`。

完整统计：35个行为入口（1构造器、34方法，其中Windowed两个重载），8属性，82实例字段（含1 XmlSerializer依赖句柄），77常量，2枚举各3项。所有字段与常量清单在末尾自动按实际源行号列出，不以API数量冒充源数量。

## 全方法映射

| 行 | 源入口 | 执行适配与真实边界 |
|---|---|---|
|571|Options()|createSourceOptions(p)：C#字段初值+键位数组，再setSourceOptionsToDefaults，返回state/intents，不执行原游戏副作用。|
|577|GetFilePathForDefaultOptions|getSourceDefaultOptionsPath：真实getAppDataFolder与combinePath；不默认指向项目健康数据。|
|582|LoadDefaultOptions|loadSourceDefaultOptions：仅主实例读取provider、捕获真实IO/反序列化失败；按反射公有字段排除DontLoad/XmlIgnore，再设置可读写hardwareCursor。|
|621|SaveDefaultOptions|saveSourceDefaultOptions：先清optionsDirty，非主实例跳过；显式writeDefaultOptions(path,typedRecord)，失败saved:false。真实XML编码由provider负责，无provider明确拒绝。|
|644|platformClampValues|platformClampSourceOptions：源空方法，克隆无效果，不擅自加浏览器clamp。|
|648|getFirstKeyboardKeyFromInputButtonList|firstSourceKeyboardKey：跳过None/0，其余首项；无项None。|
|660|reApplySetOptions|reapplySourceOptions：lightingQuality8与applied不符才refreshWindowSettings，再setMouseVisible。|
|671|setToDefaults|setSourceOptionsToDefaults：源设置值、末个真实SupportedDisplayMode、当前options身份触发forceSnap、windowSizeChange；不重置源未赋值的字段/键位。|
|725|setControlsToDefault|setSourceControlsToDefault：完整源InputButton列表，保留双键位与左右鼠标区别。|
|841|getNameOfOptionFromIndex|sourceOptionName：0..6真实loadString源key，其他空文本。|
|856|changeCheckBoxOption|changeSourceCheckbox：完整源case；0运行、26硬件鼠标、37窗口变更、32存在server才lobby、44字体计划；所有including未知which均dirty。源4/5无更改分支，未擅补。|
|947|changeSliderOption|changeSourceSlider：音乐/音效/环境/脚步volume，snow、dialogue scale，源zoom/UI特殊步进与dirty；不自动套minZoom常量改变源规则。|
|1019|loadChineseFonts|sourceChineseFontPlan：实际字体与SpriteText zh加载计划，不提供原字体。|
|1035|setBackgroundMode|setSourceBackgroundMode：Standard清两项、Graphical只showMenu=true保留clear、None clear=true/menu=false。|
|1053|setStowingMode|setSourceStowingMode：off/gamepad/both，未知保留。|
|1069|setSlingshotMode|setSourceSlingshotMode：仅legacy真，其余假。|
|1081|setBiteChime|setSourceBiteChime：严格C#int解析，失败-1，实际player字段intent，不伪装为Options自有字段。|
|1093|setGamepadMode|setSourceGamepadMode：三值转换，再startup preferences加载/保存计划，标源catch IO。|
|1119|setMoveBuildingPermissions|setSourceMoveBuildingPermissions：off/on/owned映射真实team权限intent，未知无op；非本地bool授权。|
|1135|setServerMode|setSourceServerMode：offline disable+disconnect并return；friends/invite隐私；无server/client才startServer，server存在setPrivacy，client存在不启动。只返回平台计划，不声称联机建立。|
|1162|setWindowedOption(string)|setSourceWindowedOption：Windowed/Fullscreen/Windowed Borderless到1/2/0，其他无op。|
|1178|setWindowedOption(int)|同函数：实际graphics状态重算，完整三模式分支、cursor与两种fullscreen切换区别，真实displayIndex及偏好写计划；未知mode保留-1偏好值如源。|
|1242|changeDropDownOption|changeSourceDropDown：背景、UI/zoom百分比、分辨率、窗口、server、stow/gamepad/team/slingshot/bite所有源case；sourcezoom会随机重排雨/可选debris；分辨率真实graphics changes计划。|
|1320|isKeyInUse|sourceIsKeyInUse：仅源getAll列表，不自行包含cancel/tmp。|
|1332|getAllUsedInputButtons|sourceAllUsedInputButtons：准确源顺序，含12槽和toolbar/emote，不去重。|
|1363|setCheckBoxToProperValue|initializeSourceCheckbox：返回state/control；源4会更新fullscreen；5/16/26/27特定grey；未知不覆盖。|
|1479|setPlusMinusToProperValue|initializeSourcePlusMinus：18/39来源desired，Float32×100再银行家舍入、首个相同百分比，没命中保留selected。|
|1512|setSliderToProperValue|initializeSourceSlider：所有源音量/scale/zoomcase与Float32截断；未知保留value。|
|1543|doesInputListContain|sourceInputListContains：InputButton.key相等，不把鼠标按钮变键位字符串。|
|1555|changeInputListenerValue|changeSourceInputListener：源case只替首项保留第二键/鼠标；cancel9无case如源；未知仍dirty，无自行重复键拒绝。|
|1638|setInputListenerToProperValue|initializeSourceInputListener：清buttonNames再按实际inputButtonToString provider；源8/9无项。|
|1899|setDropDownToProperValue|initializeSourceDropDown：9/6/13/28/38/41/42/31/40全分支；真实startup、display、player、SDK/team上下文；Add不清原数组，真实日志intent。|
|2120|isCurrentlyWindowedBorderless|isSourceWindowedBorderless：实际graphics.isFullScreen && !hardwareModeSwitch。|
|2129|isCurrentlyFullscreen|isSourceFullscreen：实际graphics.isFullScreen && hardwareModeSwitch。|
|2138|isCurrentlyWindowed|isSourceWindowed：非上述两种。|

## 8属性与协议

- L446 hardwareCursor → sourceHardwareCursor / setSourceHardwareCursor：local multiplayer读false，内部_hardwareCursor仍可保存。
- L462 lightingQuality → sourceLightingQuality固定8。
- L465 zoomLevel → sourceZoomLevel：截屏用base，不截屏Float32乘zoomModifier。
- L478 desiredBaseZoomLevel → sourceDesiredBaseZoomLevel/setSourceDesiredBaseZoomLevel：local-coop或非main用localCoop，否则single。
- L502 desiredUIScale → sourceDesiredUIScale/setSourceDesiredUIScale：gameMode非3读1且写无op，其他按同co-op分流。
- L533 uiScale → sourceUIScale：baseUIScale×zoomModifier。
- L535 allowStowing → sourceAllowStowing：Off假、GamepadOnly需gamepad，实际SteamHelper+SteamDeck且左鼠标pressed禁用；其他枚举真。
- L559 SnappyMenus → sourceSnappyMenus：raw snappy+gamepad且左右鼠标都没按。大小写SnappyMenus派生与raw snappyMenus不相同。

### 序列化

`serializeSourceOptions`输出公有可序列化字段和可读写hardwareCursor。readonly scalar属性不写XML记录；`baseZoomLevel/baseUIScale/optionsDirty`与serializer句柄均排除。别名singlePlayerBaseZoomLevel→zoomLevel、singlePlayerDesiredUIScale→uiScale。DontLoad列表9项仍可保存，但LoadDefaultOptions不覆盖：ipConnectionsEnabled、enableServer、enableFarmhandCreation、gamepadMode、singlePlayerBaseZoomLevel、localCoopBaseZoomLevel、singlePlayerDesiredUIScale、localCoopDesiredUIScale、serverPrivacy。

`readDefaultOptions(path)`须返回已按Options类型解析的记录/null，不能任意JSON伪装XML成功；`writeDefaultOptions(path,record)`执行实际序列化/写入，宿主无原XML实现时不宣称兼容原存档。defaultSettingsSerializer字段由这两个真实provider承接，不保存函数。

### 平台上下文/菜单桥

`getContext()`提供真实的isMainInstance/isCurrentOptions/isLocalMultiplayer、gameMode、zoomModifier、takingMapScreenshot、mouseLeftPressed/mouseRightPressed、isSteamHelper/isSteamDeck、graphics{isFullScreen,hardwareModeSwitch}、displayIndex、hasServer/hasClient/hasSDKNetworking、hasDebrisWeather、biteChime、farmhandsCanMoveBuildings、lastCursorMotionWasMouse。只在对应源分支读取；无对应环境应明确未绑定，不能拿enableServer布尔当实际server。

`getSupportedDisplayModes()->[{width,height}]`必须真实且非空；首构造使用末个，与源不自行排序。`readStartupPreferences({async:false,applyLanguage:false})`真实返回preferences或IO抛错，函数缺失先拒绝，不伪装为IO失败。`loadString(key)`、`inputButtonToString(button)`显式真实本地化，原资源未复制。

新增 `sourceOptionsMenuProviders({readState,writeState,applyIntents,navigationMode,...p})` 供现控件立即消费：初始化返回control，修改保存state并把全部平台intents送真实消费器。navigationMode='effective'给DropDown（源SnappyMenus），Slider/PlusMinus须传'raw'（源snappyMenus字段）。两种不可混淆。未消费平台intent不算平台执行完成，缺少read/write/apply函数拒绝。

源没有独立移动触屏/网页触摸策略，本批未编造触屏设置；鼠标左右按钮与本地分屏回退已照源保留。所有bool字段为原设置数据，不具有团队/网络/系统权限。音量只游戏音频，不碰减脂评分。

## 唯一必要证明

`node /tmp/couplefit-source-options-proof.mjs` PASS：真实菜单checkbox桥→状态/运行intent；重绑首键保留第二鼠标；默认文件排除9项；序列化zoom别名；server目录按真实无SDK/无server显示offline/online；offline仅disconnect计划且不改输入。`node --check game/ported/options/source-options.mjs` PASS。一次合成生命周期，无私有健康数据，无扩展矩阵。

## 全字段、常量源行索引

| 行 | 声明 | 适配 |
|---|---|---|
|32|public float minZoom|SOURCE_OPTIONS_CONSTANTS|
|34|public float maxZoom|SOURCE_OPTIONS_CONSTANTS|
|36|public float minUIZoom|SOURCE_OPTIONS_CONSTANTS|
|38|public float maxUIZoom|SOURCE_OPTIONS_CONSTANTS|
|40|public int toggleAutoRun|SOURCE_OPTIONS_CONSTANTS|
|42|public int musicVolume|SOURCE_OPTIONS_CONSTANTS|
|44|public int soundVolume|SOURCE_OPTIONS_CONSTANTS|
|46|public int toggleDialogueTypingSounds|SOURCE_OPTIONS_CONSTANTS|
|48|public int toggleFullscreen|SOURCE_OPTIONS_CONSTANTS|
|50|public int screenResolution|SOURCE_OPTIONS_CONSTANTS|
|52|public int showPortraitsToggle|SOURCE_OPTIONS_CONSTANTS|
|54|public int showMerchantPortraitsToggle|SOURCE_OPTIONS_CONSTANTS|
|56|public int menuBG|SOURCE_OPTIONS_CONSTANTS|
|58|public int toggleFootsteps|SOURCE_OPTIONS_CONSTANTS|
|60|public int alwaysShowToolHitLocationToggle|SOURCE_OPTIONS_CONSTANTS|
|62|public int hideToolHitLocationWhenInMotionToggle|SOURCE_OPTIONS_CONSTANTS|
|64|public int windowMode|SOURCE_OPTIONS_CONSTANTS|
|66|public int pauseWhenUnfocused|SOURCE_OPTIONS_CONSTANTS|
|68|public int pinToolbar|SOURCE_OPTIONS_CONSTANTS|
|70|public int toggleRumble|SOURCE_OPTIONS_CONSTANTS|
|72|public int ambientOnly|SOURCE_OPTIONS_CONSTANTS|
|74|public int zoom|SOURCE_OPTIONS_CONSTANTS|
|76|public int zoomButtonsToggle|SOURCE_OPTIONS_CONSTANTS|
|78|public int ambientVolume|SOURCE_OPTIONS_CONSTANTS|
|80|public int footstepVolume|SOURCE_OPTIONS_CONSTANTS|
|82|public int invertScrollDirectionToggle|SOURCE_OPTIONS_CONSTANTS|
|84|public int snowTransparencyToggle|SOURCE_OPTIONS_CONSTANTS|
|86|public int screenFlashToggle|SOURCE_OPTIONS_CONSTANTS|
|88|public int toggleHardwareCursor|SOURCE_OPTIONS_CONSTANTS|
|90|public int toggleShowPlacementTileGamepad|SOURCE_OPTIONS_CONSTANTS|
|92|public int stowingModeSelect|SOURCE_OPTIONS_CONSTANTS|
|94|public int toggleSnappyMenus|SOURCE_OPTIONS_CONSTANTS|
|96|public int toggleIPConnections|SOURCE_OPTIONS_CONSTANTS|
|98|public int serverMode|SOURCE_OPTIONS_CONSTANTS|
|100|public int toggleFarmhandCreation|SOURCE_OPTIONS_CONSTANTS|
|102|public int toggleShowAdvancedCraftingInformation|SOURCE_OPTIONS_CONSTANTS|
|104|public int toggleMPReadyStatus|SOURCE_OPTIONS_CONSTANTS|
|106|public int mapScreenshot|SOURCE_OPTIONS_CONSTANTS|
|108|public int toggleVsync|SOURCE_OPTIONS_CONSTANTS|
|110|public int gamepadModeSelect|SOURCE_OPTIONS_CONSTANTS|
|112|public int uiScaleSlider|SOURCE_OPTIONS_CONSTANTS|
|114|public int moveBuildingPermissions|SOURCE_OPTIONS_CONSTANTS|
|116|public int slingshotModeSelect|SOURCE_OPTIONS_CONSTANTS|
|118|public int biteChime|SOURCE_OPTIONS_CONSTANTS|
|120|public int toggleMuteAnimalSounds|SOURCE_OPTIONS_CONSTANTS|
|122|public int toggleUseChineseSmoothFont|SOURCE_OPTIONS_CONSTANTS|
|124|public int dialogueFontToggle|SOURCE_OPTIONS_CONSTANTS|
|126|public int toggleUseAlternateFont|SOURCE_OPTIONS_CONSTANTS|
|128|public int input_actionButton|SOURCE_OPTIONS_CONSTANTS|
|130|public int input_cancelButton|SOURCE_OPTIONS_CONSTANTS|
|132|public int input_useToolButton|SOURCE_OPTIONS_CONSTANTS|
|134|public int input_moveUpButton|SOURCE_OPTIONS_CONSTANTS|
|136|public int input_moveRightButton|SOURCE_OPTIONS_CONSTANTS|
|138|public int input_moveDownButton|SOURCE_OPTIONS_CONSTANTS|
|140|public int input_moveLeftButton|SOURCE_OPTIONS_CONSTANTS|
|142|public int input_menuButton|SOURCE_OPTIONS_CONSTANTS|
|144|public int input_runButton|SOURCE_OPTIONS_CONSTANTS|
|146|public int input_chatButton|SOURCE_OPTIONS_CONSTANTS|
|148|public int input_journalButton|SOURCE_OPTIONS_CONSTANTS|
|150|public int input_mapButton|SOURCE_OPTIONS_CONSTANTS|
|152|public int input_slot1|SOURCE_OPTIONS_CONSTANTS|
|154|public int input_slot2|SOURCE_OPTIONS_CONSTANTS|
|156|public int input_slot3|SOURCE_OPTIONS_CONSTANTS|
|158|public int input_slot4|SOURCE_OPTIONS_CONSTANTS|
|160|public int input_slot5|SOURCE_OPTIONS_CONSTANTS|
|162|public int input_slot6|SOURCE_OPTIONS_CONSTANTS|
|164|public int input_slot7|SOURCE_OPTIONS_CONSTANTS|
|166|public int input_slot8|SOURCE_OPTIONS_CONSTANTS|
|168|public int input_slot9|SOURCE_OPTIONS_CONSTANTS|
|170|public int input_slot10|SOURCE_OPTIONS_CONSTANTS|
|172|public int input_slot11|SOURCE_OPTIONS_CONSTANTS|
|174|public int input_slot12|SOURCE_OPTIONS_CONSTANTS|
|176|public int input_toolbarSwap|SOURCE_OPTIONS_CONSTANTS|
|178|public int input_emoteButton|SOURCE_OPTIONS_CONSTANTS|
|180|public float defaultZoomLevel|SOURCE_OPTIONS_CONSTANTS|
|182|public int defaultLightingQuality|SOURCE_OPTIONS_CONSTANTS|
|184|public float defaultSplitScreenZoomLevel|SOURCE_OPTIONS_CONSTANTS|
|186|public bool autoRun|state.autoRun|
|188|public bool dialogueTyping|state.dialogueTyping|
|190|public bool showPortraits|state.showPortraits|
|192|public bool showMerchantPortraits|state.showMerchantPortraits|
|194|public bool showMenuBackground|state.showMenuBackground|
|196|public bool playFootstepSounds|state.playFootstepSounds|
|198|public bool alwaysShowToolHitLocation|state.alwaysShowToolHitLocation|
|200|public bool hideToolHitLocationWhenInMotion|state.hideToolHitLocationWhenInMotion|
|202|public bool pauseWhenOutOfFocus|state.pauseWhenOutOfFocus|
|204|public bool pinToolbarToggle|state.pinToolbarToggle|
|206|public bool mouseControls|state.mouseControls|
|208|public bool gamepadControls|state.gamepadControls|
|210|public bool rumble|state.rumble|
|212|public bool ambientOnlyToggle|state.ambientOnlyToggle|
|214|public bool zoomButtons|state.zoomButtons|
|216|public bool invertScrollDirection|state.invertScrollDirection|
|218|public bool screenFlash|state.screenFlash|
|220|public bool showPlacementTileForGamepad|state.showPlacementTileForGamepad|
|222|public bool snappyMenus|state.snappyMenus|
|224|public bool showAdvancedCraftingInformation|state.showAdvancedCraftingInformation|
|226|public bool showMPEndOfNightReadyStatus|state.showMPEndOfNightReadyStatus|
|228|public bool muteAnimalSounds|state.muteAnimalSounds|
|230|public bool vsyncEnabled|state.vsyncEnabled|
|232|public bool fullscreen|state.fullscreen|
|234|public bool windowedBorderlessFullscreen|state.windowedBorderlessFullscreen|
|236|public bool showClearBackgrounds|state.showClearBackgrounds|
|238|public bool useChineseSmoothFont|state.useChineseSmoothFont|
|240|public bool useAlternateFont|state.useAlternateFont|
|243|public bool ipConnectionsEnabled|state.ipConnectionsEnabled|
|246|public bool enableServer|state.enableServer|
|249|public bool enableFarmhandCreation|state.enableFarmhandCreation|
|251|protected bool _hardwareCursor|state._hardwareCursor|
|253|public ItemStowingModes stowingMode|state.stowingMode|
|256|public GamepadModes gamepadMode|state.gamepadMode|
|258|public bool useLegacySlingshotFiring|state.useLegacySlingshotFiring|
|260|public float musicVolumeLevel|state.musicVolumeLevel|
|262|public float soundVolumeLevel|state.soundVolumeLevel|
|264|public float footstepVolumeLevel|state.footstepVolumeLevel|
|266|public float ambientVolumeLevel|state.ambientVolumeLevel|
|268|public float snowTransparency|state.snowTransparency|
|270|public float dialogueFontScale|state.dialogueFontScale|
|273|public float baseZoomLevel|state.baseZoomLevel|
|277|public float singlePlayerBaseZoomLevel|state.singlePlayerBaseZoomLevel|
|280|public float localCoopBaseZoomLevel|state.localCoopBaseZoomLevel|
|284|public float singlePlayerDesiredUIScale|state.singlePlayerDesiredUIScale|
|287|public float localCoopDesiredUIScale|state.localCoopDesiredUIScale|
|290|public float baseUIScale|state.baseUIScale|
|292|public int preferredResolutionX|state.preferredResolutionX|
|294|public int preferredResolutionY|state.preferredResolutionY|
|297|public ServerPrivacy serverPrivacy|state.serverPrivacy|
|299|public InputButton[] actionButton|state.actionButton|
|305|public InputButton[] cancelButton|state.cancelButton|
|310|public InputButton[] useToolButton|state.useToolButton|
|316|public InputButton[] moveUpButton|state.moveUpButton|
|321|public InputButton[] moveRightButton|state.moveRightButton|
|326|public InputButton[] moveDownButton|state.moveDownButton|
|331|public InputButton[] moveLeftButton|state.moveLeftButton|
|336|public InputButton[] menuButton|state.menuButton|
|342|public InputButton[] runButton|state.runButton|
|347|public InputButton[] tmpKeyToReplace|state.tmpKeyToReplace|
|352|public InputButton[] chatButton|state.chatButton|
|358|public InputButton[] mapButton|state.mapButton|
|363|public InputButton[] journalButton|state.journalButton|
|368|public InputButton[] inventorySlot1|state.inventorySlot1|
|373|public InputButton[] inventorySlot2|state.inventorySlot2|
|378|public InputButton[] inventorySlot3|state.inventorySlot3|
|383|public InputButton[] inventorySlot4|state.inventorySlot4|
|388|public InputButton[] inventorySlot5|state.inventorySlot5|
|393|public InputButton[] inventorySlot6|state.inventorySlot6|
|398|public InputButton[] inventorySlot7|state.inventorySlot7|
|403|public InputButton[] inventorySlot8|state.inventorySlot8|
|408|public InputButton[] inventorySlot9|state.inventorySlot9|
|413|public InputButton[] inventorySlot10|state.inventorySlot10|
|418|public InputButton[] inventorySlot11|state.inventorySlot11|
|423|public InputButton[] inventorySlot12|state.inventorySlot12|
|428|public InputButton[] toolbarSwap|state.toolbarSwap|
|433|public InputButton[] emoteButton|state.emoteButton|
|439|public bool optionsDirty|state.optionsDirty|
|442|private XmlSerializer defaultSettingsSerializer|readDefaultOptions/writeDefaultOptions provider|
|444|private int appliedLightingQuality|state.appliedLightingQuality|
|462|public int lightingQuality|state.lightingQuality|
|533|public float uiScale|state.uiScale|

L18 ItemStowingModes={Off0,GamepadOnly1,Both2}；L25 GamepadModes={Auto0,ForceOn1,ForceOff2}。InputButton canonical state为{key,mouseLeft,mouseRight}，Keys.None使用字符串None，键名到真实平台key由输入宿主绑定，不虚构系统keycode。
