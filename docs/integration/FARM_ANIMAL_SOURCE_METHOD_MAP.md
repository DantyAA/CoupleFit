# FarmAnimal.cs 完整逐成员解析与接入缺口

审计日期：2026-12-03。完整分段读取用户输入 `../StardewValleyDecompiled/Stardew Valley/StardewValley/FarmAnimal.cs`，**2,408 行、68,482 字节**；SHA-256 `6517466e05d9d2bbf7377f98f1adc1d8d51d54a53e09df49ce537ebc01517054`。包括移动、碰撞、游泳、动画验证等后半部分，没有仅看饲喂/产物后跳过其余源码。只新增本文档；不修改运行代码、总台账、其他文档、存档，不提交。

统计：**68 个显式可调用成员 = 66 个方法 + 2 个构造器；5 个行为属性、9 个访问器；66 个声明字段 = 21 个常量 + 45 个非常量字段**。包括末尾 private ValidateSpritesheetSize。匿名 Net 字段回调和四向挖产物动画回调归所属方法，不重复计数。本文件已解析 68 / 68，**正式完整接入 0 / 1**；“部分对应”不表示原方法或全部分支完成。

用户提供本地源码用于行为分析；公开可见或可读不自动证明代码、文本、声音和图集有开源许可。下述 ID/资源名只作来源追踪，不作为已生成或可直接分发的 CoupleFit 内容。动物 health/fullness/happiness/friendship 都是游戏状态，与夫妻真实健康、BMI、比赛评分和健康积分分开。

## 当前正式代码能做什么

| 目标位置 | 已实现的实际能力 | 与本源文件差距 |
|---|---|---|
| `game/animal-care.mjs:7–16,25–55` | coop/barn各容量4，hen/cow/sheep；命名、住所归属、当天喂食/陪伴、产物进度与存量。 | 无实体位置、年龄、成年、性别、皮肤、0–255饱腹/心情、0–1000亲密、父母/孕期、工具、品质、放牧、门和室内外场景。 |
| `game/animal-care.mjs:59–71,83–200` | 陪伴天数/6档bond；feed/feedAll扣真实hay；care/careAll记日；move换合适空位；collect入库存；明确advanceDay时，**同时喂过与陪伴过**才产物推进，满99暂停；漏日不扣状态。 | 自有温和经营规则，与来源概率产出/心情损耗/自然长大不同。必须保留项目“不惩罚漏玩”的原则并明确适配，不能伪称数值流程已等价。 |
| `game/farm-calendar-store.mjs:25–31,185–215,310–312` | 经营币和探索材料支付住所/领养；wildFiber转hay；蛋/奶/毛出售；动物状态与动物库存同一农场快照；advanceDay显式调用动物日更。 | 住所只是动物账本条目，**没有实际地图建筑**；无建设位置、可走入AnimalHouse、门、可见牲畜与草场。没有卖动物本体、产物品质或工具收取。 |
| `game/animal-view.mjs:17–196`、`game/main.js:1120–1139` | 正式弹窗可领养、命名、换住所、喂食/陪伴/收取及批量操作；写入经过modalFarmWrite锁/版本。 | DOM面板不是动物实体交互。地图银渐层是伴侣宠物，不能充当牛羊鸡；角色普通互动动画不是挤奶/剪毛。 |
| `game/life-workshop.mjs:15–16`、farm store workshop分支 | 真实蛋→蛋酱、奶→软酪，加工品/出售连接经营币。 | 只覆盖经济用途之一；无自动采集器/奶桶/剪刀/蛋落地/猪挖产物/孵化。羊毛的完整服装加工链仍需核实扩展，不能本审计假定齐全。 |
| `game/pathfinding.mjs`、`game/furniture-collision.mjs`、`game/main.js:437` | 现有地图A*、家具树木物理碰撞、重建导航；伴侣/宠物独立跟随。 | 没有牲畜门、草场预占、母幼跟随、每tick路径预算、动物与人推挤、场景转移和水格查询。可复用基础设施，不等于FarmAnimal已接入。 |

## 构造器、数据、外观、命名与边界：17 项

