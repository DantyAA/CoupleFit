# GiantCrop.cs 逐方法核查与正式接入差距

核查日期：2026-12-03。完整读取用户本地 `StardewValleyDecompiled/Stardew Valley/StardewValley.TerrainFeatures/GiantCrop.cs`，**323行、12,524字节**，SHA-256：`0c4bb234f7f4577e98a365b6a1b44954187a41603a9cca5a355d9caf41598a50`。

统计：**12个显式构造器/方法（2个构造器、10个其他方法），1个含行为的属性，共13个核查项**。3个字段（2静态缓存字段、1个实例网络ID字段）另列；只读取相关片段的 `Crop.cs`、`ResourceClump.cs`、巨型作物数据类型不计作本任务已解析完成文件。

本次只创建此文档，未改代码、总台账、存档、素材或健康数据，未提交，也没有新增运行验收结果。源属于用户提供的解析输入；本次不作其代码或原版美术已获得开源许可的结论。**全文件解析完成，巨型作物正式玩法仍未接入**。用户允许重置旧游戏存档，可用于后续新世界模型；健康记录必须独立保留。

## 正式目标现状

- `game/ported/farming/crop-lifecycle.mjs` 的注释明确将newDay巨型/采集等世界副作用留为pending adapters；现有规则仅阶段、死亡、成熟与再生。
- `game/farm-calendar-store.mjs` 当前农田快照包含作物、统一土壤、库存等，跨日循环更新每株lifecycle，但没有巨型实体集合、FromItemId候选目录、概率/条件判定或多格合并事务；严格schema也不接受任意追加clumps字段。不能直接把巨型对象塞入plots冒充相同模型。
- `game/main.js` 的 `World.drawPlots` 按单地块创建crop sprite，`worldBlockers`/`refreshFurnitureCollision` 处理主屋、池塘、家具、树干等；没有巨型多格碰撞、受斧击、摇动或碎裂后的障碍刷新。放大南瓜贴图不是巨型作物系统。
- `game/overworld-systems.mjs` 三种普通作物目录和数量库存没有品质维度；普通收获动作/当季加成不是巨型掉落。现有 `cropHarvestQuality` 纯规则也没有形成带品质实际库存，不能说巨型继承品质已完成。

## 全部方法对应表

行号对应上述SHA。“建议”模块尚未创建，目标已有的相似行为也不算源语义完成。

