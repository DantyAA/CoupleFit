# WoodChipper.cs：复用实际机器加工与投料/收取生命周期

完整读取本地 `StardewValley.Objects/WoodChipper.cs` **227行、10个构造器/方法、1个行为属性**；CHIP_TIME常量、depositedItem NetRef及3个动画字段均核查。SHA-256 `5b7fdf81f26c353e893d1324acffcad9276092273ffa03b697c894b7cacdba55`。用户本地反编译参考，不宣称开源授权，未复制原WoodChipper配方目录、掉率、产物或图集。

新增 `game/ported/objects/wood-chipper.mjs`，不改main/farm/Machine/台账。先查仓库，已有 `machine-runtime.mjs`、MachineData/ItemOutput、Item、ParsedItemData provider，无木材切碎机专用实现。复用现Machine加工契约及Item.clone/getOne/qualifiedID；不另造产物、计时器、库存或钱包。**CHIP_TIME=1000是投料动画常量，不是加工时长**，不得用它绕过实际Machine流程。

## 可立即接入的纯计划 API

- `createWoodChipperState({baseState?,tileLocation?},p) → {state,intents}`：默认ctor不乱建已拥有211物品；有tile构造须实际baseState或createBaseObject(tile,'211')。源name/type='Crafting'/bigCraftable/canBeSetDown保留，shared Item的objectType boolean与源Object.type字符串分别记录。
- `performWoodChipperDropIn(state,input,{probe,who,returnFalseIfItemConsumed},p)`：Location为空false；held/deposited忙则base provider；非Object false；其余实际调用 `placeInMachine(state,input,{probe,who}) → {state,value,intents,...transactionPlan}`。false时仍调用base并保留前一个阶段副作用意图；probe不投动画；成功非probe存getOne视觉模板/1800ms摇动/12粒子。returnFalseIfItemConsumed时**可能value=false但真实consumed非空**，不能以返回bool决定是否保存材料计划。
- `placeInMachine`必须复用宿主现 `applyMachineCommand` 或真正Object.PlaceInMachine，返回实际分钟、job/heldObject与材料消费。模块不拿源码里不存在的木材配方或生产时间补默认。原MachineData/加工条件/探测副作用均留真实provider，不伪造。
- `depositedItem`只是已投材料的getOne视觉引用，**不是第二份库存份额**；heldObject才是源Machine暂存产物。若宿主同时保留Machine.job.item，两者必须作为同一个权威产物的投影，collect后同事务清job，不能各收一遍。
- `onWoodChipperDepositedItemChange(state,{newValue,gameMode})`：gameMode非6且非空→shake1000/isAnimating=true；Net事件本身不重复设置字段。投料流程明确传gameMode时消费此事件，再按源设1800；未传则输出fieldChangeVisible依赖意图，不猜运行模式。
- `checkWoodChipperAction(state,{who,justCheckingForActivity},p)`：local+held+ready才可收，探测不写；真实 `addItemToInventoryBool(item,who)→{accepted,intents,...actualPlayerPlan}`，失败恢复完整held并发满包提示；成功清ready/deposited/held→ `attemptAutoLoad(state,who)→{state,value,intents,...actualLoadPlan}`。两个provider返回的额外计划字段均透传，宿主负责和Machine/背包同锁保存。移动玩家的haltAfterCheck=false意图顺序保留。
- `updateWoodChipper(state,{elapsedMilliseconds},p)`：只处理source展示timer的Milliseconds分量；先烟3000..5999、再摇1000..1999，shake<=0时关闭投料动画；随后调用真实 `baseUpdateWhenCurrentLocation(state,time)→{state,intents,...actualProcessingPlan}`。**不自行扣加工分钟、不自行ready**。源nextSmoke到期只重设，没有在此凭空添烟。
- `addWoodChipperWorkingAnimation`：真实location+farmersPresent后35% RNG才8粒子/声音/1500摇动；无玩家不消费概率随机。`placeWoodChipper`按源整数pixel/64截断，仅设tile、返回true，不假装已注册地图占地。
- `woodChipperView(state,{x,y,alpha,totalMilliseconds},p)`：完整源绘制分支VM。实际 `getDrawData(qualifiedId,{offset,spriteIndex})` 可直接委托现ParsedItemData.getRenderInfo；globalToLocal/randomInt必须真实。无图provider不能默认为原atlas已授权/存在。

