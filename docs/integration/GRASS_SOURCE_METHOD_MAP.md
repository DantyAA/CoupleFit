# Grass.cs 逐方法核查与正式接入差距

核查日期：2026-12-03。完整读取用户提供的 `StardewValleyDecompiled/Stardew Valley/StardewValley.TerrainFeatures/Grass.cs`，**539 行、16,322 字节**；SHA-256：`ab2f295e25f82429271662722218f24f5fa4185849b18a15c634938366461d43`。

统计：**23 个显式构造器/方法（2 个构造器、21 个其他方法），无显式属性，共23个方法核查项**。`Lazy<Texture2D>` 内加载表达式记入无参构造器，不重复计数。字段、常量、网络注册另列，不把字段初始化算方法。

本文件是用户提供的分析输入，本次未确认其代码或原版素材具有开源复用授权；不能以公开可见、本地安装或同名文件视为开源许可证。本次只创建解析文档，未修改运行代码、台账、存档或健康数据，没有产生新的已接入功能或测试通过声明。**解析完成，不等于源玩法接入完成。**用户已允许重置旧游戏存档；后续新草地模型可据此简化旧游戏迁移，但不得清除健康记录。

## 当前实际实现与源边界

- `game/main.js:101–104,366–367,412`：正式农场草地是 `grass.webp` 及三张季节底图，使用 Phaser tileSprite、`outdoor-materials.mjs` 低对比斑块处理；这只是可行走的背景/材质，**不是**可镰割、有密度、会生长的 `Grass` terrain feature。
- `game/exploration-rules.mjs:22,35–38,52,123–132`：`wildFiber` 来自 meadow/grove/wetland 固定采集节点，每节点有数量与 `respawnDays`；不含草格、株数、镰刀、蓝草、冬季衰减或邻格传播。
- `game/farm-calendar-store.mjs:202–208` 的 `animalMakeFeed`：1份野草纤维制作1份 `animalCare.inventory.hay`，并在同一存档快照扣料加料。**这是本产品现有配方，不是源镰刀割草/入筒仓流程**。
- `game/animal-care.mjs:12–14,125–150,180–191`：鸡、牛、羊都消费干草；`feed/feedAll` 每只每日1份，跨日要当日喂食并陪伴才推进产出。`game/main.js:1121–1123` 明示动物住所/动物暂未显示在地图。没有实体动物自动寻找草、蓝草加亲密、草叶消耗、饲槽和容量筒仓。
- `game/animal-view.mjs:74,118–125,174` 提供动物手记喂食和制作干草按钮；不是源草地交互。现有资源守恒和动物照护规则可作为正式接入口，但不能当源文件已经转换。

必须区别三处源所有权：**Grass.cs** 处理单格草的密度、叶片生命、表现、切割/掉落；**GameLocation** 负责跨格草传播与筒仓容量/存入；**FarmAnimal** 负责寻草、吃草、饱食和亲密。本文为确认边界查看后两者有限相关方法，不宣称它们已完整解析或完成转换。

## 全部方法对应表

源行号以本次 SHA 为准。“建议”函数或模块均未创建；不能据此标记运行功能完成。