| # | 源行与签名 | 完整行为与主要依赖 | 当前目标、状态与缺口 |
|---|---|---|---|
| 1 | 47–49 `GiantCrop()` | 空函数体；隐式调用ResourceClump无参构造，后者基类TerrainFeature needsTick=true。没有自动赋3×3或health3，默认值由带参构造设置。 | **未实现**。需巨型实体工厂与验证；不要让无参反序列化对象绕过尺寸/生命校验。 |
| 2 | 54–63 `GiantCrop(string id,Vector2 tile)` | Tile为左上格，Id赋网络ID；读取目录，width/height取TileSize，health取Health，目录缺失分别回退3/3/3。 | **未实现**。建议 `game/ported/farming/giant-crop-state.mjs`，显式保存实体ID、目录ID、左上格、尺寸、生命；正式快照包含集合，不能只有临时sprite。 |
| 3 | 65–69 `initNetFields()` | 基类注册宽/高/legacy index/health/tile/texture后，加netId。 | **未实现**。当前本机revision不是NetFields；需权威同世界事务、实体版本与渲染失效，网络字段含义与本项目同步格式分别说明。 |
| 4 | 71–85 `draw(SpriteBatch spriteBatch)` | 有数据按Texture/TexturePosition/TileSize画，多一格高度，向上64；受击横抖；深度按底边。无目录画错误物品纹理。 | **未实现**。目前单格crop图；需自有巨型帧、自定义尺寸/纹理、正确深度/可点击范围和缺资源回退，不沿用原图集坐标作为素材。 |
| 5 | 87–178 `performToolAction(Tool t,int damage,Vector2 tileLocation)` | 仅Axe；依升级power=floor(upgrade/2)+1，保存本次真实扣血=min(health,power)；创建确定随机、斧声/视觉屑，启100ms抖动；削木附魔按power/5概率遍历所有掉落；扣血，死后经验/秘密纸条/全掉落/任务例外/碎裂，true请求移除；存活false。 | **未实现**。现有harvest/clearCrop无工具生命、多格移除、附魔、任务或掉落物。需同一命令扣血/掉落/实体移除，命中一次只结算一次，人物斧动作与障碍刷新同步。详见下表。 |
| 6 | 181–188 `GetData()` | 以Id调用TryGetData，失败null；读取Id可能触发legacy ID迁移。 | **未实现**。建议可空目录查找，未知ID有明确错误外观/行为，不凭空发产物。 |
| 7 | 194–202 `TryGetData(string id,out GiantCropData data)` | null=>false/null；否则DataLoader.GiantCrops(content)按key查。 | **未实现**。需要可扩展巨型目录及数据校验；普通CROPS并不含此数据。 |
| 8 | 206–218 `GetGiantCropsFor(string cropId)` | ItemRegistry统一qualified产物ID；重建缓存；按产物返回所有有序候选，未知/不合法返回空数组。 | **未实现**。`Crop.TryGetGiantCrops`正式调用未迁；需从现有作物的产物ID查询，不以种子ID或本地贴图key混替。 |
| 9 | 223–244 `RebuildCropIdCacheIfNeeded(bool forceRebuild=false)` | 同Game1.ticks且不force=>false；更新CacheTick，清缓存；逐条目录规范FromItemId并按产物分组，保持枚举顺序；true表示重建。 | **未实现**。浏览器可按目录版本失效替代每tick重建，但必须记录差异；顺序影响首个成功巨型，不能排序后丢掉配置顺序。 |
| 10 | 253–276 `TryGetDrop(GiantCropHarvestItemData drop,Random r,Farmer targetFarmer,bool isShaving,float healthDeducted)` | 先Chance、后Condition、再ForShavingEnchantment三态过滤；ItemQueryResolver以Location/player/RNG上下文解析，失败记录；若shaving调用数量缩放；返回item/null。 | **未实现**。需要显式随机、条件和带数量/品质物品注册表；不eval条件文本。没有普通作物品质参数或自动继承过程。 |
| 11 | 284–309 `AdjustStackSizeWhenShaving(Item item,int? min,int? max,float healthDeducted,Random random)` | item存在且至少一限：min/max乘真实扣血并向零转int；双限用闭区间随机；单限夹已有Stack；无item/无设置保持。 | **未实现**。`harvestYield`普通作物数量规则不是此函数；需测试剩1血用高级斧的真实扣血缩放，不能按完整power额外发多份。 |
| 12 | 313–322 `GetIdFromLegacySpriteIndex(int spriteIndex)` | 190=>Cauliflower，254=>Melon，276=>Pumpkin，其余转十进制字符串。 | **未实现**。本项目非原版存档导入，可选择不支持legacy index；必须明确“无需导入/产品差异”，不能假装该迁移已接入。 |

## 属性、字段与继承职责

`Id`属性（30–44）：getter在netId为null时，读取ResourceClump.parentSheetIndex并调用legacy映射，**写回netId后**返回；setter直接改netId。因此源“读取Id”可变更序列化状态；新适配宜将legacy迁移放显式加载流程，若改为纯getter应记录差异。不能只有一个JS string字段就声称已完整覆盖属性行为。

直接字段：`CacheByCropId`（19）为静态产物→候选列表；`CacheTick`（22）静态缓存时间；`netId`（26）NetString带XmlElement id。源没有保存普通作物品质、肥料、周围各株快照或额外“巨型品质”字段。

本文件继承 `ResourceClump`，本次核查的相关依赖如下，不将它们算作GiantCrop显式方法数：

- ResourceClump字段33–50：width、height、parentSheetIndex、textureName、health、netTile；Tile属性61–71绑定netTile。GiantCrop带参构造会设位置/ID/尺寸/生命。
- `isPassable` 120–123恒false；`getBoundingBox` 426–430返回left/top*64与width/height*64多格矩形；`occupiesTile` 432–440是左上含、右下不含的矩形测试。**巨型不是普通可穿过crop sprite**。
- `tickUpdate` 488–499在shakeTimer>0时按ElapsedGameTime.Milliseconds扣，结束停更；巨型draw消费该timer。此处没有长大/变季节或死亡枯萎逻辑，不能套普通作物死亡后自动消失。
- 基类 `performToolAction` 125–131防同一 `swingTicker` 重复打击；但GiantCrop重写方法**没有调用base**，所以该防重不自动执行。新运行端必须自己绑定一次人物挥斧事件/命令去重，不能声称继承已覆盖防重复。
- 基类performUseAction是树桩/巨石等特定legacy index的右键提示，不是巨型直接手收入口；不要给巨型默认普通harvest并称源玩法一致。

