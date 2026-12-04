# IClickableMenu.cs：菜单基类、导航、生命周期与tooltip

完整读取本地 `Stardew Valley/StardewValley.Menus/IClickableMenu.cs`：**1366 行 / 56287 字节**，SHA-256 `24c3644e598afad80a8d8702cbbdc9aafe3f39f77ac1c1f085a43f8fe3518f41`。**2构造器+62方法=64行为、1 Position属性、19字段（14实例/5static）、9常量、1 onExit委托**。新增 `game/ported/menus/clickable-menu.mjs`，不修改共享文件/台账/提交。源是用户本地反编译参考，不能标为开源授权；未携带原图集/目录/本地化数据。

先调查已交 ClickableComponent/TextureComponent、Inventory/Options页面、TextBox/KeyboardDispatcher、Item tooltip 与 BuffEffects：直接复用Clickable创建/hover/draw/命中；复用BuffEffects累加及legacy格式。基类负责的导航/生命周期/九宫格/tooltip布局在本模块执行，没有用空provider假称菜单完整；具体Item、CraftingRecipe、字体/GPU等虚调用保持真实provider。

## 可立即消费 API

- `createClickableMenu({id?,x?,y?,width?,height?,showUpperRightCloseButton?,runtimeType?},p) → {state,intents}`。省略x是默认构造；typed构造真实cursor alpha1→initialize→条件player halt。`initializeClickableMenu`可单独消费；真实getRuntimeContext决定player forceCanMove，方向键poll四个250。
- `clickableMenuEvent(state,event,p)`：initializeClose/setSnapped/move/movementKey/click/key/hover/resize/exit/exitNoSound/addDependency/removeDependency/snapCursor/snapDefault及源空方法事件。返回{state,intents}，未写全局单例。source空方法保持空，仅因源空，不是拿未知平台空实现充数。
- `moveClickableMenuCursor`、`automaticClickableMenuSnap`、`populateClickableMenuComponents`、`getClickableMenuComponent`、`snapClickableMenuCursor`；源默认/自动/自定义neighbor码完整处理，双向邻居可变性、region变化、失败fallback、aligned优先、source顺序tie-break保留。
- `getClickableMenuSnappedComponent`、`clickableMenuPosition/Child/Parent/IsActive/HasDependencies/WithinBounds/ShowOpaque`；`clickableMenuCapability`查询源7个返回常量的虚方法，overrides可真实替换。
- `setClickableMenuChild(state,child) → {state,child,intents}` 同时返回child.parent，宿主实际registry需一起更新；树用menuId引用避免JSON循环。`resolveMenu(id)`真实查找，不用随便嵌套副本冒充活动菜单。
- `exitClickableMenu`按source beforeCleanup→cleanup→sound→active退出→parent解链→exitFunction清后callback。**只有exitFunction本身清后只触发一次，source普通close声/cleanup可重复调用**；宿主应按真实会话处理一次，不把纯函数当全局幂等服务。真实持物结算由子类cleanup/exit policy，不在基类生成第二库存。
- `clickableMenuView`只基类close按钮（两个draw重载同一行为）；`clickableMenuMouseView`真实hardwareCursor/透明/gamepad图标；`clickableMenuBackgroundView`shop平铺/真实夜雨季背景VM；`menuPartitionView`4种隔断；`textureBoxView`实际9块主图+8块shadow；`borderLabelView`三段标签几何。原sourceTile只是许可纹理provider映射参数。
- `toolTipView`实际累加Object真实BuffEffects、永久-2优先及持续时间格式，之后复用`hoverTextView`。string/StringBuilder两重载统一text值，避免全局共享可变buffer；没有改文字内容。
- `hoverTextView`实际算宽高、safeArea约束、category/forge/galaxy/food/buffs/attachments/currency/requirements/recipe布局和有序绘制计划。不是只发“请画tooltip”占位。具体Item.drawTooltip/attachment/CraftingRecipe.drawRecipeDescription等源虚调用仍需真实provider执行。

## 权威、组件聚合与宿主接口

`getRuntimeContext`真实字段：hasPlayer/playerUsingTool/eventUp/gameMode/activeMenuId/titleSubMenuId，以及mouse cursor hardware/snappyMenus/gamepadControls/transparency/dialogueButtonScale。`id:null`不会误认为activeMenuId:null是实际活动菜单；要连接真实菜单树必须给独立id。`isCurrentGameMenuPage(menu)`与`getGameMenuTabs`实际GameMenu，`resolveMenu`实际注册，`isDisposable`实际资源拥有者。

反射由`getReflectedFields(menu)`或显式fields输入提供有序descriptor `{kind,value,skipAggregation,declaredOnBase}`，不把任意带bounds JSON都当Clickables：component、componentList/textureList（逆序）、textureMatrix（外逆内正）、animatedList/bundleList（逆序）、inventory（slots+drop）、recipeMaps（Map键）、dictionaryTextureMatrix（Map values逐矩阵）、dictionaryTexture（Map值）；保source分支null检查差异。基类字段/Skip属性跳过、实际GameMenu tab追加、最后close按钮。