## 全成员图

|源行|成员|可执行行为/依赖|
|---|---|---|
|11|CHIP_TIME=1000|`WOOD_CHIPPER_CHIP_TIME`，无生产计时含义|
|13–19|depositedItem、_isAnimatingChip、nextSmokeTime、nextShakeTime|state视觉字段；原NetRef对象仅注册意图，不假造联网|
|22|TypeDefinitionId=>'(BC)'|构造state及`WOOD_CHIPPER_TYPE_DEFINITION_ID`|
|25–30|initNetFields()|`initWoodChipperNetFields`，base注册→depositedItem→visible-change订阅|
|32–39|OnDepositedItemChange(field,old,new)|`onWoodChipperDepositedItemChange`，gameMode!=6且new!=null分支、1000/isAnimating|
|41–43|WoodChipper()|`createWoodChipperState`默认构造；基础字段由现宿主提供|
|45–52|WoodChipper(position):base(position,'211')|同函数tile路径，父provider或真实baseState；name/type/bigCraftable/setDown|
|54–69|addWorkingAnimation()|`addWoodChipperWorkingAnimation`，Location/farmers短路，随机<.35，8粒子随机y/100ms延迟，声音/1500。粒子构造参数经TemporaryAnimatedSprite.cs626行核对：numberOfLoops=0/sourceRectWidth=-1，未误记为无限循环|
|72–108|performObjectDropInAction(input,probe,who,returnFalse...)|`performWoodChipperDropIn`，null Location/忙/类型/实际PlaceInMachine/失败base/probe/视觉getOne/1800/12粒子/成功但返回false全部分支；无额外扣料|
|111–116|placementAction(location,x,y,who)|`placeWoodChipper`，C#整数除64→tile，返回true；Location/owner未凭空写入|
|118–144|checkForAction(who,checking)|`checkWoodChipperAction`，local/held/ready、probe、移动halt、暂清held、Farmer成功或恢复、满包提示、coin、清状态、AttemptAutoLoad，余交baseCheckForAction|
|147–168|updateWhenCurrentLocation(GameTime)|`updateWoodChipper`，真实Location/deposited/minutes>0、Millis分量、烟与摇随机顺序、isAnimating关闭、最后真实base；不处理产物时间|
|170–226|draw(batch,x,y,alpha)|`woodChipperView`，invisible直接空、68×130摇动主体/ready offset、shake覆盖层、deposited完成度Lerp（不钳0..1）、4帧加工/抖动、ready正弦Round(2)浮动、输出与ColoredObject tint层。source彩色层spriteIndex沿**机器**parentSheetIndex保留；alpha主体/输入跟随、ready固定.75；不复制原图|

## 缺宿主范围与守恒边界

PlaceInMachine、父Object.update、真实MachineData、Farmer整件接收、AutoLoad箱子/锁、Location对象、Net事件与render数据都是显式provider。失败provider必须给纯计划，不先部分写库存；完整机器job与held投影同时清除才可发物。farmerAdd false时不得先部分入包后又恢复全held，否则宿主会复制；模型不伪造真实玩家收取实现。

当前项目目录没有正式WoodChipper配方，本批未把wooden_charm擅自改成切碎机产品。建筑/加工入口、权限、真实配方/owner存档尚未formal接入；本纯模型与既有Machine可组合执行不等于已上地图。健康评分和银渐层分支均未碰。

## 唯一必要生命周期证明

一次纯Node链复用**现MachineRuntime**，以现wooden_charm材料/产物并明确测试用10分钟配置（不是正式切碎机目录）证明：probe零消耗且无deposited→真实加载消耗4份材料、成功returnFalseIfItemConsumed仍false但计划保留→12投料视觉粒子/getOne不另入账→1250ms source分量timer与真实baseMachine advance10分钟后ready→满背包拒绝恢复held→成功收1输出并真实AutoLoad空计划、清job/held/deposited→重复收取无第二份。原input不变，视觉模板不作为第二份材料。启动语法通过；未增加测试矩阵/浏览器检查。
