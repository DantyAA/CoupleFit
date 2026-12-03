# QuestLog.cs：纯交互状态与视图模型

完整读取本地 `../StardewValleyDecompiled/Stardew Valley/StardewValley.Menus/QuestLog.cs`：**777行、26个构造器/方法**。SHA-256：`26d04879377936ff70318954d9c8d5014b60cb7fdb7fe02ab22312a6166e0bbc`。

新模块 `game/ported/quests/quest-log-menu.mjs` 复用现有 `createQuestInterface` 和实际Quest快照。它只返回新菜单状态、任务快照与宿主意图，没有DOM、存储、钱包、健康数据写入。原图集/字体/原版本地化不在交付中；公开反编译代码不能据此声称开源授权。正式项目UI可使用既有自有风格，本模块提供源交互与布局语义，不复制源UI图像。

## 正式契约

```js
const c = {
  loadString: (key,...args) => actualLocalization(key,...args),
  parseText: (text,width) => actualWrap(text,width),
  measureText: text => actualFontMeasure(text), // {x,y} 或 {width,height}
  spriteTextWidth: text => actualTitleFontWidth(text),
  questProviders: actualQuestProviders
};
let {state,intents} = createQuestLogMenu({
  questLog: actualQuestSnapshots, specialOrders: [],
  viewport: {width:actualWidth,height:actualHeight},
  language:'zh', snappyMenus:false
}, c);
({state,intents} = dispatchQuestLogMenu(state,{type:'select',index:0},c));
const projected = getQuestLogMenuView(state,c);
state = projected.state; // 保留lazy任务读取与真实布局指标
```

- `createQuestLogMenu` 返回 `{state,intents}`；输入必须实际Quest快照。普通默认接口就是现有 `createQuestInterface`，已loaded的title/description/currentObjective可直接读。默认识别SecretLostItemQuest为隐藏，其他隐藏逻辑由 `questProviders.isSecretQuest` 提供。
- 内部精确实例key为 `regular:<原索引>`、`special:<原索引>`，也可用实际持久 `quest.menuKey`。重复key拒绝；同id不表示同一实例。state.regular/special各项为 `{key,kind,quest}`，pages只引用key，不复制另一份任务进度。
- `dispatchQuestLogMenu(state,event,c)` 返回 `{state,intents}`。常用event为select(index)、next、previous、back、close、claim、cancel、paginate。选择index是当前页零基序号。所有菜单状态均纯快照；root可只使用导航与view，真实farm领奖成功后重新投影，而**不消费creditMoney意图**，避免双领。
- `getQuestLogMenuView(state,c)` 返回 `{state,view}`。view含mode(list/detail)、rows、detail、currentPage/pageCount、forwardVisible/backVisible、scroll、geometry、header等。rows含key/index/quest/title/complete/new/timed/badge；detail含title/description/objectives、timed/daysLeft、cancelVisible、reward与裁剪/布局计划。
- 必须继续使用每次返回的state；GetName/GetDescription/GetObjectiveDescriptions会通过现有Quest接口更新lazy缓存。

SpecialOrder不伪装普通Quest。实际存在时必须 `getQuestInterface(quest,kind)` 返回完整IQuest适配；纯读取返回primitive，lazy读取返回 `{state,value}`，改写返回state或`{state,...}`，OnLeaveQuestPage需 `{state,removed,intents?}`。缺接口直接报错。源特殊目标需 `getSpecialOrderObjective(quest,index)` 返回真实 `{complete,count,maxCount,showProgress}`，否则拒绝绘制其进度，不造订单数据。

## 全成员逐项映射

