# InventoryPage.cs：背包、游标与装备同快照迁移计划

完整读取本地 `Stardew Valley/StardewValley.Menus/InventoryPage.cs`：**895 行 / 31321 字节**，SHA-256 `fffcd0b571484b7f7636eb34f580ea7d9cf5f7feee160e0c67ed12a1ca2bf810`。覆盖 **1 构造器 + 14 方法（15行为）、14字段、12常量**。没有复制原装备目录、头像/衣柜图集或本地化资源；本地反编译参考不称开源授权。

新增 `game/ported/menus/inventory-page.mjs`，不改共享模块/台账。先调查 InventoryMenu、Item、ItemGrabMenu排序与Boots装备provider：直接复用它们，不造第二库存、装备数据库或金币钱包。严格项目metadata堆叠规则沿现Item，防source基础canStack忽略额外metadata造成吞字段。

## 稳定 API 与原子所有权

- `createInventoryPage({x,y,width,height,farmer},p) → {state,intents}`。真实farmer输入 `items,maxItems,trinketSlots,trinketItems,trashCanLevel,cursorSlotItem,currentToolIndex,hat,leftRing,rightRing,boots,shirtItem,pantsItem`；装备空位真实null。其他头像/身份/资金字段仅实际投影。现数据缺少这些能力不能给假装备或虚构衣柜。
- **唯一槽列表 `state.inventory.actualInventory`**；constructor删除`state.farmer.items`，防一份库存保存两次。`state.farmer.cursorSlotItem`、各equipment字段和trinketItems分别持有实际实例。metadata复用cloneItemInstance（品质/颜色/风味/modData/未知JSON字段均保留）。不要将VM里的item再次发放。
- `applyInventoryPageEvent(state,event,p) → {state,intents}` 支持 leftClick/rightClick/key/setupGamepad/gamepad/hover/snapDefault/emergency。成功返回的 inventory槽、farmer.cursor/equipment/资金变化与真实世界掉落实例请求必须**同一权威revision事务**提交；失败throw不执行任何intent。页面不另存bank或farm。
- `checkInventoryPageHeld(state,predicate?)`、`takeInventoryPageHeld(state)→{state,heldItem}`、`setInventoryPageHeld(state,item)→{state,intents}`、`inventoryPageReadyToClose`。take唯一清cursor，set真实detach请求；不能反复提交同一前快照，宿主必须CAS。正常readyToClose仅cursor空；不能关闭丢cursor。
- emergency先真实Farmer.addItemToInventory计划→余物世界drop，明确closed防同一已完成会话再结算。closed是宿主生命周期保护，不冒充源新增物品。源紧急掉落**不附DroppedByPlayerID**，正常越界丢弃附真实玩家id，保留差异。

## Provider（真实能力，不为空函数占位）

- `planEquip(farmerWithoutItems,slot,newItem) → {farmer,oldItem,intents}`：真实Farmer.Equip及onEquip/onUnequip/stat/buff处理。返回farmer不能携带另一items副本；slot为hat/leftRing/rightRing/boots/shirtItem/pantsItem。page负责cursor交换，provider不能重复入bank。Boots可直接委托已交equipSourceBoots/unequipSourceBoots；其余具体装备类缺失时应明确失败。
- `specialPlaceReplacement(item|null)` / `specialGrabReplacement(item|null)` 为真实Utility替换规则，不擅自identity假称特殊装备已实现。`isEquipmentType(item,'Hat'|'Ring'|'Boots'|'Shirt'|'Pants'|'Trinket')` 来自真实注册类型/Clothing.clothesType（不是看显示名猜类型）。Trinket源直接换list，不调用Equip；事件intents与列表同事务。
- `planTrashItem(farmer,item) → {farmer,intents}` 真实Trash/回收价/钱包逻辑，不hardcode赠币。`canBeTrashed`、`getTrashReclamationPrice`真实Item规则。
- `planAddItemToPlayer(farmer,actualSlots,item|null) → {inventory,remaining,intents}` 真实Farmer.addItemToInventory（允许余物），只应改给定同一槽列表并保metadata。emergency满包时余物变为唯一world掉落计划；不能同时返回入包与同件drop。
- InventoryMenu现有实际providers继续传入（getItemReceiveBehavior/highlightItem/maxStack/description/name/object flags等）；当前工具索引由实际farmer.currentToolIndex注入，shift移位复用source同一个InventoryMenu槽操作。
- 输入 `isLeftShiftDown`、`isAnyGamepadButtonPressed`、`inputContains(inputField,key)`、`getSnappyMenus` 来源真实source-options输入状态。没有另写键位表。organize直接共享organizeItemGrabItems保metadata。
- Junimo icon：`hasOrWillReceiveMail`、`masterCompletedCommunityCenter`、`masterHasOrWillReceiveMail` 按原布尔短路，缺剧情明确依赖，不给原剧情假完成。`getPet/getHorse(horseName)`、骑乘mount回退仅真实快照；缓存字段无新增喂宠逻辑。
- `getMaximumTrinkets`无解锁时真实值；解锁构造source设置MaximumTrinkets=1，发实际intent，未新发trinket。`getBundleItemHovered`与真实已产生setBundleItemHovered意图决定pulse。
- 显示 `getTimeOfDay/getPortraitBackground(night)/avatarDrawPlans(args)/getTextColor/measureDialogueText/formatNumber/getDateString/getOldMousePosition/getFarmerTitle/loadString/getCursorTexture`。avatarDrawPlans必须真实角色renderer输出，unknown衣服/角色atlas不能以空数组假声称渲染成功。原角色frame/bathingSourceRect/方向2/UI标志/夜色叠层参数全保留；自有角色renderer可以明确适配这些意图。

