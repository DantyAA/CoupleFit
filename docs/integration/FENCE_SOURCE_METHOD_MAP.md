# Fence.cs 逐成员解析与正式接入缺口

审计日期：2026-12-03。已完整读取用户本地输入 `../StardewValleyDecompiled/Stardew Valley/StardewValley/Fence.cs`：**824 行、25,911 字节**；SHA-256 `6c592aeb08b57b43a1fd2770a49f3f622902dcda96c1f3fb8566976e3d040fe8`。只新增本文档，不修改运行代码、总台账、素材或存档，不提交。源文件的可读性不等于代码、音频、图集和数据已取得开源许可；原纹理坐标仅用于行为审计。

统计口径：**34 个显式可调用成员 = 32 个方法 + 2 个构造器；0 个本文件声明的行为属性；27 个声明字段 = 14 个常量 + 13 个非常量字段**。2 个匿名字段变更回调计入 initNetFields，不重复计数。已逐项解析 34 / 34，但**完整正式接入 0 / 1 文件**。源 health 指围栏耐久，绝非夫妻健康评分或真实身体数据。

## 当前目标证据及边界

| 当前文件位置 | 可复用的实际能力 | 不能据此标为围栏完成的原因 |
|---|---|---|
| `game/building-store.mjs:24–38,57–79` | 材料与物体同一建造快照；目录目前只有 bench / lantern / planter；可材料制作、摆放、移动、收回。 | 无 fence/gate 类型、连接、开闭、耐久、修理、工具掉落、围栏挂灯或对应库存。不能直接添加静态图而跳过持久状态与路径联动。 |
| `game/furniture-collision.mjs:18–45,60–89` | 三种家具足迹；导航快照合并障碍、人物安全间距。 | 所有现有家具是固定障碍，无随门开闭改变的通行规则。长椅旋转不等于单双门方向及相邻关系。 |
| `game/main.js:133,137,434–437` | Phaser室外物体绘制；建造变化后重建实际物理碰撞与 navigator，并取消旧路线；房屋/池塘/树木也进障碍。 | 无 Fence 实例、门控制、连接图集或破损状态；房屋自动出入是场景切换，不是栅栏门开闭。 |
| `game/pathfinding.mjs`、`game/player-paths.mjs:41–65` | 成熟的 A* 路径查询与道路位置校验；道路明确可通行，不加入人物障碍。 | 道路样式不是围栏；开门必须同时更新路径与物理，不可仅移除贴图或播放开门帧。 |
| `game/terrain-soil-edges.mjs:13–48` | 四向邻接位与角部信息，已有土壤连接渲染。 | 土壤连接按位置，不按围栏材质/有效耐久/修理队列/是否门筛选；可借鉴网格架构，不能将土壤 16 遮罩直接当围栏业务规则。 |
| `assets/SOURCES.md:142` 的 `assets/third-party/quaternius/farm/Fence.glb` | 已记录来源与 CC0 的静态栅栏段，可用于后续 Blender 2D 渲染。 | 只是资产，不含门、破损/修复状态、16 邻接帧、交互或运行时接入；当前 main 没有加载这件栅栏。 |

## 全部构造器及方法：34 / 34 已解析

表内 `未接入` 表示该围栏行为尚无正式对应；`基础设施可复用` 仅指已有不同模块的底层能力，不能算源方法实现。源行号为声明起点及方法体范围。