| 源行号与签名 | 行为及依赖 | 真实目标 / 缺口 |
|---|---|---|
| 282–284 `public FarmAnimal()` | 空体；字段初始化仍运行，未初始化类型/名称/家/纹理。 | **未接入**。区分反序列化与新领养，不凭空发动物或产物。 |
| 286–337 `protected override void initNetFields()` | bobOffset随机；基类+登记26组网络字段/事件；position轴向同步；推挤/poke/dive事件绑定处理器；皮肤变化且非gameMode6时重载；swimming切轴向标志；名字过滤脏词。 | **未接入**。本机revision不等于网络权威实体、事件重放、位置插值、皮肤更新或名字过滤器。 |
| 339–382 `public FarmAnimal(string type,long id,long ownerID)` | 基类随机室内像素位置/速度2；owner/myID，health3；Dairy Cow别名Brown Cow；随机名；心情饱腹255；follow扫描随机1–3秒；强制纹理；House取数据；按动物ID确定随机skin，包含权重1的默认皮肤。 | **部分对应**。adopt保存species/name/homeId并扣经营币；无ownerID/皮肤/随机名/幼体/实际位置等。不能把固定三种目录当全类型初始化。 |
| 386–427 `public void ReloadTextureIfNeeded(bool forceReload=false)` | Sprite空/强制时按数据取纹理和帧宽高，资源不存在回退Animals/Error 16×16并记录；设置左右镜像配置并验证图集；否则仅纹理路径变化时LoadTexture。 | **未接入**。牲畜没有正式图集/动作；需要自有幼成年/剪毛后皮肤和错误回退。 |
| 429–432 `public string GetTexturePath()` | 委托GetTexturePath(GetAnimalData)。 | **未接入**；网页可统一纯表现选择器，须显式记录覆盖。 |
| 434–483 `public virtual string GetTexturePath(FarmAnimalData data)` | 默认Animals+type；skin.Texture优先data.Texture；currentProduce为空时收获后纹理覆盖；baby纹理最后覆盖，skin优先data。 | **未接入**。需“幼体 > 无产物/收获后 > 常态”的明确优先级，不靠整体缩放幼体。 |
| 485–492 `public static FarmAnimalData GetAnimalDataFromEgg(Item eggItem,GameLocation location)` | TryGet...失败null，否则返回data。 | **未接入**。当前蛋是加工/销售库存，没有孵化器。 |
| 494–516 `public static bool TryGetAnimalDataFromEgg(Item eggItem,GameLocation location,out string id,out FarmAnimalData data)` | 仅Object型蛋；读取地点所属建筑ValidOccupantTypes；依数据枚举顺序返回第一个EggItemIds匹配且House可住者；不检查容量。 | **未接入**。需蛋物品/孵化数据、建筑类型与容量外部检查、库存扣除；不能直接“任意蛋生成任意鸡”。 |
| 518–525 `public virtual FarmAnimalData GetAnimalData()` | type查Game1.farmAnimalData，不存在null。 | **部分对应**。ANIMAL_SPECIES仅3固定目录，缺生产/成长/图集/音效/职业/特殊能力字段。 |
| 530–537 `public static string GetDisplayName(string id,bool forShop=false)` | 缺数据null；店铺可优先ShopDisplayName，再DisplayName，TokenParser翻译。 | **部分对应**。species.name可中文显示；无商店专名/Token解析，需自有本地化文案。 |
| 541–548 `public static string GetShopDescription(string id)` | 缺数据null；TokenParser解析ShopDescription。 | **未接入**。现领养面板数据说明不是原完整商店描述。 |
| 550–603 `public string shortDisplayType()` | 英语最后词；日/俄/中识别鸡牛猪等名；葡/西首词；德最后词再最后连字符；默认原displayType。 | **未接入/本地化替代待定**。可用结构化自有短名称，不能声称覆盖来源7类语言分支。 |
| 605–609 `public Rectangle GetHarvestBoundingBox()` | 按sprite大小偏移，固定56×72收集工具命中框。 | **未接入**。需区别动物物理足迹与挤奶/剪毛命中范围。 |
| 611–645 `public Rectangle GetCursorPetBoundingBox()` | 按幼成年、朝向/特殊帧读四种PetHitboxTileSize×64，底部居中；缺数据退56×72。 | **未接入**。DOM陪伴按钮无场景可点击区域。 |
| 647–651 `public override Rectangle GetBoundingBox()` | 基于sprite位置底部的48×48物理框。 | **基础设施可复用**。现有Phaser脚底碰撞可参考，但没有牲畜身体碰撞。 |
| 653–657 `public void reload(Building home)` | 设home再ReloadTextureIfNeeded。 | **部分对应**。move变homeId，但无建筑对象引用/场景/表现恢复。 |
| 659–666 `public int GetDaysOwned()` | daysOwned<0时写为age，然后返回；**不是纯getter**。 | **未接入**。当前无age/daysOwned；需明确读操作是否允许修复状态。 |

