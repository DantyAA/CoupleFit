# StorageFurniture 第 01 批

完整读取本地 `Stardew Valley/StardewValley.Objects/StorageFurniture.cs`：271行，SHA-256 `68f172b800c53f2a555dcb80fec10538a6ce5bdd954a892d9c05087ab7c0f5d2`。**3构造器+21方法=24行为成员**。原 heldItems 与 mutex.NetFields 依赖保留为本地列表/明确网络意图，未称为真实Netcode。来源沿用反编译目录审计，不称为开源，不复制原家具目录/贴图。

交付 `game/ported/objects/storage-furniture.mjs`。调查并复用既有 `ported/furniture/furniture.mjs`、`ported/items/item.mjs`、`item-instance-bank.mjs` 验证规则。Inventory.cs是引用列表，不提供物品堆叠；现bank add为全收/全拒，与源AddItem部分合并后可能返还余数不符，因此复用Item堆叠补薄循环，不新增库存份额、资源账本或持久化键。

## API/宿主分界

- `createStorageFurniture({base,heldItems=[]},p)`返回源Furniture扩展state；base须为真实createFurnitureState模型。无base时调用 `createBaseFurniture()` / `(itemId,tile)` / `(itemId,tile,initialRotations)` 分别对照三个源构造；未知家具尺寸/图集不编造。heldItems真实Item/null，沿用bank验证拒绝错误工具/只读装备投影。
- `addStorageFurnitureItem(state,item,p)`→{state,remainingItem}。先resetItemState、清null、逐existing metadata安全堆叠，再有少于36项才追加整条，满则返回余量。未偷偷夹到36以内丢物。基类Item.resetState原为空可以复用；已知具体runtimeType缺真实reset provider明确异常。项目堆叠沿用已有严格metadata比较，保护品质/颜色/风味/modData。
- `grabStorageFurnitureFromInventory(state,item,p)`→state/remainingItem/intents。源count0先置1；AddItem全收时返回removeExactItemFromPlayerInventory intent，余量交纯addItemToPlayerInventory planner（需返回remainingItem/intents）；清null后重开chest、恢复held item与snap ID。**这是源UI回调plan，不是假设输入物品已经从真实玩家库存移出**；宿主需用真实槽位/对象身份把双边同快照原子保存。
- `grabStorageFurnitureFromChest(state,slot,p)`由couldPlayerAcceptItem明确布尔决定是否移除指定槽/清null/重开chest，返回removedItem。源真正给玩家物品由ItemGrabMenu拥有；本函数没有同时造一个玩家物品份额。不能只保存移除不接其真实转移。
- `showStorageFurnitureChest/Shop/Menu`返回菜单VM/intents。默认ShowMenu是Shop，**不是Chest**。Chest选项、整理/右键/可退出键、source与beforeCleanup钩子明确；Shop按source SortItems排序，price0/stock1/LimitedStockMode.None、currency0，源槽slot保留作身份映射。没有复制美术/伪造真实商店。
- `onDresserStorageItemDeposited`源衣柜直接追加，无Chest36容量限制；当前Shop时重建stock+dwop并value=true，否则虽追加仍value=false。`onDresserStorageItemWithdrawn(state,slot,{isItem})`只移除那一项，value始终false。原amount在源回调未使用；真实付款/入玩家袋属于ShopMenu宿主。
- `storageFurnitureCanBeRemoved`先检查真实isMutexLocked再复用Furniture.canBeRemoved；源码未单独禁止heldItems非空的移动，不擅改。`storageFurnitureCanBeTrashed`则heldItems.Count>0直接false（即使全null），否则必须baseCanBeTrashed。
- `checkStorageFurnitureAction` probe恒handled true且无锁请求；正常requestStorageMutex(onGranted ShowMenu)。不在未授权时自行锁定并打开。`closeStorageFurnitureMenu`按releaseMutex→OnMenuClose；`storageFurnitureDayUpdate`先实际Furniture日更再releaseMutex；`updateStorageFurnitureLocation`先location存在时mutex.Update，再baseUpdate provider。
- `newStorageFurnitureCopy`只以itemId/tile调用两参源构造，heldItems默认空，不复制内容或初始rotation，避免把存储物复制到新家具。并非发物命令。
- `sortStorageFurnitureItems`比较Category升序，再双方Clothing且clothesType不同则比较type，再ParentSheetIndex升序；未知排序字段/目录不猜0，可注入getParentSheetIndex。
- `forEachStorageFurnitureItem`先baseForEachItem，若false立即退出；否则applyForEachItemToList处理heldItems。原ForEachItemHelper含子物品递归/remove/replace语义，未在不读全部helper时假造简单遍历完成，缺真实provider明确异常。父模型、列表与继续布尔及intents显式返回。

