# QuestContainerMenu 第 01 批

完整读取本地 `Stardew Valley/StardewValley.Menus/QuestContainerMenu.cs`：220行，SHA-256 `d782f2fc1f9167bc18f3e1b60f424464469c8640523dc19dfdbd5eda9976b9ff`。1构造器+8方法=**9行为成员**；另 ChangeType 三枚举值和 ItemsToGrabMenu/stackCapacityCheck/onItemChanged/onConfirm 四字段。来源为既有反编译目录，沿用来源审计，不称为开源授权；没有复制原美术。

产物 `game/ported/quests/quest-container-menu.mjs`。按 cavecrew-builder 简洁范围，仅本模块与本文，未改共享台账/存储/宿主，没有提交。

## 复用调查

已核查 `game/ported/items/item.mjs` 和 `game/item-instance-bank.mjs`。直接复用 cloneItemInstance/splitItemStack/canStackItemInstances/addItemToStack/maxItemStack，并复用 validateItemInstance 拒绝只读装备投影/错误占位物入实体库存。现 instance-bank 的 add 在容量不足时全拒，与本源“部分装入、剩余退回”不同，因此只补 partial-add 薄循环，未新增物品规则、余额或持久化键。metadata 堆叠使用项目现有更严格同 metadata 策略，避免风味、品质、颜色、modData 被吞掉。

另只读 `InventoryMenu.tryToAddItem`（241–293行）确认：先合并，再找空位，部分接受时返回余数；它不是 bank 的原子全收机制。

## 宿主 API

- `createQuestContainerMenu({containerSlots,playerSlots,rows=3,heldItem=null,hoverText='',descriptionTitle=null})` →纯会话快照。slots 为真实 Item/null 固定数组，数组长度是容量；没有 count 库存到实体的隐式投影。closed=false 是目标会话防重复关闭标志，不是新增存档。
- `getQuestContainerDonatableAmount(item,{stackCapacityCheck})` →null为0，否则 min(item.count,callback(item))；无 callback 时整栈。callback 必须纯函数，用最新任务已捐数量计算。源允许 callback 负数导致非法 Stack；目标 action 明确拒负数，无修改/发物。
- `applyQuestContainerAction(state,{type:'place'|'grab',slot,amount},providers)` →`{state,moved,intents,changeType}`；对应槽位移转，目标容量不足自动退回源槽，源空变 null。元数据完整保留。amount 为非负整数；零不回调。别名 tryQuestContainerPlace/tryQuestContainerGrab 同契约。
- place 按 GetDonatableAmount 和 amount 限制，不把 highlight 当点击禁用规则。grab 完全不受玩家 highlightItem 限制，保留源临时 highlightAllItems 的效果。正数尝试即使目标满到 moved0，也发 onItemChanged（源同样调用）；成功移动发 Ship/coin 音效 intent。没有把 onItemChanged 当领奖或真正销毁物品。
- `receiveQuestContainerClick(state,{button:'left'|'right',area:'player'|'container',slot,confirm},p)` 将宿主真实 hit-test 转为动作。左键整栈、右键1；confirm 仅左键检查 readyToClose 并关闭。source 的坐标相交双重 if 由宿主区域命中负责，当前模型不伪造屏幕坐标。
- `cleanupQuestContainerBeforeExit` → onConfirm/baseCleanupBeforeExit intents；closed 防同会话重复确认，不付款、不消耗容器。readyToClose 默认 true，可由宿主显式检查。confirm 回调真正交付与撤回的权威存档事务尚未接。
- `hoverQuestContainer` 返回 item/highlighted、baseHover/containerHover intents，heldItem 传递保留。
- `questContainerView` 返回两个槽位视图、source rows/columns/width、overlay opacity0.5、hoverText/descriptionTitle/heldItem、titleOffset、dropButtonId=-500、initialSnappedComponentId53910、源容器底行 downNeighbor 与玩家前12格 upNeighbor。主题绘制由已有 UI/Phaser 宿主完成，无原字体/边框/纹理假装存在。

## 全成员表

| 源行 | 签名 | 实现 / 实际分界 |
|---:|---|---|
|25|QuestContainerMenu(IList<Item>,int,highlightThisItem,Func<Item,int>,Action,Action)|createQuestContainerMenu/questContainerView；容量、行、callback语义保留。源 MenuWithInventory 的实际坐标/组件边界/非首排导航left/right/down与okButton连接仍须真实UI宿主，不假造控件|
|79|GetDonatableAmount(Item)|getQuestContainerDonatableAmount；null/整栈/callback上限|
|93|TryToGrab(Item,int)|tryQuestContainerGrab；绕过highlight、部分接受返还、正数尝试callback、空槽null|
|119|TryToPlace(Item,int)|tryQuestContainerPlace；捐赠限制、Ship、部分接受返还、callback|
|142|receiveLeftClick(int,int,bool)|receiveQuestContainerClick left；整栈/确认，坐标→area由宿主|
|168|receiveRightClick(int,int,bool)|receiveQuestContainerClick right；单个/无确认|
|190|cleanupBeforeExit()|cleanupQuestContainerBeforeExit；确认intent先于base cleanup，目标closed去重|
|196|performHoverAction(int,int)|hoverQuestContainer；两个hover意图与heldItem|
|202|draw(SpriteBatch)|questContainerView；遮罩/两库存/隐藏上区/hover/held/title信息，渲染adapter-not-integrated|

ChangeType None0/Place1/Grab2 由 QUEST_CONTAINER_CHANGE_TYPE 导出。stackCapacityCheck 是函数注入、不序列化；onItemChanged/onConfirm 是有序 intents，不能凭 UI 回调自行改变金币/健康积分。

## 必要证明与未接范围

一次纯链 PASS：品质2/modData物品共8个，容器4/最大5、玩家4；尝试捐3仅装入1并退回其余，随后右键撤回1，highlight=false仍可取；总数仍8且 metadata不丢、原输入不变；全满尝试 moved0仍有 onItemChanged；确认发 onConfirm。未新增测试矩阵。

状态：**可执行核心与视图模型已交，正式容器/委托事务尚未接**。未审或未实现 MenuWithInventory 全部基类行为、实际游戏手柄导航控件、原美术、真实渲染、跨设备共享容器。宿主必须把 player/container 同快照 CAS 保存；避免把会话 slots 与 count/instance bank 重复登记为双份物品，不能只保存一侧。确认回调若负责消耗捐品，应同任务奖励在一个权威事务中完成。本模块不触健康、评分或任何存档。
