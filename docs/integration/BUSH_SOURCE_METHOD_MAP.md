# Bush.cs 逐方法解析与正式接入差距

审计日期：2026-12-03。完整读取用户输入 `../StardewValleyDecompiled/Stardew Valley/StardewValley.TerrainFeatures/Bush.cs`：**693 行 / 20129 字节**；SHA-256 `9ba27a39333f9eadbdbe1bfc58c74ac794603efb3c9916b880145e15d0b70483`。

**解析完成1个文件；完整转换/正式接入完成0个文件。** 全部显式可调用成员 **26个 = 2个构造器 + 24个方法**，下表26行；没有自定义行为属性、局部函数、运算符或嵌套类型。静态纹理Lazy初始化lambda与核桃RequestLock回调归所属字段/方法，不额外计为方法。字段、常量、网络锁独立记录。

本次只新增本报告，不修改代码、其他文档、全局台账、素材或存档，不提交，不运行原引擎。用户允许重置游戏开发档；健康记录、账号、健康积分和数据库不在该授权内。解析报告不代表源码全部分支已写入程序，也不代表素材已经生成。

## 当前目标的实际证据

- `game/tree-planting.mjs` 为shade/blossom树、年龄7天长成、树干占地；`building-store.mjs` 种树/收回/拾落枝及固定wood/stone点，不是Bush实体。无Bush.size、浆果库存、茶树、金核桃或灌木季节产出。
- `game/garden-rules.mjs` 当前仅gazania/heliophila花种/花株/采种/剪花/花束，植物可在草地或室外planterId；花株按浇水日累计growth。这不是Bush茶树20日龄/末周自动出叶、不需浇水的流程。
- `game/building-store.mjs` 的planter花箱与花株同建造档；占用花箱禁止移动/旋转/回收。`game/interior-layout.mjs` 的planter是1×1家具；`interior-scene.mjs` 从家具图集画planter，没有室内种茶/盆内Bush实例。
- `game/main.js` 的drawTrees、drawResources、drawPlots和上下文操作可扩展，但当前没有Bush日更新/摇落物/锁；`outdoor-life.mjs`微摆仅环境视觉，不能当shake方法实现。当前树/家具导航障碍可复用框架，不能凭已有树干碰撞称Bush多宽度/收获精灵通行完成。
- `game/overworld-systems.mjs` strawberry为草莓作物；它不是春季296/秋季410灌木浆果，不复用其名称冒充原分支。原物品ID需经目录核查后映射CoupleFit真实物品，不能只增加空字符串ID。
- 相关作物/花箱/树木测试不证明Bush全行为；本次未运行新功能测试。下表状态均为未接入、部分对应或引擎替代待验收，没有全分支验收完成项。

## 26个显式成员全表

