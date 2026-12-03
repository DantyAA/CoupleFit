# CraftingPage.cs：配方分页、选择与同事务制作计划

完整读取本地 `StardewValley.Menus/CraftingPage.cs` **720行、25个显式构造器/方法、7常量**。SHA-256 `c9a3306961810a3f954e39e24b691adb2d1a66c384a0eef8a4a2f4b6a20ef305`。源为用户本地反编译参考，不宣称开源授权；未复制原配方目录、酒菜、图集、字体或玩家解锁数据。

新增 `game/ported/crafting/crafting-page.mjs`；没有主端、farm、台账或workbench host改动。先查已适配模块后复用 `CraftingRecipe` 的createItem/材料匹配/额外材料/消耗顺序、InventoryMenu点击/hover/VM、ClickableComponent与TextureComponent几何及hit、Item元数据/stack/getOne、BuffEffects聚合。源实际继承IClickableMenu，**没有**套MenuWithInventory的退出策略；其紧急CollectOrDrop作为真实provider。没有另造配方库存、计时器或新制作库。

## 稳定宿主契约

```js
const {state, intents} = createCraftingPage({
  x, y, width, height, cooking: false, standaloneMenu: true,
  playerItems: actualInstanceSlots, maxItems: actualCapacity,
  materialContainers: actualOrderedChestSlotArrays,
  recipeDefinitions: actualProjectRecipeDefinitions
}, {
  knownCraftingRecipes: actualCraftCounts,
  knownCookingRecipes: actualLearnedCookingCounts,
  recipeContext: {getItemData, createItem, rng}
});
const plan = craftCraftingPageRecipe(state, actualRecipeName, {playSound:true}, providers);
// plan = {state,crafted,consumed,intents}
```

- `recipeDefinitions`为现 `createRecipeDefinition` 的plain结果，不是一套新目录。原GetRecipesToDisplay另有可执行函数：不烹饪只列已知crafting键；烹饪按源第三slash字段严格int排序，Moss Soup最后。项目显式definitions覆盖列表时不会凭空添加不存在的Moss Soup或Torch。
- 玩家唯一下一快照为 `state.inventory.actualInventory`；真实材料容器下一快照为 `state.materialContainers`，数组顺序与传入owner索引对应。`consumed[].inventory=0`为玩家，>=1为传入容器顺序，携带被真实split的完整实例。原函数的源槽位置只属于消费前快照，不是之后压缩槽号。
- `heldItem`是脱离材料后的制作输出，不是额外入账副本。宿主必须在同一CAS/权限锁内保存所有材料变动+最终输出去向，不能保存一个待丢cursor同时另增products。纯模块不读写存储，不假造跨设备锁。
- `craftCraftingPageRecipe(state,recipeId,{playSound},p)`只允许当前页真实条目、非ghosted、有真实材料。`createRecipeItem`真实注册目录/provider必需；不能以随便返回ID假装造物成功。
- 原料理0品质且实际附加材料917足够时产物quality2，制作后同一事务再扣917；用完最后份输出Seasoning_UsedLast文案意图。不发免费调料、不扣健康积分。未知917由实际registry结果决定是否存在，不强造。
- held已有时按原名字/getOne堆叠/numberProduced与max门槛判定后才扣料；metadata比较沿现更严格Item规则。材料不足或held不兼容返回crafted:false、零consumed/意图，输入不变。
- `clickCraftingPage`支持真实x/y、`targetId`或`recipeId`语义宿主hit。左键1次、Shift5次、Shift+Ctrl25次；每次重新检查剩余材料且只首轮声音，右键1次。真实库存点击仍由InventoryMenu处理。
- gamepad或Shift单件工具自动入包需真实 `couldInventoryAcceptThisItem(item,actualSlots)→boolean` 与 `addItemToInventoryBool(item,actualSlots)→{accepted,inventory,intents}`，未提供则明确失败，不能把模版工具当已拥有物。
- `craftingPageView`给本页recipes（ghosted/craftable/count/icon/几何）、plans/页数/held，供现工坊或workbench pane立即消费。`getRecipeIcon`可注入项目实际图标；无图返回artAvailable:false/texture:null，不把原atlas当可用资源。

## 全成员映射

