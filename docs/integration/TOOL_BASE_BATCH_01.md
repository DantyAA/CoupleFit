# Tool.cs 基类可执行共用层（第 1 批）

源：本地 Stardew Valley/StardewValley/Tool.cs，1496 行，SHA-256 `edbd5744301a62f3c1fb46ba7e146f6269fb2908e465ab277e86f47196558158`。已完整读取1–1496，不将反编译可读等同开源许可。

准确行为成员：构造器2+方法58+属性14=74；另常量11、字段16（含static weaponsTexture与15实例字段），不混计源文件转换数量。

## 已正式消费的共用流程

新增 ported/tools/tool.mjs。charged-soil-tool将soilToolTiles/beginSoilTool/releaseSoilTool直接re-export统一基类，仍保留Farmer/Game1蓄力polling（它不属于Tool.cs），公共调用API不变。main已正式可见按钮因此实际消费统一Tool.begin/end/tiles，不再留同样三份基类流程。source-tool-host正式树/矿石接入useSourceToolBase的种子/rumble/重击意图；Axe/Pickaxe的beginUsing原来是子类override，仅Update→EndUsing，保留覆写不错误套基类高等级蓄力。唯一掉落仍原Tree/Clump宿主，不另写钱包。

本批不宣称Tool.cs全部引擎行为正式接入：附件、附魔、Forge、Clint购买为可执行纯计划，当前没有玩家可用界面/实例账本。Netcode、原Item继承、原registry图材/本地化、武器变形/战斗/效果回调明确为adapter-not-integrated。收费升级继续锁住。

## 逐构造器/方法（60项）

