# Item.cs 实例基类与库存共用适配（第 1 批）

更新：机器收取、同农场快照持久化及背包实例展示已在 ITEM_INSTANCE_FORMAL_BATCH_01.md 接入；本文中的未接描述为核心交付时快照，其他缺口仍按正式批次文档记录。
已完整读本地 Item.cs 912行，SHA-256 `e89c8c5d0fb4501ef912470d37d8cc90234a1c8883c68999857c7d4419882e69`。沿既有本地反编译来源审计，不标为开源授权。

准确清单：构造器1、具体方法64、抽象方法5、属性15，共85行为成员；本表70条构造/方法全部对照。具体子类/Net/renderer依赖明确列出，不将可解析等同全游戏Item实现完成。额外读取Object.cs 5523–5590的maxStack/GetOne，ColoredObject.cs 105–124复制分支，未计为整文件完成。

## 稳定运行API

`assertItemInstance/cloneItemInstance/serializeItemInstance/getOneItemInstance/maxItemStack/canStackItemInstances/addItemToStack/splitItemStack/qualifiedItemId` 被新Inventory/实例bank实际复用，消费端不另造同物比较。仍沿现ItemQueryResolver扁平item记录：itemId/count/quality + maxStack/objectType/typeId/qualifiedItemId及完整任意JSON持久元数据。颜色、风味preserve/原料、内部名、显示名、recipe、BC、modData、price、owner、未知嵌套不会被压成itemId计数。源类型ID包含qualifier，实例ID和物品目录ID不同，qualifiedItemId绝非物理实例唯一ID。

- cloneItemInstance保持原count，是事务草稿/视图副本，不自动增加库存；getOneItemInstance保持全部持久元数据count1，同样不入库。sourceItemGetOne提供真正GetOneNew+GetOneCopyFrom抽象链，子类构造必需注入，不用通用JSON复制冒充所有容器/工具原GetOne语义。
- addItemToStack(existing,incoming,ctx)→{stack,remaining:item|null,moved}；splitItemStack(item,n)→{taken:item|null,remaining:item|null}，n0允许，超量/负数拒，输出总份额守恒；不修改输入。零份额用null，不保存count0实体。
- maxItemStack优先ctx.getMaxStack/ctx.maxStack函数，再真实item.maxStack；已读Object标准999，79/842/911与category-22为1，Tool/Ring等单件类型1；未知类型缺registry拒绝，不按经验全部999。BC源Object同样999，若实际机器产物registry显式maxStack1则服从真实数据。
- serializeItemInstance只删除源明确临时tempData、SetFlagOnPickup及context/qualified缓存/NetFields。clone保留临时数据用于同会话复制；保存bank必须序列化，不能把鱼捕获tempData当长期元数据。拒绝循环、非JSON/非有限元数据，防止JSON.stringify静默丢失。

源base.canStackWith并不检查ModData、recipe和所有风味字段：sourceItemCanStack忠实检查精确运行类/ColoredObject颜色/max>1/Object.orderData/quality/QualifiedID/Name。实际bank的canStackItemInstances额外要求所有持久元数据完全相等（只忽略count及源合堆允许false传播的IsSpawnedObject），避免将两个不同实例不可逆合并时吞字段。这是明确的保真适配，比源基类更保守，不冒称源允许所有记录都可堆。wrapper queryResult/shop metadata保留时也可能使其分格，不能悄悄删以提高堆叠率。

## 70条逐成员核查

