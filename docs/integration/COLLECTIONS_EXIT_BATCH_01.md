# CollectionsPage / ExitPage 可执行适配批次 01

仅新增两个 menu 核心与本文档；没有修改正式入口、库存/存档、全局进度或退出应用。来源为用户本地反编译文件，不称开源，不复制原作目录内容、信件剧情或贴图。

## 全文读取与覆盖

|源路径（相对本地反编译目录）|行 / bytes|SHA-256|范围|
|---|---|---|---|
|Stardew Valley/StardewValley.Menus/ExitPage.cs|121 / 4089|94a17b6ffa8298a8fbb1163bf488389e221067334a1b1f7f9ccdc142cf5d6c21|1构造、5方法、2字段，全文|
|Stardew Valley/StardewValley.Menus/CollectionsPage.cs|884 / 29721|0ecc9ecb6f664aa9bc699f13b066101c73401eb532eec3ff13b4c4b585dd6557|1构造、15方法、19常量+1静态字段+15实例字段，全文|

复用现 ClickableMenu、ClickableComponent/Texture、Item.getOne；没有新增收藏库存、币钱包、渲染器或分页组件库。分页直接采用源10列/68间距/底部128边界，当前源并未使用独立 Scroll 类，故不额外造滚动实现。

## ExitPage 稳定 API 与实际退出边界

`createExitPage({x,y,width,height,id?},p)` / `exitPageEvent(state,event,p)` → `{state,intents}`，`exitPageView` → plans。`exitPageReadyToClose` 为源继承基类 true。

事件 populate / snapDefault / click / hover / rightClick；其余基类事件复用 clickableMenuEvent。源标签随主实例选择返回标题或本地多人退出；非主实例隐藏Desktop；title按钮535、desktop536、上邻菜单tab12349；布局、hover sound 与 scale0/1按源。

providers：baseProviders；isMainInstance；loadString；measureDialogueText(text)->{x,y}；getNavigationSettings/snappyMenus；isConventionMode；getOptionsDirty；view 的 getExitButtonAsset/getTextColor。缺失抛出明确错误。

源点击没有确认对话框，也没有世界保存，只是 optionsDirty 时 SaveDefaultOptions → bigDeSelect → ExitToTitle/quit。为网页安全且符合项目真实保存要求，本适配只返回 `request-confirmed-exit` 与 pendingExit 有序步骤，不直接退出。实际 host 应先执行真实确认与必要保存，再调用：

`authorizeExitPageRequest(state,{ready:true,confirmed:true,optionsSaved,worldSaveRequired?,worldSaved?})`。

拒绝未ready/未确认/脏选项未保存/要求世界保存但未完成；成功仅返回 sound + exit-to-title 或 request-app-quit 意图并清pending。confirm/world-save要求是明确的项目宿主保护，不能声称来自原ExitPage。其参数是宿主实际结果，不能由按钮无条件填 true。核心没有浏览器 close、应用 quit、真实IO或健康数据操作。

|源行/成员|实际对应|
|---|---|
|8/10 exitToTitle/exitToDesktop|同名状态字段，源组件形状|
|12 ctor|createExitPage，字体测量、两个区域、主实例/Desktop隐藏、snappy默认snap|
|44 snapToDefaultClickableComponent|snapDefault寻找12349（尚未由GameMenu追加时null，保持源），实际cursor意图|
|50 receiveLeftClick|click：convention拦截、可见命中、有序保存选项/音效/退出请求|
|76 receiveRightClick|rightClick 源空方法，明确不产生效果|
|80 performHoverAction|hover：首次从scale0进区域才响，离开归0|
|108 draw|exitPageView：合法按钮素材、Wheat/White、dialogue字体测量居中shadow文本|

## Collections 稳定 API

`createCollectionsPage({x,y,width,height,id?,objectOrdering:'source'|'project'},p)` → `{state,intents}`。

`collectionsPageEvent(state,e,p)`，`collectionsPageView(state,p)`；`createCollectionDescription(state,id,p)` → `{state,description}`；`collectionsPageReadyToClose` / `collectionsPageShouldDrawCloseButton`；`farmerHasCollectionAchievements`、`collectionsRecipeName`。

state 直接可置于 GameMenu 的 `{kind:'collections',state}`。保留源 `letterviewerSubMenu`，有此子页时 ready=false，主关闭按钮隐藏；更新至destroy才清空并恢复snap。展示对象 hoverItem 带 `inventoryForbidden:true`，只为tooltip，绝不能作为获得物品存入bank。

事件 populate（供GameMenu.populateClickableComponentList映射）/ snapDefault / customSnap(direction,oldId) / update(time) / key / click / rightClick / move(direction) / gamepadHeld(button) / gamepad(button) / hover。其他基础方法复用 ClickableMenu。source方法命名到这些事件的薄适配由GameMenu宿主注册，不复制页面代码。

### 真实数据 providers