| 源行 | 签名 | 实际执行对应与依赖状态 |
|---:|---|---|
| 287 | `public Tool()` | createSourceTool；category=-99，初始化只读字段，不启动Netcode |
| 293 | `public Tool(string name, int upgradeLevel, int initialParentTileIndex, int indexOfMenuItemView, bool stackable, int numAttachmentSlots = 0)` | createSourceTool；构造身份、索引、附件槽，stackable参数源本体未赋值 |
| 307 | `public virtual void SetSpriteIndex(int spriteIndex)` | setSourceToolSprite：初始/当前/menu三索引 |
| 314 | `protected new virtual void initNetFields()` | SOURCE_TOOL_NET_FIELDS；原注册11字段，网络绑定adapter-not-integrated |
| 329 | `protected override void MigrateLegacyItemId()` | sourceToolLegacyItemId；className迁移，不冒用升级子类ID |
| 334 | `protected virtual string loadDisplayName()` | sourceToolRegistryView；真实registry显示名adapter |
| 339 | `protected virtual string loadDescription()` | sourceToolRegistryView；description注入，原ItemRegistry错误项仍宿主提供 |
| 345 | `public override bool CanBeLostOnDeath()` | sourceToolRegistryView；先base允许再data.CanBeLostOnDeath |
| 355 | `public override string getCategoryName()` | category=-99；分类本地化原Object helper尚宿主提供 |
| 361 | `protected override void GetOneCopyFrom(Item source)` | copySourceToolFrom；复制升级/名字/槽数/附魔，不复制附件；requiresBaseItemCopy明确原Item缺口 |
| 377 | `public virtual void UpgradeFrom(Tool other)` | upgradeSourceToolFrom只复制附魔及历史，不伪造原升级付费 |
| 383 | `public override Color getCategoryColor()` | sourceToolRegistryView categoryColor DarkSlateGray |
| 389 | `public ToolData GetToolData()` | sourceToolRegistryView.toolData；registry.getItemData注入 |
| 394 | `public virtual void draw(SpriteBatch b)` | sourceToolRenderPlan.markers：power>0/canRelease/local门槛；绘制由Phaser适配 |
| 406 | `public override void drawAttachments(SpriteBatch b, int x, int y)` | sourceToolRenderPlan.attachments：附魔偏移8否则4，每槽68 |
| 421 | `protected virtual void DrawAttachmentSlot(int slot, SpriteBatch b, int x, int y)` | sourceToolRenderPlan槽背景/item意图，无原素材导入 |
| 433 | `protected virtual void GetAttachmentSlotSprite(int slot, out Texture2D texture, out Rectangle sourceRect)` | sourceToolRenderPlan menuTexture标准tile10意图；renderer未原样接 |
| 439 | `public override void drawTooltip(SpriteBatch spriteBatch, ref int x, ref int y, SpriteFont font, float alpha, StringBuilder overrideText)` | sourceToolRenderPlan.enchantmentTooltip：显示/隐藏名/高度 |
| 453 | `public override Point getExtraSpaceNeededForTooltipSpecialIcons(SpriteFont font, int minWidth, int horizontalBuffer, int startingHeight, StringBuilder descriptionText, string boldTitleText, int moneyAmountToDisplayAtBottom)` | sourceToolRenderPlan.tooltipHeight：startingHeight覆盖并累计，原Item基宽高由宿主提供 |
| 467 | `public virtual void tickUpdate(GameTime time, Farmer who)` | tickSourceTool；源空方法，非假计时器 |
| 471 | `public virtual bool isHeavyHitter()` | sourceToolHeavyHitter精确4类型 |
| 481 | `public virtual bool isScythe()` | sourceToolFlags.isScythe=false，子类另覆写 |
| 486 | `public virtual void Update(int direction, int farmerMotionFrame, Farmer who)` | updateSourceToolSprite全部方向、水壶与非基础水壶运动帧分支 |
| 563 | `public override int salePrice(bool ignoreProfitMargins = false)` | sourceToolRegistryView.salePrice，缺负值回baseSalePrice |
| 573 | `public override int attachmentSlots()` | state.numAttachmentSlots，resizeSourceToolAttachments同步槽长度 |
| 579 | `public Farmer getLastFarmerToUse()` | sourceToolLastUser |
| 584 | `public virtual void leftClick(Farmer who)` | sourceToolLeftClick；源空方法 |
| 588 | `public virtual void DoFunction(GameLocation location, int x, int y, int power, Farmer who)` | useSourceToolBase：RNG short种子、rumble、伤害/club/timedHit意图，combat宿主未接不得声称打怪 |
| 610 | `public virtual void endUsing(GameLocation location, Farmer who)` | endSourceTool：ticker/lastClick/水壶音效和四向帧，鱼竿本地/菜单/hit，排除武器/锅/剪/桶/弹弓 |
| 669 | `public virtual bool beginUsing(GameLocation location, int x, int y, Farmer who)` | beginSourceTool：基础立即/instant/refill/empty/水壶/鱼竿/武器/其他；charged正式委托 |
| 793 | `public virtual bool onRelease(GameLocation location, int x, int y, Farmer who)` | sourceToolOnRelease=false |
| 798 | `public override bool canBeDropped()` | sourceToolFlags.canBeDropped=false |
| 805 | `public virtual bool canThisBeAttached(Object o)` | sourceToolCanAttach：有槽才可卸，逐槽canAttachAt |
| 828 | `protected virtual bool canThisBeAttached(Object o, int slot)` | attachSourceTool默认canAttachAt恒true，子类可注入 |
| 835 | `public virtual Object attach(Object o)` | attachSourceTool：卸第一个非空；先空槽/堆叠，再临时清槽测试交换；纯计划保持count |
| 895 | `public virtual void actionWhenClaimed()` | sourceToolClaimPlan：GenericTool menu13..16垃圾桶level+1意图 |
| 907 | `public override bool CanBuyItem(Farmer who)` | sourceToolCanBuy：无升级中的4工具/垃圾桶，否则base回退 |
| 917 | `public override bool actionWhenPurchased(string shopId)` | sourceToolPurchasePlan：ClintUpgrade、require旧工具、复制附魔、getOne/两天/音效/对话；无商店宿主尚未启用 |
| 957 | `protected List<Vector2> tilesAffected(Vector2 tileLocation, int power, Farmer who)` | sourceToolTiles：1/3/5/9/18/25精确格顺序；正式charged复用 |
| 1120 | `public virtual bool doesShowTileLocationMarker()` | sourceToolFlags.doesShowTileLocationMarker=true |
| 1125 | `public override void drawInMenu(SpriteBatch spriteBatch, Vector2 location, float scaleSize, float transparency, float layerDepth, StackDrawType drawStackNumber, Color color, bool drawShadow)` | sourceToolRenderPlan.menu；原recipe透明/倍率与registrytexture需renderer，不作假图 |
| 1133 | `public override bool isPlaceable()` | sourceToolFlags.isPlaceable=false |
| 1138 | `public override int maximumStackSize()` | sourceToolFlags.maximumStackSize=1 |
| 1143 | `public override string getDescription()` | sourceToolRegistryView.description；原Game1.parseText字体/宽度由UI，不冒称相同排版 |
| 1148 | `public virtual void ClearEnchantments()` | clearSourceToolEnchantments：逆序Unapply再清空 |
| 1157 | `public virtual int GetMaxForges()` | SOURCE_TOOL_DEFAULTS.maxForges=0，武器子类可覆写 |
| 1162 | `public virtual bool CanAddEnchantment(BaseEnchantment enchantment)` | canAddSourceToolEnchantment：普通允许、forge上限、secondary、同类型等级 |
| 1190 | `public virtual void CopyEnchantments(Tool source, Tool destination)` | copySourceToolEnchantments：每条复制，单独Apply副本意图、历史覆盖 |
| 1201 | `public int GetTotalForgeLevels(bool for_unforge = false)` | sourceToolForgeLevels：Diamond不计，forUnforge遇Diamond立即返回 |
| 1221 | `public virtual bool AddEnchantment(BaseEnchantment enchantment)` | addSourceToolEnchantment：武器forge/secondary升同类型，否则替换普通附魔 |
| 1259 | `public bool hasEnchantmentOfType<T>()` | sourceToolHasEnchantment，isAssignable显式注入以支持源is继承判断 |
| 1271 | `public virtual void RemoveEnchantment(BaseEnchantment enchantment)` | removeSourceToolEnchantment：精确index/引用由host定位，Unapply含lastUser |
| 1280 | `public override void actionWhenBeingHeld(Farmer who)` | sourceToolHeldPlan：baseheld+只本地OnEquip |
| 1293 | `public override void actionWhenStopBeingHeld(Farmer who)` | sourceToolHeldPlan stop：UsingTool清除/Pause清除，远端不Unequip |
| 1314 | `public virtual bool CanUseOnStandingTile()` | sourceToolFlags.canUseOnStandingTile=false；WateringCan子类true |
| 1319 | `public override void AddEquipmentEffects(BuffEffects effects)` | sourceToolEquipmentEffects：Master FishingLevel+1，原baseEquipment由宿主 |
| 1328 | `public virtual bool CanForge(Item item)` | canForgeSourceTool：enchantment工厂；852近战level<15且Name不含Galaxy |
| 1342 | `public T GetEnchantmentOfType<T>() where T : BaseEnchantment` | sourceToolGetEnchantment严格类型，不用继承搜索 |
| 1354 | `public int GetEnchantmentLevel<T>() where T : BaseEnchantment` | sourceToolEnchantmentLevel严格类型累计 |
| 1367 | `public virtual bool Forge(Item item, bool count_towards_stats = false)` | forgeSourceTool：附魔/银河魂3级转62/63/64及移魂、Diamond候选无放回补forge、历史最多2条、852重掷先取secondary但保留GalaxySoul；实际武器transform/效果/registry工厂明确adapter未正式接 |