## 照护、日更、产物、成年、住所与展示：23 项

| 源行号与签名 | 行为及依赖 | 真实目标 / 缺口 |
|---|---|---|
| 668–770 `public void pet(Farmer who,bool is_auto_pet=false)` | 手动遇玩家动画锁返回；停人/面向；19点后静止动物提示睡觉；动物停动画；GoldenAnimalCracker资格通过后消耗一件并持久双产标志。自动重复同日返回。手摸首次亲密+15，自动+8，自动后手摸补+7；职业再+15并额外心情提升；心情增max(5,30+HappinessDrain)，上限255，亲密1000；手摸表情、叫声、农业经验5。已手摸再点且非手持hay178开AnimalQueryMenu。 | **部分对应**。care记当天/累计天数，六档bond；无手自动区别、职业、数值心情/亲密、睡觉限制、饼干双产、经验/查询面板或对应动物动作。遗漏不应引入强迫签到惩罚。 |
| 772–783 `public void farmerPushing()` | 累计>60帧后发推挤方向事件，给玩家扩展反向6px的临时通行框并清累计。 | **未接入**。当前无牲畜实体/推挤；需脱困避免把动物做成永久堵路障碍。 |
| 785–789 `public virtual void doDive()` | yJumpVelocity8、yJumpOffset1，驱动跳水表现。 | **未接入**；不是真实饥饿/产物行为。 |
| 791–811 `public void doFarmerPush(int direction)` | 仅主机，合法四方向分支均Halt，并无按方向直接位移。 | **未接入**。不能仅凭名字假定推开固定距离。 |
| 813–816 `public void Poke()` | 发doBuildingPokeEvent。 | **未接入**。需网络/本机事件适配，不直接修改另一客户端运动。 |
| 818–825 `public void doBuildingPoke()` | 仅主机随机四方向，开始该方向移动。 | **未接入**。无圈舍对象催促/响应动作。 |
| 827–846 `public void setRandomPosition(GameLocation location)` | StopAllActions；必须地图ProduceArea；选区内格×64，碰撞/零位置/物体占用则最多重试至>64，之后仍可能带最后候选；SleepIfNecessary。 | **未接入**。需实际畜舍可走格、安全落点及失败策略，勿照搬最后候选穿墙；对象查询出现像素Position而非tile也须明确适配。 |
| 848–859 `public virtual void StopAllActions()` | 清foundGrass/controller、游泳、跳偏移、跟随引用；Halt、停帧并更新源矩形；**不从reservedGrass移除foundGrass**。 | **基础设施可复用**。猫跟随可取消但不是农畜控制器；草场预占释放需明确生命周期以免泄漏。 |
| 861–878 `public virtual void HandleStats(List<StatIncrement> stats,Item item,uint amount=1u)` | stats空无操作；每项按RequiredItemId及全部标签过滤后Game1.stats.Increment。 | **未接入**。经营库存非统计系统，需产物成就/用途事件幂等，不接健康奖励。 |
| 880–921 `public string GetProduceID(Random r,bool deluxe=false)` | 取普通或高级产物列表副本；最小亲密/GSQ条件过滤；空null，余项r.ChooseFrom等概率；不是权重抽奖。 | **部分对应**。species.product固定蛋/奶/毛，无条件、高级产物或随机源。 |
| 926–1110 `public void dayUpdate(GameLocation environment)` | 完整顺序见下节：归家门处理、漏摸影响、干草、饱腹概率成长、产出资格/大产物/品质、持有或落地/自动采集、心情、清饱腹/节日补水、重载。health每日重置3；外面且门开时迁入后提前return。 | **部分对应**。正式advanceDay同快照调用自有feed+care生产规则；原成长、饥饱/心情/品质/归家/自动采集均未接。源惩罚与项目温和照护原则冲突需明确替代，不能悄悄照搬。 |
| 1114–1121 `public void OnDayStarted()` | 存档/加载/连接后新日：数据GrassEatAmount<1时饱腹255。与dayUpdate分两时点。 | **未接入**。当前无免食动物能力；不能将加载当再次生产。 |
| 1123–1128 `public int getSellPrice()` | data.SellPrice默认0 ×(friendship/1000+0.3)，转int截断。 | **未接入**。当前animalSell卖产物，**不是卖动物**。 |
| 1130–1138 `public bool isMale()` | 指定雌/雄优先；其他按myID偶数为雄。 | **未接入**。无性别字段或相关文案；繁殖规则也不可只按ID猜。 |
| 1140–1178 `public string getMoodMessage()` | 新家按parentId/性别/日期变文案；夜外/受狗惊/饥饿专门文案；默认按happiness<30/200阈值**写moodMessage**再翻译。 | **部分对应**。面板有喂食/陪伴反馈，不是此心情模型；应写自有文案，读写副作用需适配。 |
| 1182–1190 `public bool isAdult()` | 数据有DaysToMature则age>=，无数据默认true。 | **未接入**。当前领养后即可计产，无年龄/幼体。 |
| 1194–1197 `public bool isBaby()` | age < nullable DaysToMature；无数据为false。 | **未接入**。isAdult缺数据true、isBaby缺数据false须一致明确。 |
| 1201–1208 `public bool CanGetProduceWithTool(Tool tool)` | tool及BaseName非空后，与data.HarvestTool完全等名；data本身未空保护。**仅资格，非收集实现**。 | **未接入**。collect按钮不需奶桶/剪刀，无工具命中或专属动作；实际工具收取须审MilkPail/Shears等依赖。 |
| 1211–1214 `public FarmAnimalHarvestType? GetHarvestType()` | 返回data.HarvestType或null，区分掉落/工具/挖取等。 | **未接入**。三类产物全stored统一收取，未按来源收获类型分流。 |
| 1219–1227 `public bool CanLiveIn(Building building)` | ValidOccupantTypes含buildingTypeILiveIn、建筑不在施工且内部是AnimalHouse才true；**不检查剩余容量**。 | **部分对应**。destination检查home种类+容量，但无实体施工/室内；不能把不同容量边界漏掉或将来源方法本身误记含容量。 |
| 1229–1246 `public void warpHome()` | 有不同home室内才迁移；TryAdd成功随机位置且occupants++；无论TryAdd是否成功均从旧location删ID并清controller/swim/hop/follow。 | **部分对应**。move只改账本homeId；需跨场景唯一动物、不重复添加/丢失、占用人数一致。 |
| 1250–1263 `public void growFully(Random random=null)` | age<=DaysToMature才设成年；ProduceOnMature时选产物；daysSinceLastLay99；重载外观；数据空无行为。 | **未接入**。不能仅让生产progress满值冒充长大或成年贴图。 |
| 1265–1302 `public override void draw(SpriteBatch b)` | data按幼体/游泳选阴影/位置/比例；游泳sin上下浮；跳偏移加入两次；身体按脚底排深、受击红色/向左镜像；表情图集按偏移绘制。 | **未接入**。DOM动物卡片/地图猫不覆盖牲畜图层、阴影、幼成年/浮动/表情；需自有多动作图集验收。 |