导航默认getter主ID优先再alternate，忽略-500/不可见；组件需要真实稳定身份/ID。`p.overrides`支持snapToDefault/customSnap/noSnappedComponent/regionChanged/cleanup等，必须返回{state,intents}；isAutomaticSnapValid/shouldAutoSnapPrioritizeAlignedElements/readyToClose/overrideSnappyMenuCursorMovementBan/shouldDrawCloseButton等为真实纯查询。默认无操作的hook与默认布尔均来自source基类，不暗算子类已接。`inputContains(field,key)`复用真实source-options。实际UI鼠标、callback token、dispose、activeMenu/parent解链/intents顺序必须宿主落地；没有虚构系统权限。

窗口resize沿source比例缩放，不擅自重布局closeButton；源float除0转Int32边界以明确最低Int32表示，JS Number未做各步C#float位级舍入。真实布局尺寸由宿主保证有效。

## Tooltip真实 provider

- measureText(font,text)、getTextColor/getTextShadowColor/getMenuTexture/getCursorTexture、loadString、getMousePosition；getTooltipContext提供oldMouse、安全区right/bottom、Book_PriceCatalogue实际stat、advancedCrafting、language、中文平滑字体实际选项。
- `getTooltipItemInfo(item)`真实字段：isObject/isFurniture/isClothing/isWallpaper/isFishingRod/isMeleeWeapon/isTool、bigCraftable/canBeLostOnDeath/sellToStorePrice、attachmentSlots、categoryName/categoryColor、edibility/staminaRecovered/healthRecovered、totalForgeLevels/maxForges/hasDiamondEnchantment、galaxySoulLevel/galaxySoulMaximumLevel。不得用缺字段默认假价格或假装备。这里stamina/health只是**游戏物品描述**，不修改用户健康/减脂数据。
- itemTooltipExtraSpace(item,{font,width,buffer:92,height,text,title,money})→{x,y}沿源非零override；itemDrawTooltip(item,{x,y,font,alpha,text})→{x,y,plans}真实Item虚调用；drawItemAttachments返回实际plans。
- getObjectData / tryCreateItemBuffs 真实Object provider；BuffEffects直接共享累加/HasAny/ToLegacy；formatFloat/formatMinutesSeconds/parseDouble真实源文化格式，不把语言差异猜成`.`。
- getParsedItem(id)返回真实displayName/sourceRect/texture；首次requirements查询source**强加(O)前缀**，底部绘制时**原id**，保留差异。pluralize真实Lexicon能力。
- recipeCraftCountText/recipeCraftableCount/recipeDescriptionHeight/drawRecipeDescription 复用真实CraftingRecipe，getItemDescription真实实例文本；没有第二配方目录。Book价格仅投影sellPrice×count，不入钱包。
- 所有纹理身份/VM需实际合法图源，unknown data明确provider错误，不装原图。source font/GPU绘制/裁切/字体measure未连接时不声称网页renderer已完成。

## 全成员图（含真正空方法）

