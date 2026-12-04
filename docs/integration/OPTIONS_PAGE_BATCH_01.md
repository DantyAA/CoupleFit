# OptionsPage.cs：完整页面、平台选项、滚动与重绑生命周期

完整读取本地 `Stardew Valley/StardewValley.Menus/OptionsPage.cs`：**637 行 / 25451 字节**，SHA-256 `d95a0dd3b70d4f2652f70ade7f9bff31c5cc652c398d5d7d923f95251c668fd5`。覆盖 **1 构造器 + 25 方法（26主行为）、13字段（含2 static）、1常量**；另覆盖内部5个命名回调及3匿名流程。不复制原本地化台词/字体/图集，用户反编译参考不是开源授权。

新增 `game/ported/menus/options-page.mjs`，不改source-options、任何控件、main、存储或台账。先调查现source-options与全部options-*叶组件和ClickableComponents：直接调用既有Checkbox/DropDown/Slider/PlusMinus/Button/PlusMinusButton/InputListener/TextEntry，导航箭头复用ClickableTexture，未另造控件/设置数据库。TextBox/KeyboardDispatcher由root并行适配，本文件只用已冻结接口。

## 稳定 API / 网页设置页

- `createOptionsPage({x,y,width,height,options?},p) → state`。省略options构造全部源条件列表；提供真实自有控件列表可消费同页面引擎而不展示不适配的平台设置。每个控件需kind：element/checkbox/dropdown/slider/plusMinus/button/plusMinusButton/optionsInputListener/textEntry。
- `sourceOptionsPageCatalog(slotWidth,p)` 保留source顺序/whichOption编号/平台判定/26键位项；设置值初始化由各控件已存在source-options provider执行。未假造可用目录。
- `optionsPageEvent(state,event,p) → {state,intents}`，event.type为click/hold/release/wheel/key/hover/move/customSnap/snap/snapDefault/up/down/unsubscribe/preResize/postResize/action/screenshotDone/serverConfirm/serverClose/inviteClose/rightClick。鼠标坐标为真实页面像素Int32，click里的playSound与source一样未控制页面自播声音。
- `optionsPageRows(state)` 返回最多7个真实控件及slot坐标。**root网页优先用rows+自有DOM美术**；不必为网页加载source光标图集。对应 DOM 输入可转事件，也可直接接既有叶控件provider；viewport滚动保持currentItemIndex。
- `optionsPageView(state,p) → {state,rows,draws,intents}` 复用完整source控件draw计划，返回前/后SpriteBatch模式切换、箭头/runner/scrollbar/hover；actuallicensed texture与真实字体度量provider必须存在，不伪造原图。
- `optionsPageDropdownActive`、`optionsPageReadyToClose`、`getOptionsPageSnappedComponent` 为直接查询。重绑发生在真实tick时同tick禁止关闭。
- 整页只浅复制控件列表，保持按钮/TextBox **WeakMap原生绑定**，叶控件动作/绘制返回新state后替换对应项。不允许JSON/deepClone整个菜单再声称native绑定仍存在。页面是易失UI状态，不是持久账本。外部设置写入依各source-options provider实际执行，不在page内部写健康/农场存档。

## Provider / callback 契约

共用控件provider沿已交文档；页面额外：

- `getPageCapabilities() → {isMainInstance,localCoopJoinable,multiplayerMode,hasServer,serverLocalMultiplayer,hasNetworking,supportsInviteCodes,isMultiplayer,conventionMode,isLocalMultiplayer,language,canTakeScreenshots,canZoomScreenshots,canBrowseScreenshots,screenshotBusy}` 必须来自真实运行时，不用缺省假网络权限。自有options模式不调用该catalog provider。
- `loadString(key)`真实本地化。source zh/ru直接字符串改项目自有key Project_SmoothChineseFont/Project_ChineseDialogueFontSize/Project_AlternateRussianFont，不捆绑原目录台词；必须宿主提供，不静默显示假文案。
- `getForcePreventClose()`、`getTicks()`、`baseReadyToClose(state)`、`getNavigationSettings()`（snappyMenus/gamepadControls等沿叶控件）、`getKeyboardSubscriber()`真实值。`isTextBoxSubscriber(control,subscriber)`真实native绑定匹配。unsubscribe产生clear-keyboard-subscriber intent，宿主应即时消费焦点意图，再处理下一事件。
- `getExternalComponent(id)`真实其他菜单组件（null表示无），没有假外部邻居。base移动/按键/自定义导航以有序intent交给实际GUI；`setMousePosition`由宿主实施。
- InputListener用内部bridge读取当前page/options、替换reset后的列表并设置lastRebindTick，继续调用实际source-options修改和forcePreventClose provider；未复制键位冲突解析。
- `getCursorTexture()`/`getScreenshotButtonTexture()`真实自有纹理token；constructor几何引用source矩形，但DOM rows renderer不要求原图内容存在。
- offerInvite/showInviteCode action读取 `getServerStatus()→null|{connected}`；未连发server-connection-dialog带onConfirm动作/onClose恢复+snap；已连offer-invite或`getInviteCode()`真实结果。onConfirm须在实际连接成功后派发serverConfirm，不能收到回调名就伪造服务器连接。
- takeScreenshot/zoomScreenshot产生`set-flash-alpha1 → take-map-screenshot{scale,onDone,hudMessageType:6} → cameraNoise`。普通按钮禁用后，真实截图完成回调派发`screenshotDone{index}`重新启用；HUD文字仅实际capture返回非null时由宿主显示。缩放选项剥离%并按sourceTryParse失败25回退。页面未提供假截图或浏览磁盘权限。callback index必须匹配实际按钮。
- `preResize`额外返回`resizeMemory`，保存source两个static字段语义；`postResize{memory}`恢复source选中和currentIndex。若跨页面共享该static记忆，由宿主持有runtime，不暗存全局/写库。