| # | 源声明行与签名 | 原行为、关键分支与依赖 | 当前目标与真实缺口 |
|---|---|---|---|
| 1 | 79 `Bush()` | `LargeTerrainFeature(needsTick:true)`，其余字段默认。 | Phaser场景/未来灌木对象工厂；未接入实例生命周期。 |
| 2 | 84 `Bush(Vector2 tileLocation, int size, GameLocation location, int datePlantedOverride=-1)` | 设置Tile/类型/Location；Town普通0..2且X%5!=0设cosmetic；Front层有图块不画影；date=-1取DaysPlayed否则覆盖；茶3无影，核桃4预置果态offset1；loadSprite并随机镜像。 | 现种树、花箱创建；部分对应，未有Bush类型、地点、日龄、果态及阴影规则。 |
| 3 | 112 `initNetFields()` | 注册size/offset/flipped/townBush/drawShadow/sourceRect/datePlanted/inPot八字段及uniqueSpawnMutex.NetFields；health与摇摆不是网络字段。 | store revision本机防覆盖；未接入Bush网络状态或唯一奖励锁。 |
| 4 | 124 `getAge()` | `(int)DaysPlayed-datePlanted`，未夹到0；不依赖watered。 | tree年龄/flower生长部分概念相近；未接入Bush日龄语义和20天茶成熟。 |
| 5 | 129 `setUpSourceRect()` | sheltered取春纹理，否则地点季节；小/中/大/茶/核桃分别选图；中town普通矮图与有果48高；茶按min(2,age/10)分三阶段再叠果态；核桃offset×32；详见美术分支。 | drawTrees/花箱家具图；引擎替代待验收，无灌木分阶段/季节/果态图集。 |
| 6 | 196 `IsSheltered()` | 地点SeedsIgnoreSeasonsHere为真则true；否则仅inPot且地点非室外才true。室外盆不自动遮蔽。 | 室外planter与室内家具；未接入盆内植物/地点季节例外。 |
| 7 | 210 `inBloom()` | 核桃只看offset==1；茶日龄>=20、月日>=22，且非冬或sheltered；农场成熟茶触发所有农夫cropMatured_815对话；其他春15..18、秋8..11。 | 花卉成熟与作物季节；部分对应，无浆果采期/茶末周/核桃/对话事件。此函数并非完全无副作用。 |
| 8 | 249 `isActionable()` | 始终true，不要求有果。 | 上下文交互框架；未接入Bush无果摇动也可操作。 |
| 9 | 254 `loadSprite()` | 按日/gameID/坐标播种；extra为0或0..0.05；中型且未有果以.2+extra并inBloom添果；非夏且非采期清果；茶强制inBloom?1:0；核桃不变；重算sourceRect。 | main材质刷新；部分对应，无重新载入确定果态规则；不得load重发奖励。 |
| 10 | 277 `getBoundingBox()` | 0/3→64×64；1/4→128×64；2→192×64；未知Empty；左上Tile×64。 | treeObstacles/家具矩形；引擎替代待验收，无Bush类型足迹与统一占地。 |
| 11 | 295 `getRenderBounds()` | 0/3向上1格、64×160；1/4向上2格、128×256；2向上2格、192×256；未知Empty。 | Phaser图像bounds；未有灌木渲染边界/遮挡图集。 |
| 12 | 313 `performUseAction(Vector2 tileLocation)` | NeedsUpdate=true；刚右键将shakeTimer清0；计时<=0时按茶冬/遮蔽限制leafrustle、调用非强制shake、置500ms；始终true。 | 通用上下文/人物收获动作；部分对应，无灌木摇动状态/输入冷却和声音。 |
| 13 | 337 `tickUpdate(GameTime time)` | 扣shakeTimer.Elapsed.Milliseconds；核桃每tick更新mutex；摇角左右π/200、最大幅每tick减.0030679617；非核桃计时/摇幅全停才NeedsUpdate=false；返回false不移除。 | Phaser update/outdoor-life；引擎替代待验收，微摆非交互摇动，未实现核桃锁持续更新。 |
| 14 | 374 `shake(Vector2 tileLocation, bool doEvenIfStillShaking)` | 静止或强制才摇，方向由玩家X/同X随机，幅π/128；非town且offset1且inBloom可掉；先取ID，null则退出，否则先清offset并换图，再按核桃锁/茶1份/浆果数量品质经验分派；无收获分支还处理三项坐标时间隐藏事件。 | 现拾枝/花卉采种；未接入果态清除、物品守恒、唯一锁、技能/品质和事件链，详见下文。 |
| 15 | 443 `GetShakeOffItem()` | 茶3→815，核桃4→73，其他按地点春→296/秋→410，否则null。 | 现真实物品目录待扩展；未接入，不能把strawberry作物当季节灌木果。 |
| 16 | 458 `junimoPlushCallback(Item item, Farmer who)` | 仅物品合格ID为(F)1733时，给非空who.mailReceived加junimoPlush；不在调用菜单前提前完成。 | CoupleFit未来自有纪念物/事件回执；未接入，具体原剧情/物品未搬运。 |
| 17 | 466 `isPassable(Character c=null)` | 仅JunimoHarvester可通过；玩家、宠物和普通NPC不可。 | 现人物/猫导航及树家具障碍；未接入角色类通行例外。 |
| 18 | 471 `dayUpdate()` | NeedsUpdate；非核桃重复日确定随机添中型果/非夏非采期清/茶果态，重算图；除Sunroom(6,7)外health重置0；核桃完全跳过这段，不自动再生。 | 日期跨天可挂载，但当前无Bush列表/状态；未接入；不能把固定资源冷却代替本更新。 |
| 19 | 502 `seasonUpdate(bool onLoad)` | 核桃直接false；只有单人或服务器更新：中型夏季随机果态1/其他0，再loadSprite；始终false；onLoad未参与实现。 | 全局季节换图；部分对应，未有主机权限/夏图变体；不得凭onLoad形参假设额外行为。 |
| 20 | 517 `performToolAction(Tool t, int explosion, Vector2 tileLocation)` | 核桃不能工具处理；爆炸只强制摇、不破坏；茶配特殊近战武器66只摇；斧且isDestroyable才伤害：茶每次-.5，其他需升级>=1且减升级/5；health<=-1才返回true并碎叶/孙房NPC反应，茶额外产251；否则false。 | 移树退款/花株清除；部分对应，未有正确工具、阈值、多击、茶物品/特武器/爆炸分支。 |
| 21 | 608 `isDestroyable()` | 茶总可；其余只Farm且whichFarm指定坐标/矩形范围可砍，其他受保护。 | 用户要求高自由沙盒，现树可移除；部分对应，需明确CoupleFit自有保护/可建树规则，不复制原地图坐标作本图限制。 |
| 22 | 640 `drawInMenu(SpriteBatch spriteBatch, Vector2 positionOnScreen, Vector2 tileLocation, float scale, float layerDepth)` | 固定rect(32,96,16,32)绘制，按X/Y调深度、镜像；不按当前sourceRect/类型选菜单图。 | 建造/家具预览；引擎替代待验收，无Bush预览；不要误称菜单已分5类。 |
| 23 | 646 `performPlayerEntryAction()` | 基类进入；非冬/不雨/天黑时夏8%其余4%添加AmbientLocationSounds类型3；sourceRect非null且X<0才重算图。 | 现环境动画/音效待扩展；未接入按季节/夜/雨的灌木环境声和异常图恢复。 |
| 24 | 661 `getEffectiveSize()` | 茶3→0，核桃4→1，其余返回size；用于渲染/粒子范围，不是成熟阶段。 | 无Bush实例；未接入；不可把size当普通宽度直接乘处理茶/核桃。 |
| 25 | 671 `draw(SpriteBatch spriteBatch, float yDrawOffset)` | 保存到实例yDrawOffset，调用单参数draw；不是仅本帧参数，之后draw仍保留该偏移。 | 室内盆/室外渲染锚点可复用；未接入盆内Bush绘制偏移契约。 |
| 26 | 677 `draw(SpriteBatch spriteBatch)` | drawShadow为真才画影：有效宽>0椭圆/0普通影；按有效宽、town、中型/核桃例外定位；sourceRect，shakeRotation、镜像、4倍缩放、包围盒中心Y排序、X微调，全应用yDrawOffset。 | Phaser深度/影子框架；部分对应，无灌木/盆内植物的自有多层素材和真实摇动。 |