| # | 源行与签名 | 源行为与主要依赖 | 当前目标、真实状态与缺口 |
|---|---|---|---|
| 1 | 75–79 `Grass()` | 基类 `needsTick:true`；创建惰性纹理加载器，首次访问按虚方法 `textureName()` 载入。 | **未实现**。现有背景预加载并不创建草格实例。建议 `game/ported/farming/grass-state.mjs` 与Phaser渲染器分离，实例不可携带浏览器纹理对象入存档。 |
| 2 | 81–87 `Grass(int which,int numberOfWeeds)` | 委托无参构造；which转byte赋类型，先loadSprite，再赋密度。构造本身未调用 `setUpRandom`，蓝草叶片生命也要等日更设2，不能脑补构造时已设。 | **未实现**。背景无类型/密度；新工厂需明确接受的类型/密度、安全边界及相对源修正，不静默接收导致绘制越界的密度。 |
| 3 | 89–93 `initNetFields()` | 基类注册后加grassType、numberOfWeeds、grassSourceOffset三个网络字段。 | **未实现**。现有farm revision不代表网络草格同步；需共享世界快照、权威修改与渲染脏标记。 |
| 4 | 96–103 `PlayGrassSound()` | 静态ICue为空/不在播放才播 `grassyStep`；避免密集草格同时叠加脚步草声。 | **未实现**。需要跨草格共享音效节流/播放状态、静音偏好；不能每帧无限创建音频。 |
| 5 | 105–108 `textureName()` | 默认原版 `TerrainFeatures\\grass`，可由子类覆盖。 | **未实现源目录语义**。`CosmeticPlant`是XmlInclude子类依赖；建议映射自有草簇图集，不直接使用原贴图路径。 |
| 6 | 110–113 `isPassable(Character c=null)` | 恒true；有包围盒仍不阻挡行走。 | **相似基础，未转换**。当前背景可走，但没有草簇实体/穿草回调；增加草后仍需通行，不把包围盒加入硬障碍。 |
| 7 | 115–172 `loadSprite()` | 类型1/7按地点季节、室内外选行；2/3/4固定行；其他(type5/6等) `(type+1)*20`；catch吞异常。 | **未实现**。背景整季换图只对应外观大类，缺逐类型草簇及室内冬季例外。建议自有帧key与回退记录，明确不照抄原像素坐标。详见季节表。 |
| 8 | 174–178 `OnAddedToLocation(GameLocation location,Vector2 tile)` | 先基类绑定位置/格，再loadSprite；避免构造期Location未设的旧外观。 | **未实现**。需要草格进入实际地图时绑定位置上下文并刷新自有季节帧。 |
| 9 | 180–184 `getBoundingBox()` | 64×64格包围盒，用于穿草/工具相交，并非阻挡。 | **未实现**。现有地面没有每格草实例；新模型应使用本项目坐标格映射，不能硬加64像素碰撞墙。 |
| 10 | 186–190 `getRenderBounds()` | 草格左上向上左扩32，128×112绘制范围。 | **未实现**。需要自有草簇分层范围/剔除、避免屏边草截断。背景tile不具备此范围。 |
| 11 | 192–226 `doCollisionAction(Rectangle positionOfCollider,int speedOfCollision,Vector2 tileLocation,Character who)` | 非当前地点return；移动且静止草与碰撞盒交叠时按速度摇，非动物并在屏幕附近才响声；玩家特殊武器(type0)可走切；玩家草地减速，读书减罚，蛛网更慢。 | **未实现**。当前普通地面无草格穿行减速/动作；不得把动物碰草也播人声或把所有绿色地面减速。详见碰撞分支。 |
| 12 | 228–256 `reduceBy(int number,bool showDebris)` | 扣叶片生命，生命仍>0提前return true；蓝草用生命余量计算消耗株数并恢复叶片生命，普通草直接扣number；可生成三组碎叶及销毁效果；返回密度≤0。 | **未实现**。主要供外部动物消耗使用，**不入筒仓、不调用TryDropItemsOnCut**；返回值存在非直观提前true，见下文。不能用 `inventory.hay--` 替代。 |
| 13 | 258–265 `shake(float shake,float rate,bool left)` | 设最大摇幅/速度/方向，rotation=0，NeedsUpdate=true。 | **未实现**。装饰背景没有独立草簇动画，需穿行/镰割共享摇动入口与减弱动态。 |
| 14 | 267–274 `performPlayerEntryAction()` | 基类入口后，若shakeRandom[0]==0才setUpRandom。 | **未实现**。需要进图实例恢复后初始化草叶随机外观；不应进图增加材料或重置草密度。 |
| 15 | 276–313 `tickUpdate(GameTime time)` | 未初始化则随机化；有振幅时左右摇并每tick减π/350；无振幅时角度减半，≤0.01后停更并归零；始终false（不请求删除）。 | **未实现**。源tick没有使用time缩放，适配Phaser应明确固定步长/按delta归一化，避免高刷快衰减；不应每帧改存档。 |
| 16 | 315–331 `dayUpdate()` | 仅type1、非冬或地点含AllowGrassGrowInWinter、且密度<4时随机+1..3并Clamp0..4；刷新外观随机；蓝草叶片生命=2，其他=1。 | **未实现**。固定资源冷却不是密度生长；本方法没有跨格传播、没有type7增密、没有每天发干草，不能扩写成源既定行为。 |
| 17 | 333–359 `setUpRandom()` | 以世界ID、DaysPlayed/28、格X*7/Y*11建确定性随机；每组4叶随机变体、偏移、翻转、摇幅因子；Location非空则front偏移-7。 | **未实现**。需可复现视觉随机及自有帧；源读Front图层索引但实际不使用返回值，不能宣称按该图层真实有无决定前移。 |
| 18 | 362–373 `seasonUpdate(bool onLoad)` | type1/7，室外冬季且AllowGrassSurviveInWinter存在且值小写以f开头、非load时return true请求删草；否则loadSprite；其他草不改；通常false。 | **未实现**。冬季换背景不等于死亡；默认没此属性不会由本方法删草。必须区分属性存在/值、地点冬季与读档。 |
| 19 | 375–408 `performToolAction(Tool t,int explosion,Vector2 tileLocation)` | 仅非type2近战武器或正爆炸；按武器播划声、摇动；基础扣1株，爆炸扣max(1,explosion+2-rand0/1)；武器ID53强制2、66强制4；蛛网一半不扣；销毁效果后调用TryDropItemsOnCut返回。 | **未实现**。没有镰草命令、升级或特殊武器；此处直接扣密度，**不走蓝草reduceBy叶片生命**。需工具与爆炸、掉落原子结算。 |
| 20 | 410–460 `createDestroySprites(GameLocation location,Vector2 tileLocation)` | 类型/地点季节决定碎草色，随机位置翻转/时长，广播TemporaryAnimatedSprite28。 | **未实现**。需自有草屑粒子与适配音效；视觉效果不能发物也不能当多人状态同步。 |
| 21 | 465–518 `TryDropItemsOnCut(Tool tool,bool addAnimation=true)` | 密度≤0才处理；非普通/蓝草执行顺序概率稀有物/矿物碎屑/树液；普通/蓝草仅镰刀有产草概率，冬减、蓝草双份，调用StoreHayInAnySilo；存完才播完整获得提示；最后true请求移除，否则false。 | **未实现**。当前1纤维→1hay为不同配方。需有容量筒仓、工具/概率、入仓守恒；没有筒仓不得冒称总能收hay到背包。详见掉落表。 |
| 22 | 520–528 `drawInMenu(SpriteBatch,Vector2 positionOnScreen,Vector2 tileLocation,float scale,float layerDepth)` | 由世界ID、DaysPlayed/28、屏幕坐标种子产生草簇变体/偏移/角度，按numberOfWeeds绘制；i==4特殊中心位置。 | **未实现**。当前菜单无草种/蓝草种预览；建议复用实际草簇图层描述，不新增粗糙文字占位算美术完成。 |
| 23 | 530–538 `draw(SpriteBatch spriteBatch)` | 按密度逐叶用4组随机数组，季节帧、翻转、单叶摇角、Y深度与微X偏移；i==4有中心位置分支但数组长度4，源允许过量状态会越界。 | **未实现**。地面材质无法表现可割草密度/穿草分层；新模型须明确密度上限并避免照搬越界。 |