| 源行号与签名 | 原行为、依赖及关键顺序 | 当前目标 / 真实状态与缺口 |
|---|---|---|
| 84–98 `protected override void initNetFields()` | 基类初始化后注册 health/maxHealth/gatePosition/isGate/repairQueued；itemId 和 isGate 可见变更事件均调用 OnIdChanged。 | **未接入**。building revision 不是 Netcode 字段事件；需主机权威耐久与门、同步冲突处理和派生美术缓存失效。 |
| 100–119 `public Fence(Vector2 tileLocation,string itemId,bool isGate)` | Object(itemId,1)；懒初始化连接绘制表；Type=Crafting、可放可拿、price=1；ResetHealth 注入随机 [-1,1] 步长0.01；若门**再只把 health×2**，不同时更新 maxHealth；最后 OnIdChanged。 | **未接入**。材料建造可复用，但无围栏目录/实例。注意门构造后 health 可为 maxHealth 的2倍；不能误记为同倍设置两个字段。 |
| 121–124 `public Fence()` | 委托主构造：Vector2.Zero、木围栏 ID322、非门；仍运行构造随机耐久。 | **未接入**。需新建与恢复分别处理，不因反序列化触发随机重置或凭空材料。 |
| 126–136 `public virtual void ResetHealth(float amount_adjustment)` | 数据 Health，缺失默认100；门强制 adjustment=0；health=(base+adjustment)×2，maxHealth=health。 | **未接入**。无耐久。门额外构造倍数不在此方法，repair/排队修复只执行这里，不自动保持构造额外倍数。 |
| 139–160 `protected override void MigrateLegacyItemId()` | obsolete 类型2→323、3→324、4→325、5→298、其他/空→322；清 obsolete 字段。 | **未接入/非当前存档需求**。用户允许重置开发游戏存档，因此不必移植来源旧档迁移；必须作为明确替代决定记录，不能删除健康档。 |
| 163–170 `protected virtual void OnIdChanged()` | texture为空或其值已创建时，改为新的 Lazy(loadFenceTexture)；清_data。未创建的现有 Lazy 可保留，因为 loader 延后读取当前类型。 | **未接入**。Phaser纹理缓存可替代，但需材质/门属性改变及时失效，不能永久显示旧贴图。 |
| 172–175 `public virtual void repair()` | 随机[-1,1]步长0.01交给 ResetHealth，直接修复；与排队修复的数据随机区间不同。 | **未接入**。无修理命令、资源消耗及人物动作。不能将重建返材料作为修理。 |
| 177–196 `public static void populateFenceDrawGuide()` | 建立16种四向权重和→图集帧映射（见下表）。 | **基础设施可复用**。soilEdgeTopology有邻接框架，无围栏连接筛选或自有图集映射；需生成协调视角16连接状态。 |
| 198–205 `public virtual void PerformRepairIfNecessary()` | 仅 Game1.IsMasterGame 且 repairQueued：ResetHealth(GetRepairHealthAdjustment)，再清队列。 | **未接入**。本机提交与未来多人权威须分层；客户端不能各自独立抽修理耐久或重复扣料。 |
| 207–226 `public override void updateWhenCurrentLocation(GameTime time)` | 先执行排队修理；临时 position+=gateMotion；恰为88时若连接不在6个合法值，toggleGate(false)；随后再将临时position写回，再到边界时motion=0；最后tick挂载heldObject。没有一般位置clamp。 | **未接入**。需实际门/灯动画与碰撞时间契约。源调用关闭后又Set局部position的顺序值得明确适配，不直接声称它能正确自动关闭；gateMotion虽有字段，本文件toggleGate直接跳位置，不给motion赋值。 |
| 228–235 `public static Dictionary<string,FenceData> GetFenceLookup()` | _FenceLookup为空时加载Data/Fences，返回共享字典。 | **未接入**。需独立的围栏材质目录/配方/数据缓存，来源内容未自动获得使用权。 |
| 238–245 `public FenceData GetData()` | _data为空时TryGetData(ItemId)，返回缓存；未查到仍为空，下次可重查。 | **未接入**。不能误用BUILDINGS单个图标配置代表所有FenceData。 |
| 251–259 `public static bool TryGetData(string itemId,out FenceData data)` | null输入：false/null；否则按未qualified ID查lookup。 | **未接入**。需可验证自有ID查找及未知类型处理，不对用户内容默默当木围栏。 |
| 261–264 `protected static void _LoadFenceData()` | DataLoader.Fences(Game1.content)。 | **未接入**。网页用自有目录模块/JSON替代内容管线，仍须记录字段与合法来源。 |
| 266–297 `public int getDrawSum()` | Location空→0；查右100/左10/下500/上1000，只将邻格Fence且其countsForDrawing(本ItemId)为真者加权；源64px整数格。 | **未接入**。48px地图可适配，需按同材质/通用门ID/耐久与排队修理过滤。相邻门本身不算连线端点；不能只按有物体判定。 |
| 300–344 `public override bool checkForAction(Farmer who,bool justCheckingForActivity=false)` | 无Location false；非probe且有玩家时，检查玩家四侧物体，若被不可通物围住则performToolAction(null)。源不可通判断**北检查了两次，未检查南的passable**。随后health<=1 false；门probe true，实际按position==0切换；非门probe false，实际查相邻任意门并转发动作，否则返回health<=0。 | **未接入**。需可接近上下文操作、被围脱困、安全碰撞；不能照抄疑似重复北判定而不说明。邻门转发返回true不等于该门成功改变状态。 |
| 346–422 `public virtual void toggleGate(bool open,bool is_toggling_counterpart=false,Farmer who=null)` | health<=1或无Location不变；合法drawSum={110,1500,1000,500,100,10}时临时允许玩家通过格，position设88/0，非配对调用播放doorClose；非法连接也加临时通过格但position=0。若非配对，再按100↔10、1000↔500的反侧邻门精确配对，递归同步开闭，配对标防循环。 | **未接入**。需单/双门材料建造、方向/连接限制、原子配对开闭和角色站门格时安全策略；不能只变sprite而保留旧导航。源不负责消耗工具或推进角色动画。 |
| 424–427 `public void toggleGate(Farmer who,bool open,bool is_toggling_counterpart=false)` | 参数顺序便捷重载，委托上一方法。 | **未接入**。网页可统一命令接口；明确替代此重载而非漏计。 |
| 429–432 `public override void dropItem(GameLocation location,Vector2 origin,Vector2 destination)` | 向指定地点debris加入当前ItemId的一件掉落，起终点外部传入。 | **未接入**。当前家具拆除直接返木石，不是物品掉落/拾取实体。 |
| 434–472 `public override bool performToolAction(Tool t)` | 优先有挂载物+非空/非近战/重击工具：移除挂物、掉其getOne、声音，**本次不再拆栏**。否则门遇Axe/Pickaxe：掉门325、移除对象、粒子。非门且合法工具：选移除声/placement/hammer，移除、4块CosmeticDebris+6径向碎片+广播；仅 maxHealth-health<0.5 时掉回一件围栏（构造门耐久差可能负值）；始终return false。 | **未接入**。需工具目录、先卸灯再拆栏、物品拾取守恒与完好回收阈值；现家具返全额木石政策不能算源掉落。返回false不能解释成无变更。 |
| 476–511 `public virtual bool IsValidRemovalTool(Tool tool)` | null→非门才true；有RemovalToolIds则按BaseName任一匹配；有RemovalToolTypes则按运行时FullName任一匹配；两个名单是**或**，皆空才允许任意工具。 | **未接入**。需自有工具标签适配，不以JS类名冒充C#FullName；null拆除与门特判须独立验证。 |
| 514–530 `public override bool minutesElapsed(int minutes)` | 非主机不变/false；先处理修理；没有Gold Clock或其已关闭才 health-=minutes/1440；health<=-1且time<=610或>1800返回true供上层移除，其他false。实际移除不在本方法。 | **未接入**。day-clock已有游戏时间，但无围栏耐久/全局时钟设施及权威移除。需明确游戏时段与时间推进，不把真实离线天数或减脂评分当损耗。 |
| 533–544 `public override void actionOnPlayerEntry()` | 基类后，若挂载物存在，同步TileLocation/Location、调用其入场、isOn=true、初始化光源。 | **未接入**。现独立庭院灯不能挂在围栏上；需附属物生命周期及移动/重入后的光照正确恢复。 |
| 547–667 `public override bool performObjectDropInAction(Item dropInItem,bool probe,Farmer who,bool returnFalseIfItemConsumed=false)` | Location空false。门325物品分支probe**直接false**；非门仅6种合法连线可改门，单端配对检查反侧门的drawSum范围，再拒绝其他同Type相邻门；有挂物先拆掉落，设isGate=true并响gateData.PlacementSound；**不改ItemId、不ResetHealth**。否则Torch93+空挂槽+非门，probe true/实际新建Torch并初始化光；之后health<=1&&!repairQueued&&可修物时probe true/实际播放修理声并排队；最后基类。 | **未接入**。需转换门保留基材ID、邻接禁例、火把槽、修理队列和真实库存消耗由调用事务负责。不能假定“门转换时先清空原栅栏退款”；注意不同物品probe行为并不统一。 |
| 669–677 `public virtual float GetRepairHealthAdjustment()` | 无FenceData→0；有数据→Utility.RandomFloat(min,max)；边界与随机函数具体语义还依赖Utility。 | **未接入**。需注入确定随机源/明确数据范围，避免客户端重试抽到更优耐久。 |
| 679–682 `public virtual string GetRepairSound()` | data.PlacementSound或空字符串。 | **未接入**。用自有授权音效标识映射，不复制源声音。 |
| 684–695 `public virtual bool CanRepairWithThisItem(Item item)` | health>1或item空false；否则要求qualifiedItemId与本Fence相等，源此方法不查repairQueued。 | **未接入**。转换门仍保留原材质ID，修理材料不是一律门ID；需与drop方法的排队防重复一起接。 |
| 698–701 `public override bool performDropDownAction(Farmer who)` | 固定false，无副作用。 | **未接入/可明确替代**。网页无需原放下回调，但对应动作路径必须有明确命令语义，不能将无方法默认当已验证。 |
| 703–715 `public virtual Texture2D loadFenceTexture()` | ItemId325时设isGate=true；无data取类型错误纹理，否则加载data.Texture；可能因isGate事件触发OnIdChanged。 | **未接入**。自有材质图集/错误回退及门属性不可仅依赖异步图片加载副作用；适配要显式记录差异。 |
| 717–720 `public override void drawWhenHeld(SpriteBatch spriteBatch,Vector2 objectPosition,Farmer f)` | 取图集第5段、向上64，按站立Y排深，scale1；无额外门开闭绘制。 | **未接入**。当前工具动画不是抱持围栏物品；需角色携带小物/建造预览自有画面。 |
| 722–740 `public override void drawInMenu(SpriteBatch spriteBatch,Vector2 location,float scale,float transparency,float layerDepth,StackDrawType drawStackNumber,Color color,bool drawShadow)` | location.Y-=64scale；按drawSum取帧；门横110/竖1500走不同矩形且直接return；普通分支color×transparency；门特殊分支未乘transparency。stackNumber/drawShadow参数本体未用。 | **未接入**。需自有背包/材料建造菜单图标与透明度策略，不能复制原图集或声称现有木石图标等价。 |
| 742–753 `public bool countsForDrawing(string otherItemId)` | 仅自身health>1或repairQueued，且**不是门**，才连线；同ItemId为true，异材质只在对方ID325时true。 | **未接入**。土壤邻接不具备健康/排修/材质筛选；源通用门连接并非所有材质互连。 |
| 755–762 `public override bool isPassable()` | 门position>=88可通行；普通栏固定false，**破损不会自动可通**。未先检查health。 | **基础设施可复用**。人物碰撞/navigation已有，但无门状态联动、动物通行、防关门夹人或配对门处理。 |
| 764–823 `public override void draw(SpriteBatch b,int x,int y,float alpha=1f)` | 无data画错误纹理；health>1或排修才用正常连接，否则破损帧1。门按6连线分别取开/闭帧（精确position==88），竖向1500拆前后两层；孤门帧17。非门挂物按data偏移/端点X先绘制，再围栏，按y排深。主体用Color.White，alpha参数在本方法未应用。 | **未接入**。需16连接、自有各材质破损与门开关/双层遮挡、挂灯层、角色前后遮挡；有CC0静态Fence.glb只是候选素材，不能算该绘制已完成。 |

