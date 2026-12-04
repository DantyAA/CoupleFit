# BreakableContainer.cs：伤害、世界移除请求与完整掉落计划

完整读取本地 `StardewValley.Objects/BreakableContainer.cs` **679行、20954字节**，SHA-256 `4b906ef9e801c7932708c154ec1c658812ee3572dda47695760d1ee59b77b621`。覆盖**2构造器+9方法、1属性、7字段、6常量**。用户本地反编译参考不称开源授权；没有复制原物品/掉落数据目录、图集或怪物素材。source硬编码ID只转为registry查询分支，未假造这些ID已在项目存在。

新增 `game/ported/objects/breakable-container.mjs`，不改main/store/台账。先查已有ResourceClump、Tool、Item/Parsed：复用共享Tool heavy-hitter和Item clone/qualifiedID、既有“下一状态+一次掉落/意图、宿主同事务提交”契约；不能拿ResourceClump的等级/health/swing去重直接冒充桶（源桶每击1，club类型2每击2，且source删除靠world）。渲染沿现Parsed getRenderInfo provider，不新建掉落账本或物品目录。

## 稳定 API 与原子接线

- `createSourceBreakableContainer({baseState?|tile,itemId,health=3,debrisType=12,hitSound='woodWhack',breakSound='barrelBreak'},p)`：真实baseObject或createBaseObject(tile,itemId)；无tile/id对应默认base()及零Net字段，不虚赠桶。显式null声音保留，不以默认声替换。
- `barrelForMines(tile,mine,p)`、`barrelForVolcano(tile,p)`沿原矿区/额外难度/暗区与全局NextBool选外观；火山health4/debris14/clank/boulderBreak。实际Mine/Furniture/物品目录必须宿主提供。
- `hitBreakableContainer(state,actualTool,p) → {state,value:false,dropPlans,intents,removeRequested}`：Location为空不处理；真实heavy才伤1、MeleeWeapon type2再伤1；未破时shake300/声/外观径向碎屑。破时先release、world remove意图、再独立全局RNG碎片。**源此方法即使破坏也始终false**，不能拿value决定掉落或移除；removeRequested是真实删除请求而非声称已经删除。
- `explodeBreakableContainer(state,who=null,p)`：who空用真实localPlayer，Location空仍true；有Location则release+视觉碎片、value:true。源此函数**不扣health，也不直接remove对象**，由爆炸调用宿主处理。不能把它解释为已删除。
- `releaseBreakableContents(state,who,p) → {state,dropPlans,intents}`：状态不写global；实际RNG `createRandom(tileX,tileY*10000,daysPlayed,mineLevelOr0)→{nextDouble,nextInt(min,max)}`，daysPlayed需实际UInt32。全局randomInt/randomBool仅供外观/工厂，不用它们替代seeded掉落RNG。
- 真实 `getMineInfo(location)→null|{mineLevel,additionalDifficulty,mineArea,isDarkArea,isSideBranch}`，isContainerPlatform/节日/团队评级/luck/special-order rule/owner统计都显式依赖。非Mine必须真实返回null，不能缺省造矿层。
- `createItem(sourceID,count)`必须真实注册构造，返回完整实例，未知目录明确失败。`dropPlans`区分`multipleObjectDebris`（item/count同一份数量说明，不相乘入账）、`multipleItemDebris`（保完整种子stack，世界可按source分散）与`itemDebris`；携带坐标/方向/owner/explicitLocation，不能丢BC或unknown metadata。
- 稀有依赖是纯计划provider：`trySpawnTrinket({location,monster:null,position,chanceModifier})`、`trySpawnRareObject({who,position,location,chanceModifier:1.5,dailyLuckWeight:1,groundLevel:-1,rng}) → {dropPlans,intents}`；参数名经真实Trinket.cs79/Utility.cs6223核对。`tryRollMysteryBox(chance,rng)→boolean`、`getRaccoonSeedForCurrentTimeOfYear(who,rng)`、`getSpecialItemForMineLevel`必须真实实现，不能用“永远没掉落”空函数假称已转换其内部规则。
- `updateBreakableContainer`只减Milliseconds分量shakeTimer；`breakableContainerView`消费实际getScale/globalToLocal/getDrawData(qualifiedID,{offset})，未知贴图不可视，非默认原图。

## 全成员图

