# FishPond.cs 完整方法核对与滚动接入

2026-12-04，已完整读取1159行；43个可调用成员（2构造器、41方法）以及1行为属性FishCount。本文完整枚举不等于整类正式转换完成。源依赖另读 `RandomExtensions.cs:96–113`：Chance>=1直接true、不消费随机，pure产物流已遵守。

| 行 | 成员 | 本批实现/映射与剩余 |
| --- | --- | --- |
| 94 | FishCount | 现host pond.adults/peer view投影；内部schema4已按源仅计直接成鱼，旧待领幼鱼守恒迁入成鱼/鱼篓 |
| 96 | FishPond(tileLocation) | 现building稳定ID/真实占地替代；source初始化网络字段与Reseed未整体移入 |
| 104 | FishPond() | 同上，未新增第二个空设施入口 |
| 109 | initNetFields() | 同一farm文档字段替代本机NetFields；Mutex/Event真正跨设备实现未接 |
| 129 | OnFishTypeChanged(...) | 现scene全量render按ID重建鱼图；源缓存清理由现资源生命周期替代 |
| 136 | Reseed() | pure clear返回reseed意图；实际稳定日随机沿现seed，不伪造Utc毫秒网络种子 |
| 141 | GetFishSilhouettes() | 现fish-pond-scene-layer内部鱼图；非原silhouette类 |
| 146 | UpdateMaximumOccupancy() | pure sourcePondMaximum逐1–10 gate；现正式4→6→8→10是自有材料gate配置，最终上限10 |
| 169 | GetFishPondData() | pure sourcePondSpawnTime真实price阈值推断；现自有profiles明确3天，未捏造鱼基础价格 |
| 206 | GetRawData(itemId) | 正式selectFishPondData+peer wrapper；最小优先/同值首项，ignore tag拒绝 |
| 228 | GetFishProduce(random) | pure sourcePondProduce按原顺序、独立概率/数量、共用ItemQuery、显式风味Roe适配；正式日循环已消费sourcePondDay→sourcePondProduce；真实项目鱼卵条目通过注入的实际目录解析，不伪造812风味实例 |
| 250 | CreateFishInstance() | 现6鱼种计数库存；pure catch/clear注入createFish实例，不硬造实例目录 |
| 255 | doAction(tile,who) | 正式面板分发投鱼/收鱼/领物与逐件贡献；原Category/右键/背包满/特殊语音分支未全映射 |
| 388 | AnimateHappyFish() | 实际保存后容量增加触发全鱼1秒后轮跳，0.15–0.25秒间隔；见FISH_POND_MOTION_BATCH_01 |
| 394 | GetItemBucketTile() | pure sourcePondGeometry.bucket；实际塘为缩放自有图，仍由标注world水域定位 |
| 399 | GetRequestTile() | pure geometry.request；正式请求在面板显示，场景气泡待接 |
| 404 | GetCenterTile() | pure geometry.center；现实际world几何已有独立标注 |
| 409 | ResolveNeeds(who) | 正式逐件最后一份才扩容/重置生长起点/加35经验；source helper返回20+SpawnTime×5，未接原NPC对话 |
| 427 | resetLocalState() | 现scene.render/load只读恢复鱼图；原随机silhouette分布尚未移入 |
| 439 | isLegalFishForPonds(itemId) | 现真实FISH目录及source data选择限制；无原版鱼条目伪装 |
| 444 | showObjectThrownIntoPondAnimation(...) | pure toss-item效果意图；原按方向弹道、落水/回调广播未正式复刻 |
| 572 | addFishToPond(who,fish) | 正式peer统一事务扣鱼+增成鱼；更换首鱼重设源门槛/动画仍分步适配 |
| 586 | dayUpdate(day) | pure sourcePondDay已覆盖外层人口概率、覆盖旧output、Roe追加、cracker×2、SpawnTime、请求、直接繁殖、特殊信件；schema4正式已替换peer日循环，见下批说明；cracker可获得道具/特殊源鱼ID仍未正式开放 |
| 650 | doFishSpecificWaterColoring() | pure sourcePondWaterColor保留4个真实源ID分支；自有6鱼种不擅自冒用 |
| 672 | GetWaterColor(tile) | pure颜色或null；真实世界层调用尚未接 |
| 681 | JumpFish() | 实际source silhouette→1秒jumpingfish→落水新silhouette回队已接；原图和声音未用 |
| 693 | SpawnFish() | pure spawnSourcePondFish源一条即可直接增成鱼；schema4正式单成鱼3日直接增成鱼，已移除两条繁育和待领幼鱼限制 |
| 707 | performActiveObjectDropInAction(who,probe) | pure dropIntoSourcePond保留sign替换/probe/金饼干条件；正式可获得道具和落水确认未接 |
| 742 | performToolAction(tool,x,y) | pure toolSourcePondSign返sign/清sign/委托base意图；正式工具入口待接 |
| 757 | performActionOnConstruction(location,who) | pure geometry.nettingStyle公式，base建造来自现building；源网格素材未用 |
| 764 | performActionOnBuildingPlacement() | 同上；现移动稳定ID已保持 |
| 770 | HasUnresolvedNeeds() | 正式partial requests与full人口限制；pure请求贡献检查；源完整query尚未作为单一属性接入 |
| 779 | TryGetNeededItemData(out id,out count) | pure sourcePondRequest查max+1、稳定选择/数量区间；正式由sourcePondDay达到繁殖日后生成，当前自有每gate唯一候选；交物不重roll |
| 816 | ClearPond() | 正式clearPond消费pure计划，同farm全部成鱼回真实鱼篓、清需求/门槛/cracker/阶段；未领产物原样保留。源四向散落改为直接入篓，避免掉落销毁丢鱼 |
| 856 | CatchFish() | pure catchSourcePondFish，正式withdraw已同key守恒；schema2正式withdraw最后一条仍保留species，同种可续养，清塘后才可换种 |
| 866 | GetFishObject() | 真实注册目录/注入createFish替代；源对象缓存由宿主负责 |
| 875 | Update(time) | 现Phaser delta真实驱动游动、happy排队、跳鱼/归队；needsMutex广播/完整投物延迟尚未接 |
| 934 | isTileFishable(tile) | pure geometry.isFishable边界/施工条件；正式自有塘还未开放投竿捕捞 |
| 947 | CanRefillWateringCan() | pure geometry.canRefill；现浇水系统无水量，不伪报功能完成 |
| 952 | getSourceRectForMenu() | 源80×80纹理坐标不复用，自有图采用现缩略图 |
| 957 | drawInMenu(...) | 现菜单自有图；原水波/阴影/网格对应视觉层尚未逐支实现 |
| 983 | OnEndMove() | 现按实际新坐标重算水域并render；源随机鱼位重散布未照搬 |
| 991 | draw(...) | 自有塘/鱼/产物图层正式存在；原sign、需求气泡、cracker图、特殊珊瑚10位置等未整体接入 |
| 1147 | IsValidSignItem(item) | pure sourcePondSignItem真实sign_item或(BC)34；正式注册sign道具待接 |