| 行 | 签名 | 可执行对应/缺口 |
|---:|---|---|
|260|`public bool IsInfiniteStock()`|itemBaseFlags.infiniteStock（仅isLostItem）|
|269|`public void MarkContextTagsDirty()`|上下文标签缓存无状态计算；不保存dirty缓存|
|274|`public HashSet<string> GetContextTags()`|itemContextTags：真实getBaseContextTags注入，缺依赖拒绝|
|285|`public bool HasContextTag(string tag)`|itemHasContextTag：含!取反；高级匹配器尚需ItemContextTagManager完整转换|
|290|`protected void _GenerateContextTags()`|itemContextTags：重新组合base+populate，无持久缓存|
|297|`protected virtual void _PopulateContextTags(HashSet<string> tags)`|itemContextTags保留quality0/1/2/4，quality3无tag|
|318|`protected Item()`|assertItemInstance/宿主registry构造；parentSheet默认-1由legacy/reset辅助；抽象类无虚构物品构造|
|325|`public virtual bool ShouldSerializeparentSheetIndex()`|shouldSerializeParentSheetIndex|
|331|`protected virtual void MigrateLegacyItemId()`|legacyItemId：sprite index转字符串；子类迁移另覆写|
|337|`protected virtual void initNetFields()`|SOURCE_ITEM_NET_FIELDS列源10字段；Net父子/fieldChange事件未接，qualifiedId每次重算避免脏缓存|
|363|`public void ResetParentSheetIndex()`|resetItemParentSheetIndex依真实registry spriteIndex，不重算子类动态偏移|
|370|`protected string ValidateUnqualifiedItemId(string id)`|validateUnqualifiedItemId：匹配prefix删并TrimStart，不匹配保留并警告|
|389|`public string GetItemTypeId()`|itemTypeId：typed qualifier，对现spawn扁平记录做桥|
|394|`public virtual void drawTooltip(SpriteBatch spriteBatch, ref int x, ref int y, SpriteFont font, float alpha, StringBuilder overrideText)`|itemTooltipPlan：非空/非单空格文字三shadow+正文、高度；字体测量显式注入|
|406|`public virtual void ModifyItemBuffs(BuffEffects buffs)`|源空ModifyItemBuffs，itemBaseNoops声明；BUFF子类另做|
|410|`public virtual Point getExtraSpaceNeededForTooltipSpecialIcons(SpriteFont font, int minWidth, int horizontalBuffer, int startingHeight, StringBuilder descriptionText, string boldTitleText, int moneyAmountToDisplayAtBottom)`|源Point.Zero；布局adapter-not-integrated，未伪造原UI|
|415|`public bool ShouldDrawIcon()`|itemMenuPlan.shouldDrawIcon=true|
|420|`public abstract void drawInMenu(SpriteBatch spriteBatch, Vector2 location, float scaleSize, float transparency, float layerDepth, StackDrawType drawStackNumber, Color color, bool drawShadow);`|abstract：具体Object/Tool renderer未在Item本体实现|
|422|`public void drawInMenu(SpriteBatch spriteBatch, Vector2 location, float scaleSize, float transparency, float layerDepth, StackDrawType drawStackNumber)`|itemMenuPlan默认White/shadow意图；原draw subtype由scene|
|427|`public void drawInMenu(SpriteBatch spriteBatch, Vector2 location, float scaleSize, float transparency, float layerDepth)`|同上：stack默认Draw|
|432|`public void drawInMenu(SpriteBatch spriteBatch, Vector2 location, float scaleSize)`|同上：transparency1/depth.9|
|437|`public abstract int maximumStackSize();`|abstract：maxItemStack注入registry；已读Object限制/tool单件作为真实已知fallback，不造任意类型|
|439|`public void AdjustMenuDrawForRecipes(ref float transparency, ref float scale)`|itemMenuPlan：recipe透明.5、scale*.75|
|448|`public virtual void DrawMenuIcons(SpriteBatch sb, Vector2 location, float scale_size, float transparency, float layer_depth, StackDrawType drawStackNumber, Color color)`|itemMenuPlan：stack显示门槛/quality矩形/iridium运动/读书图标/recipe标记；位置纹理具体scene待接|
|478|`public virtual void DrawIconBar(SpriteBatch spriteBatch, Vector2 location, float scaleSize, float transparency, float layerDepth, StackDrawType drawStackNumber, Color color)`|源空DrawIconBar，itemBaseNoops声明|
|485|`public virtual int addToStack(Item otherStack)`|sourceItemAddToStack忠实无canStack检查；正式bank用addItemToStack先兼容和守恒检查，spawned false传播|
|506|`public abstract string getDescription();`|abstract：description从具体registry/subtype注入，未伪造文案|
|508|`public abstract bool isPlaceable();`|abstract：具体子类placeability未在基类实现|
|511|`public virtual int sellToStorePrice(long specificPlayerID = -1L)`|itemBaseFlags：基类salePrice=-1，C#整数/2为0；子类售价需adapter|
|517|`public virtual int salePrice(bool ignoreProfitMargins = false)`|itemBaseFlags.salePrice=-1|
|523|`public virtual bool appliesProfitMargins()`|itemBaseFlags.appliesProfitMargins=false|
|529|`public virtual bool CanBeLostOnDeath()`|itemBaseFlags：可扔才检查prevent_loss_on_death；tag库注入|
|539|`public virtual bool canBeTrashed()`|itemBaseFlags：special不可扔，钓竿/锅/弹弓可扔，其他Tool不可，武器排除镰刀|
|557|`public virtual bool actionWhenPurchased(string shopId)`|itemPurchasePlan：isLostItem恢复物/清遗失/邮件/音效/对话纯intent，真实Marlon商店未接|
|575|`public virtual bool CanBuyItem(Farmer who)`|源inventoryAccept需要Inventory宿主；本批不虚构可购买状态|
|580|`public virtual bool canBeDropped()`|itemBaseFlags.canBeDropped=true，Tool子类另覆写|
|586|`public virtual void onDetachedFromParent()`|NetFields.Parent=null仅网络adapter，JSON实例不存在此父节点|
|593|`public virtual void onEquip(Farmer who)`|源空onEquip，itemBaseNoops|
|599|`public virtual void onUnequip(Farmer who)`|源空onUnequip，itemBaseNoops|
|603|`public virtual void actionWhenBeingHeld(Farmer who)`|源空beingHeld，itemBaseNoops|
|607|`public virtual void actionWhenStopBeingHeld(Farmer who)`|源空stopHeld，itemBaseNoops|
|611|`public int getRemainingStackSpace()`|remainingItemStackSpace不强制截零（源同样可负）|
|616|`public Item ConsumeStack(int amount)`|consumeItemStack：amount0克隆同份额、耗尽null；target拒负消费，避免制造物品|
|630|`public virtual int healthRecoveredOnConsumption()`|itemBaseFlags.healthRecovered=0，无现实健康数据写入|
|635|`public virtual int staminaRecoveredOnConsumption()`|itemBaseFlags.staminaRecovered=0，无虚构健康扣费|
|640|`public virtual string getHoverBoxText(Item hoveredItem)`|源null hoverBox，未提供假游戏提示|
|647|`public virtual bool canBeGivenAsGift()`|itemBaseFlags.canBeGivenAsGift=false|
|652|`public virtual void drawAttachments(SpriteBatch b, int x, int y)`|源空drawAttachments，具体Tool另实现|
|656|`public virtual bool canBePlacedHere(GameLocation l, Vector2 tile, CollisionMask collisionMask = CollisionMask.All, bool showError = false)`|itemBaseFlags.isPlaceable=false；具体CanBePlacedHere由世界子类|
|661|`public virtual int attachmentSlots()`|itemBaseFlags.attachmentSlots=0|
|667|`public virtual string getCategoryName()`|itemCategoryView.getCategoryName注入真实分类本地化|
|673|`public virtual Color getCategoryColor()`|itemCategoryView.getCategoryColor注入|
|678|`public virtual bool canStackWith(ISalable other)`|sourceItemCanStack精确源；canStackItemInstances附加元数据保真guard，见下差异|
|711|`public virtual string checkForSpecialItemHoldUpMeessage()`|源null特殊举物提示|
|717|`public Item getOne()`|sourceItemGetOne真正抽象factory链；getOneItemInstance是扁平JSON完整元数据count1投影|
|734|`protected abstract Item GetOneNew();`|abstract getOneNew：sourceItemGetOne必须注入子类构造，不创建假类型|
|739|`protected virtual void GetOneCopyFrom(Item source)`|sourceItemBaseCopy：itemId/recipe/quality/count1/hasBeen/SpecialVariable/tempData/modData；子类完整记录用getOneItemInstance保真|
|762|`public ISalable GetSalableInstance()`|getOneItemInstance/sourceItemGetOne；不自动入库，不铸造第二份额|
|767|`public virtual int CompareTo(object other)`|itemCompare：分类/品质降序/堆数/空名字/对象类别/reverse名；本地文化比较必须compareString注入|
|807|`public int getCategorySortValue()`|itemCategorySortValue：-100映射-94|
|816|`protected virtual int getDescriptionWidth()`|itemDescriptionWidth：en272/fr384/tr336与真实字体测量取max|
|834|`public void SetTempData<T>(string key, T value)`|setItemTempData仅会话，source保存显式不含|
|848|`public bool TryGetTempData<T>(string key, out T value)`|tryGetItemTempData：missing/null/default/T predicate匹配|
|870|`public virtual void FixStackSize()`|fixItemStackSize：1..max钳位（修复功能不能当正常入库路径）|
|876|`public virtual void FixQuality()`|fixItemQuality：0..4钳位，3→4；正常bank校验拒非法|
|885|`public virtual void resetState()`|源空resetState；itemBaseNoops|
|889|`public virtual bool HasEquipmentBuffs()`|itemHasEquipmentBuffs显式效果factory/hasAny，原BuffEffects未假实现|
|896|`public virtual void AddEquipmentEffects(BuffEffects effects)`|源空AddEquipmentEffects；itemBaseNoops|
|900|`public virtual IEnumerable<Buff> GetFoodOrDrinkBuffs()`|源空食饮Buff[]；具体Object食物Buff未完成|
|908|`public virtual bool ForEachItem(ForEachItemDelegate handler)`|源ForEachItem返回true不访问自身；容器子类遍历另实现|

