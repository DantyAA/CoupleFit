# FarmAnimals 数据与现有照护接入批次 01

2026-12-04。完整读取本地 `StardewValley.GameData/StardewValley.GameData.FarmAnimals` 全部 **7个实际文件、404行、21,313字节**，并读取StatIncrement依赖。数据定义可执行且接入现三种家畜照护；**不是把FarmAnimal.cs全部生命、移动、繁殖、品质与动画系统标为完成**。来源沿既有审计：本地逆向输入不等于开源授权；没有加入原版美术、声音或动物数据资产。未操作夫妻健康、BMI、减脂评分和银渐层宠物分支。

## 逐文件完成范围与SHA-256

|实际源文件|行/字节|SHA-256|目标（前缀game/ported/data/farm-animals/）及实际状态|
|---|---|---|---|
|AlternatePurchaseAnimals.cs|18/781|`291b91b34e2d959cc46385b4278cf45527dcb1569fe0b03069d2cb67fea38fb6`|alternate-purchase-animals.mjs；3字段全部保留校验|
|FarmAnimalData.cs|294/16477|`59eef6153a125abd6e1f81a353f5cbd03ded3489e1c97d567f76ee33ae297f4f`|farm-animal-data.mjs；61字段、GetShadow全部转换；现照护消费其子集|
|FarmAnimalGender.cs|12/375|`83c840652c4abe806149d3993fba2a0ef6dbfeebabca0c4197110977e1a81c17`|farm-animal-gender.mjs；3枚举值全部|
|FarmAnimalHarvestType.cs|12/563|`05e605322e7b400b6f086713f07a33fbde21fbabf322a9092ae94bcabbcffe00`|farm-animal-harvest-type.mjs；3枚举值全部|
|FarmAnimalProduce.cs|22/992|`afbaf159694a9c5f7f2c57539c98c37fe38f7a7fa19429b177da0842ff4c9a3c`|farm-animal-produce.mjs；4字段全部|
|FarmAnimalShadowData.cs|20/740|`127fec5aea27660b2636dd0aac63ec0ec6767c0e962a396371fc9f1adf41961b`|farm-animal-shadow-data.mjs；3字段全部|
|FarmAnimalSkin.cs|26/1385|`2c4acc0a08e28aa5eff71b339965c3b12c9e51b7b231bdd5d82be72102433286`|farm-animal-skin.mjs；5字段全部|

额外依赖 `StardewValley.GameData/StatIncrement.cs` 完整读取，SHA-256 `6936a0ed7dd63fd0193fece61ba48a1a58346157c55758933c9eb859871da733`：stat-increment.mjs保存Id/RequiredItemId/RequiredTags/StatName，全部默认null；`statIncrementId`按StatName优先、否则显式Id，与源getter一致。没有实现通用stat系统或凭空递增游戏/健康奖励。已告知机器agent可共用此schema，避免再写一份。

其余新增 schema-utils.mjs、index.mjs 为验证和导出，不冒充额外源文件。Point/Rectangle为int32坐标结构，Vector2为有限浮点结构，采用项目小写x/y/width/height表达；没有新引擎依赖。

## 字段与默认值全覆盖

FarmAnimalData的61项按实际类型分组：

- nullable字符串（15）：DisplayName、House、ShopTexture、ShopDisplayName、ShopDescription、ShopMissingBuildingDescription、RequiredBuilding、UnlockCondition、BirthText、HarvestTool、Sound、BabySound、Texture、HarvestedTexture、BabyTexture，默认null。
- int（16）：PurchasePrice=-1、SellPrice=0、IncubationTime=-1、IncubatorParentSheetOffset=1、DaysToMature=1、DaysToProduce=1、FriendshipForFasterProduce=-1、DeluxeProduceMinimumFriendship=200、ProfessionForHappinessBoost=-1、ProfessionForQualityBoost=-1、ProfessionForFasterProduce=-1、SpriteWidth=16、SpriteHeight=16、SleepFrame=12、GrassEatAmount=2、HappinessDrain=0。特别是IncubationTime原字段默认**-1**，不因注释说通常9000就篡改原始数据值。
- float（2）：DeluxeProduceCareDivisor=1200、DeluxeProduceLuckMultiplier=0。
- enum（2）：Gender=Female(0)、HarvestType=DropOvernight(0)。其余Gender为Male=1、MaleOrFemale=2；HarvestType为HarvestWithTool=1、DigUp=2。
- bool（8）：CanGetPregnant=false、ProduceOnMature=false、CanEatGoldenCrackers=true、UseFlippedRightForLeft=false、UseDoubleUniqueAnimationFrames=false、CanSwim=false、BabiesFollowAdults=false、ShowInSummitCredits=false。
- 几何（7）：ShopSourceRect默认全0矩形，EmoteOffset=(0,0)、SwimOffset=(0,112)，UpDownPetHitboxTileSize/LeftRightPetHitboxTileSize/BabyUpDownPetHitboxTileSize/BabyLeftRightPetHitboxTileSize均(1,1)。
- 列表（6）：AlternatePurchaseTypes=null、EggItemIds=null、ProduceItemIds=[]、DeluxeProduceItemIds=[]、Skins=null、StatToIncrementOnProduce=null。源空产物列表与nullable列表保持区别；显式null产物列表亦可保留，由消费者处理。
- 影子对象（4）：ShadowWhenBabySwims/ShadowWhenBaby/ShadowWhenAdultSwims/ShadowWhenAdult均null。
- CustomFields=null，完整保留字符串映射。