|源行|成员|实现|
|---|---|---|
|20|onExit delegate|exitFunction token，清后callback intent|
|22–76|19字段/9常量|state/menuId引用、constants、source静态布局默认与无共享StringBuilder值语义|
|78|Position|clickableMenuPosition|
|80–82|IClickableMenu()|create默认，不触虚构player|
|84–92|IClickableMenu(x,y,w,h,close)|create typed，alpha/init/条件halt|
|94–115|initialize(...)|initializeClickableMenu，forceCanMove/geometry/closeID/poll|
|117–125|GetChildMenu/GetParentMenu|真实resolveMenu getter|
|127–134|SetChildMenu|setClickableMenuChild，返回双方state|
|136–148|AddDependency/RemoveDependency|changeDependency、<=0且非active/title才实际dispose请求|
|150–153|HasDependencies|>0查询|
|155–158|areGamePadControlsImplemented|capability默认false|
|160–162|receiveGamePadButton|gamepad空base事件|
|164–179|drawMouse|mouse VM，hardware不画、ignorealpha、44/0、scale/depth|
|181–307|populateClickableComponentList|所有反射collection分支/顺序/skip/actual tabs/close|
|309–320|applyMovementKey(int)|lazy aggregate后move|
|322–324|snapToDefaultClickableComponent|source空base，真实override可消费|
|326–344|applyMovementKey(Keys)|movementKey四键短路顺序|
|350–353|setCurrentlySnappedComponentTo|setSnapped查询|
|355–502|moveCursorInDirection|四向码/反向可变neighbor/默认/custom/auto/failure/region/恢复/snap/声|
|504–510|snapCursorToCurrentSnappedComponent|右下四分之一坐标，uiScale true|
|512–518|noSnappedComponentFound/customSnapBehavior|源空base，真实override hook|
|520–532|IsActive|沿parent至root、实际active；显式cycle/missing拒绝|
|534–611|automaticSnapBehavior|归一方向dot>.01、distance²、aligned×.01、valid/visible/ID/close排除|
|613–624|_ShouldAutoSnapPrioritizeAlignedElements/IsAutomaticSnapValid|默认true真实override|
|626–628|actionOnRegionChange|源空base，真实override|
|630–654|getComponentWithID|主ID/alternate两轮/visible/-500|
|656–659|initializeUpperRightCloseButton|initializeClose，**源此独立方法没有设置9175502 ID**，保留默认-500|
|661–692|drawBackground|shop400×384平铺/夜雨季色/两地景/rain tint|
|694–701|showWithoutTransparencyIfOptionIsSet|GameMenu/Shop/WheelSpin/ItemGrab true|
|703–705|clickAway|空base|
|707–711|gameWindowSizeChanged|resize比例|
|713–715|setUpForGamePadMode|空base|
|717–720|shouldClampGamePadCursor|默认false|
|722–728|releaseLeftClick/leftClickHeld|空base|
|730–740|receiveLeftClick|ready+closehit；source点击播放一次且exit默认再播放一次，保留双声|
|742–745|overrideSnappyMenuCursorMovementBan|默认false|
|747–749|receiveRightClick|空base|
|751–764|receiveKeyPress|非None菜单键ready退出/否则snappy+gamepad movement|
|766–768|gamePadButtonHeld|空base|
|770–773|getCurrentlySnappedComponent|getter|
|775–777|receiveScrollWheelAction|空base|
|779–782|performHoverAction|close tryHover max+.5|
|784–798|draw(rgb)/draw|两重载同closeVM，rgb未被source使用|
|800–807|isWithinBounds|四边left/top含、right/bottom不含|
|809–815|update/cleanupBeforeExit|源空base，cleanup override真实intent|
|817–820|shouldDrawCloseButton|默认true|
|822–825|exitThisMenuNoSound|exitNoSound|
|827–855|exitThisMenu|完整有序生命周期/实际父子/一次exit callback|
|857–859|emergencyShutDown|空base，不伪造子类cursor归还|
|861–864|readyToClose|默认true，子类真实override|
|866–878|drawHorizontalPartition|small25或4/6/7三段|
|880–892|drawVerticalPartition|small26或1/5/13，heightOverride语义|
|894–901|drawVerticalIntersectingPartition|59/63/62|
|903–910|drawVerticalUpperIntersectingPartition|44/63/39|
|912–915|drawTextureBox(default)|默认menu/0,256,60,60|
|917–946|drawTextureBox(full)|9-slice+8-shadow，scale/int截断/depth自适应|
|948–956|drawBorderLabel|实际measure+三段sprite+text|
|958–984|drawToolTip|真实Object buff聚合/永久/时长/偏移/edibility转hover|
|986–991|drawHoverText(string)|StringBuilder值等价委托，不存全局文本|
|993–1365|drawHoverText(StringBuilder)|完整布局/所有内容分支，下面说明|

## Tooltip内容覆盖

空text不画；Book价格条件排除家具/衣服/墙纸/BC/不可死亡丢失；title空→null；基础正文/标题/钱/energy宽高；requirements名字/多复数及sprite宽；buff每有效行39；advanced craft次数行；FishingRod附件1槽68/多槽136、其他68×slots；category/特殊tooltip extra size；forges/galaxy；食物正负stamina/health及中文字体高度；buff标签宽。

recipe craftable>1标题子数、最小宽384、描述高度/相同正文不重画；鼠标32偏移/override/safeArea右底推挤；可覆盖boxW/H、title二层box/rule/阴影/小子数；category颜色/锻造等级/钻石例外/Galaxy分支；Item真实drawTooltip或正文（[line]只画前两段并分割线）；recipe真实description；游戏体力/生命数字、100%图标、buff持续时间/带正负描述/分割线、attachments；底部钱/4币种图标与垂直偏移；底部要求真实Parsed图/name；advanced craftcount。只生成真实描述/渲染计划，不发物/改健康/加金币。

## 唯一必要证明与剩余接线

一次纯链 PASS：typed几何/player halt→反射列表顺序→双向neighbor导航→一次exit callback/第二次不再触发→sourceclose双声→safe-area tooltip→17-piece九宫格、输入快照不变。`node --check` PASS。没有浏览器或矩阵追加。

**adapter-ready，未把现所有页base intents全部正式重接。** 具体GUI单例/系统焦点/玩家移动权限、reflection descriptor、nativecallbacks、许可纹理/实际fonts、Item/CraftingRecipe虚调用/tooltip扩展仍需实际宿主；Netcode/真正多人/物品归还不是这个源基类提供的功能。对象引用以稳定ID/快照代替CLR引用，宿主避免重复可导航主ID；JS Number不做各步float位级舍入。root可优先把正式HUD的close/navigation和自有tooltip消费到该模块，逐页移除重复基础规则，不需为此再建库存或复制原素材。