## 当前正式新增：逐件请求

`fishery`内部schema3增加 `requests` 和 `fishingExperience`。只按真实材料成功交付后保存，旧1/2版本只读兼容。正式面板可每次交付1份；当前持有不足总量也可先交已有部分。材料立即实际消耗，进度保留；完成最后一份才扩容和重启繁殖起点，不重扣前面已交份额。部分交付后禁用原全额确认，避免同一阶段再扣总额。材料已用于该塘请求，尚未提供取消返还；源ClearPond同样清请求而不返过去投入，本批未把这条隐式接到正式清塘。

现自有profile的SpawnTime明确为3，完成请求经验为35；源按price推断方法已实现，但真实6鱼种基础价格尚无权威目录，因此没有捏造或借difficulty冒充售价。源纯daily、sign、cracker、clear等仅是待宿主计划，不计正式接入。

## 必要证明

`/tmp/couplefit-pond-contribution-proof.log`：完整同farm链3次胡萝卜逐件扣→扩6、2次南瓜逐件扣→扩8，fishingExperience70；继续真实日切鱼卵→收取→机器加工2日→卖出40币，旧鱼/健康字节未改。Vite构建4.04秒通过，日志 `/tmp/couplefit-pond-source-flow-build.log`。没有新增浏览器矩阵。


