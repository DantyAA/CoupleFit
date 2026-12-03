# Machine runtime 实际来源与方法覆盖证据

2026-12-04。本报告补记 `game/machine-runtime.mjs` 的**实际读取证据**，不把10个GameData类的schema当成完整引擎转换。用户提供的是本地反编译参考，不称其为开源授权。只补文档，不重测、不重新实现。

## 来源文件与实际读取范围

|本机来源（相对StardewValleyDecompiled）|行 / 字节 / SHA-256|本批读取情况|
|---|---|---|
|`Stardew Valley/StardewValley/MachineDataUtility.cs`|397 / 17892 / `81351dae7c76c5fd5286df3fd6a79323ccb7eb4c728fac6729a2e6ab87209794`|**完整读取**：先1–260，再255–397，重叠255–260，无省略后半|
|`Stardew Valley/StardewValley/Object.cs`|7072 / 233266 / `bf0b6f546207ac857f6d655f87debda6568e73bedaea0798ad3d4342b699b233`|**部分读取**：2380–2477、2477–2538、4865–4940。另通过rg看过相关声明/调用行，不等于完整读取Object或其他方法体|
|`StardewValley.GameData/StardewValley.GameData.Machines/*.cs`|实际10文件，逐文件SHA见MACHINE_DATA_BATCH_01|全部完整读取；默认/nullable/enum及字段语义实际依据|
|`StardewValley.GameData/StardewValley.GameData/StatIncrement.cs`|目录外依赖|完整读取；现已由root将Machines helper改为re-export FarmAnimals共用schema，不保留第二份实现|
|`StardewValley.GameData/StardewValley.GameData/TemporaryAnimatedSpriteDefinition.cs`|69行，目录外依赖|完整读取；全字段schema由Machines helper消费，实际纹理/粒子创建未接|

Object.cs的DayUpdate、minutesElapsed、checkForAction及原实例完整生命周期**没有完整读取或转译**。本批不能登记为Object.cs转换完成，不能将runtime命令名称与同名引擎方法等同。

## MachineDataUtility.cs 全成员 → runtime

|源声明行 / 成员|实际语义 → 当前执行位置|覆盖与缺口|
|---|---|---|
|24 GetOutputTokenValueDelegate|OutputTokens的宿主回调类型 → `formatId` / context providers|用JS显式依赖，不动态调用C#|
|27–32 OutputTokens字段|DROP_IN_ID、DROP_IN_PRESERVE、NEARBY_FLOWER_ID、DROP_IN_QUALITY|4个token对应分支；附近花必须真实provider|
|39 HasAdditionalRequirements|逐材料CountId检查 → `begin`、输入need计划|现有计数库存；同物品重复需求合计后再扣，避免超支，属守恒适配，不假称完整IInventory|
|65 CanApplyOutput|Triggers遍历、HasFlag、Condition、RequiredItemId/tags/count → `chooseRule` / `matching`|条件/标签缺provider拒绝；只消费已支持真实物品；Count不足保留明确错误，尚未复刻完整toast信息|
|115 TryGetMachineOutputRule|首个可用rule；count不足提示优先有override消息的rule|首可用及shortage选择已执行；提示token化/忽略本帧消耗标志未接|
|148 GetOutputData(machine,...rule...)|缺rule先选择输入rule → `begin`|当前命令显式选择，非原Object实例|
|163 GetOutputData(list,useFirst...)|Condition过滤、首选或随机 → `selectOutput`|实际执行；rng必须显式，不自行设随机常数|
|195 GetOutputItem|OutputMethod / DROP_IN / GenericSpawn分支、ApplyFields、CopyColor/Quality/Price、Preserve、时间override → `outputItem`|已编排；共享求值器复用。OutputMethod/ColoredObject factory明确依赖；实例元数据可保留job但现产品计数仓储不能收取，拒绝而非抹字段|
|278 UpdateStats|按RequiredItemId/tags给StatName增量 → `stats`|返回真实统计意图，实际skills/stats存储由正式宿主处理；不虚构计数已经落账|
|301 PlayEffects|Condition、Sounds/Delay、Shake、TemporarySprites → `effects`与presentation intent|选首匹配并返回schema定义；音频/粒子/广播由场景消费，没宣称引擎效果已经播放|
|353 FormatOutputId|按空格token替换，无变化保留语义 → `formatId`|常用token执行；未移植原ArgUtility完整引号词法（source MachineOutput用法涉及复杂引号时须进一步适配）|
|379 GetTokenValue|输入ID/保藏/品质/近花ID → `formatId`分支|缺近花provider不返回假ID；真实provider无花时-1|
|393 GetNearbyFlowerItemId|5格范围调用Utility.findCloseFlower → `findNearbyFlowerItemId(5)`|只有调用契约；Utility花搜索引擎未转译，必须由真实地图提供|

## Object.cs 部分方法 → runtime边界

|源声明行 / 实际读段|所依据行为|当前计划/准确状态|
|---|---|---|
|2356 PlaceInMachine；只读2380–2477段|选择输入规则、probe、OutputMachine成功后额外与主输入消耗、LoadEffects首选、loaded stats增1|`load/probe/begin`借用该实际后半流程；方法2356–2379未读，本批不能声称整个PlaceInMachine完整转译。实际农场输入钱包由root接线单事务处理|
|2477 OutputMachine；只读2477–2538段|已有输出且不允许满载则拒绝；选输出；probe不改；天数优先分钟/override；ReadyTimeModifiers；保存held item/时间/rule/input；孵化器提示reset；sprite/light开始|`begin`与`outputItem`、job/presentation意图已对应；Object剩余2539之后本批未读。整日counter兼容旧工坊；精确HHMM→清晨换算必须provider，不冒充原计时|
|4868 ShouldTimePassForMachine；完整包含于4865–4940读段|Outside/Inside/四季/Sun/Rain/Always暂停|`machineTimeBlocked`全部9个枚举对应分支；只有需要的世界字段显式传入，不能缺位置就默认允许|
|4792 minutesElapsed（仅声明rg）|未读取完整方法体|runtime `advance`是当前纯时间计划，依据GameData阻塞/夜间字段与已读OutputMachine，不是该方法完整移植；不能登记minutesElapsed已转|
|3784 checkForAction（仅声明及4469、4470、4500调用rg片段）|看到RecalculateOnCollect/OutputCollected调用，但未读整个收取分支|`collect`基于MachineOutputRule字段说明+上述调用意图实现当前工坊收取。完整原输入退回、背包UI、蜂蜜重算/world query、自动装填等仍非完整转译|
|1678 DayUpdate（仅声明/1707调用rg）|看到DayUpdate trigger调用，未读方法整体|`trigger`支持DayUpdate枚举，但没有宣称完整Object.DayUpdate已接|

## 正式性与已知适配

- 旧机器批次交付时仅纯计划；root/fruit agent后续正式workshop schema2接线是独立提交及验收，不把它反向记作本批已读取更多引擎方法。
- 机器目录10schema的默认可执行范围与Object7072行规模严格分开统计。真实输入/产物复用WORKSHOP_RECIPES/PRODUCTS；未生成原版物品目录或另造库存。
- 当前`advance`的整日时间与条件暂停为项目适配；严格分钟、夜间完成时机与更多原特定机器逻辑需要后续按源方法继续补齐。
- 当前`fairyDust`、高级C# InteractMethod、实例背包缺依赖明确拒绝；不是空stub true。
- 不追加测试。本批唯一合成守恒结果保留于MACHINE_DATA_BATCH_01：2草莓→2游戏日→1真实蜜饯、重复收取拒绝、输入对象不变。