## 连接、门与绘制的可核对规则

方向权重不是位掩码：N=1000、E=100、S=500、W=10。16种和均唯一，但不应对数值直接按位运算。

| drawSum | 0 | 10 | 100 | 1000 | 500 | 1010 | 1100 | 1500 | 600 | 510 | 110 | 1600 | 1610 | 1510 | 1110 | 610 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 源图集索引 | 5 | 9 | 10 | 3 | 5 | 8 | 6 | 3 | 0 | 2 | 7 | 0 | 4 | 2 | 7 | 4 |

- 门允许连接：左右110、上下1500及四个单端1000/500/100/10；孤门及转角/T/十字不可正常开。横向双门为drawSum100与10相向配对，纵向为1000与500相向配对，递归只一次。
- 门转换仍保留原围栏ItemId；isGate是独立标志。新建ItemId325的通用门与在木/石栏上安装门的语义不能混淆。拆门掉325，但修理判断仍按本对象qualifiedItemId。
- 耐久阈值有差异：正常画面/连线条件为health>1或排修；交互拒绝health<=1；自动移除条件health<=-1并限时；普通栏isPassable不看耐久。不可统一成一个简单“坏了就消失”的布尔。
- update方法在非法开门分支内部toggleGate(false)后又Set先前局部变量，存在顺序陷阱；本审计记录源实际代码，不宣称已修复它。门瞬时开闭与gateMotion字段不同，不能只由字段名称推断原有完整旋转动画。

