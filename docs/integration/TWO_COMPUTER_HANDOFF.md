# 双电脑逐文件适配交接

最新目标：将所有已有修改和适配模块正式整合，暂停新增解析。统一按 `CURRENT_INTEGRATION_GOAL.md` 和 `EXISTING_MODULE_INTEGRATION_QUEUE.md` 推进；不能只提交适配文件就称为完成，也不能让另一端继续扩大解析积压。当前保持主 agent 单独工作。

## 最新安排：单 agent 先完成已有模块接入（2026-12-04）

用户已要求停止四 agent 并行。当前仅主 agent 工作，暂停新增解析批次，优先完成实际入口、统一资源与数据事务、交互、保存和必要验证。此安排覆盖下文历史并行分工，不代表取消最终完整产品目标。

未提交的 Social/Profile/Bundle 文件保留，完成程度需重新核查；不因已存在文件便计作正式接入。进度页默认查看已有模块待接入积压。未经用户再次要求，不重启子 agent。

2026-12-03。本文件更新本轮分工；历史宠物端若仍在工作，保留其银渐层素材所有权，不重复生成。

仓库：https://github.com/DantyAA/CoupleFit
整合分支：`codex/handoff-20261202`。以 GitHub 实际可取回提交为准，不使用尚未推送的 SHA。


## 2026-12-04 当前共享接口与所有权

另一台开工前先fetch并merge远端整合分支HEAD；已确认历史基线d503a1d57128df77deeee68125e4ab666ecc9c7d已在GitHub，后续以实际可取回HEAD为准。本机继续拥有物品注册/Item/Inventory/标签/制作配方核心及machine/farm/main正式接线，请另一台不要重复实现或覆盖。银渐层素材仍由原宠物分支维护；钓鱼端保持原领取范围，公共物品类型/实例接口变更先反馈主端。

主场景已启用supportsItemInstances:true：机器变体只进入同farm.itemInstances，不同时发计数产物。别把不同品质、风味、颜色、modData压成ID计数。库存满时必须保留机器产物。使用project-item-registry的真实O/BC目录；未知其他类型/贴图/鱼价不能补假内容。现草莓源Jelly链已接通，其他风味工厂尚需真实模板与生产入口。

本批进一步接入ItemRegistry/ItemMetadata/Parsed类型接口与CraftingRecipe；机器和合作厨房复用真实配方扣料计划，仍各自保留加工/烹饪工序。详见REGISTRY_CRAFTING_FORMAL_BATCH_01.md。CI以GitHub实际run为准，启动过或仍在运行不等于全绿；已通过的相关检查不无故重复全量运行。

## 用户最新纠偏：两台电脑都必须逐文件对应

两端都先解析领取源文件的每个行为方法及依赖，再逐项适配到当前程序。每个方法记录源路径/方法名、原有行为、目标位置、接入状态、验证与缺口；只列文件名或做相似小游戏不算该文件转换完成。任何简化或产品差异必须明列，不能默默删去原流程。

暂停扩展新的独立演示，优先补齐已领取文件的方法对应表和正式接线。鱼塘固定4容量、季节积分繁殖的当前规则并不等同原文件的人口门槛、请求物品、产物表与每日更新；鱼缸固定3槽也不等同原文件按物品类别计算容量、装饰与动态鱼群。两端必须将这些差异明确列为未完成，不能将新简化规则称为完整移植。

另一台每批开工前先合并整合分支，更新自己六个文件的处理记录并提交；整合端审阅后更新总台账。共同以 `/integration-progress.html` 展示的逐文件台账为依据，状态只允许随实际证据推进。完整目标仍是全部1078文件有处理结果及对应内容接入，不将少量系统缩小为最终交付。

## 首次获取

```sh
git clone https://github.com/DantyAA/CoupleFit.git
cd CoupleFit
git fetch origin
git switch -c codex/fishing-port origin/codex/handoff-20261202
npm ci
npx playwright install chromium webkit
python3 -m zipfile -e reference-inputs/local-game-source.zip ..
npm run dev
```

若已有仓库，先提交自己的修改再 fetch/merge，不能 reset 覆盖他人代码。解压目标若已存在，先核对清单并选择新的空目录，避免覆盖本地修改。归档包含用户指定目录的源文件、工程及依赖 DLL，不是浏览器可直接加载的库；包的 SHA256 见相邻 manifest。解压后运行 inventory 脚本输出到临时文件并核对输入 SHA，不覆盖已有处理台账。

## 目标与验收

全部源文件要有处理结果并覆盖完整对应玩法，运行时保持 CoupleFit 当前 2D 画面，使用统一风格的自有或合适授权素材。夫妻科学减脂评分仍是产品核心，游戏经营数值不能替代健康评分。所有状态转换、存档迁移、资源守恒、动画、触控和联机要分别有证据；未接入的独立模块不能标记整个系统完成。

每文件记录来源路径/哈希、分析结果、实际目标文件、依赖、接入位置、验证与剩余工作。图标与动画记录源模型/许可、生成或 Blender 渲染脚本、帧序列、运行时资源映射和实际场景截图。先查适配的成熟开源方案，缺口才补实现，保留来源与署名。

