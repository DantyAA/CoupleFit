# SpecialItem 可执行转译：批次 01

完整读取 `Stardew Valley/StardewValley.Objects/SpecialItem.cs`：312 行、7777 bytes，SHA-256 `478c5698a52ef8808eb639bcebf13c7571bd64432e79bdece557878e7e038545`。覆盖 2 个构造器、9 方法、4 属性、2 字段、7 常量。来源是本地反编译项目，不称开源；没有复制图集、故事文本、物品目录或原版永久能力到项目玩家。

只有新增 `game/ported/objects/special-item.mjs` 与本文，未改 main/store/公共 Item/台账、未提交。

## 全成员映射

| 源行/成员 | 可执行实现 |
| --- | --- |
| 12–24 常量 | `SpecialItemKind`：skullKey4、clubCard2、specialCharm3、backpack99、magnifyingGlass5、darkTalisman6、magicInk7 |
| 26 `which` / 30 `_displayName` | int32 which默认0；display缓存null；项目plain状态，不伪造网络字段 |
| 33 TypeDefinitionId | `specialItemTypeDefinitionId` 与实例 typeDefinitionId 为 `(O)`；不据此伪造一条普通物品数据 |
| 38–124 private displayName get/set | `getSpecialItemDisplayName→{state,value}` / `setSpecialItemDisplayName`：getter空缓存按which查真实loadString；backpack按本地玩家maxItems==36选键。setter在赋空且旧缓存非空时重新本地化，而非清缓存；其余直接赋值。未知which保持源switch不修改行为 |
| 129 DisplayName | 复用同一 getter返回缓存值，不创建第二份displayName持久字段 |
| 133–155 Name | `getSpecialItemName` / `setSpecialItemName`：空netName时4/2为源内部名称、3/5/6/7本地化，99与其他返回netName。null netName源码直接.Length会失败，本核心显式报source-null错误，不伪造名称 |
| 157–184 默认构造 | `createSpecialItem(null,p)` 调实际createBaseItem；源which自赋值保留0；按原构造分支检查Name。构造器未设置ItemId |
| 186–214 参数构造 | `createSpecialItem(which,p)` 或 `{which,name}`：先默认构造再赋which/netName；空name为4/2或本地化3/5/6/7填内部名；99不虚构背包内部名 |
| 218–222 initNetFields | `getSpecialItemNetFields` 描述base Item + which，isNetworked:false，无假Netcode |
| 224–245 actionWhenReceived | `planSpecialItemReceived`：读取实际指定receiver状态；4设hasSkullKey并addQuest19；6/7/5/3分别设真实源旗标；2与99没有原源接收效果，不补club权限或背包容量 |
| 247–261 getTemporarySpriteForHoldingUp | `specialItemHoldingUpSpritePlan`：99按本地maxItems选11/9宽rect、位置x+16、scale4；其他按which计算16格，沿TemporarySprite默认scale依赖；白色、无翻转、alphaFade0、layer1 |
| 263–286 checkForSpecialItemHoldUpMeessage | `checkSpecialItemHoldUpMessage→{state,value}`：真实loadString键与缓存显示名参数；99另传本地maxItems；其他走真实baseCheckForSpecialItemHoldUpMessage provider |
| 288–290 drawInMenu | `specialItemMenuDrawPlan` 返回空数组，忠实源空方法，不擅加图标 |
| 292–295 maximumStackSize | `specialItemMaximumStackSize` 返回1，项目实例maxStack1 |
| 297–300 getDescription | `specialItemDescription` 返回null |
| 302–305 isPlaceable | `specialItemIsPlaceable` false |
| 308–311 GetOneNew | `getOneSpecialItemNew` 抛name=NotImplementedException / code=SPECIAL_ITEM_GET_ONE_NOT_IMPLEMENTED，源本身未实现，不能假造可复制奖励 |

## 宿主依赖与玩家状态授权

`createBaseItem()` 必须提供真实基础 Item。源构造根本不从which设置ItemId，因此状态允许 itemId为null/待分配；有真实itemId的状态克隆复用公共 `cloneItemInstance`，否则保持源未注册plain状态。此类不应仅凭which被普通实例背包或registry当成一份可交易物；特别不能绕过源GetOneNew未实现的事实。没有独立物品目录、库存、钱包。

文本用 `loadString(key,...args)`，只输出本地化键和源参数调用，无附带原剧情/本地化文本。`getLocalPlayerMaxItems()` 提供真实本地玩家容量（源背包名称/举起图使用local player，而非actionWhenReceived接收者）。没有provider就明确拒绝，不能固定写36冒充真实状态。

`planSpecialItemReceived(state,who,{getPlayerSpecialItemState})` 返回 `{state,receiverBefore,intents,requiresAtomicPlayerHost}`。provider必须返回对应who的真实玩家特殊状态，目标flag存在且为boolean；源设置true行为不会因旧值已true而跳过，skullKey重复接收仍有addQuest19意图，由真实questprovider沿源addQuest去重规则处理。输出为 `setPlayerSpecialItemFlag` / `addQuest` 意图，绝不修改返回的player记录或全局玩家。主端必须验证来源/权限并在自己的玩家事务中执行，不能把任意物品声明直接当授权。缺原版quest/world系统应明确拒绝或映射项目合法任务，不能把quest19虚假标完成。

## 绘制 VM 与依赖边界

`specialItemHoldingUpSpritePlan` 返回 `temporaryAnimatedSprite` 语义：真实textureDependency `LooseSprites\\Cursors`、sourceRect、position、flipped、alphaFade、color、layerDepth，以及背包scale4或`scaleFromTemporarySpriteConstructor:true`。没有原纹理文件或假加载；主端可用项目等效纹理映射。为确认第五参数含义，部分读取 `TemporaryAnimatedSprite.cs` 的765–776构造器，证实alphaFade以及向基本构造委托；其全文件为2123行/60124bytes，SHA-256 `33be602b1a50b3bd56b727d63060534c92133226b40b0c8c759bcdc757c77163`；并未完整读取或转换该大文件，也未猜非背包sprite默认scale。

背包VM不执行扩容，显示名缓存不因maxItems变化自动失效。setter赋空时会刷新缓存，此源行为保持。菜单为空、description为null、不可摆放、getOne抛错都是完整覆盖的真实行为，不是待补stub。

## 一次必要证明

合成真实receiver provider链：skullKey构造保留未设置ItemId → Name内部名 → 接收只产生flag+quest19两个意图且原player false不变 → clubCard无接收效果 → backpack24本地化缓存后max36仍保持缓存 → setter空触发36键刷新 → 举起rect11宽、x+16/scale4 →消息实际36参数 → 空菜单/null描述/stack1/不可放置/source复制抛异常。输出 `PASS SpecialItem source flag intents/no grant/cache refresh/backpack VM/unsupported copy`；语法检查通过。未增加矩阵、浏览器预览或健康数据写入。
