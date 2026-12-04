# GameMenu 可执行核心批次 01

来源为用户本地反编译文件，不称开源，不引入原作贴图、页面内容、图标或翻译文本。新增 `game/ported/menus/game-menu.mjs`，未修改正式入口、共享存档或健康数据。

## 完整读取证据

- 源：`Stardew Valley/StardewValley.Menus/GameMenu.cs`
- 全文 587 行 / 17,308 bytes；SHA-256 `59bd656816bb1373711eb1f878515cd8a31e588f617ad0f0783343c652e56137`。
- 2 个构造器、25 个方法，均见下表；31 个字段（11 个 static readonly int、10 个 region const、7 个实例字段、2 个 static bool、1 个翻译表）。无行为属性。
- 复用现 `createClickableMenu/clickableMenuEvent/clickableMenuView/clickableMenuMouseView`、`createClickableComponent/clickableContainsPoint`，InventoryPage/OptionsPage 的真实 ready 核心；不另造页面/库存/输入系统。

## 稳定宿主契约

`createGameMenu({id,startingTab?,extra?,playOpeningSound?,session?}, p) -> {state,intents}`。

`changeGameMenuTab(state,index,{playSound?},p)`、`gameMenuEvent(state,event,p)` 均返回新状态/intents。查询：`getCurrentGameMenuPage`、`gameMenuReadyToClose`、`getGameMenuTabNumber/Label`、`gameMenuGamepadControlsImplemented`；绘制 `gameMenuView -> plans[]`。

state 保留基础 ClickableMenu 字段与 `pages:[{kind,state}]`、10 tabs、currentTab、lastOpenedNonMapTab、hoverText、descriptionText、invisible、session。源 static forcePreventClose/bundleItemHovered 放在显式 session；创建时 force 重置 false，bundle 保留。宿主若多个菜单共享会话应同步 session，模块不偷偷写全局。

必需 provider：

- `baseProviders`：既有 ClickableMenu 所需真实 providers；关闭时注入本菜单的 ready，避免手持物品丢失。
- `getMenuContext()`：uiWidth/uiHeight/language/activeMenuId；`getNavigationSettings()`：snappyMenus/showMenuBackground/showClearBackgrounds/hardwareCursor。
- `createPage(name,{x,y,width,height})->{state,intents}`：全部 10 页真实工厂。缺页明确抛 `GAME_MENU_PAGE_FACTORY_REQUIRED` 或 provider required，不能给空成功页。Skills/Social/Animals/Powers/Collections/Exit 不由本批伪造；可在项目 UI 隐藏未接入入口，但源核心槽位不删减。
- `pageEvent({kind,state}, sourceMethodName, args)->{state,intents,value?}`：委托现 InventoryPage/OptionsPage/MapPage 等适配器；构造/切页调用 populate，页状态必须含 allClickableComponents。源方法名保留，宿主映射到现 pageEvent 类型，不复制页面实现。
- `pageReadyToClose(page)` 供除 Inventory/Options 外页面；Options 用 `getPageProviders('options')`，直接调用既有 ready；Inventory 直接使用真实 cursorSlotItem 检查。
- `refreshBundlesIngredientsInfo()->intents[]`：真实社区/项目同义资料刷新；没有世界能力需明确拒绝，不能空函数冒充源调用。
- `inputContains(group,key)`、`baseCleanup(state)->intents[]`、`getOptionsDirty()`；`baseAutomaticSnap(state,event)` 只用于源 GetCurrentPage=null 的 fallback。
- view：`pageView(page)->plans[]`、`pageShouldDrawCloseButton(page)`、`getTabAsset(name,sourceRect)->项目合法素材句柄`、`getMiniPortrait()`。sourceRect 只是布局对照，不授权原作 atlas；原图集从未复制。

事件：changeTab/index；setSession/forcePreventClose/bundleItemHovered；automaticSnap/direction/oldRegion/oldId；snapDefault/getSnapped/setSnapped/id；gamepad/button；setupGamepad；click/rightClick/hover/release/hold 坐标；wheel/direction；update/time；key/key；emergency；cleanup。基类→页面调用顺序按源。`value` 用于 getSnapped。

地图 trigger 发 `{type:'replace-game-menu',startingTab:4|2}`，宿主实际构造替换，不冒充同一页 changeTab。dirty options 发 `{type:'save-default-options',awaitRequired:true}`，宿主必须等待真实持久写并处理失败；本纯核心不承诺已保存。关闭仅退出菜单意图，不改 farm/健康。

## 逐成员映射

