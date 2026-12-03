# Axe / Pickaxe 源工具批次 01

2026-12-04。完整读取源Axe.cs（108行，SHA-256 `9887e5163be8c3dd7c4a00cad5b680a6644fc47b5d8746234006e4fe88eea7c8`）和Pickaxe.cs（246行，SHA-256 `4561ac04080dcd5d60c090cc82d6a00ad67b76f98057c0d7a0edb00cef07efc7`）。来源沿既有逆向输入审计，不因本地可读标作开源。没有引入原版纹理/声音；没有改动物冻结文件、main/farm存储或健康数据。

新增`game/ported/tools/axe.mjs`、`pickaxe.mjs`及正式薄宿主`game/source-tool-host.mjs`。调查现tool-rules、Tree/ResourceClump真实core与账本后，复用原工具等级/树木/资源块/掉落容量/单事务提交，不创建另一工具钱包或掉落账本。动物地图当前无真实牛羊鸡图集与实体，未用贴图摆动冒充动物行为；本轮优先把已存在树/矿石真实工具流程连通。

## Axe逐成员与源关键分支

|成员|源行|实际对应|
|---|---|---|
|构造器|12|createSourceAxe；名称Axe、upgrade0、parentTile189/menu215、不可堆叠，additionalPower默认0|
|initNetFields|18|状态保存additionalPower，网页普通记录不是NetFields注册；网络注册没有伪造完成|
|MigrateLegacyItemId|25|sourceAxeLegacyItemId：0/Axe、1/CopperAxe、2/SteelAxe、3/GoldAxe、4/IridiumAxe，其余Axe|
|GetOneNew|48|copySourceAxe创建全新默认工具，不复制目标/临时等级|
|beginUsing|53|beginSourceAxe输出Update(facing,0)与EndUsingTool意图，handled=true；不另开移动锁计时器|
|DoFunction|60|useSourceAxe纯事务计划，见下|

Axe DoFunction先记录源体力消耗`2*power-foragingLevel*.1`（efficient则0），C#整数除法向零确定64源tile；地图Buildings层TreeStump属性阻断在additionalPower前返回；否则仅回调期间临时upgradeLevel+=additionalPower。顺序保持location.performToolAction→terrain feature→从末尾向前遍历相交large feature→tile对象；对象Type非null才处理，Crafting且fragility!=2生成真实对象回收计划，再RemoveAction与删除。temporary副本用完不写回等级，原工具永久等级不被附魔临时值污染。

location/terrain/large/object回调必须显式提供真实处理器；需要但缺失则AXE_ADAPTER_REQUIRED，不能把不存在的世界系统假定成功。回调返回原子计划，remove/drop操作亦只记录，不能在本函数偷偷保存。

## Pickaxe逐成员与源关键分支

|成员|源行|实际对应|
|---|---|---|
|构造器|21|createSourcePickaxe；名称Pickaxe、upgrade0、parent105/menu131、additionalPower0、boulder坐标与hits0，不可堆叠|
|initNetFields|26|additionalPower普通状态；源Net注册/事件不是已上线网络同步|
|MigrateLegacyItemId|34|sourcePickaxeLegacyItemId：Pickaxe/Copper/Steel/Gold/Iridium及默认fallback|
|GetOneNew|57|newSourcePickaxeCopy全新默认实例|
|GetOneCopyFrom|63|copySourcePickaxe复制基本等级/efficient和源Pickaxe additionalPower，重置私有Boulder命中计数；其余Tool/Item通用复制字段非本文件全量覆盖|
|beginUsing|72|beginSourcePickaxe输出Update与EndUsingTool意图|
|DoFunction|79|useSourcePickaxe纯事务计划，见下|

Pickaxe DoFunction实际用who.toolPower而非传入power，体力`2*(toolPower+1)-MiningLevel*.1`。location.performToolAction返回true立即退出（正式ResourceClump走此路径）。原源Utility.clampToTile返回值未赋值，不能擅自先改传入坐标。无对象时按面向试8像素边缘：上下先x-8再x+8，左右先y+8再y-8；terrain作用仍使用源原始tile，之后对象tile使用边缘坐标。

