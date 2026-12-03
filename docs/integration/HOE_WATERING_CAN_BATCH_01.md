# Hoe / WateringCan 执行核心与农田事务桥（第 1 批）

本批完整读取两个本地源文件，逐成员转换为可执行纯核心，提供现有农场开垦/浇水事务计划。**尚未宣称两个文件完整正式接入**：主端保存水量、按住释放、人物动作与补水区域需 root 接线。无新预览、无第二库存、无健康积分写入。来源许可沿现有本地源码审计，不把反编译代码称为开源授权。

## 源与校验

目录 `../StardewValleyDecompiled/Stardew Valley/`，SHA-256：

| 文件 | 行数 | SHA-256 |
|---|---:|---|
| StardewValley.Tools/Hoe.cs | 115 | f20424cd8d572b644250a1ec85764e213a5e7e06857e97c4409cfa120a54c40b |
| StardewValley.Tools/WateringCan.cs | 242 | 6a9c47ae4c248ffad66581001e0ff6fc12787904204bd1f4662b54ed47a5a0f9 |

关联实际读取范围：Tool.cs 588–610、614–792、957–1130；Game1.cs 12566–12601；Farmer.cs 6857–6930。完整文件 SHA：Tool `edbd5744301a62f3c1fb46ba7e146f6269fb2908e465ab277e86f47196558158`；Game1 `3a69f7a5d31fe437cf269c427a2f54ff689afe5014f6b2cf53dda871147fe683`；Farmer `675f50863e1488fc0edb3eb2e23db0d17422eecde5db78c023a0b750b899630c`。关联范围只按已读方法登记，不算全文件完成。

## 逐成员对应

Hoe 共 4 个成员（构造器 1、方法 3）：

| 源行/签名 | 执行对应及真实语义 |
|---|---|
| 11 Hoe() | createSourceHoe：基础 index21/menu47，不可堆叠 |
| 17 MigrateLegacyItemId() | sourceHoeLegacyItemId：0–4 五档、其他回退基础 ID |
| 43 GetOneNew() | copySourceHoe 返回全新基础锄头，未虚构复制升级 |
| 48 DoFunction(location,x,y,power,who) | useSourceHoe：generated mine 仅覆盖耐力 power；面积使用 who.toolPower。先 terrain action 后 continue；普通 object 成功才移除，Crafting 且 fragility!=2 才掉物。Diggable gate、矿井 All 掩码/77377 除外、其他地面排除人物掩码和 passable；实际掘土/埋藏物检查/粒子顺序保留。DirtHoed 在 Diggable 成功后即累计，包含被阻挡格，不用成功开垦数替代源统计。 |

WateringCan 共 13 个成员（构造器 1、行为属性 2、方法 10），另字段 4：

| 源行/签名 | 执行对应及真实语义 |
|---|---|
| 15/18/21/23 四字段 | bottomless=false、emptyCanPlayed=false、max=40、waterLeft=40，水量允许源扣减产生负数 |
| 25 WaterLeft / 37 IsBottomless | createSourceWateringCan 保留真实字段，纯状态替代 NetInt/NetBool |
| 49 WateringCan() | createSourceWateringCan：273/296、基础 ID、不可堆叠 |
| 54 initNetFields() | 数据字段保留；升级变更通过 changeSourceWateringCanLevel 执行。Netcode 注册属于引擎桥，尚未联网复刻 |
| 65 MigrateLegacyItemId() | sourceWateringCanLegacyItemId 五档及回退 |
| 91 GetOneNew() | createSourceWateringCan() 基础新实例 |
| 96 GetOneCopyFrom(Item) | copySourceWateringCan 复制水量/无限水、基础工具配置，empty latch 重置 |
| 105 OnUpgradeLevelChanged() | waterCanCapacity / changeSourceWateringCanLevel：40/55/70/85/default100，只改上限，不赠送补水 |
| 127 drawInMenu(...) | wateringCanMenuPlan：附魔偏移-4否则-12；附魔不画水条；原比例宽度48/高8、bottomless紫色。输出绘制意图，不引用原图标 |
| 137 getDescription() | wateringCanDescription：基说明+附魔段；文本排版本地 UI adapter |
| 142 DoFunction(...) | useSourceWateringCan：补水优先，满壶且不耗耐力；water>0或附魔才逐格 terrain/object/location（不移除对象）；扣 power+1，与覆盖格数不同。bottomless 仅免扣水，不绕过 empty gate；附魔仍可扣成负数。源飞溅/30水珠顺序、随机与方向、jitter/sound/empty emote4/latch保留 |
| 222 CanUseOnStandingTile() | wateringCanUseOnStandingTile 恒 true |
| 227 tickUpdate(time,who) | tickSourceWateringCan：本地键盘/鼠标/手柄三者全部松开才清 latch；远端每 tick 清 latch |