## 放牧、寻路、归家、游泳与动画：28 项

| 源行号与签名 | 行为及依赖 | 真实目标 / 缺口 |
|---|---|---|
| 1304–1370 `public virtual void updateWhenNotCurrentLocation(Building currentBuilding,GameTime time,GameLocation environment)` | 先poll三个事件；时间暂停返回；基类update(move:false)，非主机返回；hop优先。0.002概率门开、16:30前、无雨非冬且室内无玩家才出门；检查门上下两矩形碰撞，室内外字典迁移，找草路径200预算/全局每tick1；路径<3清控制器；noWarp3秒、occupants--、屏内脚步声/临时玩家通行；随机移动+behaviors。 | **未接入**。当前无非当前场景畜舍模拟、动物门和容量/位置联动；不能后台每帧重复生产。 |
| 1372–1382 `public static void behaviorAfterFindingGrassPatch(Character c,GameLocation environment)` | 到草格先释放当前草预占；饱腹<255则eatGrass。强转FarmAnimal。 | **未接入**。探索wildFiber是库存，不是地图草格资源。 |
| 1384–1401 `public static bool grassEndPointFunction(PathNode currentPoint,Point endPoint,GameLocation location,Character c)` | 查候选格Grass，已reserved拒绝，未占则先预占、记录动物foundGrass并true。 | **未接入**。A*基础可复用，但无多动物草地预占、取消释放/过期机制。 |
| 1403–1423 `public virtual void updatePerTenMinutes(int timeOfDay,GameLocation environment)` | 18点后室外晴冬外且<=19点可加心情，晚/雨/冬扣；室内冬且happiness>150按Heater有无±drain；clamp0..255；同格玩家获临时通行。 | **未接入/温和规则需适配**。现day-clock不更新动物环境，不能以真实时长/天气或漏玩处罚。 |
| 1425–1437 `public void eatGrass(GameLocation environment)` | 必须当前格Grass，释放当前/先前foundGrass，清foundGrass再Eat。 | **未接入**。现feed只扣hay，无路径吃草链。 |
| 1439–1460 `public virtual void Eat(GameLocation location)` | isEating=true；有Grass按GrassEatAmount默认2减少并可能移除；即使没有草也设饱腹255（游泳吃食可调用）；默认草型1；非受狗惊/夜外且无雨，心情255，亲密+8或蓝草type7+16，上限1000；非循环进食动画。 | **部分对应**。feed扣一份hay，但没有草量/蓝草/动画、数值或游泳摄食；不能直接暴露无草Eat为免费重复刷资源。 |
| 1462–1656 `public virtual bool behaviors(GameTime time,GameLocation location)` | 主机且home非空；幼体可跟同类成年，1–3秒扫描/圈范围；进食动画/门口进食异常处理；controller优先；室外饱腹<195时0.002寻草受路径预算；17点后门开0.002归家，无玩家可直接迁移，有玩家走向门；晴天非冬室外成年且DigUp产物时0.0002找空地，四角无物/terrain后播放六帧挖掘+延迟声，回调DigUpProduce，非当前场景直接挖。 | **未接入**。需实体状态机、牲畜门、草场、母幼/猪挖产物；现猫兴趣跟随不是该方法。必须保留整条流程依赖，不把28行概括当全部实现。 |
| 1658–1681 `public virtual void DigUpProduce(GameLocation location,Object produce)` | ID/游戏日/游戏时刻确定随机；松露430有0.002机会生成TruffleCrab且找空格；否则前方spawn，成功松露统计++；无论生成是否成功，若随机未通过friendship/1500则清currentProduce，可能失败仍失产物。 | **未接入**。无猪/挖掘产物/怪物/掉落实体；自有温和策略若失败保留产物须标适配差异。 |
| 1683–1687 `public static Rectangle GetFollowRange(FarmAnimal animal,int distance=2)` | 以StandingPixel为中心，半宽distance×64的方框。 | **基础设施可复用**。现宠物距离跟随不是母幼范围；需物种/场景校验。 |
| 1689–1703 `public virtual void GetNewFollowPosition()` | 无target清坐标；target正在移动且真游泳取距离1框随机点，否则距离2。 | **未接入**。需可走点/水格选择与碰撞，不直接随机到建筑内。 |
| 1705–1707 `public void hitWithWeapon(MeleeWeapon t)` | **空方法**，本文件不实现武器伤害。 | **明确空行为/未接入**。不得脑补动物战斗、疾病伤害或残忍玩法。 |
| 1709–1719 `public void makeSound()` | 只在当前地点且未静音动物声音时按GetSoundId播放，音高1200±200。 | **未接入**。需自有授权叫声、静音与移动端音频解锁；DOM无声音不等价。 |
| 1722–1730 `public string GetSoundId()` | 幼体且BabySound有值用它；否则成人Sound；data空null。 | **未接入**。目录没有幼/成年声配置。 |
| 1732–1735 `public virtual bool CanHavePregnancy()` | 仅返回data.CanGetPregnant，缺省false；**没有本体孕期或出生过程**。 | **未接入**。当前无繁殖；必须继续审外部birth/event流程，不能本文件资格布尔算繁殖完成。 |
| 1737–1756 `public virtual bool SleepIfNecessary()` | 20点起清游泳/hop/follow、停止行走，SleepFrame默认12、FacingDown、刷新，true；否则false。 | **未接入**。无农畜昼夜/睡觉动作，不能用关闭弹窗代替睡眠。 |
| 1758–1769 `public override bool isMoving()` | swimmingVelocity非零直接true；非真游泳且uniqueFrameAccumulator!=-1为false；其他基类。 | **未接入**。需实际位移/动画状态区分，不以播放帧推断有移动。 |
| 1771–1943 `public virtual bool updateWhenCurrentLocation(GameTime time,GameLocation location)` | 暂停false；health<=0 true供外部移除；poll poke/dive；游泳涟漪时钟（行走4倍）、受击计时；一次动画优先并return；基类update/hop；主机behaviors；路径卡10秒清；主机检查动物门重入（noWarp计时），迁移后true；pause、睡觉/表情、偶发声、随机方向/特殊帧500ms与40%退出；MovePosition；游泳源矩形offset。 | **未接入**。主循环只有猫/伴侣更新，无牲畜更新；需明示true代表移出当前集合而不是死亡专用，画面/库存生产不可混在frame里重复加。 |
| 1945–2045 `public virtual void UpdateRandomMovements()` | 非主机/20点后/暂停返回；游泳饥饿0.002 Eat；0.007转向/停止，室内碰撞保留旧方向；通常不掉头，游泳例外；行走0.014停，75%进特殊帧；按朝向及单双帧配置选frame。 | **未接入**。需要自然游走状态而非每帧随机抖动，源概率依帧率，网页适配须定时步/等效速率。 |
| 2047–2050 `public virtual bool CanSwim()` | data.CanSwim缺省false。 | **未接入**。目录无能力，地图池塘只有人物障碍，不能让全部动物默认下水。 |
| 2052–2059 `public virtual bool CanFollowAdult()` | 必须baby且data.BabiesFollowAdults，其他false。 | **未接入**。当前无年龄/同类亲子链。 |
| 2061–2064 `public override bool shouldCollideWithBuildingLayer(GameLocation location)` | 固定true。 | **基础设施可复用**。Phaser家具足迹有障碍，但尚未接动物碰撞查询。 |
| 2066–2090 `public virtual void HandleHop()` | 每帧各轴最多4向hopOffset推进；完成且isSwimming时Splash、按朝向赋游泳速度、位置四舍五入。 | **未接入**。需跳水过岸专属轨迹及动画，不能以瞬移/贴图位移算完成。 |
| 2092–2321 `public override void MovePosition(GameTime time,xTile.Rectangle viewport,GameLocation currentLocation)` | 暂停/客户端不移动；下格出地图则反向并清跟随/泳速；target跨场景/health<=0清引用；跟随到点判定任一轴距离<=64就重选，按500ms陆地/100ms水中调方向；水中速度每帧0.025趋近意图，临时预测碰撞后位移/朝向动画，碰撞HandleCollision否则反弹；陆地按方向速度移动/动画，受阻调用HandleCollision或停并60%反向。 | **未接入**。A*/Phaser基础可复用但无动物移动状态；任一轴<=64不是欧氏距离条件，源每帧速度必须适配时间步，不照抄成高刷跑得更快。 |
| 2323–2359 `public virtual bool HandleCollision(Rectangle next_position)` | 先清follow；室外可泳、已泳或无controller、wasPet且无hop时，面向有水格且Buildings无Passable、两格外落点不碰撞、落点openWater与isSwimming相反，则切游泳、离水Splash、hopOffset=128向量、清pause、发dive。满足外层且方向非零时，**即使未跳也返回true**。next_position参数未实际用。 | **未接入**。需要地形水域/岸线/两格落点、安全门槛与碰撞返回语义；不能只画水面就称支持。 |
| 2361–2368 `public virtual bool IsActuallySwimming()` | isSwimming且hopOffset为0才true。 | **未接入**。跳岸过程与水中不同状态需同时表现和碰撞。 |
| 2370–2381 `public virtual void Splash()` | 屏内播放落水声音；无论屏内与否广播水花临时sprite，按脚底深度。 | **未接入**。环境水波动画不是动物事件；需自有水花/音频+多人幂等事件。 |
| 2383–2393 `public override void animateInFacingDirection(GameTime time)` | 左向使用AnimateRight，其他基类；实际镜像在draw。 | **未接入**。需与自有素材左右策略一致，不颠倒文字或非对称标记。 |
| 2396–2407 `private void ValidateSpritesheetSize()` | 至少rows=5+非右镜像左向1+双特殊帧1，每行spriteHeight；总宽必须4×spriteWidth；不符只log warn，**不修图不拒载**。 | **未接入**。自有图集须结构验证与视觉验收，图集加载成功不能说明动作完整。 |