| 源行 | 成员 | 纯实现/对应事件与行为 |
| --- | --- | --- |
| 63 | `QuestLog()` | createQuestLogMenu；dismiss ping/bigSelect，分页，832×576布局，ko/fr高+64，居中后Y+32，六行与控制器区域。 |
| 125 | `customSnapBehavior(int direction,int oldRegion,int oldID)` | snap事件；行向下、左右跳翻页区、返回区回第一行；snappedRegion/neighbors + snapCursor意图。oldRegion源未用。 |
| 164 | `snapToDefaultClickableComponent()` | snapDefault事件，region0。 |
| 170 | `receiveGamePadButton(Buttons)` | gamepad事件RightTrigger/LeftTrigger，只在列表有邻页时翻页。 |
| 190 | `paginateQuests()` | paginate；每页6个，空列表也保留一空页，夹currentPage，questPage=-1。 |
| 218 | `GetAllQuests()` | allQuests内部；特殊订单逆序在前，普通任务逆序在后；清除null/destroy普通条目，隐藏不显示但保留。 |
| 244 | `NeedsScroll()` | questLogMenuNeedsScroll；仅详情、非展示完成且内容高于视区。 |
| 257 | `receiveScrollWheelAction(int)` | wheel(direction)；符号每次32、上下夹限、移动才shiny4，再发baseMenuScrollWheel。 |
| 280 | `receiveRightClick(int,int,bool)` | rightClick明确空操作，忠实源方法。 |
| 284 | `performHoverAction(int,int)` | hover(x,y,oldX,oldY)；源使用pages[0]行数而非currentPage的提示音条件被保留；取消提示key、按钮hover目标。 |
| 313 | `receiveKeyPress(Keys)` | key(key,anyGamepadPressed)；手柄+menu键从详情返回；其他交baseMenuKeyPress；journal键且readyToClose则退出。 |
| 330 | `nonQuestPageForwardButton()` | next/RightTrigger/坐标forward；shwip，末页Snappy回首行。 |
| 341 | `nonQuestPageBackButton()` | previous/LeftTrigger/坐标back；shwip，首页Snappy回首行。 |
| 352 | `leftClickHeld(int,int)` | held(x,y)；forcePreventClose时不执行，drag按Y映射滚动，保留base意图。 |
| 364 | `releaseLeftClick(int,int)` | release；forcePreventClose时保持，否则结束scrolling并base意图。 |
| 373 | `SetScrollFromY(int)` | scrollY(y)/drag；滚动轨百分比夹0..1、bar位移才shiny4。 |
| 386 | `UpArrowPressed()` | up；减64夹0、hover目标复位，更新bar。 |
| 397 | `DownArrowPressed()` | down；加64夹底，更新bar。 |
| 408 | `SetScrollBarFromAmount()` | setScroll内部；不需滚动归0，距边<8吸边，按轨可用高度更新bar Y。 |
| 426 | `applyMovementKey(int)` | movement(direction)；先base意图，需滚动时0向上、2向下。 |
| 443 | `receiveLeftClick(int,int,bool)` | leftClick坐标命中：关闭、列表选择/翻页/空白退出，详情领奖/取消/返回，箭头/轨/条/右侧区域拖动。 |
| 545 | `HasReward()` | questLogMenuHasReward/详情update，通过IQuest实际接口。 |
| 550 | `HasMoneyReward()` | questLogMenuHasMoneyReward，通过IQuest实际接口。 |
| 555 | `exitQuestPage()` | back；调用OnLeaveQuestPage，必要移除、重新分页、shwip、snappy首行。 |
| 570 | `update(GameTime)` | update(elapsedMs,dialogueButtonScale)；baseMenuUpdate意图，有奖励时rewardScale=4+scale/20。 |
| 579 | `draw(SpriteBatch)` | getQuestLogMenuView；列表徽标/任务名、详情标题/天数/描述/目标/特殊进度/奖励、裁剪与滚动阴影、hover/鼠标语义计划。无SpriteBatch或图集伪装。 |

源四区域常量101/102/103/104和questsPerPage6由 `QUEST_LOG_MENU_CONSTANTS` 导出。其余pages/currentPage/questPage/shownQuest/objectiveText/contentHeight/scissorHeight/scrollAmount/scrolling/hoverText以及按钮矩形/hover目标/控制器邻接均保留为显式菜单状态。

## 奖励、取消与存储边界

claim仅在详情、ShouldDisplayAsComplete且HasMoneyReward才产生 `creditMoney {amount,questKey}`，随后purchaseRepeat，再调用接口OnMoneyRewardClaimed。amount必须真实安全正整数；模块不写钱包。同一返回快照再次claim不会再产creditMoney；宿主仍须统一farm revision/原子事务防旧快照重放。项目现有farm领取流程可完全忽略此creditMoney计划，领取成功后重建菜单。

cancel仅普通Quest且未completed、canBeCancelled：accepted=false，从菜单普通任务集合及当前页移除，trashcan。若dailyQuest且dayQuestAccepted==实际totalDays，产生setAcceptedDailyQuest(false)；缺totalDays拒绝。取消不会误删相同id的其他实例。特殊订单即使CanBeCancelled为true也不会走源Quest专属取消分支。

back调用实际OnLeaveQuestPage；完成且无待领钱的普通源Quest可能destroy/移除。source pages重建和原journal移除必须由宿主处理同一真实事务；这些导航快照不是对项目journal另开权威。close不擅自领取或取消。

## 输入和渲染provider

- 键盘需要isMenuKey(key)、isJournalKey(key)、readyToClose(state)，不猜浏览器键位。基类IClickableMenu行为以baseMenu*意图显式交宿主；其中关闭按钮使用模型自身真实命中直接退出。其他父类通用输入并非静默宣称已实现。
- 视图列表只需loadString及接口；详情还需真实spriteTextWidth、parseText与measureText，不硬编字体尺寸。原布局单位保留，可由正式UI做响应式缩放；手机小屏直接原尺寸会溢出，不将原布局声称适配完成。
- 内容裁剪保留源未裁剪高度用于NeedsScroll，另有effectiveScissor按实际viewport裁边。标题超半宽、限时日期额外48、奖励命中Y偏移均保留。源无目标时不更新contentHeight的行为亦保留，非擅自“修复”。
- 特殊订单目标进度保留真实count/max、颜色、最多4分段、文字占位导致条宽调整与source背景矩形引用。源cursor/第二cursor图集只为依赖引用，不提供素材。实际渲染应使用项目已授权素材。
- hoverScales表示按钮hover目标；原ClickableTextureComponent逐帧插值、SpriteBatch混合/阴影、badge脉动、像素字体、鼠标实际移动由宿主renderer完成，不把纯VM声称成原画面。reduced-motion/触控可由正式项目UI策略处理。

## 唯一必要生命周期证明

`node /tmp/couplefit-quest-log-proof.mjs` **PASS**：逆序/隐藏/销毁清理及6项分页、选中/详情布局/滚轮/拖条/返回、取消、真实金额领奖意图且不重复、OnLeave后清除与空页、journal退出、缺特殊订单provider明确拒绝。`node --check game/ported/quests/quest-log-menu.mjs`通过。不跑矩阵、不改健康数据。

交付范围是源26成员的纯交互/视图适配及父类/渲染宿主边界。正式project questJournal菜单接线、DOM/游戏UI渲染、触控适配与经济事务由主端负责，未接入处不标完成。本批不修改共享台账或宿主文件，不提交。
