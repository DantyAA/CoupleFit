# InventoryMenu.cs：背包格子纯交互与视图模型

先查现有台账 `local-source-inventory.json`，实际文件为 **pending-analysis**、destination=null，无既有InventoryMenu实现。完整读取本地 `../StardewValleyDecompiled/Stardew Valley/StardewValley.Menus/InventoryMenu.cs`：**613行、22个显式构造器/方法、1个highlight delegate、BorderSide枚举4项、10个region常量**。

SHA-256：`ab907239dca5e77b61091d8d8703078ff94eb06f70d4f501342e61ff95855b10`。

交付 `game/ported/inventory/inventory-menu.mjs`，复用现Item clone/split/canStack/add/max规则，IList内容沿用一个actualInventory快照，不新建钱包或另一份owner背包。底层索引/实例bank继续使用既有Inventory模块；菜单本身不需要再包一层可变managed-list与索引缓存。源代码来自本地反编译参考，未据公开可见性声称开源授权，也未带原图集/字体/文字/NPC数据。

## 基本API与所有权

```js
let {state,intents} = createInventoryMenu({
  x:actualX,y:actualY,actualInventory:actualSlots,
  playerInventory:false,inventoryIsPlayer:false,
  maxItems:actualPlayerMaxItems,playerItemCount:actualPlayerSlotCount,
  capacity:36,rows:3
});
const r = inventoryMenuRightClick(state,{
  slot:0,heldItem:actualDetachedHeldItem,shift:actualLeftShift
},{highlightMethod:actualHighlight,currentToolIndex:actualCurrentToolIndex});
state=r.state; // 宿主同一事务反写actualInventory与heldItem
```

`playerInventory`只是源布局/回调参数视觉flag，**不能冒充actualInventory.Equals(Game1.player.Items)**。后者由明确的`inventoryIsPlayer`提供。输入必须实际slots；源actualInventory=null的回退由宿主先提供真实player slots，不默认新建空背包。若实际owner是player，构造器只补null至maxItems；若自定义容器，须提供真实playerItemCount，必要时产生padCurrentPlayerInventory(toLength)计划，不在模型内复制另一个player inventory。

所有转移返回 `{state,heldItem,intents}`，输入不变。heldItem必须是宿主实际脱离背包的持有实例，不能把还在slot中的物品再当外部held副本传入。宿主的权限/revision/同锁事务仍是防复制边界；纯菜单不是额外库存权威。

## 全部方法映射

| 源行 | 成员 | 对应实现/实际行为 |
| --- | --- | --- |
| 78 | InventoryMenu(...) | createInventoryMenu；默认capacity36、rows3、64格，完整邻接区域/布局/owner补空位；highlight默认全亮。 |
| 145 | GetBorder(BorderSide) | getInventoryMenuBorder；上下左右格列表，Bottom特意按actualInventory.Count-rowSize而非capacity。 |
| 199 | highlightAllItems(Item) | inventoryHighlightAllItems恒true。 |
| 204 | highlightNoItems(Item) | inventoryHighlightNoItems恒false。 |
| 209 | SetPosition(int,int) | setInventoryMenuPosition，按新旧差额移动格子与drop按钮。 |
| 215 | movePosition(int,int) | moveInventoryMenuPosition，纯相对移动。 |
| 228 | ShakeItem(Item) | shakeInventoryMenuItem的item入口，按实际引用IndexOf或显式resolveItemIndex定位，不按同itemId乱选。 |
| 233 | ShakeItem(int) | 同函数index入口，合法格计时end=nowSeconds+.5。 |
| 241 | tryToAddItem(Item,string) | tryToAddInventoryMenuItem；先亮格可堆叠、再空位、最后剩余，保留声/回调路径。 |
| 295 | getInventoryPositionOfClick(int,int) | getInventoryMenuPositionOfClick，命中slot id，否则-1。 |
| 307 | leftClick(int,int,Item,bool) | inventoryMenuLeftClick；全取、空位放入、堆叠、交换与highlight特殊许可。 |
| 348 | snapToClickableComponent(int,int) | snapInventoryMenuToComponent；命中格左上，否则原坐标。 |
| 360 | getItemAt(int,int) | getInventoryMenuItemAt；命中格实例副本或null。 |
| 372 | getItemFromClickableComponent(ClickableComponent) | getInventoryMenuItemFromComponent；按name/id取真实slot。 |
| 385 | rightClick(int,int,Item,bool,bool) | inventoryMenuRightClick；工具附件优先、onlyCheck、单件/shift半叠、持有叠补充封顶、持有工具停止事件。 |
| 477 | hover(int,int,Item) | hoverInventoryMenu；描述/hover文本、scale衰减/增大、真实bundle相关或明确宿主检查意图。 |
| 517 | setUpForGamePadMode() | setupInventoryMenuForGamepad；baseSetup意图与首格右下偏移8px鼠标位置。 |
| 527 | draw(SpriteBatch) | inventoryMenuView默认RGB=-1。 |
| 532 | draw(SpriteBatch,int,int,int) | 同VM接受p.red/green/blue，槽/灰格/快捷键/实例图标、抖动与透明度计划。 |
| 596 | GetSlotDrawPositions() | getInventoryMenuSlotDrawPositions，源绘制布局（与constructor命中框边界差异保留）。 |
| 606 | receiveLeftClick(int,int,bool) | receiveInventoryMenuLeftClick明确空操作，源不转发leftClick。 |
| 610 | performHoverAction(int,int) | performInventoryMenuHoverAction明确空操作，源不转发hover。 |

源delegate作为每次输入的 `providers.highlightMethod(item)→boolean`，默认全亮；函数不塞入可序列化state。源inventory组件、_iconShakeTimer、actualInventory、playerInventory、drawSlots/showGrayedOutSlots、capacity/rows/gaps、drop按钮、moveItemSound和四个hover/description字符串均保留意义。常量由INVENTORY_MENU_REGIONS与INVENTORY_BORDER_SIDES导出。