## 行为属性：5 / 5，访问器：9 / 9

| 源行号与属性 | 实际语义 | 当前差距 |
|---|---|---|
| 201–211 `Building home {get;set;}` | 读写NetBuildingRef.Value。 | homeId仅账本字符串；无网络建筑引用或移动建筑后门路径。 |
| 214–236 `string displayHouse {get;set;}` | 懒取数据House对应BuildingData.Name Token翻译，缺数据回buildingType；setter写缓存。 | 现home类型中文可显示；无完整数据/翻译/缓存刷新策略。 |
| 239–253 `string displayType {get;set;}` | 懒Token解析动物DisplayName并缓存，setter直接缓存。 | species.name仅自有三类，未实现语言/data变化。 |
| 255–264 `override string displayName {get;set;}` | getter返回base.Name，**setter为空**。 | 当前rename真实写animal.name，属合理独立实现但非源该setter，勿误判赋displayName会改名。 |
| 268–280 `bool IsHome {get;}` | home非空且home室内animals含myID才true，不由base.currentLocation字段单独推断。 | 账本homeId永远有值不表示动物已进屋；需要场景集合/occupants一致性。 |

## 日更顺序与不能省略的分支

源 dayUpdate 不是简单“饲料够就每天+1”，且存在项目需明确替代的惩罚语义：

