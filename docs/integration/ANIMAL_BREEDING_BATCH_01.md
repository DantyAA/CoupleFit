# 动物孵化、出生与幼年成长批次 01

2026-12-04。新增source核心、现机器薄适配及真实动物schema4事务；不是额外计时器或独立背包。未修改main/farm-calendar/Grass，正式主端能力/白名单由root同批接线。未动银渐层宠物、玩家生育、真实健康或减脂评分。

## 实际读取的来源

|来源|读取范围|SHA-256|
|---|---|---|
|FarmAnimal.cs|本轮485–514蛋匹配、1182–1263成熟、1732–1735 CanHavePregnancy；此前完整审计|`6517466e05d9d2bbf7377f98f1adc1d8d51d54a53e09df49ce537ebc01517054`|
|AnimalHouse.cs|完整225行|`c4e615d7ff72d340e85b6f353f18fa75384992d4e7bc593080f27695e77e239d`|
|QuestionEvent.cs|完整135行；仅case2畜牧出生接入|`832d9b72d0435a027c67f76c4980a23c39dcfe3b07f9eb806b3179e39bfbb0d2`|
|Object.cs|2221–2237 OutputIncubator；非整文件完成|`bf0b6f546207ac857f6d655f87debda6568e73bedaea0798ad3d4342b699b233`|
|Utility.cs|2518–2533 CalculateMinutesUntilMorning及4539–4544夜间事件选择|`45cf2f8c96db1c23df79001e106bb8db3952f55a1603f4067fd43bc412f9b579`|
|Building.cs|252–255 AllowsAnimalPregnancy|`72f30c23ce3e2fef83be96aa98d577e1716f48ae480e8cc69c7544eb5c90873f`|

另完整核查BirthingEvent.cs以区分领域：它是玩家与配偶孩子出生，并非本轮家畜繁殖，未转换/导入该系统，不能把其14天玩家怀孕规则错误套到牛羊。以上为用户提供的逆向分析输入，延续既有许可审计，不标作开源授权；没有导入原版素材/文本资源。

## 源流程已转译到何处

`game/ported/animals/animal-breeding.mjs`：

- FarmAnimal.GetAnimalDataFromEgg/TryGetAnimalDataFromEgg：真实object型蛋、unqualified ItemId、目录顺序、EggItemIds非空及所属楼ValidOccupantTypes匹配。匹配失败null，不凭空选宠物或错误动物。
- Object.OutputIncubator：必须有真实所属楼数据、蛋匹配且House允许，返回输入蛋getOne；IncubationTime>0用该值，否则9000。输出是蛋实例，真正孵出动物发生在后续命名采纳。
- AnimalHouse.resetSharedState与addNewHatchedAnimal：machine IsIncubator、job.ready、容量检查；满舍仅报告blocked，**保留已ready机器和蛋**；匹配后才进入命名。源异常蛋fallback White Chicken本项目没有此原版动物配置，因此明确拒绝，不能伪造已注册内容。
- QuestionEvent.setUp case2：按楼顺序筛可繁育楼、非满；随机<count×.0055后挑该楼任意居民，再检查成年、allowReproduction、CanHavePregnancy。不是预筛“合格母体”然后保证中奖。首个命中楼若挑中不能繁育居民，则本次无出生，不再换楼刷结果。
- Utility夜间50%选择QuestionEvent2由同一显式过日宿主随机表达；无真实世界随机或后台计时。Building.AllowsAnimalPregnancy映射为本项目真实barn类型许可；缺所有权/建筑网络引擎不假造跨账号建筑权限。
- FarmAnimal.CanHavePregnancy新增可执行export于现farm-animal核心；幼体成年继续使用前批真实isAdult/isBaby/growFully/dayUpdate。

AnimalHouse其余牲畜实体、地面草槽、map属性AutoFeed、建筑升级灯光/实际位置/碰撞/网络注册不在本批接入范围。QuestionEvent其他两个玩家怀孕分支/对话命名菜单引擎不在本批接入范围；本批命名使用既有真实动物UI。

## 复用现机器，避免造计时器

新增`game/animal-incubation-machine.mjs`直接import现`machine-runtime.mjs`的createMachineState/applyMachineCommand/validateMachineState；配置真实MachineData `IsIncubator=true`、Input RequiredCount=1、OutputMethod=CoupleFit.OutputIncubator，返回`{item,minutesUntilReady}`。已与机器开发agent协调，未复制其load/probe/advance/阻塞/修正器逻辑。孵出动物走ready→命名→adopt，不错误调用只认识workshop.products的machine collect。

明确游戏日6am到次日6am分钟推进=1600：源Utility实际式Convert(2600)-Convert(600)+400=1600（不是按常识换1440）。每次现有advanceDay给现机器`{type:'advance',minutes:1600,days:1,overnight:true}`，9000默认6次明确过日完成；关闭页面/离线不推进，没有另一个时钟或漏玩惩罚。

## schema4实际事务与接口

