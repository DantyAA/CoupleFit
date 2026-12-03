# MenuWithInventory：背包菜单基类与 cursor 退出结算

先查 `local-source-inventory.json`：该文件为 pending-analysis，仓库无同名实现。完整读取本地 `StardewValley.Menus/MenuWithInventory.cs` **336行**，SHA-256 `d7c1d7fca1ef4361e9907eefc7d05095020aa74a6c223a2f4cf9329ef9b7ba12`。**1构造器+14方法+1属性（含get/set）**，14个字段、2个region常量均核查。

另完整读取直接依赖 `ItemExitBehavior.cs` **14行**，SHA-256 `e7de305f49882d67ef439b4ebcabe5f55b431060cf504eb1332dc1cbb03193ad`，4值枚举全部保留。此为用户本地反编译参考，不宣称开源授权，不复制原贴图或内容目录。

新增 `game/ported/inventory/menu-with-inventory.mjs`。复用既有 InventoryMenu 的布局、左右点击、附件、增加、hover、VM，以及共享 Item clone/metadata规则；未新增库存、钱包、工具或GUI库。原基类的真实边距通过 IClickableMenu.cs 44/48/50 行核对为40/96/16，不用经验值替代。

## 可执行 API 与主端接线

```js
const {state, intents} = createMenuWithInventory({
  viewport: actualViewport, playerItems: actualPlayerSlots,
  maxItems: actualPlayerCapacity,
  okButton: true, trashCan: true,
  heldItemExitBehavior: 'ReturnToPlayer'
});
const layout = menuWithInventoryLayout(state);
// {x,y,width,height,playerX,playerY} 可直接供 ItemGrabMenu layout 使用
```

- `setMenuHeldItem(state,item|null) → {state,intents}`：非null赋值输出 `onDetachedFromParent`，包括相同值重赋。item clone保留全metadata，不把still-in-slot实例复制成合法cursor。
- `leftClickMenuWithInventory/rightClickMenuWithInventory/rightClickMenuOnlyToolAttachments`：返回新库存与heldItem及顺序意图。
- `menuWithInventoryReadyToClose`：AllowExitWithHeldItem为真或heldItem为空。
- `rescueMenuHeldItem/closeMenuWithInventory(state,{emergency},p)`：source四出口与落地链。`ReturnToPlayer=0 / ReturnToMenu=1 / Drop=2 / Discard=3`；字符串或原整数都可输入。不存在source枚举ThrowOut/Trash。
- ReturnToPlayer 显式要求 `p.addItemToPlayer(heldItem,actualInventory) → {inventory,remaining,intents}`，复用宿主真实Farmer接收规则；不以普通tryAdd伪装完整Farmer。ReturnToMenu 直接复用现 InventoryMenu.tryToAddItem。Drop不尝试收回；Discard只清cursor。非空剩余都沿DropHeldItem落地并清cursor。
- `dropMenuHeldItem` 的standingPosition是宿主锚点；`playerFacingDirection`必须真实传入。ItemGrab+LibraryMuseum的源特殊方向2由 `isItemGrabMenu/contextIsLibraryMuseum` 标志保留。onAddItem registered时输出一次callback意图。
- 两侧库存/cursor与副作用必须在宿主同一所有权事务结算。close的closed幂等是本项目会话安全补充，不能代替跨客户端CAS；本模块没有独立save、没有健康数据写入。

## 全部成员映射