1. daysOwned<0先用age；取HappinessDrain及亲密加速；StopAllActions、health=3。若动物不在家且有家：门开则迁回，晚于18点心情减半、随机位置，**直接return，后续当日成长/产出/清标记不执行**；门关则夜外mood6、心情减半；在家门关另加2×drain。
2. daysSinceLastLay++；没有手摸/自动摸则亲密减(10-friendship/200)、心情-50；清摸标志；daysOwned++。饱腹<200且AnimalHouse内有hay178，则移除第一件并饱腹255。这里读的是实际屋内饲料物体，不是全局库存自动扣。
3. 用animalID/DaysPlayed确定随机；fullness>200或随机<(fullness-30)/170才年龄增长（恰到成年前一天growFully）；增加2×drain。fullness<200另心情-100、亲密-20。职业加速与亲密加速合算产物间隔。
4. daysSinceLastLay满足间隔且随机<fullness/200、随机<happiness/70，才produceToday；幼体无产物。选普通产物后，另随机<happiness/150才进入高级产物与品质计算分支，**daysSinceLastLay=0也在此内**，并非所有产出都必重置。高级产物需门槛/条件/队伍日均幸运；品质chance=friendship/1000-(1-happiness/225)，职业+0.33，依不同随机次序得品质4/2/1/0。
5. 非DropOvernight且produceToday，设置currentProduce（可能为null），不在这里收进背包；DropOvernight有home则造Object及品质/双产，优先送BC165的Chest，满了再周围落地；双产无自动箱时分别放两件。统计按真实Stack计算。
6. 非夜外再按fullness<30/心情<30/200更新mood。最后fullness=0，节日设250，再reload。新日加载另跑OnDayStarted（不吃草物种255）。**本文件没有疾病诊断、治疗或逐日随机生病逻辑**；health每日重置3，hitWithWeapon为空，不能脑补“医疗系统已找到”。