统计口径：字段不算行为成员；关联 Tool/Game1/Farmer 方法不重复计入上述两个文件。

## 真实手持动作依赖

`charged-soil-tool.mjs`：

- soilToolTiles 严格源顺序，原 power0..5→1/3/5/9/18/25 格；九格在近端三行展开，18格按原列表逆序向前偏移3；25格中心在目标前2格。世界自身48px格由宿主映射，核心 source x/y 保持64px，不能直接拿世界像素除64。
- beginSoilTool：先 Halt/Update；基础工具立即 EndUsingTool。升级水壶水边补水动画2帧250ms、空壶结束、普通持壶 jitter .25；锄头/水壶四向起帧保留。
- holdSoilTool：使用 Game1 原600ms×AnimationSpeedModifier 计时，首次轮询只设置计时，下一 tick 递减，一 tick 至多增长一级；达到 upgrade+Reaching 上限停止。来源 Farmer 的颜色、jitter、前两级锄头帧。输入时间应是源 elapsed.Milliseconds 等价 tick 分量，宿主不可拿离线时长补蓄力。
- releaseSoilTool：swingTicker+1、停止 jitter、锁 release；锄头8×60ms，水壶3×125ms，体力<=0速度乘2，源四向帧与有水音效条件。引擎在动作结束时才恢复移动，核心没有提前解除 using。
- 目前只动作意图；人物贴图/骨骼映射、tool attachment、动画结束 DoFunction 的时机由主端接，不假称已展示原动画。共用 Tool.base.DoFunction 只发意图：随机多人种子/怪物伤害需要现 combat adapter，未伪造打怪结果。

## 正式事务接线 API

`source-soil-tool-host.mjs` 导出：

```
initialSourceSoilTools() → {wateringCan:{waterLeft:40,isBottomless:false}}
validateSourceSoilTools(ledger)
planSourceSoilTool(farm,
  {tool:'hoe'|'wateringCan',tile:{x,y},toolPower:0,facing:0..3,power:1},
  {world,wateringCanState,emptyCanPlayed,farmingLevel,isEfficient,
   hasEnchantment,reaching,actor:{position,boundsBottom,tile},rng})
→ {command:{type:'tillSoil'|'waterPlots',plotIds}|null,
   wateringCanState:{waterLeft,isBottomless},emptyCanPlayed,
   sourcePlan:{tool,tiles,operations,effects,staminaCost,...},diagnostics}
```

`world.plotAt(tile)` 必须返回现有地块 ID（或 null）；`terrainAt` 返回实际树/草等 terrain，若无则桥自动将现 soil.tiles/legacyPlots/plots 当真实土壤；`objectAt`、`canTill`（现所有道路/房/花/树/资源块/地图边界 gate）、`canRefill` 必须接真实地图。非土壤 `performTerrainToolAction`、object action 必须显式注入纯事务计划，不返回默认成功。埋藏物未有真实掉落表则返回 diagnostic `BURIED_ITEM_TABLE_NOT_INTEGRATED`，无凭空赠物。外部 location watering action 可注入，当前农田无额外 location side effect。

宿主去除已湿地块，不将源允许的重复浇水变成现 waterPlots 的 ALREADY_WATERED 报错。重复浇地或空地仍按源扣水；零个新湿地块返回 command:null。**null 不等于不保存水量**：补水/空挥仍有工具状态变化，必须同 farm CAS 保存。源负水量是合法，不截断为0。工具升级等级来自真实 farm.tools；host 拒绝未拥有的 power，不发升级/附魔权限。

建议由 root 新增 capability `supportsSourceSoilTools`、惰性保存 waterLeft/isBottomless 的版本字段；emptyCanPlayed 是会话状态，不每帧写存档。load 只读；旧客户端拒未知版本。现有 tillSoil、水作物质量/生长事务继续使用唯一 farm 库，不访问健康数据。收费升级本批不开放，完整每档渲染/蓄力/容量正式效果接好后才可收费。

## 一次必要合成证明

Node 合成链通过：升级1锄头真实 begin→两次600ms计时→power1→三格开垦；同三格土壤水壶 waterLeft1 以 power1 浇三格仅扣2成-1；移到真实 canRefill tile 补至升级1容量55；返回现有命令，输入 farm 未变。并检查面积1/3/5/9/18/25、release锄头8帧。未跑浏览器/扩展矩阵。正式存档写入和真实玩家操作尚待主端接线验收。

## 第 1 批接线补充：现主端定位与独立触屏桥