- BreakableStone：MinUntilReady实际作为石头生命，damage=max(1,level+1)+additionalPower，shake200；未碎只出2..4径向碎屑；碎后源sprite predicate、dust、OnStoneDestroyed计划、Book_Diamonds .0066与职业19二次50%额外钻石、移除/stoneCrack/RocksCrushed顺序保留。畸形缺stone health的输入明确拒绝，避免重复OnStoneDestroyed而不删除。
- `sourceStoneDestructionSprite`保留Maps/springobjects、index<200、下一个对象数据不存在、排除25的实际条件；输出原sprite索引或47回退意图，renderer使用自有资源，不加载原图集。
- 名称包含Boulder的对象：等级<2警告；同tile hits+=toolPower+1，否则换tile先清0（**新tile首击不累计**）；hits>=4移除并生成7次实际随机朝向/延时sprite与boulderBreak意图。这不是ResourceClump巨石，不能将两种血量系统混成一个。
- 其他对象执行其真实工具规则，Crafting且fragility!=2回收；空地woodyHit、Diggable才生成地面反馈。所有drop/remove/stat均是需宿主同事务执行的计划，未伪造已注册物品。

两文件共13个显式可调用成员（Axe6、Pickaxe7）逐项核对；构造/数据/机械分支与引擎缺口分别记录，不宣称Tool.cs整个基类完成。源base.DoFunction、Tool.Update、EndUsingTool/动画/Netcode仍宿主适配；返回staminaCost未扣真实健康数据，角色独立体力系统尚未接时不假称已实际扣值。

## 已存在场景的正式接线

`applySourceAxeToTree(tree,calendar,{upgradeLevel,additionalPower,isEfficient,power,shaving,...原TreeOptions})`：真实调用useSourceAxe，再以临时等级进入原applyPlayerTreeCommand；返回原Tree结果+sourceToolPlan。当前显式目标是已初始化的Tree，未授权它顺便删除未知世界对象；地图TreeStump、large/object查询为空是该目标宿主范围，不是整世界引擎全实现。Root已在building-store axe分支接此函数，真实farm.tools.axe读取沿现grassFarmRaw CAS；缺旧farm存档基础0。掉落仍只由原applyTreeHostDrops结算，永久工具等级不被临时Power改写。

`applySourcePickaxeToResourceClump(ledger,materials,command,context)`：严格pickaxe命令，使用真实ledger.toolLevels，source location工具回调调用原strikeResourceClump（近距/去重/血量/材料/经验/容量全部继续原规则），再按源早返回；返回原ledger/materials/outcome+sourceToolPlan。Root已正式building-store接入。没有盲目把别处farm.tool等级覆盖独立资源块工具账本。

尚未formal：普通Object石头/Boulder、任意Crafting回收世界对象、additionalPower附魔获取、efficient获取、Book_Diamonds来源/钻石真实落地账本、large feature世界遍历、源体力和动画Net事件。对应core已可执行，但现地图没有这些真实对象/宿主时保持adapter-not-integrated；不把已有752矿石称为实现了普通Object石头全部类型。

## 唯一必要合成核查

实际Tree：owned Axe level1+临时additional1进源level2，Tree health10→8.33，而源输入Tree/owned level1不变。实际ResourceClump现752矿石：source Pickaxe dispatch连续8次真实strike，原唯一materials.stone增加10，destroy后再击拒绝，不新发一份掉落。另同次合成核对源Boulder新tile首击hits0、后续达到4才生成移除计划。

结果：`Source Axe temporary level2 -> actual tree health8.33, owned level1 unchanged; Source Pickaxe8 strikes -> existing stone+10 once; source boulder first-hit reset preserved`。只使用合成游戏状态，没有真实健康数据、没有浏览器矩阵。Root另做一次正式bundle/接线证明即可，不要求全矩阵重复。