项目现规则不因缺勤扣心情/亲密/生命，不强迫每日登陆。适配时应保留这一已确认设计，分别实现“当日显式游戏行为/真实产物流程”和温和恢复，明确记录不采用的源惩罚；不可把删去大量玩法作为减轻惩罚的借口。

## 字段覆盖：66 / 66

| 行号与数量 | 字段 | 源含义及当前缺口 |
|---|---|---|
| 28–70，21常量 | eatGrassBehavior；newHome/happy/neutral/unhappy/hungry/disturbedByDog/leftOutAtNight；chancePerUpdateToChangeDirection；fullnessValueOfGrass；noWarpTimerTime；chanceForSound；chanceToGoOutside；uniqueDown/Right/Up/LeftFrame；pushAccumulatorTimeTillPush；timePerUniqueFrame；ErrorTextureName；ErrorSpriteSize。 | 行为/心情码、源帧概率、门冷却、特殊动画/错误图集常量。fullnessValueOfGrass=60不代表Eat实际只加60，当前Eat直接255；不能只按常量猜行为。 |
| 72,75，2字段 | isSwimming、hopOffset。 | 网络泳状态和非存档过岸位移；无目标。 |
| 78,81,84，3字段 | currentProduce、friendshipTowardFarmer、skinID。 | 产物引用/亲密/皮肤；stored/careDays仅部分经营对应，非同语义。 |
| 87,90，2字段 | pushAccumulator、uniqueFrameAccumulator=-1。 | 推挤与特殊动画计时，非持久生产计时。 |
| 93–120，10字段 | age、daysOwned=-1、health、produceQuality、daysSinceLastLay、happiness、fullness、wasAutoPet、wasPet、allowReproduction=true。 | 生命期/产出/照护关键状态，fedDay/caredDay不是完整替代；健康数据不可复用这些游戏字段。 |
| 123–141，7字段 | type、buildingTypeILiveIn、myID、ownerID、parentId=-1、netHome、hasEatenAnimalCracker。 | 身份/家系/网络建筑/双产；当前species/homeId仅部分对应，无玩家归属权限与繁殖。 |
| 144–165，8字段 | noWarpTimer、hitGlowTimer、pauseTimer、moodMessage、isEating、doFarmerPushEvent、doBuildingPokeEvent、doDiveEvent。 | 场景冷却/表现/心情/网络事件；无目标，不能用每日care标志代替全部。 |
| 167–173，4字段 | _displayHouse、_displayType、NumPathfindingThisTick=0、MaxPathfindingPerTick=1。 | 翻译缓存及全局每tick路径预算；本文件不重置全局计数，需查外层循环。 |
| 176–197，9字段 | nextRipple、nextFollowDirectionChange、_followTarget、_followTargetPosition、_nextFollowTargetScan=1、bobOffset、_swimmingVelocity、reservedGrass、foundGrass。 | 涟漪/母幼跟随/水速/草地预占缓存；当前伴侣猫跟随不是相同对象关系与资源规则。 |