## 本机整合端

负责 `game/main.js`、土地/作物、建造与室内、现有存档适配、统一物品和资源接口，以及现有健康入口。负责整合与运行验收，不把他人整个文件覆盖回来。

## 第二台电脑：钓鱼与鱼塘

领取清单 `second-computer-files.json`。按其中每个来源文件分析、实现与测试；`FishingRod`/`BobberBar` 与鱼塘数据、鱼塘行为分别适配。列表是文件工作范围，不表示已实现或允许直接运行原引擎代码。若发现遗漏的依赖，先列出接口并通知整合端，不能自行扩到共享文件。

允许创建/修改：

- `game/ported/fishing/`：无 DOM/Phaser 依赖的纯规则、数据和明确状态命令接口，以及单独的可接入场景适配文件。
- `tests/ported-fishing*.test.cjs`：确定性合成测试，随机数/时钟可注入，覆盖成功、取消、失败、重入和数量守恒。
- `assets/2d/fishing/`、`scripts/render_fishing_*`：统一风格渲染资源与生成脚本；不重新生成银渐层。
- `docs/integration/fishing/`：逐文件处理结果、接口契约、独立素材来源清单及实际截图。

不能直接改：`game/main.js`、现有农场/建造存档、健康页面、cloud.js、数据库迁移、依赖锁文件、全局来源清单及其他人拥有的素材。需要共享接口时提交契约和小范围补丁建议，由整合端接线。不要另建健康积分或共享资源权威；钓鱼得物通过整合端事务提交，取消不消费、不发奖励。鱼塘建造、库存和产物写入需由整合端原子适配。

第一批交付必须是一个能实际驱动交互的钓鱼状态流程与接口、对应测试及至少一组可用图标/动作资源，而非仅有分析文档或未调用的代码。用合成数据独立运行验证，明确尚未接入主场景的部分。

## 双向合并

每个可运行模块提交并推送 `codex/fishing-port`，回报完整 SHA、改动文件、运行命令、结果、截图及已知缺口。整合端 fetch 后检查差异，merge 保留祖先，解决冲突并验收后推送整合分支；另一台再 merge 新整合提交，开始下一批。每次开工前检查更新，跨一批工作未合并即先同步，不长期平行修改共享代码。禁止 force push 或清空健康数据。

当前测试适配仍有未提交改动，整合端会单独保存并标明验证状态；不能把 working tree 全部提交后声称全绿。GitHub Actions 完成结果以实际 run 为准。

## 本次未完成回归的明确状态

本次交接保存的测试迁移是待验收工作，不改生产代码：基础农事6项、作物/背包/草莓22项、园艺8项已分别实际通过两平台验证。其后旧测试迁移到上下文操作，Android 农事取消/写锁组一次运行14通过、2失败、5未运行；两失败分别是新增改目标移动后角色可见性的测试判断及帮助取消浇水后重新打开目标操作。前者已修改等待走路结束再检查，尚未复测；后者仍需定位，不能认定只是测试错误。其他迁移过的建造、旧土壤与跨标签测试只做语法检查，尚未运行。相关文件随提交保存以供接续，不代表全部测试通过。

## 首次双向整合已发生

整合端已真实合并钓鱼端 c37213e 及鱼塘端 1e70534，保留 Git 祖先。主场景新增 fishing-attempt.mjs 将会话绑定原鱼篓的 pending 与 revision，收线完成后才在共享锁内入账；reel-session.mjs 新增可选 biteDelayMs 对齐原鱼竿咬钩时间，原预览默认路径不变。另一台后续先 merge 最新 origin/codex/handoff-20261202，避免覆盖该参数与正式接线，再继续自己的鱼塘/鱼缸文件。主场景、鱼篓版本及建造事务继续归整合端。鱼塘尚未正式接线，不得在预览中直接调用真实存储分写两个键。

## 作物阶段存档接口更新

整合端主场景启用 `createFarmCalendarStore({supportsCooperativeKitchen:true,supportsCropLifecycle:true})`。首次成功农事操作将农场schema3升级为4，新增每株lifecycle，详见 CROP_BATCH_03.md。第二台若需要读取农场日期，应通过宿主提供的已加载快照；不能用未声明能力的存储客户端覆写schema4，也不能绕过校验删掉生命周期字段。钓鱼端继续拥有独立规则文件，主场景与统一事务仍由整合端处理。

## 交互与开发存档的新指令

用户再次确认以 StardewValleyDecompiled 对应的交互流程为准：手持物/工具、目标、条件和状态驱动操作；当前按钮允许随该流程替换，再作网页/触屏优化。不要让旧按钮布局反向限制玩法。原版素材和引擎接口仍须按实际项目适配，不能声称 C# 可直接在网页运行。

用户已允许删除或重置旧游戏开发存档，旧农场兼容不再是推进前提。该授权不包括夫妻健康记录、体脂截图和减脂评分数据，不允许 localStorage.clear 或清空数据库。可按需要重建游戏数据，仍验证新资源事务和读写正确性。