组计数为15+16+2+2+8+7+6+4+1=61。normalizer拒绝未知字段以避免拼写错误，正常记录复制而非原地修改；不会把源nullable字符串强制编成空串。

其他类：AlternatePurchaseAnimals的Id/Condition/AnimalIds均null。FarmAnimalProduce的Id/Condition/ItemId均null、MinimumFriendship=0，ItemId保持源要求的unqualified形式。FarmAnimalSkin的Id/Texture/HarvestedTexture/BabyTexture=null、Weight=1（概率抽皮肤逻辑不在此数据文件中，未假实现）。FarmAnimalShadowData的Visible=true、Offset=null、Scale=null。

`farmAnimalGetShadow(data,isBaby,isSwimming)`严格对应源末尾方法：幼年游泳使用ShadowWhenBabySwims??ShadowWhenBaby；成年游泳使用ShadowWhenAdultSwims??ShadowWhenAdult；不游泳直接相应baby/adult；最终仍可返回null，不凭空构建影子。

## 正式照护薄接入

先调查现有实现，定位唯一纯核心`game/animal-care.mjs`；不存在另外life-animal核心可复用。本批复用所有现有领养/饲料扣减/照护/按日推进/收集/批量资源守恒与事务接口，没有重写这些规则。

新增`game/farm-animal-data-host.mjs`：FARM_ANIMAL_DATA_CATALOG使用现项目实际配置构建新schema数据；hen=鸡舍/egg/1天，cow=畜舍/milk/2天，sheep=畜舍/wool/3天。DisplayName、House、ProduceItemIds、DaysToProduce和项目自有CustomFields['CoupleFit.FeedItemId']='hay'转换为现照护视图。自有DaysToMature=0维持此前领养即可照护的项目行为，不声称导入原版幼年规则。牛/羊保留真实HarvestWithTool、MilkPail/Shears数据，但现收集指令尚未强制工具，不将字段存在当作工具动画已完成。

`animal-care.mjs::ANIMAL_SPECIES`现从FARM_ANIMAL_CARE_CATALOG导出，实际feed/feedAll、advanceDay、collect/collectAll、进度校验、反馈及领养住所匹配均消费上述schema派生的视图。旧API `applyAnimalCareCommand(state,inventory,command)`、schema1、三物种参数全部保持；原fedDay/caredDay/progress/stored/careDays不增加、不删除、不迁移。Grass的grazing账本fullness/happiness/friendship独立保留，本批未接触或重建；草地喂食调用同一feed流程仍可正常标fedDay。

薄适配器明确只支持现单一无条件普通产物；若配置多产物、条件产物、友情门槛或deluxe，抛ANIMAL_PRODUCE_INSTANCE_STORAGE_REQUIRED，避免用一个stored计数悄悄丢品类。DaysToProduce须>=1，饲料映射必须真实存在。源FarmAnimal.cs在GetProduceID之后的每日生产机制还有成熟/饥饿/幸福/友好度/职业概率，本批没有用数据定义冒充这些系统已转换。DaysToProduce注释与实际源FarmAnimal.cs:1005阈值说明存在差异；当前直接使用本项目原间隔1/2/3，不擅自加一天改变既有行为。

独立可执行 `selectFarmAnimalProduce(data,{deluxe,friendship,rng,checkCondition})` 额外逐分支复核FarmAnimal.GetProduceID:880–922：取普通或deluxe列表、空表null、友情不足剔除、Condition非null才检查（含空字符串）、筛完空表null、否则真实随机选择ItemId。缺查询器或rng明确拒绝；尚未把多产物写入现计数背包。此函数不是原大文件其余方法已完成的声明。

## 尚未接入的引擎消费

商店价格/条件/变体、孵蛋与怀孕、成年阶段、豪华产物与品质、职业加成、金饼干、音效/皮肤/游泳/独立动画与影子渲染、点击hitbox、统计、片尾等字段完整保留；相关真实宿主尚未接线。GrassEatAmount已可从数据读取，但本批未改Grass宿主现有啃食算法。房屋容量仍由ANIMAL_HOMES既有配置掌握，未假定FarmAnimalData里有容量字段。

## 唯一必要合成

一次Node：自动比较源61字段名与schema默认键集合完全相同；实际hen/cow/sheep目录走原领养、连续3次feedAll/careAll/advanceDay与collectAll：egg3、milk1、wool1、hay消耗9；fedDay=3、careDays=3保留；源产物选择器返回milk，幼年游泳影子正确fallback，IncubationTime仍-1。没有真实健康数据或浏览器矩阵。

结果：`FarmAnimals 61 source fields; actual hen/cow/sheep 3 days -> egg3/milk1/wool1/hay-9; fedDay/careDays retained; shadow fallback and produce selector passed`。