## 跨文件依赖、下一步实际接入及验收

- 数据与物品：FarmAnimalData/FarmAnimalSkin/Produce/Shadow/Gender/HarvestType、BuildingData、ItemRegistry/ItemContextTags、GSQ、StatIncrement、语言TokenParser。需要逐文件继续审，不从本文件推断目录所有物种/数值已齐。
- 实际设施：AnimalHouse/Building 的animals集合、容量/occupants、动物门、ProduceArea、草/干草/自动采集器Chest/Heater/孵化器；目前动物住所没有地图位置，先把材料建造出来的真实圈舍与既有账本homeId绑定，而非另开一个不相干演示。
- 工具：本文件只CanGetProduceWithTool，真正奶桶/剪刀执行及人物动画必须接相关工具文件。繁殖同样只CanHavePregnancy和allowReproduction/parentId，需外部事件/出生/孵化流程及人口容量事务，不可本文件一项布尔就算完整繁殖。
- 运动：复用当前Phaser/A*和碰撞框架，增加牲畜实体/当前场景与非当前场景更新、母幼行为、草场资源预占、门进出/建筑搬迁、围栏门通行与水岸查询；同一动物只能在一个场景集合，容量/账本必须一致。
- 第一条真实链：探索纤维→hay→真实材料圈舍→领养幼体→场景点动物抚摸/饲槽喂养→显式跨日成年→蛋落地拾取/奶桶/剪刀实际动作→品质库存→加工/出售。已有蛋酱/奶酪经济继续复用，避免新系统与原动物库存分裂。银渐层由另一分支制作，不替换或复制其任务。
- 之后补齐：草场吃草/蓝草、出入门与晚间睡觉、幼体跟成年、皮肤/剪毛前后、职业与品质、自动喂/摸/采集设施、孵化/繁殖、猪挖产物、自有声音/水花/多方向动作；均需按本表标明实际接入与验证。
- 核心验证：材料/动物/产物一次事务守恒、满屋/满包/重复领取/并发冲突、成年边界/产物间隔/品质随机确定、饲料消费、门前碰撞与堵路脱困、幼体跟随取消/草预占释放、水岸安全、刷新后同ID唯一/产物无复制、多人主人与伴侣权限。纯本机锁不是服务器防作弊。

未创建新规则或素材，不宣称原游戏图集可用，也未运行原引擎/验收上述缺失玩法。用户允许重置开发**游戏**旧档，不允许借机删夫妻健康记录、比赛、账号、图片或既有数据库；不运行全localStorage.clear或删库。