|源行|源成员|实际对应/分支|
|---|---|---|
|17–27|6桶ID常量118/120/122/124/174/262|`BREAKABLE_BARREL_IDS`，只作源查询ID，不带内容目录|
|29–47|6Net字段及私有shakeTimer|state.debris/health/hitSound/breakSound/breakDebrisSource/2、shakeTimer；health Int32与父字段区分，未造Net网络|
|50|TypeDefinitionId '(BC)'|`BREAKABLE_TYPE_DEFINITION_ID`及构造字段|
|53–60|initNetFields()|`initBreakableNetFields`，base后六字段/类型注册意图|
|62–64|BreakableContainer()|默认base真实provider；不擅自套118或health3|
|66–75|BreakableContainer(tile,id,health,debris,hit,break)|`createSourceBreakableContainer`，实际base及默认参数/两碎片rect|
|80–96|GetBarrelForMines(tile,mine)|`barrelForMines`，difficulty>0的0/10且非dark→262否则118；普通40→120/80→122/121→124/其余118；全局NextBool showNextIndex|
|100–107|GetBarrelForVolcanoDungeon(tile)|`barrelForVolcano`，174、4/14、金属音/巨石音、全局随机外观|
|110–152|performToolAction(Tool)|`hitBreakableContainer`，null Location、heavy/club额外伤、health<=0、release/world移除请求/4..11视觉碎片；未破hitSound非空才摇/4..6径向碎屑；frost白色；source总返回false|
|154–177|onExplosion(who)|`explodeBreakableContainer`，真实local fallback、null Location true、release/视觉碎屑、无对象删除/health写入|
|180–188|GetChipColor()|`breakableChipColor`：120白/122绿褐/174紫褐/default木色，完整RGBA|
|191–654|releaseContents(who)|`releaseBreakableContents`，下面完整流程表，未知依赖明确provider/意图|
|656–661|updateWhenCurrentLocation(time)|`updateBreakableContainer`，只在shake>0时减Milliseconds分量，不擅自base更新/收物|
|664–678|draw(batch,x,y,alpha)|`breakableContainerView`，getScale×4、64×128尺寸、shake强度timer/100+1两独立全局随机、真实Parsed offset外观、alpha和max0深度；不假图|

## releaseContents 全流程覆盖

执行顺序和seeded/global随机分离均保留，不把多个概率并成一个抽奖：

1. Location=null返回；CreateRandom(tileX,tileY*10000,daysPlayed,mineLevelOr0)。Mine平台计数更新0/-1意图。
2. seeded<.2早退；其中再<.1才生成真实raccoon季节种子multipleItemDebris，否则确实空。不会继续后面的稀有或普通掉落。
3. Mine>120且非sideBranch、DesertFestival实际活跃时，floor+calicoRating×2的.003倍率、最多.33，独立CalicoEgg 1..3并标owner。任意Mine尝试Trinket，77377按有效层5000，chanceModifier1+level×.001。
4. seeded<=.05且实际DROP_QI_BEANS时890×1..2；真实MysteryBox概率.0081+teamLuck/15，mastery_2决定金/普通；真实RareObject调用接同一rng。
5. difficulty>0单独分支：15%跳过后续困难掉落；否则独立.008→858、.01→BC71、.01→918/919/920、.01→386，最后Next17各case。0煤382、1铁380、2宝石62、3石390、4矿物80、5已到矿底84否则92/370且2/3个、6矿物70、7石390、8食物218..244、9农场6→920否则749、10炸弹286、11铜378、12金384、13炸弹287，14/15/16空；各数量范围按源调用保留，之后return。
6. 普通118：.65大分支内.8普通Next9（case2空），382/378/390/388/矿底80或92/370/388/390/770，数量原范围；其余Next4为78/78/78/535。若未进.65，再独立.4稀有Next5：66/68/709/535/真实MineSpecial。
7. frost120：同概率与Next9结构，380/378、矿底84或92/371、390等源差异全部保留；非普通Next4为78/536/78/78；稀有62/70/709×1..3/536/MineSpecial。
8. dark122与desert124共分支：.65/.8、Next8（case2空）为382/384/380/378/390/388/881；非普通Next4为78/537/矿底82否则78/78；未进.65再.4的Next6为60/64/709×1..3/749/MineSpecial/688。
9. volcano174：独立.1请求LimitedNutDrops('VolcanoBarrel',limit5)，不是直接加5个；真实Volcano level5且x34固定851 quality2、方向1，否则.75/.8 Next7为382/384/DwarvishSentry/380/378/未限定66/709；非普通Next5为78/749/60/64/68；未进.75再.4 Next9为72/831/833/749/386/848/856/886/688；最后else真实DwarvishSentry工厂计划。无其他桶ID分支时不会伪造普通奖品。

全部固定ID仍须真实registry可构造。怪物工厂/坚果限额/seed/mystery/trinket/rare不在此文件重写，必须源/项目已有真实provider，不注入默认世界或原数据包。

## 尚未formal与守恒边界

源本身没有destroyed/lastSwingTicker门槛：对象删除之后由Location.objects不再访问它，纯函数对旧快照重放仍会再次计算掉落。**宿主必须在最新world权限/CAS中校验对象存在并单次删除/记录消费，状态+掉落在同一事务提交**。不能只持久health<=0后允许旧对象继续敲，也不能将removeRequested当“已删”。爆炸则由其调用者执行实际移除。

现公共农场还没有原Mine/Volcano/monster/item全部目录，本批没有声称这些地图/怪物/掉落已formal上世界。provider missing会明确失败。资源/Item实例同一物理份额不要同时写普通count包和instanceBank；multipleObjectDebris的count与item.count是同一数量，不是两份。sourceOwner/Mastery/限额及world动画都不触健康评分。

## 唯一必要综合纯证明

一次Node链PASS：实际baseObject+health3→斧击2/摇300无掉落→1000ms分量0不消摇→缺图VM.renderable=false→club类型2击至0、源value仍false而removeRequested=true→seed参数[2,30000,8,0]→真实registry构造煤1完整metadata计划、4视觉粒子、world删除**请求**，原health3输入未改。同链爆炸使用真实local投影、source早退浣熊种子stack2计划，value=true、health未改、无world remove请求，正确multipleItemDebris而非另增库存。语法通过；没有测试矩阵/主端修改，也未谎称真实地图已删。