新增`game/animal-breeding-host.mjs`；当前lifecycle host仍负责同快照品质索引/产物/经营余额。只有`supportsAnimalBreeding:true`且已有前两项动物能力才在成功命令内升级3→4；旧仅lifecycle或工具能力仍保留原版本。createAnimalCare/load不自动写。schema4旧breeding writer明确拒绝ANIMAL_BREEDING_CAPABILITY_REQUIRED，主farm任意写入亦由root能力保护。

schema4保留现3全部字段并增加：

```
breeding: {
  incubators: { [homeId]: {machine:既有MachineState} },
  reproduction: { [animalId]: boolean },
  birthOffers: [{id,homeId,parentId,species}]  // 当前最多一个，等待命名
}
```

新生幼体额外`birth:{day,parentId,maturityDays}`，parentId蛋生为null、牛羊自然出生为真实父母动物ID。现自有内容成熟配置为幼鸡3、幼牛5、幼羊4个实际照护日，属于CoupleFit内容设计，不声称读取到原版数值；只对带birth的新幼体局部overlay DaysToMature，旧动物/成年领养不回退幼年、不改其已有品质与喂养记录。幼体age=0、fedDay/caredDay=0，不继承父母已喂过的标记。

`applyAnimalCareCommand(..., {supportsFarmAnimalLifecycle:true,supportsAnimalHarvestTools:true,supportsAnimalBreeding:true,toolEconomy:{coins,materials},grazing?,rng?})`新增命令：

|命令|真实效果与拒绝路径|
|---|---|
|buildIncubator {homeId}|仅鸡舍一台；项目配方120经营币+driftwood8+pebble4，真实不足拒绝；成功返回toolEconomy由root同快照保存。这是自有建造成本，不冒称源文件配方|
|loadEgg {homeId}|仅实际库存egg>0；从现collectedProduce低品质优先挑真实蛋品质，现machine load扣egg1，原品质reconcile同事务扣该格；busy/未建/不匹配拒绝|
|nameHatch {homeId,id,name}|ready且真实住所空位、合法唯一动物ID和名字才领幼鸡；成功清机器job，重复命名无第二只；满舍/非法名称失败保留蛋|
|setReproduction {id,enabled}|现牛羊CanGetPregnant配置真实许可；玩家显式允许/关闭自然繁育，不强迫繁育或扣健康资源|
|nameBirth {offerId,id,name}|真实待命名offer、父母ID/物种与住所容量校验后领幼牛/羊，保存parentId、清offer；不额外扣成年领养费，不给银渐层孵蛋|

自然出生不是新增“孕期计时器”：源事件本来就是随机出生+命名。等待命名offer持久化，当前未处理则不继续叠加事件；无强制弹窗阻塞玩家。满舍保持待命名，腾位后再领。原住所拆除时若有孵化蛋明确拒绝防丢蛋；无蛋孵化器随已授权拆住所移除，不发免费返材。现容量4复用当前ANIMAL_HOMES规则，并非FarmAnimalData伪造容量字段。

验证与投影：validateAnimalCare及assert/reconcile支持4；投影只供旧规则校验，删除breeding/birth的投影不落盘。繁育load校验真实home/物种/机器蛋/父母/日与幼体成熟数据；原工具、品质指数、fedDay/careDays和Grass独立grazing账本均保留。

## 正式UI叶与主端接线

animal-view新增`supportsAnimalBreeding:true`参数：真实鸡舍展示建孵化器成本、放入1蛋、预计游戏日、ready命名与满舍等待；牛羊可开关自然繁育，出生offer命名；幼体显示成长进度。沿用makeId/onCommand真实保存，不凭按钮创建动物。画面实体、孵化动作、幼体图集仍后续美术/场景接线，不将文字命名面板说成完整动画已验收。

root须在farm全局schema4能力检查、5命令白名单、既有toolEconomy返回处理、main UI参数、Grass能力转发同批接上。schema4实际纯宿主已执行全链，root正式store验收另记录；本批未自行碰其他agent的main/farm-calendar/Grass。

## 唯一必要守恒合成

实际hen目录产egg品质2并收取→建孵化器真实扣120币/8driftwood/4pebble→现machine载入消耗真实egg和品质格→6次明确过日ready→塞满鸡舍命名失败且job仍ready→腾位命名幼鸡并清job→重复命名拒绝→3次喂陪过日幼鸡成熟产蛋。再真实牛允许自然繁育，按源随机顺序生成offer，命名小牛保存parentId与age0。assert品质总数一致，旧breeding writer拒绝。

结果：`Schema4 real egg q2 consumed once -> existing machine9000min/6 explicit days -> full house keeps ready -> named chick -> 3 cared days mature+egg; natural barn offer -> named calf(parent preserved); paid120+8driftwood+4pebble; quality totals and old-writer guard passed`。全部合成游戏数据，无真实健康数据、无新增测试矩阵。

## 主端正式接入补记

main 已开启繁育能力；farm-calendar 同快照校验 schema4、五个新命令与预算，Grass 路径转发繁育能力。正式 createFarmCalendarStore 合成链通过：真实产蛋→孵化器扣120经营币/8木/4石→消耗鸡蛋及品质索引→6次显式过日→命名幼鸡→重复命名拒绝，健康哨兵保持原字节。证据 `/tmp/couplefit-animal-breeding-farm.log`。不是联机或动物专属动作验收。
