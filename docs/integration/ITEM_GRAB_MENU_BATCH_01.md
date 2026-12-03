# ItemGrabMenu 第一批：双库存会话、闭合移动与视图模型

源：`StardewValley.Menus/ItemGrabMenu.cs`，完整读取 1526 行；SHA-256 `2aa6ba20808e97ec0af328d6c54cd7e3729929b8cb29dadf6878878744255ac3`。本地用户提供的反编译参考，不能据此宣称开源授权。本批没有复制原版图集、世界目录或对话。

产物：`game/ported/inventory/item-grab-menu.mjs`。主类 28 个构造器/方法、嵌套类 3 个行为及 1 个 delegate 均有下表对应；13 个常量原值保留。**纯模型可执行，不等于正式箱子持久事务已经接入。** 基类 GUI、玩家/世界副作用和委托依赖按下表边界输出意图或显式 provider。

## 复用与契约

已复用现 `inventory-menu.mjs` 的点击、拆分、添加、hover、绘制模型与几何；`item.mjs` 的 metadata 堆叠、getOne、split、sort；`chest.mjs` 的实际容量与特殊类型；`color-picker.mjs` 的 21 色逻辑；instance-bank 的真实所有权校验。没有另建物品账本。单纯换一个通用拖拽库不能承载源特殊拾取、overflow、回收和委托流程，因此只补本菜单适配层。

- `createItemGrabMenu(options, providers) → {state,intents}`。`options.containerItems/playerItems` 真实完整实例；capacity/rows 可明确给出，非玩家槽补 null，不复制物品。两边真实数据分别为 `state.container.actualInventory`、`state.player.actualInventory`。
- `layout:{x,y,width,height,playerX,playerY}` 必须由真实宿主提供，或注入 `getBaseMenuLayout`；未伪造 `MenuWithInventory` 的当前屏幕布局。`variant:'simple'` 对应短构造器，其余对应长构造器。
- `transferItemGrabSlots(state,{fromArea,fromSlot,toArea,toSlot,mode},p) → {state,intents,heldItem:null}`：取物、目标放置、余量返源作为一次闭合动作；`mode=all/half/one`。空源、无效索引、未结算 cursor、不兼容拆分都拒绝，不改输入。正式宿主需比较两侧最新 revision 并一次保存两个新数组；本函数不读写存储、不持有多人锁。
- `dispatchItemGrabMenu` 接 click/transfer/fill/organize/key/gamepad/update/hover/resize/cleanup/emergency；同名单独函数也导出。常规逐点击 `heldItem` **只属瞬时会话**，不允许独立持久化后再保存一边。
- 基础玩家添加需要 `getItemReceiveBehavior(item) → {needsInventorySpace:boolean}`，沿现 InventoryMenu 消费；`playerInventoryProviders/containerInventoryProviders` 可分别提供真实 highlight/attach/callback/描述行为。
- `behaviorFunction/behaviorOnItemGrab` 仅在显式 registered 后调用 provider `(state,item) → {state,intents}`。宿主负责玩家对象引用、回调可能替换菜单的真实提交；模型不会悄悄丢掉此副作用。
- 颜色只改会话 sourceItem 快照，另发 `setSourceChestColor`；真实 source 箱与玩家 showColor 选项必须同宿主事务处理。构造 chest picker 需要 `createChestColorPreview`、真实 `showChestColorPicker`。

## 逐成员映射