|源行|成员/源语义|实际可执行对应与依赖|
|---|---|---|
|10/12|region_okButton=4857、region_trashCan=5948|`MENU_INVENTORY_REGIONS`，原值|
|14–42|14字段|heldItem、描述/hover、InventoryMenu、组件、timer、lid rotation、出口policy等纯快照；没有序列化delegate或玩家对象|
|44–55|heldItem get/set；value?.onDetachedFromParent()|`setMenuHeldItem` + state.heldItem；detach为显式宿主意图；未知具体子类detach变异仍需provider消费|
|57–96|ctor(highlighter,ok,trash,offsets,policy,allow)|`createMenuWithInventory`，800/600+两倍border、viewport居中/最小边缘、库存offset、按钮矩形/region/邻居、trashLevel源rect、drop隐形区。真实slots必需，视觉playerInventory=false但inventoryIsPlayer=true|
|98–118|movePosition(dx,dy)|`moveMenuWithInventory`，菜单/InventoryMenu/OK/trash/drop组件同差量移动|
|120–127|readyToClose()|`menuWithInventoryReadyToClose`，原bool门槛|
|129–133|cleanupBeforeExit()|`closeMenuWithInventory`，先Rescue再baseCleanup意图|
|135–139|emergencyShutDown()|同函数emergency=true，先Rescue再baseEmergency意图|
|142–160|RescueHeldItemOnExit()|`rescueMenuHeldItem`，ReturnToPlayer/ReturnToMenu/Discard，余值Drop或非空剩余统一DropHeld；held setter依序输出detach|
|162–176|DropHeldItem()|`dropMenuHeldItem`，throwDownITem声音、方向/博物馆特殊方向2、debris、onAdd回调、清held|
|178–200|receiveLeftClick(x,y,playSound)|`leftClickMenuWithInventory`，InventoryMenu先行；ready且OK→exit/eventcmd++/bigDeSelect；trash命中且canBeTrashed→trash/清。源边界外trash.containsPoint无副作用检查不凭空新增行为|
|202–205|receiveRightClick(...)|`rightClickMenuWithInventory`，复用现右键规则并setter|
|207–210|receiveRightClickOnlyToolAttachments(...)|`rightClickMenuOnlyToolAttachments`，固定playSound=true，onlyCheckToolAttachments=true|
|212–251|performHoverAction(x,y)|`hoverMenuWithInventory`，描述清空、库存hover/文字、OK scale±0.05、trash盖声/π/48递增与钳制、两次调用真实reclamation price、Strings\\UI:TrashCanSale provider。未知价格不编造|
|253–259|update(GameTime)|`updateMenuWithInventory`，wiggle>0才减**Milliseconds分量**，不按TotalMilliseconds、不钳负值|
|261–305|draw(SpriteBatch,bool,bool,r,g,b)|`menuWithInventoryView`，trash/lid、上下框/分隔、文字换行/字体缩放与抖动、OK、InventoryMenu VM的原顺序；parseText/measureText/randomInt为真实provider，无原画|
|307–330|gameWindowSizeChanged(old,new)|`resizeMenuWithInventory`，base位置由resizeBaseMenu provider，最小边缘、重建库存与按钮、moveItemSound保留。源resize丢offset/按钮ID、trash用另一rect，未擅自修饰；原drop隐形区未重建也保留|
|332–335|draw(SpriteBatch) override|`drawMenuWithInventoryDefault` **明确抛MENU_INVENTORY_DRAW_NOT_IMPLEMENTED**，源此重载就是NotImplementedException；不静默假绘制|

## 差异、宿主边界与真实完成状态

源C#当前player库存引用由显式playerItems传入；返回actualInventory是同一权威库存的下一快照，不是再造一份物理库存。源held setter的子类onDetachedFromParent、Farmer.addItemToInventory、trash回收金、世界debris、currentEvent++、baseGUI关闭与纹理都要求宿主落地，不因输出意图就记作真实完成。

源码对象身份/callback处理沿现InventoryMenu注入；没有高亮函数时默认其现有all规则。手柄/指针具体renderer由主端，菜单VM不声明原图/高质量画面已接。准确viewport layout和出口结算已可被ItemGrab正式宿主消费；本批不改该冻结文件，也不改main/farm或全局台账。`ReturnToPlayer`无provider时明确失败，避免假装物品已回收。

## 唯一必要证明

一次纯Node生命周期通过：1280×960 viewport准确得layout(200,140,880,680)、玩家库存(236,452)；setter输出detach、持物ready拒绝；ReturnToMenu同metadata3+4→库存5、debris2，全7件守恒，颜色/modData不丢；原输入未改；重复close无新意图；1250ms按分量250使wiggle100→-150。启动`node --check`通过。未新增矩阵或浏览器检查，尚未宣称正式箱子入口完成。