## 字段与类型边界

源常量类型：普通草1、洞草2、霜草3、熔岩草4、洞草二型5、蛛网6、蓝草7。`grassType`、`numberOfWeeds`、`grassSourceOffset` 三个Net字段；`grassBladeHealth=1` 是未标网络字段的单叶生命，蓝草在dayUpdate重置为2。`shakeLeft/rotation/maxShake/rate`、四组偏移数组、`whichWeed[4]`、`flip[4]`、`shakeRandom[4]` 是帧/视觉状态。`texture`为Lazy纹理，`grassSound`为静态音频句柄。没有显式行为属性。

**源代码存在需要明确处理而不能自行脑补的边界**：

- `reduceBy` 在 `grassBladeHealth>0` 时直接返回true，而外部 `FarmAnimal.Eat` 把true当作删格请求；这与“蓝草每叶两生命”的直觉可能不一致，必须原样记录并通过针对性样例决定适配修正，而不能无声改成false后宣称完全等价。
- 蓝草消耗算式含C#有符号整数除法/余数；负数取余不是统一取正。若迁JS，需要覆盖number=1/2/3、多次连续消耗和初始生命1/日更2，而不是仅测正常草。
- `tickUpdate` 收尾比较是 `shakeRotation<=0.01` 而不是绝对值；负角会提前归零。正常左右摆的视觉可适配修正，但记录差异。
- `draw` 的数组长4，循环上限取密度；虽然有i==4特殊分支，仍访问数组第4项。不能因有第五叶绘制分支就宣称模型正常支持5株。
- `setUpRandom` 的 `DaysPlayed/28.0` 是浮点除法，不能不说明就替换为floor(DaysPlayed/28)使28天共用同一随机外观；随机种子实现也依赖Utility.CreateRandom，尚未完成该依赖逐文件解析。