- `getCollectionPlayer()` 必须返回真实统计快照：name、secretNotesSeen[]、achievements[]、mailReceived[]、hasMagnifyingGlass、archaeologyFound / fishCaught / mineralsFound / recipesCooked / cookingRecipes / basicShipped 字典。核心不增减或持久写这些记录。
- `getObjectEntries()`：现 registry ParsedItemData 的纯字段快照，itemId/qualifiedItemId/internalName/textureName/spriteIndex/objectType/category/rawData；`getItemData(id)` 另需displayName/description。直接复用现对象registry，不复制原作物品表。
- `isPotentialBasicShipped(id,category,objectType)` 必须真实规则provider；未知类别不硬当可收集。
- `getAchievements()`：真实id→项目配置的 `name^description^visible^requirements`；未知不会内置原剧情。
- `getMail()` 为真实项目id→正文（可含[#]title），只收录玩家已收且目录仍存在的条目。
- 有已见notes才要求 getSecretNotes / getSecretNoteOrder(data)（明确保留真实.NET目录枚举顺序）/getSecretNoteImageTexture/getJournalIndex；描述需要parseGiftReveals和parseText，按已见/放大镜/日记开放条件过滤，不自动获得任何信件或秘密。
- `getCollectionAsset(kind,id,sourceRectReference)->{texture,sourceRect}`：真实合法项目素材。源sourceRect仅供布局映射参考，绝不自动加载原atlas。kind有 side-tab/back/forward/item/achievement/mail/secret-note/journal。
- `loadString`、`parseText(text,font,width)`、`loadOptionalString(key)`；createCookingRecipe(name)使用现真实烹饪provider；createItem(id)通过真registry，仅getOne克隆作tooltip；getRawPrice(data)不得凭空造价。
- baseProviders、getNavigationSettings、letterViewerEvent(state,sourceMethod,args)->{state,intents}、createLetterViewer({kind,id,text?,fromCollection})->{state,intents}、letterViewerView；缺信件组件明确拒绝。
- drawProviders供现 drawClickableTexture；createAchievementRandom(id).next(12) 真实源兼容确定性RNG、getAchievementMedalAsset、getItemTooltip(item)、getOldMousePosition/getTextureWidth；getLanguageCode用于原鱼尺寸公制分支。

### 原排序与项目目录的明确差异

源先按纹理/精灵序排序，然后强行把Wine/Pickles/Jelly/Juice插入278、279、283、284，假设原大型目录必有四项。`objectOrdering:'source'` 默认保留此流程，目录不满足即明确拒绝。项目自己的小目录必须显式选 `'project'`，保留纹理/精灵排序并跳过原目录专用重插，不能虚构284个条目骗过检查。

源空的物品类别可能保持0页，原draw直接索引会出错。本适配仍保留0页状态，但显示/导航将当前缺页视为可见空列表，避免项目尚无鱼/矿物目录时崩溃。成就/秘密页保留源不分页语义；不把原漏做分页偷偷称已修复。

## Collections 逐成员映射

|源行/成员|可执行适配|
|---|---|
|16–52 19常量与widthToMoveActiveTab|COLLECTION_REGIONS/TABS、底部128与10列68布局；state.widthToMoveActiveTab=8|
|54–83 15实例字段|descriptionText/hoverText空；back/forward/sideTabs/collections；currentTab/page0；secretNoteImage=-1、notes/image/letter/hoverItem/recipe=null；value0|
|85 ctor|8分类（notes按真实记录条件存在）、侧栏原插入顺序0..5/7/6、邻居、箭头；真实registry分类/own/known未做、烹饪名称别名/排除项、分页；成就可见依赖；note日记开放；已收mail分页|
|422 customSnapBehavior|customSnap，源方向2至back/forward，方向1/3箭头互跳，箭头up=oldId|
|454 snapToDefaultClickableComponent|snapDefault查0，真实cursor意图|
|461 farmerHasAchievements|farmerHasCollectionAchievements，空格分ID逐项必须已获，非法数字明确拒绝|
|474 readyToClose|collectionsPageReadyToClose，信件子页存在=false，其余源base true|
|483 update|base→letter update→destroy清空→snappy恢复cursor|
|501 receiveKeyPress|base→letter key，不提前return|
|507 receiveLeftClick|子信件优先；分类选中位移±8/归页0；前后页、shwip、手柄边界snap；已收mail/已见note打开真实LetterViewer|
|584 shouldDrawCloseButton|collectionsPageShouldDrawCloseButton：只无letter时显示|
|589 receiveRightClick|有letter才转发|
|594 applyMovementKey|move：letter优先，否则真实base导航|
|606 gamePadButtonHeld|gamepadHeld：letter优先，否则base|
|618 receiveGamePadButton|gamepad：letter优先，否则base|
|630 performHoverAction|重置description/hover/value/noteImage；letter优先；侧栏hover；物品scale±.02，已获/已知/成就才描述，未知???；无命中清hoverItem；真实箭头hover|
|690 createDescription|createCollectionDescription：成就文字/秘密图或15行截断文本/@姓名/礼物reveals；实际物品名描述替代/统计；烹饪tooltip克隆与recipe；鱼次数与最大长度公制；rawPrice|
|820 draw|collectionsPageView：侧栏/翻页、分batch，已获白/未知黑.2/已知DimGray.4；成就确定性medal、真实item tooltip或文本+秘密图；letter最顶层|

源cook名称兼容常量和少量排除ID是流程条件，不是复制游戏完整目录；没有写入新菜谱、鱼、成就、原文本或素材。颜色draw VM可能是RGBA或{rgba,alpha}，宿主渲染应按既有VM规范消费，不能把未接provider宣称已呈现。

## 唯一必要综合证明

一次 node 合成链通过：35个合成目录条目产生2页；已获出货数量读入描述且原统计不变；真实事件翻页、切信件分类、点击打开子页使ready/close false、update destroy后恢复；source专用原排序在缺数据时拒绝；Exit脏选项在未确认或未完成保存时拒绝，完成后有序返回sound→exit-to-title且清pending。此证明验证纯编排，不宣称未知正式目录或UI已接入。两个模块 `node --check` 通过；未扩大测试矩阵。