|源行|源成员|可执行对应/边界|
|---|---|---|
|16–28|7布局/region常量|`CRAFTING_PAGE_CONSTANTS`原值40、10、4、88、89、8000、200|
|30–67|hover/InventoryMenu/held/pages/currentPage/recipe/button/material/standalone等字段|纯state；pages数组的entries保存component+recipeId，definitions独立plain引用表，避免序列化函数/原Texture2D|
|69–104|CraftingPage(x,y,w,h,cooking,standalone,containers)|`createCraftingPage`，原边距40/96/16、玩家真实库存但视觉playerInventory=false、灰槽、顶行导航、trash106/drop107；standalone close button/声音意图；reposition与snappy|
|107–146|GetRecipesToDisplay()|`craftingRecipesToDisplay`：已知crafting过滤、cooking排序+Moss Soup尾置；原目录必须provider，项目可显式definitions，不偷带原目录|
|148–160|getContainerContents()|`craftingContainerContents`：无容器null，否则按真实数组顺序flatten完整实例；仅临时查询视图，非新库存|
|162–165|craftingPageY()|`craftingPageY`，y+top+border-16|
|167–170|createNewPageLayout()|`createCraftingPageLayout`，10×4 null布局|
|172–177|createNewPage()|`appendCraftingPage`，新增空页返回索引|
|179–194|spaceOccupied(layout,x,y,recipe)|`craftingSpaceOccupied`，当前占位或bigCraftable下面占位/底行拒绝|
|196–250|layoutRecipes(names)|`layoutCraftingPageRecipes`，按源逐项扫描40格、大物占上下两格、id201起、72步长、64/128高、ghosted、自动导航region8000；实际图片provider或缺图标记|
|252–260|noSnappedComponentFound(dir,region,id)|`craftingNoSnappedComponent`，先base意图，8000向下→玩家id%10并反设upNeighbor|
|262–266|snapToDefaultClickableComponent()|`snapCraftingPageDefault`，取本页第一条。源空页First会抛，目标也显式SOURCE_EMPTY_FIRST，不虚构可选条目|
|268–282|actionOnRegionChange(old,new)|`craftingRegionChange`，进入9000且old非0，把首10玩家slot up赋当前component的up；base意图|
|284–296|receiveKeyPress(Keys)|`keyCraftingPage`，base意图、Delete可trash、gamepad+menuKey持物移鼠标trash中心；canBeTrashed/isMenuKey provider|
|298–323|receiveScrollWheelAction(dir)|`scrollCraftingPage`，边界页切换、更新组件、shwip、snappy锁88/89；不无条件滚页|
|325–329|gameWindowSizeChanged(old,new)|`resizeCraftingPage`，真实resizeBasePage provider后Reposition；不假算原base viewport|
|331–369|RepositionElements()|`repositionCraftingPage`，重列/重布局、>1页箭头、inventory SetPosition、trash/drop/箭头位置、更新当前页组件。保持源不主动清旧箭头字段；若当前页失效显式报错，不悄悄修改原规则|
|371–416|receiveLeftClick(x,y,bool)|`clickCraftingPage(button:left)`，base→玩家inventory、上下按钮、每recipe1/5/25循环、Shift单件自动入包、trash/界外落物。held及inputs在单纯快照里依序推进|
|418–426|_UpdateCurrentPageButtons()|`updateCraftingPageButtons`，当前条目component列表+populate意图|
|428–499|clickCraftingRecipe(c,playSound)|`craftCraftingPageRecipe`：实际createItem、917/quality2、held检查、源consume顺序、额外材料、quest type2、实际known craft产出次数、cookedRecipe/成就、gamepad收物。计数保存在state，宿主须与产物同事务消费，未假装全局已更新|
|501–511|receiveRightClick(...)|`clickCraftingPage(button:right)`，玩家右键后当前页一次制作（源无额外base右键调用）|
|513–591|performHoverAction(x,y)|`hoverCraftingPage`，prevRecipe、库存hover（源此处传hoverItem而非heldItem也保留）、ghosted???、首次recipe变更createItem、按钮scale±0.02、trash盖声/角度、回收价真实provider|
|593–596|readyToClose()|`craftingPageReadyToClose`：held为空|
|598–686|draw(SpriteBatch)|`craftingPageView`：standalone框/分隔/库存/trash、FrontToBack+PointClamp recipe VM、ghost/缺料颜色与堆数、tooltip/held16偏移/base/箭头/mouse、最终recipe tooltip。烹饪BuffEffects复用现模块，raw ObjectData/createBuffsFromData须真实provider，不猜buff|
|688–691|_ShouldAutoSnapPrioritizeAlignedElements()|`craftingPagePrioritizeAlignedElements`恒false|
|693–708|IsAutomaticSnapValid(dir,a,b)|`craftingPageAutomaticSnapValid`，箭头向左限制、recipe左右不能玩家、recipe向下不能箭头；余委托baseAutomaticSnapValid|
|710–719|emergencyShutDown()|`emergencyCraftingPage`，base意图后held先清并交真实collectOrDrop(item,actualSlots)→{inventory,intents}。未知世界drop不假完成；重复调用held为空不再回收|

## 未formal依赖与验收范围

本批可独立计算材料与产物，但不会自行写另一套库存。root workbench应给定真实附近箱子次序/权限/revision，接对应当前farm/箱材料array映射；本模块没有声称建筑可达性或箱子锁已经完成。普通count背包不能与instanceSlots镜像同份材料。

原IClickable base输入/关闭、玩家Farmer收取、quest/achievement、实际craftCounts存档、世界drop/trash钱、ObjectData→buff创建和字体/图标/纹理渲染均为明确provider/intents。项目无该世界依赖时不是自动成功；有实际缺口会throw。recipe selection图标为空是明确缺素材，不能计入高质量UI完成。

## 唯一必要证明

单次纯制作链PASS：现CraftingRecipe定义的自有project-salad（非原版目录），玩家胡萝卜1+箱内胡萝卜3/调料2→第一次制作quality2一份→Shift重复基于真实余量只再做一份并停止，共消耗胡萝卜4/调料2→两个quality2完整实例份额；用完最后调料提示意图、无料再点不扣/不增；emergency真实provider一次收回held，重复不再收物；原输入未改。core无存储写入。启动语法检查通过；没有扩展测试矩阵或浏览器回归。