## 全成员图

|源行|成员|对应|
|---|---|---|
|14–36|12 region常量|INVENTORY_PAGE_REGIONS，全原ID，包括未被本页使用accessory/shoes|
|38–64|14字段|inventory/hover状态/equipment组件/portrait/trash/organize/lid/Junimo/pulser/pet/horse快照|
|66–170|InventoryPage(x,y,w,h)|createInventoryPage，真实slots、6装备槽/可选trinket、导航ID、trashlevel、source UI几何、Junimo eligibility、实际pet/horse/骑乘回退|
|172–187|ShouldShowJunimoNoteIcon()|shouldShowInventoryJunimoNote，canRead/Joja/masterCC/abandoned/movie全分支|
|189–192|checkHeldItem(predicate)|checkInventoryPageHeld，predicate可处理null|
|194–199|takeHeldItem()|takeInventoryPageHeld/内部take，返回实际clone并清cursor|
|201–205|setHeldItem(item)|setInventoryPageHeld/内部set，onDetached请求后唯一cursor设置|
|207–278|receiveKeyPress(key)|key，base后gamepad菜单移trash、Delete真实trash、12快捷槽first-match工具索引+toolSwap|
|280–284|setUpForGamePadMode()|setupGamepad，base再真实InventoryMenu模式|
|286–599|receiveLeftClick(...)|leftClick完整分支见下|
|601–608|receiveGamePadButton(button)|gamepad Back共享排序+Ship，无多加base行为|
|610–613|receiveRightClick(...)|rightClick，take→InventoryMenu实际分堆→set，保metadata|
|615–744|performHoverAction(x,y)|hover，真实库存hover、各装备描述/scale、portrait等级title、trashlid/价格、organize/Junimo/pulse与总毫秒|
|746–750|snapToDefaultClickableComponent()|snapDefault，slot0后真实cursor请求|
|752–755|readyToClose()|inventoryPageReadyToClose，唯一cursor空|
|757–883|draw(batch)|inventoryPageView，实际InventoryMenu VM、装备空框/实例、实际头像/夜色/UI标志、name/farm/wallet/earnings/date、trashlid、cursor/tooltip/Junimo|
|885–894|emergencyShutDown()|emergency，base→真实Farmer入包planner→余物drop→cursor清空，closed防重复提交|

## leftClick 全流程

按source遍历equipment命中；先特殊place替换。帽/戒/靴/上衣/裤仅接受null或正确类型；真实Equip取旧→特殊grab→cursor detach。右戒的播放条件**source也检查leftRing**，保留这一细节，不偷偷纠正。靴子额外150ms第二步声。

Trinket按原cursor（不拿place替换结果）换对应list位，真实stat门槛；旧物特殊grab再cursor，list按需补null，clank/dwop。若原place结果为空+shift+旧物held，扫描首个空/可堆槽，当前工具holding动作、实际入槽、余物stop、stoneStep后return。

接着仍调用InventoryMenu.leftClick，即使equipment已交换；playSound=!shift。O434吃掉并请求exit；shift持有物自动穿戴空戒（先左后右）/帽/靴/上衣/裤/真实解锁Trinket，不挤掉现装备；否则前12槽与其他槽互移，首个空/metadata可堆即尝试一次，source即使没全塞完也return，不重扫无穷入包。

portrait切name32/8；trash真实销毁回收与snappy；越页边界且可trash物drop并附DroppedByPlayerID；organize共享排序；Junimo只有cursor空才打开并保inventory返回tab。sourceplaySound参数没有包住额外装备/界面音，不擅自改变。

## 一次必要证明 / 接入状态

唯一综合纯链 PASS：真实新/旧靴交换 metadata 保真→旧靴cursor入唯一actualInventory→关闭门槛正确；原输入未改、farmer中无第二items。紧急满包回退一份world-debris计划、cursor清空、装备不变；重复closed不再发物。`node --check` PASS。无矩阵/浏览器追加。

**adapter-ready，未正式接当前背包UI/真实装备存档。** 正式接入前需现farm实例bank、持久cursor/装备与钱包同事务及能力门槛，不能单独存本页快照然后双写旧count库存。原NetRef、FarmerRenderer、地图掉落、Junimo世界、特殊替换/装备buff依赖均显式provider/intent；未知原目录/贴图未补造。只投影已有实际账户健康字段不会经过本模块；不发健康积分或改变减脂评分。