## 正式第二批：源日循环与直接繁殖（内部schema4）

正式 `advanceFarmFishery` 已消费 `sourcePondDay`，替换旧 `advancePondProductionBatch`。同一个farm写事务保存每塘 `sourcePonds` 的日期、繁殖计时、已解gate、需求、完成标记、饼干标记。新塘首个投鱼事务也进入源状态；一条成鱼就能在3个游戏日后直接多一条成鱼，不再依赖两条亲鱼、季节点数或点按钮领幼鱼。满塘达到繁殖日后才生成需求，未生成不能提前交材料；最后一件交完重置繁殖计时。自有材料gate为5胡萝卜3、7南瓜2、9胡萝卜5，对应容量4→6→8→10。

日随机由已有稳定seed、塘ID、游戏日派生连续流；概率、数量、Roe追加用独立顺序draw，不重用一次roll反推数量。产物遵守源的外层人口概率与ProducedItems表序：新结果会覆盖未领取旧产物，包括产生null的情况；若外层失败，旧产物保留但仍执行源Roe追加。本项目真实鱼卵名称内部采用Roe识别，实际库存ID仍pond_roe。界面提示次日产物可能替换，源模式不显示旧幼鱼进度条。

### 一次性守恒迁移

读取旧档不写入。首次成功水产命令或正式日切把旧塘转 `pond.schemaVersion=2`，关闭 `pendingFry/cycleStartedDay` 旧派生行为。旧 `readyFish`（包含已存pending或按旧日期已成熟者）恰好转入塘内成鱼一次；若旧容量无空位则同farm事务进鱼篓。原已有成鱼、鱼篓、产物、材料、贡献、经验均保留。迁移后重复调用不会再生一条旧幼鱼。计时从迁移游戏日0开始；不推测旧季节点数应折算成几个源繁殖日，也不反复roll旧产物。旧鱼key仍只读指纹输入；健康/减脂存储完全不访问。

### 仍未完成

现自有profile明确SpawnTime3；价格推断纯函数已有，但六种自有鱼基础价格不存在，未假造。源风味鱼卵、金饼干取得与动画落地激活、sign、钓鱼捕塘、跨设备needsMutex、源特殊鱼色/邮件、原版鱼对象实例和产物品质尚待正式串联。本批没有将整个FishPond标为完成。

### 必要证明

唯一同farm链日志 `/tmp/couplefit-pond-source-day-proof.log`：单成鱼3日自动变2，逐件请求最终扩10并生到10、真实鱼卵入库存；旧待领幼鱼迁入成鱼且重复迁移不增加，健康哨兵/旧鱼key不变。没有追加浏览器矩阵。


## 正式第三批：清塘与最后一鱼

`clearPond` 经同一farm事务与设施/人口/鱼篓修订校验执行，不新建第二库存。源 `ClearPond:816–854` 为每一成鱼造一份真实鱼实例；此网页版将相同数量直接送回真实鱼篓，而非四向地面散落，先检查安全计数再一次提交。清鱼种、需求/贡献、繁殖计时、已解门槛、饼干标记，自有容量重新4；原未领产物完整保留，已交材料不返还。后者为源清请求不返物语义，面板明确告知。重复清空拒绝且不写入。

源 `CatchFish:856–864` 仅成鱼减1，未清fishType。正式schema2 pond已保留最后一鱼的species，因此空塘继续限制同种投放；玩家清塘后可换新鱼种，旧schema1校验不受影响。叶面板提供清塘回调，不新增常驻HUD；源模式隐藏永远不可用的旧领幼鱼按钮。

唯一证明 `/tmp/couplefit-pond-clear-proof.log`：成熟10条逐条取回→空塘保留种类且异种拒绝→重新投1条→清塘鱼数守恒、容量/门槛复位、真实未领产物保留、二次清塘拒绝且原始存档字节不变，健康与旧鱼key不改。未新增测试矩阵。