## 生长、传播与季节

| 事项 | Grass.cs 实际范围 | 外部依赖与当前差距 |
|---|---|---|
| 原格增密 | type1日更随机+1..3，最高4；冬季须地图存在AllowGrassGrowInWinter。代码调用HasMapPropertyWithValue，不能在此臆造完整布尔解析。 | 当前地面没有密度。建议正式跨日同一草实例状态上运行。 |
| 蓝草 | 日更只把叶片生命重置2，不在该方法增密；切割产hay双份。 | 自动增长、传播或动物收益须分别按其他文件证明，不能把普通草规则无条件套type7。 |
| 跨格传播 | **本文件没有**邻格扫描/新增Grass。 | 已定位 `GameLocation.cs:1947–1949`：Farm或EnableGrassSpread，且非冬或AllowGrassGrowInWinter时growWeedGrass(1)。本文未完整解析growWeedGrass，不推测传播率/邻格合法性。 |
| 冬季生死 | 普通/蓝草仅在室外冬季、明确AllowGrassSurviveInWinter值以f开头且非读档时返回true；默认不由此方法删。 | 不能复述旧版本“冬季一律全死”当本源事实。当前只有冬季底图，无真实草实体。 |
| 季节外观 | type1春0夏20秋40，冬室外80室内0；type7春160夏180秋200，冬室外220室内160。type2/3/4为60/80/100；其他=(type+1)*20。 | 这些是原图集行偏移，正式改成自有季节/类型帧key，源数字不是待复制素材。 |

## 工具、掉落和筒仓

1. `performToolAction` 并非所有工具都割草：武器type2被排除，type0/1及其他非2可进，爆炸也可进；是否是镰刀只影响普通/蓝草产hay，不能所有剑击都发hay。特殊武器ItemId53/66覆盖数量为2/4，即使同次有爆炸也覆盖。
2. 蛛网type6在扣株前独立50%置销毁数0；即使未扣也播放摇草/销毁效果并调用掉落检查。`TryDropItemsOnCut` 只在最终密度≤0才发物；“每打一次就产草”不符合源。
3. 普通/蓝草最终割尽且tool.isScythe()：普通镰50%、ID53为75%、ID66为100%；最后使用玩家当前地点 `IsWinterHere()`，冬季概率再乘0.33。蓝草候选2hay，普通1hay；冬季蓝草并非数量折半，而是概率降低。
4. hay调用 `GameLocation.StoreHayInAnySilo(num,Location)`，返回值是**未能存入数量**，0表示全部存好；存储可先当前地点，再农场，再其他有建筑地点。容量部分已存而仍返回余量时，源不走“全部存好”的动画/完整提示。新事务必须保留实际入仓数量与余量，不能把非0当“完全没存”回滚/重发，造成复制或丢失。
5. `addAnimation=false`只省动画，不省真实存入，也不省全部入仓后的HUD获得提示。没筒仓/仓满时草仍被割除；本方法没有“自动给背包hay”回退。
6. 非type1/7草：只在割尽时创建确定性随机（多人用共享recentMultiplayerRandom）；顺序独立抽取 `<0.005`落物品114，否则再抽`<0.01`创建debris类型4且数量Next(1,2)=1，否则再抽`<0.02`落2或3份物品92。后两者不是互斥概率区间中固定总概率，不能用同一个roll切0.5%/1%/2%段替代。
7. 本文件只有HUD ItemRegistry物品178与原版纹理名；如转为自有物品ID，应建立显式映射，不能将wildFiber和hay混为一物再声称保留镰刀/筒仓链。