## 字段、常量、网络与图形依赖

- 类型常量：small0、medium1、large2、greenTea3、walnut4；20天茶成熟。源size是类型枚举，不等于像素宽、日龄或树木阶段。
- 网络普通字段8个：size/datePlanted/tileSheetOffset/flipped/townBush/inPot/drawShadow/sourceRect；再加uniqueSpawnMutex.NetFields。`health`是普通float，`shakeLeft/shakeRotation/maxShake/shakeTimer/yDrawOffset`也是本机瞬态。不能把health在源非网络的事实直接沿用成多人任意写奖励。
- `texture:73`静态Lazy加载TileSheets/bushes，包含一个初始化lambda；`shadowSourceRect`借全局鼠标图集。此处只有原坐标引用，无独立授权的CoupleFit素材。
- townBush明确是**不产浆果的装饰灌木**，不是“城镇所有灌木都无果”：构造用Town、类型0/1/2、X%5!=0共同决定。
- 源靠LargeTerrainFeature容器提供Tile/Location；本文件没有独立Tile属性、种子消费、种植位置合法性或房间家具放置事务。与IndoorPot接入必须继续读调用方，不可把盆内布尔当完整盆栽系统。

## 浆果、茶、核桃与季节关键分支

1. **开花期不等于有果**：普通春15–18、秋8–11只是inBloom；实际还需!townBush、tileSheetOffset==1。每日中型按20%..25%概率添果，已为1不再roll；普通小/大灌木没有本方法自动添果分支。夏季中型offset1可以是图形变体，inBloom仍false，不可把夏图直接变可采。
2. **浆果数量和品质**：`Random.Next(1,2)`上界不含，因此基础量实际总是1，再加整数ForagingLevel/4；不能误写随机1..2。职业16令每个浆果Quality=4，按数量得采集经验；该分支只普通浆果，不套到茶/核桃。果态先清再掉物；正式适配要同一事务防容量失败吞果、双人重复收。
3. **茶树**：成熟年龄>=20且日>=22；冬需sheltered。每个符合日的新dayUpdate/loadSprite将offset置1，因此采后可次日再1份叶；当天反复loadSprite在原方法可能再次置1，网页需由权威日更新/读写边界防读档刷物，并明确适配差异。没有浇水消耗/茶树分期灌溉；花卉growth算法不能直接复用成茶规则。
4. **室内盆栽**：inPot为真且非室外才遮蔽；SeedsIgnoreSeasonsHere地点总遮蔽。遮蔽纹理取春，但茶inBloom仍看地点实际season并以IsSheltered允许冬生；不能把植物逻辑季节一律改春。茶构造drawShadow=false；draw(yOffset)供外层盆容器定位使用，独立室内planter家具还没有这一链。
5. **核桃唯一性**：size4构造offset1，inBloom只看该位；dayUpdate不刷新，seasonUpdate不改；shake先置0再RequestLock，在callback标team收集key`Bush_<Location.Name>_<X>_<Y>`并掉73；每tick更新mutex，不像其他Bush会停tick。本文件callback未显示ReleaseLock，具体释放需读NetMutex/持锁生命周期。正式联机不能只用本机offset或localStorage lock冒充唯一奖励账本。
6. **health与砍伐**：默认0，茶基础斧两次-.5到-1才破；其他可砍灌木按升级/5减，基础斧只摇不伤。每天除Sunroom(6,7)外重置health0，跨日不能累计砍伐伤害。核桃最先拒绝工具、爆炸只摇不毁；特殊66茶只摇并不扣血。工具先shake，若成熟茶会先掉叶，之后破坏还可能掉251；不可把主收获与破坏返物混淆。
7. **砍伐保护范围**：茶不限；其他只特定Farm布局区域：farm2例外(13,35)/(37,9)及rect(43,11,34,50)，farm1 rect(32,11,11,25)，farm3 rect(24,56,10,8)，farm6 rect(20,44,36,44)。CoupleFit自有地图没有这些坐标含义，应适配成明确玩家植株/受保护自然景观策略，记录替代而非硬套原图位置。
8. **秘密事件else-if链**：收获分支没有执行时才走(20,8)、28日12:00、无junimoPlush→请求赠家具并回调确认；再else-if当前Town：(28,14)已事件520702无放大镜→事件，或(47,100)秘密笔记21/24:40/首次标记→剧情。三条原剧情/坐标不是通用玩法，应以CoupleFit自有探索事件替代并记录，不宣称已接原剧情。回调在物品确实交付后才加标记。
9. **动画/声音**：摇角按tick而非delta；音效受茶冬遮蔽影响；爆炸/斧可强制重摇；刚右键清shakeTimer但maxShake仍可能阻止非强制shake。茶/核桃有不同有效宽和阴影；粒子外圈0..effectiveSize，内12枚，部分再加2效果。砍伐粒子矩形有`Season.Equals("fall"/"winter")`枚举与字符串比较异常嫌疑，不能直接假设它按季节生效；适配应记录修正并测试。
10. **入场环境**：夜间无雨非冬有概率加环境声，夏概率较高；同一局部世界的天气/时间为来源，不能读取真实私人健康日历替代游戏日。入场只在sourceRect.X<0时修图，不必每帧重roll果态。

