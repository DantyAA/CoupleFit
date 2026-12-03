# FishPond.cs 完整方法核对与滚动接入

2026-12-04，已完整读取1159行；43个可调用成员（2构造器、41方法）以及1行为属性FishCount。本文完整枚举不等于整类正式转换完成。源依赖另读 `RandomExtensions.cs:96–113`：Chance>=1直接true、不消费随机，pure产物流已遵守。

| 行 | 成员 | 本批实现/映射与剩余 |
| --- | --- | --- |
| 94 | FishCount | 现host pond.adults/peer view投影；源currentOccupants不含独立待领幼鱼，仍有差异 |
| 96 | FishPond(tileLocation) | 现building稳定ID/真实占地替代；source初始化网络字段与Reseed未整体移入 |
| 104 | FishPond() | 同上，未新增第二个空设施入口 |
| 109 | initNetFields() | 同一farm文档字段替代本机NetFields；Mutex/Event真正跨设备实现未接 |
| 129 | OnFishTypeChanged(...) | 现scene全量render按ID重建鱼图；源缓存清理由现资源生命周期替代 |
| 136 | Reseed() | pure clear返回reseed意图；实际稳定日随机沿现seed，不伪造Utc毫秒网络种子 |
| 141 | GetFishSilhouettes() | 现fish-pond-scene-layer内部鱼图；非原silhouette类 |
| 146 | UpdateMaximumOccupancy() | pure sourcePondMaximum逐1–10 gate；现正式4→6→8是自有配置 |
| 169 | GetFishPondData() | pure sourcePondSpawnTime真实price阈值推断；现自有profiles明确3天，未捏造鱼基础价格 |
| 206 | GetRawData(itemId) | 正式selectFishPondData+peer wrapper；最小优先/同值首项，ignore tag拒绝 |
| 228 | GetFishProduce(random) | pure sourcePondProduce按原顺序、独立概率/数量、共用ItemQuery、显式风味Roe适配；现每日产物尚沿上一批自有规则 |
| 250 | CreateFishInstance() | 现6鱼种计数库存；pure catch/clear注入createFish实例，不硬造实例目录 |
| 255 | doAction(tile,who) | 正式面板分发投鱼/收鱼/领物与逐件贡献；原Category/右键/背包满/特殊语音分支未全映射 |
| 388 | AnimateHappyFish() | pure完成贡献发happy-fish意图；现世界跳鱼队列待接 |
| 394 | GetItemBucketTile() | pure sourcePondGeometry.bucket；实际塘为缩放自有图，仍由标注world水域定位 |
| 399 | GetRequestTile() | pure geometry.request；正式请求在面板显示，场景气泡待接 |
| 404 | GetCenterTile() | pure geometry.center；现实际world几何已有独立标注 |
| 409 | ResolveNeeds(who) | 正式逐件最后一份才扩容/重置生长起点/加35经验；source helper返回20+SpawnTime×5，未接原NPC对话 |
| 427 | resetLocalState() | 现scene.render/load只读恢复鱼图；原随机silhouette分布尚未移入 |
| 439 | isLegalFishForPonds(itemId) | 现真实FISH目录及source data选择限制；无原版鱼条目伪装 |
| 444 | showObjectThrownIntoPondAnimation(...) | pure toss-item效果意图；原按方向弹道、落水/回调广播未正式复刻 |
| 572 | addFishToPond(who,fish) | 正式peer统一事务扣鱼+增成鱼；更换首鱼重设源门槛/动画仍分步适配 |
| 586 | dayUpdate(day) | pure sourcePondDay已覆盖外层人口概率、覆盖旧output、Roe追加、cracker×2、SpawnTime、请求、直接繁殖、特殊信件；尚未替换正式peer日循环 |
| 650 | doFishSpecificWaterColoring() | pure sourcePondWaterColor保留4个真实源ID分支；自有6鱼种不擅自冒用 |
| 672 | GetWaterColor(tile) | pure颜色或null；真实世界层调用尚未接 |
| 681 | JumpFish() | 现scene游动；原silhouette→jumpingfish→归队未接 |
| 693 | SpawnFish() | pure spawnSourcePondFish源一条即可直接增成鱼；正式两条繁育+待领幼鱼仍是既有改造，切换需明确迁移 |
| 707 | performActiveObjectDropInAction(who,probe) | pure dropIntoSourcePond保留sign替换/probe/金饼干条件；正式可获得道具和落水确认未接 |
| 742 | performToolAction(tool,x,y) | pure toolSourcePondSign返sign/清sign/委托base意图；正式工具入口待接 |
| 757 | performActionOnConstruction(location,who) | pure geometry.nettingStyle公式，base建造来自现building；源网格素材未用 |
| 764 | performActionOnBuildingPlacement() | 同上；现移动稳定ID已保持 |
| 770 | HasUnresolvedNeeds() | 正式partial requests与full人口限制；pure请求贡献检查；源完整query尚未作为单一属性接入 |
| 779 | TryGetNeededItemData(out id,out count) | pure sourcePondRequest查max+1、稳定选择/数量区间；正式当前请求仍用自有唯一候选，不在交物时重roll |
| 816 | ClearPond() | pure clearSourcePond返全部成鱼并清需求/门槛/cracker/颜色、保留源未清output/sign；正式清塘命令未接 |
| 856 | CatchFish() | pure catchSourcePondFish，正式withdraw已同key守恒；源不清最后fishType与peer行为有差异 |
| 866 | GetFishObject() | 真实注册目录/注入createFish替代；源对象缓存由宿主负责 |
| 875 | Update(time) | 现Phaser delta驱动鱼层；原needsMutex/happy events/延迟投放/跳鱼队列未整体移入 |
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