## 多格生成：真实入口在 Crop.cs

已核查 `Crop.cs:777–780` 与 `newDay:789–871` 对应分支。它不在GiantCrop构造或dayUpdate内，迁完本文件方法而不接这个入口，游戏永远不会正常长出巨型。

| 阶段 | 真实源判断/副作用 | 适配注意 |
|---|---|---|
| 日推进前置 | 室外dead/不当季先Kill并return；state!=1且目录空或NeedsWatering时跳过整个生长和巨型分支。 | 锚点当天需符合日推进条件；不需要浇水的作物可在干燥时进入；不是一到成熟就无条件每天抽。 |
| 锚点 | 当前调用crop必须currentPhase==phaseDays.Count-1，位置Farm或地图有AllowGiantCrops，按产物ID找到候选。 | 这是左上锚点，不是中心格周围3×3；自定义宽高可不是3×3。再生crop只查末phase，不另查fullyGrown倒计时是否≤0。 |
| 抽选 | 按候选顺序；Chance<1时按锚点/日期存档随机/巨型ID确定性抽；再GameStateQuery Condition。 | 未满足跳下一候选。不要每次页面加载重抽，或遍历无序Map使选择改变。Chance≥1跳过概率检查但仍查条件。 |
| 矩形校验 | x∈[anchorX,anchorX+TileSize.X)，y同理；每格必须存在HoeDirt且 `dirt.crop?.indexOfHarvest == indexOfHarvest`。 | **其他格没有单独检查成熟、存活、当天水态、相同种子或品质**；只比产物ID。不能把通用攻略中的“九株都成熟/浇水”当本源实现。 |
| 合并 | 第二轮遍历把每格HoeDirt.crop=null，**保留土壤/肥料等地块**；向resourceClumps追加new GiantCrop(id,anchor)，break候选循环。 | 目标需一次事务清除多株+新增巨型；失败不清半片田，不能删掉土壤。相邻候选重叠后后续检测看到已空crop不再成功。 |
| 后续 | newDay后续仍有原crop对象其他逻辑，源由调用结构处理集合。 | 新适配应避免失效crop回写复活或额外发收获。统一快照先计算决策后按确定顺序提交。 |

当前schema5 `state.soil` 与 `state.plots` 分开，可保留土壤并删除覆盖plot；但还缺巨型集合、占用服务、目录与真实随机状态。必须同时接入建造/道路/花树/耕地占用、人物/宠物寻路和跨页面同步；不能只清9个plot并在图上放大一张南瓜。

## 工具、掉落、品质和任务分支

1. 只有Axe有效，传入的 `damage` 参数未使用。power按整数升级 `/2+1`：升级0/1=1、2/3=2、4/5=3；不是基类ResourceClump的0.75倍表，也不是普通树的伤害表。非斧包括爆炸型调用不满足Axe时返回false。
2. `healthDeducted=min(health,power)`在扣血前计算。削木触发概率按**power/5**，但掉落数量缩放按**实际扣血**，二者不同。附魔可在最后一击触发，再继续执行最终破裂掉落；只要entry过滤允许，同一击可同时产生两类掉落。
3. 削木遍历所有HarvestItems，不是第一个成功就停；每条各自概率/条件/ForShavingEnchantment。正常碎裂同样遍历所有匹配条目。`ForShavingEnchantment=null`表示两类都可，true仅削木，false仅最终击破。
4. Min/Max默认由GiantCropHarvestItemData各为2；乘实际扣血、截断后使用闭区间。只设min或max时限制已经由ItemQuery生成的Stack；不设两者则完全保留通用数量。目录需要验证非负范围/合理上限，恶意或错误范围不能冻结页面或溢出库存；这类健壮性修正要明确记录。
5. `TryGetDrop`没有把周围小作物品质传给物品查询。生成时也只存ID、尺寸、生命。**本源没有“继承九株最高/平均品质”流程**；掉落品质来自GiantCropHarvestItemData继承的GenericSpawnItemData（Quality默认-1，另有QualityModifiers）与ItemQuery处理。不能因用户要求品质就编造源已有继承，若新增本产品规则须独立说明。
6. 普通最终击破经验：源直接 `gainExperience(5,50*((luckLevel+1)/2))` 使用整数除法，可能为0，并不是固定农作经验50。获取秘密纸条由位置权限和未见纸条API决定；这不在当前网页内容中。
7. 特殊ID QiFruit，在团队无QiChallenge2时：削木找到物品后break、不落常规item；最终碎裂每个成功item分支改落MysteryBox，且首次记GiantQiFruitMessage并显示通知。不能无条件保留具体专有剧情/任务名当我们内容，需明确用本产品事件配置替代或仍待实现。
8. RNG：单人用世界ID/DaysPlayed/命中位置X*7/Y*11；多人重置recentMultiplayerRandom为命中X*1000/Y。命中位置tileLocation不必等于实体左上角，不能擅自改成左上角种子却称完全等价；浏览器还需权威随机，防重复点击重抽。
9. `player=tool.lastUser ?? Game1.player`用于掉落上下文，但经验/秘密纸条等多处又直接tool.lastUser，仍可能空引用。网页应明确非空actor来源，拒绝无效工具事件并保留改进依据，不把崩溃复制过来。
10. 源掉落位置在部分分支Y使用width/2而非height/2，渲染/碰撞尺寸则各取宽高。自定义非方形巨型需要记录这个源偏差，正式可将物品落点适配为真实中心，但不能无声改过仍称逐字等价。碎裂粒子在整个矩形逐格生成，若width/height均≥2还在x==0或width-2、y==0或height-2增加半格偏移粒子。
11. 碎屑 `resource:false` 只是视觉，不是木材产物。实际items走Debris对象/散落拾取，不是源直接塞背包；若本产品采用自动入库需说明交互差异、容量与资源守恒，避免动画完成回调再发第二份。