|源行/成员|实际适配与依赖|
|---|---|
|12–50 tab readonly/region constants|GAME_MENU_TABS、GAME_MENU_TAB_NAMES、tabs.myID12340..12349；numberOfTabs=9 保留最后索引语义|
|52–85 状态/翻译表|currentTab0、lastNonMap0、字符串空、数组空、invisible false；显式session；原翻译 key 到 loadString，不复制文本|
|87 ctor(bool)|createGameMenu：居中880×680、10页尺寸/语言分支、tab坐标/邻居/不可变标志、开场声、bundle刷新、populate追加tabs/snappy|
|203 AddTabsToClickableComponents|addGameMenuTabsToPage；原追加、不去重；必须已存在组件列表|
|208 ctor(startingTab,extra,bool)|构造后静音切页；options extra=-1 不设置，其余赋 currentItemIndex|
|218 automaticSnapBehavior|automaticSnap；有当前页委托，否则显式baseAutomaticSnap|
|230 snapToDefaultClickableComponent|snapDefault；原 currentTab<count 条件保留|
|238 receiveGamePadButton|gamepad，先base；地图L/R实例替换；其他页 ready 后左右切；非trigger派发页面|
|271 setUpForGamePadMode|setupGamepad，base后页|
|280 getCurrentlySnappedComponent|getSnapped/value，页面权威|
|285 setCurrentlySnappedComponentTo|setSnapped/id，页面权威|
|290 receiveLeftClick|Collections letterviewer存在跳过base；非invisible/非force且ready才切tab；其余派发页面，原省略playSound参数|
|310 getLabelOfTabFromIndex|getGameMenuTabLabel；原动物条目缺失返回空|
|319 receiveRightClick|rightClick派发页面，原省略playSound参数|
|324 receiveScrollWheelAction|wheel：base→page|
|330 performHoverAction|hover：base→清hover→page→tab首命中；保留命中freeCursor意图|
|345 getTabNumberFromName|getGameMenuTabNumber：10名，未知-1|
|384 update|update：base→page，不推进游戏时间或健康时钟|
|390 releaseLeftClick|release：base→page|
|396 leftClickHeld|hold：base→page|
|402 readyToClose|gameMenuReadyToClose：force优先挡住，再实际页ready|
|411 changeTab|changeGameMenuTab：map invisible/width+=128，普通页width重置880并记last；close重新定位、声、populate/邻居/snap|
|440 GetCurrentPage|getCurrentGameMenuPage：非法索引null|
|449 setTabNeighborsForCurrentPage|setGameMenuTabNeighbors：inventory0..9，exit535，其余-99999；同步组件tab引用的值语义|
|474 draw|gameMenuView：遮罩/当前页框尺寸、tab batch、选中下移8、特殊动物/powers区域、skills肖像、页、hover、close条件、mouse条件|
|558 areGamePadControlsImplemented|gameMenuGamepadControlsImplemented false，源确实如此|
|563 receiveKeyPress|key：menu绑定且ready发退出+bigDeSelect，然后仍派发page key，不提前return|
|573 emergencyShutDown|emergency：base→page；页负责实际恢复/退出|
|579 cleanupBeforeExit|cleanup：baseCleanup后 optionsDirty才save-default-options可等待意图|

## 边界与差异

- 保留源动物 tab 的实际构造 label，但静态 label 查询表漏动物；exit重复初始化无可观察差异，只保留一个键。
- 保留重复直接 changeTab(map) 时 width 每次+128；普通页重置。公开索引越界明确 RangeError，而非 C#数组异常。
- C# tabs 与页组件共享对象引用；JSON快照在切页后把tab邻居同步回组件，避免手柄导航失联。页面重建组件必须交回真实列表。
- draw 只描述合法素材/真实人物渲染依赖，未宣称原图集或所有页面已接入。没有 UI DOM、新常驻按钮、网络/存档写入。
- 真正页面构造/行为、社区资料、输入绑定、绘制资产、选项保存失败与重试都由实际 host 提供。源析构无异步保存机制，本模块 `awaitRequired` 明确要求项目宿主实际等待，未 spawn 假线程。

## 唯一必要证明

一次 node 合成生命周期已通过：10槽/法语Options宽1072、真实Inventory手持物ready挡切页、清空后点击Options并调用真实Options ready、map trigger替换、tab邻居、普通页宽恢复、Escape退出后仍页转发、dirty保存意图、10图标VM、缺页工厂拒绝。fixture页事件只验证编排，不冒称未实现页已上线。`node --check game/ported/menus/game-menu.mjs` 通过。未新增测试矩阵，未触碰私人健康数据。