|源行/签名|执行对应与关键分支|实际边界/剩余|
|---|---|---|
|14 `behaviorOnItemSelect(Item,Farmer)`|registered 标记 + 显式同名回调 provider|Farmer/global active menu 由宿主；不能当字符串回调已执行|
|26 sprite ctor(Item,int,int)|`createTransferredItemSprite`，完整实例副本、位置、age0/alpha1|副本仅视觉，不能作为物品入账|
|33 sprite Update(GameTime)|`updateTransferredItemSprite`，TotalSeconds float32、128像素/s、0.15秒寿命|输入真实 elapsedMilliseconds|
|46 sprite Draw(SpriteBatch)|`transferredItemSpriteView`，隐藏数量/无影、alpha/depth|主题绘制依赖宿主|
|160 ctor(IList,context)|`createItemGrabMenu({variant:'simple'})`，接收区/玩家区/默认右键关闭/边界导航|基类按钮/精确屏幕坐标通过 layout/initializeBaseMenu 意图|
|224 DropRemainingItems()|`dropRemainingItemGrabItems`，逐实例 debris 意图后清容器|真实掉落必须提交后落世界，不可仅消费意图就丢存档|
|240 长 ctor(...)|`createItemGrabMenu`，source/context/容量行数、MiniShipping sound、snapBottom、组织/颜色/Junimo 部件、特殊回调标记|高容量源特有像素偏移未完整复刻；宿主 containerX/Y/rows/layout 显式给出；按钮原画不用|
|434 CreateOverflowMenu(items,onCollect)|`createItemGrabOverflowMenu`，source4、essential、onAdd 标记|真实 delegate 注入 InventoryMenu provider|
|444 RepositionSideButtons()|`repositionItemGrabSideButtons`，顺序/80或72间距/左右上下邻居|渲染以主题VM，非原贴图|
|493 SetupBorderNeighbors()|`setupItemGrabBorderNeighbors`，左右边界、组织区、上行与颜色区/运输区邻居|源所有基类 trash/OK 组件细节仍由 baseGUI host；不是完整手柄UI验收|
|582 GetColumnCount()|`itemGrabColumnCount`，capacity/rows 整数截断|无额外依赖|
|590 setEssential(bool,bool)|`setItemGrabEssential`，super implies essential|无全局写入|
|597 initializeShippingBin()|`initializeItemGrabShippingBin`，lastShipped holder/首行导航|真实运输仓与 lastItemShipped 需宿主|
|623 customSnapBehavior(dir,region,id)|`customItemGrabSnap`，上下跨区/多行/运输回跳/颜色兜底|base clickable registry 精细 fallback 由真实界面接线；不宣称所有导航分支视觉一致|
|712 snapToDefaultClickableComponent()|`snapItemGrabDefault`，运输/特定箱→玩家、接收区→53910|输出 snapCursor 意图|
|729 setSourceItem(Item)|`setItemGrabSourceItem`，重建/清颜色，BigChest picker -42|21色组件复用现 picker，preview 不等于真实箱入账|
|751 IsAutomaticSnapValid(dir,a,b)|`itemGrabAutomaticSnapValid`，向右容器→玩家拒绝，余交 base provider|必须有 `baseAutomaticSnapValid`|
|760 setBackgroundTransparency(bool)|`setItemGrabBackgroundTransparency` 原样写 drawBG|保留源名字与语义不符特征|
|765 setDestroyItemOnClick(bool)|`setItemGrabDestroyOnClick`|destroy 必须真实业务显式启用|
|770 receiveRightClick(x,y,bool)|`clickItemGrabMenu(button:right)`，关闭时仅工具附件；否则共享半取/取一、回调、326/434/recipe与自动收取|attach由InventoryMenu provider；source接收Item的世界/食用/学习输出意图|
|848 gameWindowSizeChanged(old,new)|`resizeItemGrabMenu`，居中差量或贴底，移动两区/重排/重建颜色|完整 base窗口布局是显式 baseGameWindowSizeChanged/resizeContainerInventory 意图|
|866 receiveLeftClick(x,y,bool)|`clickItemGrabMenu`，base先行、运输撤回、颜色切换、Junimo开关、容器/玩家、102/326/434/recipe、组织/补堆/Junimo/外部丢弃|撤运输 `undoLastShipping(state)` 必须真正原子实现；未造虚假运输仓；原图poof为意图，不是假sprite已播放|
|1050 FillOutStacks()|`fillItemGrabStacks`，仅容器已有种类；先当前堆、再任意可并堆、再空位；玩家清零，shake/转移sprite|metadata比较比仅ID严格，避免不同风味/颜色/未知字段被吞|
|1130 organizeItemsInList(IList)|`organizeItemGrabItems`，工具保序前置、非工具并堆、Item.CompareTo排序、null尾补|排序用真实现 Item provider；不引入另套分类|
|1185 areAllItemsTaken()|`areAllItemGrabItemsTaken`，全部null|无世界依赖|
|1197 receiveGamePadButton(Buttons)|`receiveItemGrabGamepad`，Back整理玩家、肩键定位组织/容器|base输入为意图，真实焦点由宿主|
|1251 receiveKeyPress(Keys)|`receiveItemGrabKey`，menuKey条件退出/eventcmd++、held移鼠标trash、Delete可丢弃|isMenuKey/readyToClose/canBeTrashed 显式provider；close实际结算|
|1277 update(GameTime)|`updateItemGrabMenu`，source4首tick434单次食用/剩余overflow、已放置源箱消失紧急关、sprite到期|sourceChestExistsAt真位置provider；poof/base动画由宿主消费，不造在线世界|
|1333 performHoverAction(x,y)|`hoverItemGrabMenu`，按钮、容器hover、Junimo正弦pulse；保留 hoverText非null（包括空串）提前return|描述/名字/按钮文案provider；basehover意图不冒充已执行|
|1413 draw(SpriteBatch)|`itemGrabMenuView` + 复用InventoryMenu/picker VM，背景/框/来源/运输/按钮/tooltip/held/鼠标顺序|主题化render plans不复制原atlas；原sourcebadge/箭头/poof像素绘制细节留renderer；非图形完成|
|1498 cleanupBeforeExit()|`closeItemGrabMenu`，委托现MenuWithInventory标准四策略结算、base清理意图、superEssential掉落|cursor按显式policy结算，重复close无重复落物|
|1507 emergencyShutDown()|`closeItemGrabMenu({emergency:true})`，先base held结算，essential再逐项经真实Farmer provider收玩家、剩余debris|源旧UI被丢弃后仍持list引用；目标清瞬时容器并置ownershipSettled防重复回放，需宿主原子提交|