## 属性/默认及实际缺口

15属性：modData、modDataForSerialization、SpecialVariable、Category、HasBeenInInventory、NetFields、ParentSheetIndex、TypeDefinitionId（abstract）、ItemId、QualifiedItemId、DisplayName（abstract）、Name、Stack、Quality、IsRecipe。target不模拟NetInt包装；qualifiedId重算并校验前缀与现有缓存一致。Stack正常bank要求正整数，可单独setItemStack保留GameMode3/intMax特例；非法状态修复不在load时偷偷发生。

源Item.GetOneCopyFrom不复制全部子类字段；本批明确提供source base copy和record完整投影两种入口。Object已读复制preserve/parent/price/owner/uses/order等、ColoredObject颜色由GetOneNew传入，unknown子类不得当完整源码转换。HasEquipmentBuffs需要真实BuffEffects、上下文标签需要真实ItemContextTagManager，渲染/本地化/Net/购买/容器递归仍adapter-not-integrated。未改machine/main/farm/store，root后续负责同快照收取，不能把核心返回克隆再额外发同一物品计数。

## 唯一共同链验证

由Inventory agent执行一次共享Item→bank链PASS：品质2+颜色+风味+modData+未知嵌套保留，3+4按max5堆为[5,2]；不同品质且满仓拒绝，输入快照不变；取5清null槽且元数据未丢。我不重复测试同链，仅模块syntax检查。正式machine收取与存档版本/capability由root接，未标记此处已全部界面完成。