## 滚动接入规则（用户 2026-12-03 最新指示）

不要等待全部文件解析结束：每交付一个可执行模块，立即按其宿主契约推进正式接线，再做对应验证。并行解析与接线同时进行。纯核心、独立试玩、正式场景接入及完整验证必须分别记账，不能用方法表或测试数量代替玩法完成数。

本轮已合入另一电脑 `045eaadf7df2338f94b7490029fc02353d5d1f93`，六份渔业逐成员台账已接入实时进度页。新增 ResourceClump、Fence、GiantCrop 三份可执行核心；整合端联跑三核心及渔业共 85 项 Node 测试通过。ResourceClump 立即进入正式建筑账本接线，其他核心不因等待而标记完成。银渐层仍复用另一分支，不重复生成。

滚动批次后续：ResourceClump现已接正式地图与建筑schema10，121项相关规则测试+56项室内/厨房/土地回归通过，双手机实际开采8/8通过。开启 `supportsResourceClumps:true` 才能读写新版建筑；另一开发端务必先合此批，再继续改同一建筑账本。不要把schema10降回9。围栏/巨型作物仍未正式接入。

用户最新优先级：逐文件转译并完整接入优先，减少重复测试与非关键回归，不等待批量解析结束。保留必要启动/守恒/误写检查；不要降低既有断言或将未验证模块标完成。双方按此调整工时分配。

本批继续已接玩家普通树(schema12、树木真实生长/摇种/多击/落地结算)及室内盆栽(farm schema6，与作物库存同写)。正式端需 supportsTreeLifecycle / supportsIndoorPots，不能用旧端降级写回。已合入渔业端 c675164；渔业新增场景/管理/产物组件已合并但正式设施整体仍待接线，勿仅因合并标完成。果树核心已交付待正式接线；Grass/Bush仍由各自agent编写，未完成草稿不得一起提交。玩家树、花盆各只做一条必要真实操作检查，沿用最新快速转译优先级。

## 最新滚动状态（2026-12-03，接线优先）

主端已提交树木/果树数据层 9 个来源文件，进度页新状态“数据层已转译并接线，完整玩法待补齐”。当前台账 85/1078 有处理记录，其中仅 2 个枚举文件标为完整接入；其余缺口必须按台账继续，不把 schema 字段转译冒充整个玩法完成。普通树、室内盆栽、茶苗与玩家果树已进入正式宿主；Grass 已接草种、镰刀、储草仓、动物导航吃草的 farm schema8 同快照事务；GiantCrop 已接真实南瓜田过日转换和多击斧收获（schema9，保留草/茶/盆栽）。通用掉落及ALL_ITEMS/RANDOM_ITEMS已由树/果树正式消费。其余物品域查询、机器数据与加工在并行补齐。

双方继续按用户最新要求：优先逐文件可执行转换并当批正式接线，只做必要启动、资源守恒和防误写检查，已有证据不重复跑矩阵。第二台继续拥有渔业路径，先 merge 整合分支再开始新批；不得修改主端正在整合的 main/building/farmcalendar。健康评分与私人数据保护要求保持。

CI补充：d1b56de 的Actions失败两项已定位并在负责层修复：本机silo占地从旧共享家具目录中分离（保留实际导航），建造读取跨key数据时优先识别本次建造revision冲突。仅原两失败项重跑通过，不改断言，不修改SQL或真实数据库；全CI需以新提交实际结果为准。

最新整合（2026-12-04）：已合并渔业端2799b5657ef0f07b520b9cf31813121507593db3的7提交（merge ce06e5d），公共池塘真实水点/蓄力/遮挡/浮漂/鱼种收线已正式接线并经单实际流程证明。鱼塘设施账本与面板正式交易仍待接，不能仅因组件合并标完成。工坊内部schema2共用MachineData生产，不保存旧并行job；动物内部schema2将品质索引与产品总量同farm写，外部消费者须在保存前同步索引。main/farm写端继续整合端所有。另一电脑先merge最新整合分支再领取新渔业批次，勿覆盖上述能力参数。

2026-12-04进一步接线：farm schema10已把鱼篓/养殖塘/展示缸/鱼卵合成一个写入，旧鱼keys严格只读指纹；supportsFishery与supportsFishFacilities为新writer能力，室内鱼缸schema4只在真实制作升级。动物内部schema3工具购买/品质收取同farm保存，所有writer需supportsAnimalHarvestTools。FishPond扩容/鱼卵加工、动物孵化、工具数据正在下一批；不要将这些计划算作已上线。

## 2026-12-04 滚动接入补记

整合端现已正式接入统一水产库存、鱼塘扩容/鱼卵加工/销售、室内鱼缸、动物工具与schema4孵化繁殖，以及源斧头/镐dispatch。另一台开工前先合并最新整合分支，不覆盖这些宿主。最高优先级仍为逐文件转译并立即接入，减少重复测试，只保留必要构建/守恒/防误写。所有整体类未完成分支仍留台账；完整进度不按处理记录数冒报。