## 美术与碰撞接入需求

源碰撞窄底边：小/茶1×1、中/核桃2×1、大3×1；树冠有更高renderBounds，不应把整冠当障碍。源只有JunimoHarvester能穿越；正式沙盒须把玩家/伴侣/猫/NPC通行规则明确映射，采集机器人未实现就列待接。

素材按当前认可的2D唯美风格：小/中/大灌木各季节，中型装饰/有果变体，茶0–9/10–19/20+三阶段及有叶变体（温室/室内春视觉）、核桃有/无果；分离阴影/透明前景，并支持脚底锚点摇动。对齐室内花盆y偏移、室外路径遮挡与人物层级。现花箱单图和季节树图不足覆盖，本报告不宣称生成或视觉验收。可复用Phaser现有sprite/深度/粒子/Tween，不需要重写绘制框架；新增组件仍需遵循项目开源优先调查与来源许可记录。

## 下一批实际实现与依赖

优先接当前场景真实茶树或中型浆果灌木：树苗/苗种来源→合法草地或真实室内盆种下→游戏日/采期状态→目标上下文摇动→动作/灌木响应→物品与果态同事务→厨房饮品/料理或赠礼用途。把真实茶树入盆链串IndoorPot，不能又做独立演示页。各子链只按实际完成更新成员台账。

后续必须核查的依赖包括LargeTerrainFeature/TerrainFeature、IndoorPot、GameLocation.SeedsIgnoreSeasonsHere与地点season/weather、Farm布局、NetMutex、Team.MarkCollectedNut、ItemRegistry物品目录、Farmer技能/职业/对话/物品交付回调、Town事件和环境音管理。本次只完整读取Bush.cs并对照当前目标，不将提及依赖算成已解析；原剧情具体文本和原图集不随此报告获授权。

必要验证分别覆盖：春秋边界、茶第19/20日与第21/22日、冬室外盆/室内盆/温室、重复读取与同日重复摇不刷物、果态/库存失败回滚、浆果数量整数边界/品质、多人核桃唯一、工具两击/普通等级/跨日重置、碰撞宽度与角色、健康哨兵不变、实际手机动作和视觉。纯规则测试不能代替实际场景或联网证明。