## 穿草与动物觅食

穿草仅在当前地点生效；碰撞速度>0、草当前maxShake==0且矩形重叠时摇动。速度项按 `min(1,5/speed)` 调整振幅与频率；快于5时更大/更快。草声排除FarmAnimal，且需在屏幕附近。玩家temporarySpeedBuff普通-1，读过Book_Grass改-0.33；蛛网覆盖为-3。玩家当前武器type0处于特殊动作且摇角接近0时可触发走切（传explosion=-1），切尽才从terrainFeatures删格。静止、异地图、已有摇幅与非玩家行为都要分别验收。

`Grass.cs` **不直接给动物加饱食或亲密，也不寻路找草**。已检查边界 `FarmAnimal.cs:1424–1465` 的 `eatGrass/Eat`：找到当前格Grass，释放预约，调用Grass.reduceBy(动物配置GrassEatAmount，默认2)，true则删草；之后动物fullness=255，非特殊mood且非下雨时happiness=255、亲密普通草+8/蓝草+16并限1000。寻找与预约目标、门/围栏/放牧路线属于FarmAnimal其他方法，本文未完成解析。现有本产品 `fedDay/caredDay` 与生产循环不是上述fullness/happiness系统，不能直接置fedDay就称整个动物觅食已迁入。

## 正式接入建议与验收

1. 先实现按格 `Grass` 状态与纯规则（类型/密度/叶片生命、日更、季节、工具切割、掉落事件），显式注入随机、地点季节、地图属性、工具和筒仓容量。建立当前草底图之上的独立草簇层，底图始终保持可走，真实草簇可种植/清理而不误删土地或花木。
2. 在世界/农场同一事务扣草密度、追加真实hay到容量筒仓；房屋/道路/花园/耕地与草传播共享占用查询。当前fiber→hay配方是否保留为补充途径应明确记录为本产品规则，不冒充本源转换。
3. 把镰割接人物对应动作、草簇摇动/飞屑、自有草屑/草种/干草/筒仓图标、上下文工具/库存；不要增加常驻割草按钮，也不要把装饰环境轻摆算割草动画已完成。
4. 后续实体鸡牛羊、真实动物住所与室外走动接入后，才实现寻草→吃草消耗→饱食/亲密→产出，支持单人和双方同时操作。用户允许重置游戏存档，可采用清楚的新schema；健康记录/减脂评分不参与草地重置和资源随机。

验收覆盖：普通原格增密与蓝草不自动增密、密度上限、冬季属性存在与值、onLoad不删、草传播正式调用而非纯函数、4叶视觉无越界、普通与蓝草reduceBy各边界、工具/爆炸覆盖、蛛网0扣量、割尽才掉物、每种镰刀概率及冬0.33、筒仓无/满/部分/跨地点容量与真实余量守恒、合成健康数据不变、陈旧提交防重复入仓、动物吃草不掉hay、减弱动态/音效去重、场景实际草簇可见且可交互。本文无运行代码变更，不提供未经执行的通过数量。