2026-12-04 后续整合：农具sourceTools是outer5..10能力保护附加字段，启用后水/土地写入必须走sourceSoilTool；旧未知字段客户端拒绝，另一端先合并再读写。source鱼塘内部4已改直接成鱼繁殖与源日生产、旧鱼苗一次性守恒迁移。CI b0e9b4e两项面板反馈用例因固定DOM序号过期而失败，已按role=status定位、补真实dataset模拟，保留所有断言，两条定向通过；全CI仍以最新run为准。

## 2026-12-04 快速接线批

主端已合并 main e0dddeff2e1f42698ecc81784417ebeb8a757c08（合并提交 0c6d8dd），保留 actor-bound 宠物接口和账号隔离，同时接入另一端减脂证据、同意和确认流程。没有执行生产迁移。后续优先逐文件适配和即时接线，减少重复测试，仅做变更必要检查。

本批台账 147/1078 有处理记录，不是147完整玩法。墙地定义接入现六个装修选项；Furniture/ISittable 与 ErrorTool/GenericTool 核心已入库但待正式主流程接线，各自剩余依赖看对应表。另一台电脑接续前先 fetch 并 merge 当前 handoff 分支，不重复改这些归主端所有的文件。

### 家具桌面与定义后续批

本批继续由主端拥有：furniture-source-host、interior-layout、project-tool-item-provider 和 ported/items 帽/裤/衫/饰品定义。实际桌面事务已消费源 DropIn/PickHeldObject；ErrorTool仅诊断工厂接线，不发装备。四份真实新类型源进入台账，总151/1078有处理记录，不是151完整接入。没有ClothingDataDefinition/RingDataDefinition源文件：前者是Pants/Shirt两份，后者戒指构造在ObjectDataDefinition，不为不存在的文件凑进度。

坐下/坐姿/起身所需2D动画尚未有，kinemiq CC0 GLB未retarget/render；另一端不要同时改家具scene或伪装站立帧成坐姿。宠物继续由宠物分支负责，健康记录与数据权限继续保留。

## 任务批归属与同步