只读核查当前 main.js（接线前基线）：selectTool330–334 / useSelectedTool335–341；canvas pointerdown440–446、pointermove447–450、pointerup451–461，cameraGestures464；动作及锁内校验584–598，preflight599–627，action629，旧邻域范围637–659。context 选项300–309，普通 quick 按钮391实际隐藏，不能只给该 hidden 按钮绑定就宣称用户能用。tool-upgrade-view.mjs 维持 available:false。

新增 `source-soil-world.mjs`：sourceSoilTileForPoint / sourceSoilWorldPoint 做48px世界与源tile映射；sourceSoilFacing 四向；createSourceSoilWorld 接真实 canTillPlot、terrainAtPlot、objectAtPlot、canRefillPoint 回调。canTillPlot 必须复用以上 preflight 里的所有占地 gate，并由保存锁内最新快照重建。旧 field-1 等非齐格田块通过 activeLegacyIds+legacyPlots 映射，anchorPlot 优先保证操作选中田，不误造新的 tile-ID 重叠田。原旧地块64/58间距与新48格不同，多格效果需主端预览实际返回的 ID，不能展示假齐格预览。

新增 `source-soil-input.mjs`：createSourceSoilInput(existingButton,{getContext,onBegin,onPreview,onRelease,onCancel,onError})，只绑定**实际可见的 context 动作按钮**或选用中的工具动作按钮，不绑定 map canvas，避免把拖镜头当蓄力。getContext 返回 {tool:真实createSourceHoe/WateringCan状态,targetId,revision,facing,canRefill,stamina,swingTicker,...}；无可操作上下文返回 null。基础0 pointerdown即release；升级按住，Phaser update 中 input.tick(delta) 走源600ms；pointerup释放；移出/丢capture/隐藏/blur/cancel不提交。onRelease 得 {context,state,toolPower,isCurrent}，必须在现 playFarmAction 完成的锁内再次确认 isCurrent、修订、站位及占地后提交。input.cancel() 同时使已发动作 token 无效；pending promise期间拒重复。

不生成更多底部按钮；现浮动context可复用这一控制器，关闭context时destroy。onPreview绘制源 tilesAffected 的实地格，onBegin/Release只转人物动作意图，无假原素材绑定。键盘可对可见按钮触发普通click（基础power0），不会额外产生第二份click操作。自身不写任何存档。仅一次双模块 import 启动检查通过；未跑第二轮合成矩阵。主端接线仍由 root 完成。

正式 store world 补充：`createSourceSoilWorld(farm,{buildings,roadTiles,playerPosition})` 从实际保存快照生成阻挡；回调工厂更名 `createSourceSoilWorldAdapter`，正式 store 不信任 caller 提供的自定义空 world。房屋迁移位置、原/玩家道路、原/玩家树、果树、花株与采种保留地、家具、开放门的占地、草簇、巨型作物、已存矿石及真实无冲突候选均复用现有 helpers。候选初始化只在内存，冲突不挡，不启动矿石存档。`world.assertTarget(tile)` 要求有效世界内锚点且人物距离<=2×48，范围只限制锚点，远端蓄力格仍依源处理。

公共池补水复用现 cast-water 的精确标记实水区域；该区目标与现南岸钓鱼标记630y有126px左右距离，主端应让玩家走近真实岸边后补水，不能默默对整块草地补水或对所有工具放宽距离。root farm保存继续outer schema5..10附加sourceTools能力guard，不为工具强制初始化渔业/草地字段。

## 主端正式接入补记

farm-calendar 已增加 supportsSourceSoilTools；首次成功工具操作在现 schema5..10 同快照保存 sourceTools.wateringCan，不强制初始化其它系统。旧客户端拒绝该字段；启用后旧直写 till/water 入口拒绝绕过水量。内部用真实建筑/道路快照与原 CAS 校验重建 world，目标地面96px，只有实际公共池水补水目标可达160px（南岸安全站位距离实水约126px），未放宽普通工具距离。旧田块按实际 source cell 映射，避免半格边界漏配。

main 基础锄地、浇水已走 sourceSoilTool；旧9格邻域对这两项停用，基础工具仍一格；水壶空时引导池边。公共池钓鱼界面按需出现装满水壶入口，无新增常驻HUD。蓄力按钮桥与高级工具仍未正式启用，未开放收费升级；当前人物继续现有实际动画，不宣称所有源动画已匹配。

唯一正式存档守恒链 `/tmp/couplefit-source-soil-farm.log`：真实土地开垦→水壶40减至39并湿润同一格→南岸对实水补回40；旧直写浇水拒绝、旧能力客户端拒绝、健康哨兵保持。生产构建 `/tmp/couplefit-source-soil-build.log` 通过。主端新入口尚未做完整手动体验，不能称触控及全部美术验收完成。