## 字段与状态：27 / 27 已解析

| 源行号 | 字段组 | 实际含义及目标缺口 |
|---|---|---|
| 16,22,24,26,28 | 5常量：debrisPieces=4；closed=0；opened=88；solo帧17；globalHealthMultiplier=2。 | 源工具/绘制/耐久常量。目标图集与动画可不同，但开闭通行状态和资源掉落需明确实现；不可把围栏health接真实健康分。 |
| 30,32,34,36 | 4常量：N/E/S/W。 | 四向加权；目标可选清晰方向位再映射，必须验证全部16组合与门配对。 |
| 39,42,45,48,51 | 5常量：wood322、stone323、iron324、hardwood298、gate325。 | 原内容ID，只作行为追踪；自有目录/配方/图标尚缺，不能借可见ID算素材授权。 |
| 18,20 | 2静态字段：fencePieceWidth=16、Height=32。 | 源纹理格尺寸；目标48px网格与高精度渲染应独立建立sprite锚点和足迹契约。 |
| 53–56 | 2字段：Lazy fenceTexture（XmlIgnore）、static fenceDrawGuide。 | 视觉资源缓存与拓扑映射，不应保存Texture到网页存档。 |
| 58–62 | 2字段：new readonly NetFloat health、maxHealth（XmlElement）。 | 耐久及最大耐久。new屏蔽基类同名字段，不能误改基类/其他实体健康。需实际序列化、界限、修复事件。 |
| 64–66 | 1字段：int? obsolete_whichType（XmlElement）。 | 来源旧档兼容字段，本项目可明确不支持来源旧档；不等于迁移已实现。 |
| 68–77 | 4字段：NetInt gatePosition（XmlElement）、int gateMotion、NetBool isGate（XmlElement）、NetBool repairQueued（XmlIgnore）。 | 门位置、瞬时运动、独立门标志、运行期权威修复队列。未接目标数据；队列原来不存XML，网页持久队列选择需防重复消耗。 |
| 79,81 | 2字段：static _FenceLookup、实例_data。 | 目录与实例缓存。当前BUILDINGS仅三件家具，不能替代FenceData全字段。 |