主端继续拥有 ported/quests/*、quest-journal-host/view、farm-calendar-store 与游戏菜单入口。当前基于 f68810a 追加自有长期委托：真实收获/手作台完成后进度同农场快照保存，经营币显式领取一次，不触减脂/健康积分；原任务与剧情并非全接。台账160/1078有处理记录。另一端先保存再merge此分支，勿并行重做上述任务模块；宠物分支仍保持独立所有权，后续交流完整提交号。

### 采集/鱼获任务批

基于7bb42b6，主端追加ResourceCollectionQuest、FishingQuest、ItemDeliveryQuest三源核查（共163/1078有记录）。前两真实采集/收竿进度已接同farm事务；自有共同手记回收尾流程明确替代尚无NPC的交回，不伪造NPC。ItemDelivery仅纯适配。questJournal schema1→2只读迁移保留旧状态，新两项需记录后领奖。主端持有ported/quests与journal/store/view，另一端勿重复覆盖，先merge当前handoff再接下批。

### 合并主分支宠物记忆增量

同时合并main `1ae70bcb1bf566ff55c7e229766f04add35a877f`的3笔提交。保留本端健康入口/账号检查/导出加载状态与actor-bound云接口。发现原照护 `memories` 数组与新增首次/最近日期同名冲突，正式将日期存入 `companionMemories`：兼容另一端已保存日期对象，保留本端照护回忆数组，不丢宠物喜好或旧记录。新增浏览器断言仍严格检查六种动作日期、XP/币/资源账本不增加，并额外检查照护数组四种回忆；修复后单项Android Chromium通过。纯迁移守恒一项通过，最终构建通过；不把另一端60项基线当作本次全套验证。

### 交付与失物/讨伐批

基于dfbb3f1新增LostItem/SecretLostItem/SlayMonster三源适配，166/1078有处理记录，地图/战斗/NPC消费意图未接不能算完成。主端在ItemDeliveryQuest抽共享stackplanner，原NPC check保留；现共同委托簿仅明确项目receiver，可交3胡萝卜消费后领45经营币一次。journal升级schema3保持schema1/2旧状态；未新增存档键/钱包，不触减脂。主端拥有ported/quests、journal host/view、farm store，另一端先merge本批再接续，不重复这些模块。

### 委托日志与特殊订单数据批

基于2d631bc，主端拥有ported/quests和quest-journal导航/视图。原菜单切为源QuestLog的摘要→详情→返回/6条分页，领奖和交付仍在原farm事务，导航层拒绝claim防双发。新增QuestLog、QuestContainerMenu及7份特殊订单/公会数据共9源，累计175/1078有处理记录；容器和特殊订单数据未正式接入，不得标完成。详见QUEST_LOG_FORMAL_BATCH_01.md及逐源表。另一端先fetch/merge交接分支，不要重复处理这9源或覆盖手记入口。仍优先文件适配和即时接线，仅必要检查，健康数据不重置。

### 小岛多目标订单正式批

基于869cc6551baad485ecdb266699c508c7155b57d1。主端拥有special-order-host/view、ported/quests/{special-order,order-objectives,order-transfer-objectives,order-rewards}、farm-calendar-store、main与手记分类。新增19源处理记录，累计194/1078；原7份数据类型中4份接入实际自有订单定义/截止日期，不另计新文件。

实际同farm快照追加可选islandOrders schema1，启用supportsIslandOrders:true；旧客户端拒读，禁止丢字段降级。固定local-farm-participant仅本机，不能当夫妻账号或共享权限。周末筹备须3胡萝卜收获+4漂流木采集+1银光小鱼成功鱼获；不消耗这些物品，完成后60经营币明确领取一次。游戏周末截止，过期可重接，不扣物币，不按现实时间罚缺席。健康减脂评分/真实奖金均未改变。

实际锄地→种植→浇水/过日→收获+采集+cast/reel到最终领取一条必要检查通过；保存失败/重复领取/旧客户端/到期重接也在这条检查内。手机手记订单接单及切分类回看持久化一次检查通过。其余交付/捐赠/送礼、世界规则、非Money奖励、多人/原目录/地图美术仍未正式接入，详见各逐源文档；不要将194记录说成完整转换。另一端先fetch/merge后读写，不并行改这些模块。

同步记录：已在a2720d5合并另一端main 2a688218cdcc100b064adadf750ebe1d62407d7c（仅宠物陪伴云端迁移/SQL用例/CI/验收文档4文件，与订单无冲突）。原生git fetch超时后通过GitHub API获取缺失tree/blob并逐对象SHA与完整commit SHA核对，未用内容快照冒充同一提交。新增陪伴SQL在隔离PGlite中沿既有fixture/迁移顺序跑其现有用例一次，通过所有权/RLS、重试幂等、favorite版本、服务器日期及钱包不变断言；未执行生产迁移，未触真实健康数据。此同步不代表云端陪伴UI已接或真实部署已完成。

### 持久补给篮与菜单/增益批

基于5aceb5ce36182da85af130091a817e2c5f45d282。主端拥有quest-delivery-basket-host/view、journal入口、farm-calendar-store与main能力启用。可选questDeliveryBasket schema1是同farm快照真实容器，supportsQuestDeliveryBasket:true并需supportsQuestJournal；篮非空禁止直接deliver，确认消费篮中物品不再扣背包，45经营币另行claim。旧客户端拒读，禁止删除字段。关闭/刷新保留，操作与健康/评分无关。详情与一次必要守恒/手机检查见QUEST_DELIVERY_BASKET_FORMAL_BATCH_01.md。

新增InventoryMenu、SpecialOrdersBoard、BuffData、BuffEffects4源模型，198/1078有处理记录；Shops现8源已有实现，调查后直接复用未重复转写/计数。BuffAttributesData复用现有schema未重复计数。新4源均未正式游戏接入，不能标完成。另一端先fetch/merge后读写，不重复本批模块；继续只做必要检查，优先逐文件适配和实际接线。

### 料理整日效果与Buff批

基于9faae97e98cc5657d7a9eeee8c13da7acbb4954c。主端拥有food-buff-host、ported/buffs、inventory-view料理消费、farm/main/index/style中的效果接线。可选foodBuffs schema1需supportsFoodBuffs:true，当前日期校验且与料理consumeDish/advanceDay同农场事务；旧客户端拒读，禁止丢字段降级。

实际享用1份现有料理→food同ID替换→本游戏日屋外Speed1映射行走1.08→睡觉换日Clear，不叠加、不发健康积分或经营币。ENDLESS整日模式避免逐帧farm revision打断正在进行动作；限时计时宿主、装备/真实体力/战斗/专属吃饭动画/多人仍待接。local-farm-avatar不代表认证账号。1条实际farm守恒测试、一次手机175→189实际速度/刷新证明通过。新增4源，202/1078有处理记录；BuffsDisplay/Attribute仅VM未正式接入。详见FOOD_BUFF_FORMAL_BATCH_01.md。另一端先fetch/merge后读写，不重复本批文件。

### 天气与场景光源批

基于cbca6bd2f01b6add11a5d1ffa8d383ed0bafbfa9，主端持有ported/world/{location-weather,weather-debris,light-source}与source-weather-scene/main/weather。新增4源，206/1078有处理记录；LocationWeather、WeatherDebris、LightSource部分正式接入，CosmeticDebris仅模型。无新存档键/健康/钱包写入，当前晴雨规则不变；季节飘落物采用固定步源运动，已摆放灯笼采用源Draw计划和自有径向纹理。另一端勿重复覆盖，先merge本批；优先继续逐文件与即时接线，仅必要检查，见WEATHER_SCENE_FORMAL_BATCH_01.md。

### 实例背包格操作滚动交付

基于494a463，主端接入instance-slot-menu-host、farm instanceMove、inventory-view和main：源InventoryMenu左右点击驱动真实实例槽移动/取半/取1/交换。bankRevision+farm CAS同事务，无持久cursor，无健康或钱包写。StorageFurniture新源24成员模型一并交付但未正式衣柜接线，累计207/1078有记录。另一端勿重复这些模块，先merge本批；Chest/Bed/RandomizedPlant仍由本端agents并行，完成后另批立即交付，不等全批结束。

### 床/随机盆栽滚动交付与云接口差异

基于fc37a3981363f973847021aeb128cd6c88537863。新增BedFurniture(29成员)/RandomizedPlantFurniture(13成员)，209/1078有记录。床边通路已经bed-access-host与正式interior-layout统一校验；旋转坐标映射、旧堵床不误伤无关编辑，BED_SIDE_BLOCKED不扣家具。睡眠/睡姿/联网锁未接。随机盆栽仅模型，需自有分段图集。主端持有这些文件，勿重复。

main最新56b83adf42e1927031e069b9283dad5770db9df7的云端陪伴3提交已获取SHA核验，但merge因actor-bound接口与旧未绑定写法/fixture冲突撤回，不能称已合并。另一端需先基于本端账号绑定RPC/快照/账号变更保护对齐，再合入陪伴UI，详见BED_ACCESS_FORMAL_BATCH_01.md。无需重复云端SQL测试或部署生产。Chest agent仍在同一主端独占处理中。

### 箱子与地图模型滚动交付

基于696843ac3bc802793a29932c24cd081b45a67226。新增Chest(1390行/38显式方法+5属性/递归)、MapPage(370行/14行为)及WorldMaps目录6数据源，共8源，累计217/1078有处理记录。Chest复用Item/ManagedInventory，global/Junimo/分账明确单一inventoryRef，锁/世界/完整图集仍待实际宿主。MapPage复用新6数据类型，现真实农场概览与图像、位置求值/玩家小头像需后续接；原MapPage无warp或拖拽滚动，不能凭空称已传送或新场景上线。各批唯一纯证明与语法通过，未跑额外整套测试。主端独占ported/objects/{chest,storage-furniture,bed-furniture,randomized-plant-furniture}与ported/world-map、data/world-maps；另一端先fetch/merge，勿重复转写。不要将217记录写成217完整接入。

### 当前农场概览正式接线

基于bed819ad340a6e409797213d062400e1302fb4a1。主端新增farm-map-view.mjs/css，MapPage+6 WorldMaps数据正式消费自有当前farm region，217计数不重复增加。原菜单“农场地图”打开真实Phaser世界900×600快照/主屋池塘地标/本机角色位置，M/Escape关闭，不传送不写存档不改camera。没有联网伴侣位置。WorldMapManager/Region/Area/Position/Texture底层正在同主端agents补齐，完成后下一批替换显式farm providers；另一端勿重复这些模块。一次必要手机只读检查通过，截图与缺口见FARM_MAP_FORMAL_BATCH_01.md。

### 地图运行态6源即时消费

基于26d31661d43255d4739fa774e686ee12ed6e319a，新增WorldMaps运行态完整目录6源并立即进入farm-map-runtime，累计223/1078有记录，均partial-runtime-connected。管理器tick取Phaser frame；区域/纹理/地标/位置按源缓存与×4坐标消费实际单农场截图和local player，未知条件/地图/资产拒绝。Tooltip默认源factory需GetPixelArea映射后交MapPage。主端拥有全部ported/world-map和farm-map-runtime/view/main入口；另一端勿重复。其他场景/联网/原目录仍未接，见FARM_MAP_RUNTIME_BATCH_01.md；无新存档键或健康写。

## Priority update 2026-12-04 (both computers)

Highest priority: adapt and formally connect all 1078 files. Deliver each executable module immediately. Reduce redundant tests and expanding matrices; retain relevant build, ownership conservation and data/account safeguards. Report parsed/adapted/partial/full separately. Current chest uses same-farm instance bank; do not create another ledger. Main owns main/farm store/shared inventory; other computer delivers through explicit contracts.

## Placed workbench contract (2026-12-04)

Merge the actual integration branch HEAD before changing shared construction/item code. Fresh createBuildingStore readers must enable supportsWorkbench:true; unsupported clients refuse placed workbenches. Project workbench costs wood6/stone2, can move/reclaim, and consumes only authoritative instance bank plus real 8-neighbor storage chest slots under the farm lock/CAS. Exploration counts transfer into chests with a corresponding debit, not a mirror. New storage_chest_kit crafts from four driftwood and placement consumes the kit instead of four more driftwood. Source CraftingPage drives availability/craft; existing multi-day recipes remain unchanged. Do not duplicate these material or chest ledgers.

Remote main71d1da9 was reviewed read-only: new wish SQL increment has green remote CI; earlier cloud companionship still uses unbound calls and conflicts with root actor-bound account-switch protections. Do not overwrite cloud.js with the remote side wholesale. Keep this integration decision explicit until bound wrappers and their combined checks are ready; no production migration was deployed.

### Rolling sign delivery and priority, 2026-12-04

Highest priority remains all-file executable adaptation plus immediate formal integration. Reduce repeated testing; run only necessary build/resource/account safeguards. Current inventory: 239/1078 have processing records, NOT 239 completely integrated files. New WoodChipper, NetMutex, MultipleMutexRequest adapters are available but not formal gameplay/network. Do not duplicate these modules. Sign now has real placement, item/material display, independent generated board/icon rendering, reclaim and same-farm persistence. Fresh farm readers require supportsWorldSigns:true; preserve the capability guard. Continue machine/network provider wiring in small batches and update statuses only on actual delivery. Existing health scoring/data remains authoritative and unchanged.

### Wallpaper、ColoredObject、Lantern交付，2026-12-04

新增3个源文件完整逐成员适配，累计242/1078有处理记录。Wallpaper已即时接入现住所wall/floor事务，不新增收费或卷材库存；墙地选项常量抽至interior-finishes.mjs，原公开导出不变。ColoredObject与Lantern尚是可执行适配器，不等于染色渲染/随身灯具已上线。主端agents继续独占ported/objects/{boots,hat,clothing}.mjs，另一台勿重复解析。核心健康流程未改；保持先完成一个接一个、减少重复测试的优先级。

### 服装基础与加工正式消费，2026-12-04

Boots、Hat、Clothing新增3源，共245/1078有记录，仍是adapter-only：真实装备目录/装备槽/人物换装渲染尚未接，不能标“衣柜完成”。ColoredObject已被现果酱加工构造正式消费，保留原料/品质/颜色并由同一机器/背包事务保存；分层渲染仍未接。旧实例不被批量改写。下一批主端独占SpecialItem、CrabPot、Ring、CombinedRing的ported/objects适配文件，另一端请避免重复。最高优先级仍为逐文件适配与立即接线，不堆叠重复测试。

### 公共池塘鱼笼与4源交付，2026-12-04

累计249/1078有处理记录，新SpecialItem、CrabPot、Ring、CombinedRing已完整逐成员适配。CrabPot现正式消费制作/投饵/按游戏日捕获/收取；物品只流入原水产鱼篓或采集袋，同farm事务，未建另一套鱼库存。旧客户端必须拒写crabPots；能力supportsCrabPots同时要求统一水产。实际当前池塘两水格，项目独立三鱼目录/普通芦苇饵，源职业和多帧图集仍缺。SpecialItem/Ring/Combined仍adapter-only，不授予实际角色能力。

另一端main已查到de788dac5b3e8679decc3f9985cb7e28786bd0af，最新仅ACCEPTANCE文档；未覆盖本端actor-bound cloud，前述陪伴绑定接口冲突仍需正式对齐后合并。未部署SQL。下一批主端独占ported/objects/{tv,tank-fish,mini-jukebox}.mjs，请勿重复。

MiniJukebox另已冻结可执行适配，250/1078有记录；真实曲库、声音与队列尚未接，不标已播放。主端TV/TankFish/Phone三份下一批仍在独占处理中。持续以正式宿主接入与逐文件适配并行，勿等全目录解析完再消费。

### 鱼缸运动、天气与9源交付，2026-12-04

累计259/1078有处理记录，不代表完整接入259个玩法。TankFish正式驱动现鱼缸运动/边界/气泡，TV明日预报消费到现日历，均部分接入。Phone/IPhoneHandler/DefaultPhoneHandler、Torch、Mannequin为可执行适配器；IncomingPhoneCallData/MannequinData为数据适配，实际电话/装备/灯具宿主仍待接。主端继续独占 BreakableContainer、OptionsElement/Checkbox/Slider/Button、Slingshot 对应ported模块，另一端避免重复。

用户再次要求速度优先：逐文件适配与正式接线并行，每批立即更新实时台账；仅必要构建、守恒和防误写检查，不扩重复测试矩阵。main端actor绑定冲突仍未解，不覆盖cloud或假称已合并/部署。

### 设置基础、弹弓和容器适配，2026-12-04

累计265/1078有处理记录。OptionsElement/Checkbox/Slider/Button、Slingshot、BreakableContainer 六源已逐成员适配，尚未实际设置页/世界弹体/掉落事务接线，不算完整玩法。后续主端独占 OptionsDropDown/PlusMinus/PlusMinusButton、Projectile/BasicProjectile、Debris 对应ported模块，另一端请避开。用户要求减少重复测试已执行，每批仅一次必要证明及语法检查。

### 设置控件滚动接线，2026-12-04

累计268/1078有处理记录。DropDown/PlusMinus/PlusMinusButton已逐成员适配，尚未实装设置页。Element/Checkbox/Button部分正式消费到现方向键和视野按钮，沿用原界面及原生触屏/键盘；无健康/游戏存档写入。主端继续独占 Projectile/BasicProjectile、Debris、Options.cs 对应模块，另一端请避开。

Debris亦已冻结，累计269/1078有处理记录；实际世界碎片渲染与拾取同事务尚未接。移动CI增加同分支并发组，只取消被新提交取代的旧运行，不删除测试或降低断言；当前提交仍运行原完整CI。本批本机仅运行一次必要设置交互链与构建，未扩矩阵。

### 弹体与碎片基础交付，2026-12-04

累计272/1078有处理记录。Projectile/BasicProjectile/Chunk完整逐成员适配；弹弓扣料计划直接构造弹体，不再扣弹；Debris消费Chunk速度。均未标实际世界战斗/碎片拾取完成。下一批主端独占Options.cs、Pan/Wand/Raft、CosmeticPlant的ported模块，另一端请避免重复。

### Options核心与另一端CI修复复用，2026-12-04

累计273/1078有处理记录：Options.cs全2146行/35行为完成可执行适配，平台/网络/完整设置页尚未接。下一批OptionsInputListener/TextEntry仍主端独占。

远端main最新3701a587a16881fa591293886345057c7570e12b（父de788）增加移动CI镜像修复及云端星愿确认。主端已审阅该提交，单独复用其官方HTTPS Ubuntu镜像及APT有限超时、拆分安装步骤；保留本端npm ci锁定版本、原unit/mobile/PWA完整测试和45分钟上限。没有用main较旧Playwright1.51.1覆盖本端1.55.1，也没有覆盖actor-bound cloud。云端星愿/陪伴整批尚未合并，既有actor绑定冲突仍需对齐；不声明已部署SQL或完整合并。

### 输入与观赏植物适配，2026-12-04

累计276/1078有处理记录。OptionsInputListener/TextEntry、CosmeticPlant完整适配，仍adapter-only。当前主端独占OptionsPage、AdvancedGameOptions、Pan/Wand/Raft对应模块；另一端避免重复。实时页仍按实际状态展示，不把配置/绘制VM冒充完整界面与世界功能。正在取消本分支被最新版本取代的旧CI运行，保留最新版本完整CI；取消不记为通过。

### 探索工具、设置整页与文本核心，2026-12-04

累计282/1078有处理记录。Pan/Wand/Raft、OptionsPage、AdvancedGameOptions、TextBox六源完整逐成员适配；仍adapter-only，真实淘金/回城/木筏世界事务与完整设置页、IME尚未接。TextBox的源粘贴长度与Int32规则如实保留，没有改动健康体重表单。主端下一批独占KeyboardDispatcher、InventoryPage、HUDMessage/DayTimeMoneyBox；另一端请避开。每模块一次必要证明及语法，未扩大回归。

### 键盘与事件契约交付，2026-12-04

累计286/1078有处理记录。KeyboardDispatcher/InputButton/IKeyboardSubscriber/TextBoxEvent全成员已适配，TextBox真实适配器链可动态切换subscriber并保持粘贴→字符→命令→特殊键顺序；没有读取系统剪贴板。OptionsInputListener桥消费输入键名，TextBox消费事件/订阅契约，但尚未完整网页输入接线，仍adapter-only。下一批SaveGameMenu、InventoryPage、HUDMessage/DayTimeMoneyBox主端独占。

### 正式时钟HUD与背包页适配，2026-12-04

累计289/1078有处理记录。DayTimeMoneyBox日期/时间已正式消费到现右上角，保留同一游戏分钟、暂停和检查点；分钟补零为项目明确适配，中文星期为自有文字。实际手机尺寸截图和日历入口通过，未改写农场/健康记录。HUDMessage与InventoryPage仍adapter-only，背包装备/Cursor需要同快照实际接线。主端后续独占IClickableMenu、MoneyDial、SaveGameMenu模块，另一端请避开。

SaveGameMenu亦已交付，累计290/1078有处理记录。真实Promise/进度/失败/并发守护为适配器，尚未替换现游戏保存器，不写健康存档。下一批主端独占GameMenu、IClickableMenu、MoneyDial；另一端勿重复。时钟HUD实际手机尺寸与最终构建已通过；最新GitHub CI需以确切提交结果为准，不把旧版或取消任务记为通过。

MoneyDial已完整适配，累计291/1078有处理记录；仅显示动画，不建余额。HUDMessage三段英文彩蛋原文改为明确项目文案provider，阈值/去重/延迟流程仍在，未接实际彩蛋。下一批ShippingMenu、GameMenu、IClickableMenu由主端独占，另一端勿重复。

### Source menu foundations and formal notices, 2026-12-04

293/1078 source records. IClickableMenu and GameMenu are executable adapters; full project page wiring remains. HUDMessage now drives existing DOM toast/initial notice lifetime and alpha, with stable 60/120Hz behavior and protection for newer notices and blocking storage errors. No persistence or rewards are written. Icons/achievements remain unconnected. Actual mobile lifecycle and production build passed; no expanded matrix. Main team owns SkillsPage, ShippingMenu, CollectionsPage and ExitPage next.

### Shipping, skill/collection/exit pages and special-currency display, 2026-12-04

298/1078 source records. Five newly frozen adapters: ShippingMenu, SkillsPage, CollectionsPage, ExitPage and SpecialCurrencyDisplay. These are not complete project pages. Real stats/collections/save/team/exit authority and themed rendering still need integration. Special currency display only reads real external values and reuses MoneyDial; it never creates a wallet or awards health points. Current main-team ownership: SocialPage, ProfileMenu and the Bundle dependency group (agent checking exact pending files). Other computer must avoid duplicate parsing.