## 左右键、shift、品质与回调顺序

`inventoryMenuLeftClick(state,{slot或x/y,heldItem,playSound?},p)`：

- 非highlight现有格通常拒绝；但源左键允许其与heldItem实际可stack时继续，右键没有这项例外。
- 持有空时取整个stack，moveItemSound后按真正player-owner/currentToolIndex发actionWhenStopBeingHeld，再清槽。
- 持有非空放空格/堆叠/交换，先stoneStep，再已读Utility.addItemToInventory流程。实际player owner必须提供getItemReceiveBehavior(item)返回needsInventorySpace布尔：不需格子的特殊接收只发OnItemReceived，不伪装放进格子。缺provider明确拒绝。
- Utility空格：写槽 → player OnItemReceived → onAddItem(item,null)。堆叠：写合并槽 → player OnItemReceived(实际moved) → 有剩余才onAddItem；无剩余源不调用该callback。交换当前player工具槽：旧stopBeingHeld→新beingHeld→替换→OnItemReceived→onAddItem→返回旧物品。

`inventoryMenuRightClick(state,{slot或x/y,heldItem,shift,onlyCheckToolAttachments,playSound?},p)`：

- 首先处理真实Tool且held为空/Object的附件。需要实际canAttachTool(tool,held) boolean及attachTool(tool,held)→`{tool,detachedItem,intents?}`。不伪造鱼饵/工具附件；provider缺失拒绝。onlyCheckToolAttachments在附件不适用时原样返回。
- 无held且maximumStackSize!=-1时：普通取1；按LeftShift且stack>1取ceil(n/2)，格内留floor(n/2)。shared split保留quality/风味/parent/modData。
- 有held时必须实际可堆叠且未满：普通从格内取1补到held；shift取ceil(格内/2)，再受held剩余容量封顶。不是向格内放1。格被取空时按源时序发stopBeingHeld，声在该事件之前；无held且单件取出时stop在声之前。
- 源这里的currentToolIndex检查未加player-owner条件，模块保留；Utility左键取出/交换则有真正owner条件，不将两条规则混同。
- shared canStackItemInstances在源类别/品质/名字判断上额外保护完整实例metadata，不合并不同modData/风味以避免丢数据。这是项目已有安全规则复用，未声称源canStackWith原样检查所有metadata。

`tryToAddInventoryMenuItem(state,item,{sound='coin',...})`：第一轮只向highlight现有格堆叠，第二轮才空位；不会因incoming不highlight而禁止空格。全堆入路径源try/catch包含sound与onAddItem两个调用，模型以相同bestEffortGroup保留顺序；callback看到count0的已消费输入只标callbackOnlyZeroStack，不准写成背包实例。空位路径sound异常被单独吞掉，后续Utility仍执行；部分堆入无空位时最后sound是未捕获计划。onAddItem仅options.onAddItemRegistered=true时发事件，省略表示源delegate为null。

辅助依赖核查 `Utility.cs:5758 removeItemFromInventory`、`:6163 addItemToInventory`；只是适配本菜单实际调用片段，不将整Utility登记完成。

## hover、键盘、slots与画面边界

- 原文件没有receiveKeyPress、普通键盘搬运或自动shift-click搬到别箱逻辑；LeftShift仅rightClick读取旧键盘状态。模块接受宿主已确认的shift布尔，不凭空声称已支持所有快捷键。
- hover需要真实getDisplayName/getDescription/getHoverBoxText；每次全部slot scale减.025夹1，命中亮格再+.05夹1.1。源hoverBox为null时再次读取描述。Object检查CommunityCenter若没有实际provider，返回checkCommunityCenterBundleHover明确依赖意图；不伪造建筑或bundle已完成。提供couldUseInCommunityBundle时必须真实boolean。
- ShakeItem按引用，不按同ID猜选。绘制仅有实际shake时要求nowSeconds和randomInt(-1,2)，两轴独立偏移；过期删timer。无隐式Math.random或墙钟混合。
- drawVM保留slot source tile10、灰tile57、player前12格1..9/0/-/=快捷键、当前工具红/其他dimGray。drawSlots=false时仍绘图标但不画格/键位。source drawInMenu/原menuTexture/uncoloredMenuTexture/tinyFont测量由实际renderer提供，模型不造图标。
- constructor首行修正判断`i<=capacity/rows`，源draw/GetSlotDrawPositions是`i<capacity/rows`；命中框与视觉位置在边界slot可能差12px，真实差异保留并明确，非声称已修复。
- 源IClickableMenu边距40、side清边16的drop按钮位置保留。playerInventory视觉flag与showGrayedOutSlots只影响灰格画面；实际slot是否可点按actualInventory.Count，不凭灰格另写权限规则。宿主需真实容量约束。

## 一次必要品质/数量守恒证明

`node /tmp/couplefit-inventory-menu-proof.mjs` **PASS**：11金品质物品shift取6留5、再补3、空位放/取/合并回11，灰highlight不同品质拒取；实际额外输入4个银品质另占格不并入金品质，初始14+输入4=18；品质/modData不变。另同一链核实player补空位/receive provider拒绝及回调顺序、hover待依赖意图、抖动VM和源空接收方法。`node --check game/ported/inventory/inventory-menu.mjs`通过，未扩矩阵。

交付为613行22成员纯适配，不是正式DOM/触控背包或原SpriteBatch画面。真实owner/revision、held物品来源、onAdd/OnItemReceived/工具附件回调及renderer需主端同事务接入；不新增钱包或owner copy，不触健康，不改台账/宿主，不提交。