## 14 个属性与字段

description（懒读/可设）、BaseName/Name、TypeDefinitionId='(T)'、DisplayName（每次registry读并按1–4data flag本地化）、Description、CurrentParentTileIndex、InitialParentTileIndex、IndexOfMenuItemView、UpgradeLevel、AttachmentSlotsCount（resize）、InstantUse、IsEfficient、AnimationSpeedModifier，由createSourceTool纯字段/set/registry view承载；没有把C# Net包装塞进JSON。类名工具ID与升级子类Migrate覆写区分。

默认category=-99、速度1、空enchantments/previous、初始附件null，swingTicker应由真实actor工具ledger提供；create默认0为显式宿主无实例旧档映射，不虚构Game1随机持久化。原Game1随机起始swingTicker尚需host注入。未知Item/Net字段不擅自投影写回当前存档。

附件API attachSourceTool(tool,item,{canAttachAt,canStackWith,addToStack})→{tool,remaining,effects}，items用count，addToStack必须返回{stack,remainingCount}。Item.canStackWith真实规则由现registry注入，不能以itemId相同就默认所有实例可堆。copySourceToolFrom不把源附件复制出来；附魔apply/unapply是状态+意图，只有真实engine adapter才能应用属性。

购买/锻造只给计划，不扣币材料：费用在原Shop先扣，实际CoupleFit无此完整shop实例接线；不能在按钮上启用这些未落地命令。Forge工厂必须给真实enchantment描述(type,level,maximumLevel,isForge,isSecondary等)，缺工厂明抛TOOL_ADAPTER_REQUIRED；852 innate重掷/transform为显式待宿主消费意图，不能将意图当已生成武器。

## 必要证明与限制

单条合成通过：shared Soil.begin→hold600ms→power1→3格→release8帧；附件3+4向max5堆叠后5+2守恒且输入不变，GetOne附件槽不复制；Pickaxe基础基类立即释放，Axe DoFunction真实等级1重击min2；正式source-tool-host可import。未扩浏览器矩阵。main/farm/health不改，本批仅共用core及既有host委托。