## 完整逐成员映射

| 源行 | 成员 | 对应 |
|---:|---|---|
|23|StorageFurniture()|createStorageFurniture无参base provider|
|27|StorageFurniture(string,Vector2,int)|createStorageFurniture参数base provider|
|32|StorageFurniture(string,Vector2)|同上两参|
|38|initNetFields()|STORAGE_FURNITURE_NET_FIELDS两扩展字段；真实网络未接|
|44|canBeRemoved(Farmer)|storageFurnitureCanBeRemoved，mutex再基类|
|54|checkForAction(Farmer,bool)|checkStorageFurnitureAction，probe/锁回调|
|64|ShowMenu()|showStorageFurnitureMenu别名Shop|
|69|ShowChestMenu()|showStorageFurnitureChest，完整选项+close钩子与dwop|
|82|GrabItemFromInventory(Item,Farmer)|grabStorageFurnitureFromInventory，零栈/全收/余量/重开/snap|
|108|HighlightItems(Item)|storageFurnitureHighlightItems=true，源highlightAll|
|113|GrabItemFromChest(Item,Farmer)|grabStorageFurnitureFromChest显式slot身份，accept才移除|
|123|ClearNulls()|clearStorageFurnitureNulls，移除null不留空格|
|134|AddItem(Item)|addStorageFurnitureItem，reset→清null→合并→36容量→返余数|
|157|ShowShopMenu()|showStorageFurnitureShop，sorted stock/回调/close钩子|
|177|OnMenuClose()|onStorageFurnitureMenuClose源空，可注入子类行为|
|181|GetShopMenuContext()|storageFurnitureShopContext→Dresser|
|187|canBeTrashed()|storageFurnitureCanBeTrashed，非空先拒|
|196|DayUpdate()|storageFurnitureDayUpdate，基类日更后放锁|
|203|GetOneNew()|newStorageFurnitureCopy，不克隆heldItems|
|208|SortItems(Item,Item)|sortStorageFurnitureItems，三层排序|
|221|onDresserItemWithdrawn(ISalable,Farmer,int)|onDresserStorageItemWithdrawn，Item移除、总false|
|230|updateWhenCurrentLocation(GameTime)|updateStorageFurnitureLocation，mutex再base|
|240|onDresserItemDeposited(ISalable)|onDresserStorageItemDeposited，追加/Shop重建/返回值|
|263|ForEachItem(ForEachItemDelegate)|forEachStorageFurnitureItem，base gating与递归helper provider|

## 必要证明/实际状态

一次纯守恒链PASS：原heldItems[null,品质2物品4/max5]→添加同metadata4→清null并合并为5+3→指定槽撤回3，总计仍8，原输入不改、modData保留；仍有内容不能丢弃；probe不发锁请求。没有私人健康数据，无测试矩阵。

本批 **纯规则/菜单计划已交，正式StorageFurniture/Shop/Chest宿主未接**。mutex真实authority、Player库存身份与容量、ItemGrabMenu/ShopMenu转移、基类特殊runtime item reset、递归ForEach与真实渲染仍是明确provider/intents；没有据此声称玩家已经能打开衣柜、转移物品或同步。未动main/宿主/台账，没有commit；健康字段、评分与数据库不涉及。