## 后续真实实现与验收顺序

1. 在现有建造材料账本中加入自有围栏目录、材料制作与可摆放单格实例；保留现有玩家自由建造方向。先完成木栏与通用门，不把不同材质/耐久/火把分支抹掉，后续按本表补齐。
2. 实现带材质/门/耐久条件的四邻查询、连接图形与门安装合法性；门/双门开闭必须同一事务更新，提交后重建Phaser静态碰撞和A*快照。关门时角色/宠物已在格内应有明确安全退出策略。
3. 接工具拆除和物品库存：优先卸灯、完好围栏回收条件、门回收物、真实材料来源、probe不扣物（保留门probe特殊策略的明确适配说明）；动作只消费已确认成功事件。
4. 接维修队列/耐久/游戏分钟时段与Gold Clock对应设施。无服务器权威时仅称本机模式，不能以revision宣称多人防作弊已验收；玩家长期未登录不引入健康或签到惩罚。
5. 资产优先复用已记录CC0静态段经Blender按现有风格渲染，补门开闭/连接/破损/挂灯/图标；任何新增素材来源与SHA记录到素材清单。静态现成模型不足以证明最终精细度或门动画完成。

必须验收：16连接/异材质/坏栏/排修、所有单端及双门、非法门连接、开门后能走且关门后不能穿、夹人/宠物安全、邻格改变时重算、门转换不丢挂物、拆物与返物守恒、重复修理/双端并发、防旧路线穿栏、重入/刷新恢复与错误材质回退。用户允许重置开发**游戏**存档，健康记录、比赛、账号和照片不在重置范围。

本次为完整源文件解析及目标核对，未执行原引擎，未新增运行行为或验收测试。现有家具/道路测试不能作为Fence的玩法验收；本文件不得标记“完整转换”。