## 数据目录与自定义渲染

本次仅为确认依赖读 `GiantCropData.cs` 与 `GiantCropHarvestItemData.cs`，不将其独立文件列为已完成迁移。

`GiantCropData`：FromItemId、HarvestItems、Texture、TexturePosition(default0,0)、TileSize(default3,3)、Health(default3)、Chance(default0.01)、Condition、CustomFields。`GiantCropHarvestItemData`：继承通用条件产物，新增Chance(default1)、ForShavingEnchantment(nullable)、ScaledMinStackWhenShaving(default2)、ScaledMaxStackWhenShaving(default2)。通用物品生成与条件系统也必须逐项适配，而不是简单硬编码“巨型南瓜掉15南瓜”。

绘制使用TexturePosition和尺寸width*16、(height+1)*16原图集区域，4倍显示；世界坐标上移一格，遮挡深度取实体底边。构造时复制数据尺寸到实例，而draw每次重新读数据尺寸，热更目录可能令碰撞与外观不一致；新目录失效/实例重建策略应有明确验证。缺数据的错误纹理仍可显示未知巨型，不等于自动删除其状态。

目前没有符合这些要求的新巨型素材。需要与现有温柔2D方向一致的巨型作物图、受击摇动、碎裂/落物、人物挥斧、接触阴影与库存物品图；自定义长方形至少一例验证视角、深度和点击范围。使用Lux3D/Blender或合法现成素材时保留任务/源文件/授权，生成概念大图不能计为可交互素材完成。

## 下一正式接入顺序与验收

1. 建立数据归一化、产物→有序候选索引、实例状态和矩形占用，先用自有南瓜目录验证；不要把全部巨型内容重定义为一种固定3×3。
2. 在farm跨日同一快照按源条件检测并合并，土壤保持、普通植株消失、巨型实体一次新增；同步占用/碰撞/点击与建造校验。用户允许旧游戏档重置，可选择明确新版schema，健康数据不读取、不删除。
3. 接真实斧工具与人物动作、分次生命/摇动、实际落物库存或拾取、最终碎裂、一次性移除；然后补齐自定义drop、附魔、技能/任务替代配置。没有这些依赖时逐项维持待实现，不以默认无附魔/技能0包装成完整覆盖。
4. 最后完整自定义尺寸、目录热更/缺失、成套资源与视觉验收；联机同实体revision/命令幂等和权威RNG不能由本机测试代替。

验收应包括：多候选顺序/概率0与1/确定随机、锚点成熟而邻格未熟的源行为、同产物不同种子、缺格/错产物/矩形非方形/重叠候选、清crop不清土壤/水态/肥料、跨日失败无半合并、生成后不可穿行/不可在内建造、非法工具不扣血、升级伤害整数边界、最后不足power的实际扣血、削木与最终同时掉落、数量上下限/品质查询、条件未知拒绝、自定义纹理/缺图、单次挥斧不多次结算、碰撞正确释放、旧游戏重置不影响合成健康记录。当前本批为文档解析，未执行上述运行验收，也未将文件标为接入完成。