## 构造完整流程

7槽及source几何、箭头/runner/scrollbar；通用checkbox/dropdown；main gamepad模式；host/local可加入co-op条件；非localserver权限/IP/farmhand；实际network邀请与code；实际多人ready status；声音主实例4slider与鱼咬音/打字/动物声；显示convention/main条件、vsync、UI75..150%步5、zoom75..200%步5、雪透明/闪屏/cursor；中俄字体；控制器与26键位listener；截图能力→普通busy按钮或4档缩放按钮→真实浏览文件夹能力。没有“网页没有权限但也画可用按钮”的fallback。

## 全成员图

|源行|成员|对应|
|---|---|---|
|11|itemsPerPage=7|OPTIONS_PAGE_ITEMS_PER_PAGE|
|13–37|11实例字段/2静态缓存|state同名；static缓存显式resizeMemory|
|39–247|OptionsPage(x,y,w,h)|createOptionsPage+sourceOptionsPageCatalog，完整条件列表/几何/回调|
|206–220|截图缩放匿名callback|action zoomScreenshot，真实capture intent/返回HUD/声音|
|226–246|TakeScreenshot/OnDone|action takeScreenshot/screenshotDone，busy禁用后实际完成恢复|
|249–256|readyToClose()|optionsPageReadyToClose，真实same-tick拒关优先|
|258–281|waitForServerConnection(Action)、OnClose/OnConfirm|pageAction+serverConfirm/serverClose，恢复与snap有序intent|
|283–286|offerInvite()|action offerInvite，真实server状态|
|288–300|showInviteCode()及OnClose|action showInviteCode/inviteClose，真实code|
|302–307|snapToDefaultClickableComponent()|snapDefault，base后选ID1并实际鼠标计划|
|309–315|applyMovementKey(direction)|move，dropdown active阻止base移动|
|317–344|customSnapBehavior(dir,region,id)|customSnap：6下滚/0上滚/顶部外部12348邻居，base调用顺序保留|
|346–356|setScrollBarToCurrentIndex()|scrollPosition，整数除法、最大downArrow边界|
|358–390|snapCursorToCurrentSnappedComponent()|snap内部，dropdown/input/plusMinusButton/default不同鼠标位置、外部base|
|392–415|leftClickHeld(x,y)|hold：强制关闭锁、base、scroll比例/声音或held控件局部坐标|
|417–420|getCurrentlySnappedComponent()|getOptionsPageSnappedComponent|
|422–426|setCurrentlySnappedComponentTo(id)|snap事件，真实component查找|
|428–442|receiveKeyPress(key)|key：snappy+gamepad选项、held fallback、leaf后base|
|444–464|receiveScrollWheelAction(dir)|wheel：强制关闭/dropdown锁、base/方向/限界/声音/snap|
|466–478|releaseLeftClick(x,y)|release：base→held局部坐标release→held-1/scroll false；force保留|
|480–487|IsDropdownActive()|optionsPageDropdownActive，source held类别判断|
|489–498|downArrowPressed()|down/arrow：dropdown锁、unsubscribe/resetScale/index++/滚动条|
|500–514|UnsubscribeFromSelectedTextbox()|unsubscribe，真实keyboard subscriber/native textBox匹配|
|516–520|preWindowSizeChange()|preResize，null选中-1和currentIndex|
|522–530|postWindowSizeChange()|postResize，snappy实际activeMenu选中请求/恢复index/滚动条|
|532–541|upArrowPressed()|up/arrow：同下箭头顺序但index--|
|543–580|receiveLeftClick(x,y,playSound)|click：箭头/拖动/runner即点即释放、index clamp、unsubscribe、slot+leaf双命中|
|582–584|receiveRightClick(...)|rightClick有意无操作，源空实现|
|586–607|performHoverAction(x,y)|hover：leaf/runner释放freeCursorDrag、force锁、箭头缩放|
|609–636|draw(batch)|optionsPageView，7leaf原draw、sort切换、runner/arrows/hover VM|

## 唯一必要证明 / 状态

一次综合纯链 PASS：真实现Checkbox一次设置写入/原输入不变；9控件列表7槽滚动；dropdown active阻止滚轮；same-tick重绑禁止关闭；真实Button WeakMap action→截图禁用/完成恢复，输入快照不被改。`node --check` PASS。未跑矩阵或重复浏览器。

**adapter-ready，完整网页设置页尚未正式接入。** root已有部分DOM Checkbox/Button，不冒称所有native/网络/截图权限与TextBox已上线。实际平台写设置、native焦点/IME、服务器/邀请、屏幕capture、外部GUI导航/renderer均显式宿主依赖；不能用空函数标完成。未存任何健康数据，不创建第二设置库。source保留的过界snap/列表短于7拖动等边界不被暗改为新的用户规则；宿主传稳定真实列表/几何并按意图顺序执行。