## 状态、保守差异与尚未正式接入

源主类33字段（含委托/组件/poof）、嵌套sprite4字段、13常量均已核查：实际物品容器在两个InventoryMenu，delegate用registered+provider，UI部件进buttons/picker，`poof`为显式视觉意图而非保留原TemporaryAnimatedSprite实例。网络锁、箱owner权限、schema/revision、跨客户端 CAS **不由本UI模型伪造**。

本批不修改主线箱子入口或farm存储。root接入必须：读取两侧最新权威快照→闭合transfer→同快照保存→提交后才执行声音/世界副作用；capacity满/不兼容/锁冲突时不保存、不执行意图。普通计数库存不能再把相同份额镜像为实例。退出时仅消费源 ReturnToPlayer/ReturnToMenu/Drop/Discard 四策略；早期错误的ThrowOut/Trash已移除，未知策略拒绝。

运输撤回、NPC事件、JunimoHut、学配方/102神器/326语言/434食用、overflow后续菜单、位置存在性、渲染纹理仍是明确宿主依赖，**adapter-not-integrated**。没有数据便不会假造这些场景。关闭所有权结算和禁止空源移动为本项目安全补充；不是声称原版完全相同的持久化协议。

## 唯一必要纯证明

单次 Node 链通过：同品质2、颜色/风味/modData/未知嵌套metadata 的3+4，fill变5+2；半取3进入另一侧；共8件（含pear1）始终守恒；不兼容半取和空源均拒绝且原快照不变；200ms转移sprite到期；close重复无新增意图。`node --check` 启动检查通过。没有新增测试矩阵，没有运行浏览器，没有声称上述引擎接线已经验证。


## 后续即时消费：MenuWithInventory 标准出口已接入

本次仅修改本模块与本文档，复用 `menu-with-inventory.mjs` 的 `closeMenuWithInventory`，未复制其Rescue逻辑。这里继承的 `inventory` **是玩家InventoryMenu**：源ItemGrab两构造器调用MenuWithInventory基类（161/241附近），从未把继承inventory替换成ItemsToGrabMenu。因此 `ReturnToMenu` 经GUI.tryToAddItem回的是state.player；不能误读枚举注释把cursor丢回source container。

标准出口按顺序：base Rescue（含剩余drop）→base cleanup/emergency意图→ItemGrab superEssential/dropRemaining 或 essential emergency回收→ownershipSettled。normal非super时source container完全保留。四策略可用源整数0/1/2/3或同名字符串：ReturnToPlayer、ReturnToMenu、Drop、Discard。Discard就是显式丢弃，未伪装成trash回收金。

真实Farmer provider契约：

```js
addItemToPlayer(detachedItem, latestActualPlayerSlots)
  // -> { inventory: nextActualPlayerSlots,
  //      remaining: null | remainingDetachedItem,
  //      intents: actualPlayerReceiveEffects }
```

它同时供ReturnToPlayer和essential emergency每个容器物品使用，不再用InventoryMenu.tryAdd伪装Farmer。调用时输入均clone；provider需纯计划，不能先写游戏或执行全局副作用。由宿主把返回state.player/container/heldItem及后续drop计划在同一所有权事务保存后消费。ReturnToMenu则复用真实state.player的GUI添加（playerInventoryProviders），不需要Farmer provider。没有held且非essential时无需提供Farmer依赖。

`playerFacingDirection`在真实drop时须由宿主给出；base的ItemGrab+LibraryMuseum特例保留方向2（真实context.runtimeType或显式contextIsLibraryMuseum）。紧急容器剩余物按原Farmer面向落地，不套博物馆held特殊方向，也不额外产生DropHeldItem声音/onAdd回调。superEssential普通关闭仍保留源DropRemainingItems流程。

一次有界出口证明PASS：ReturnToMenu把玩家3+held2变5，source梨1保持，且不调用Farmer；整数0调用Farmer真实玩家快照；Drop保留metadata与博物馆方向2；Discard不伪造掉落或trash钱；essential emergency先把held2收成玩家5，再Farmer尝试source梨1、满仓掉落1，总6件守恒；重复emergency无新回收/掉落，原输入不变；旧ThrowOut显式拒绝。未新增测试矩阵，不改主端接线或InventoryMenu。
