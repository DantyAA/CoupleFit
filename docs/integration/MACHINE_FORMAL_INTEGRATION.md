# 正式工坊改用 MachineData 运行时

2026-12-04。本批消费已交付的 `machine-runtime.mjs` 与机器GameData schema，将原实际小屋工坊的开始/游戏日推进/领取替换成机器执行。没有创建第二份工坊/产品库存，也没有把十个数据类误称为十种独立完成游戏。

## 复用与统一持久化

- 原9配方、3设施、9产品与价格原样抽取到 `workshop-catalog.mjs`；`life-workshop.mjs` 重新导出原API，机器运行时直接依赖同一目录，消除 life-workshop↔runtime 循环依赖。没有复制食谱形成第二目录。
- 工坊内部schema2：`{schemaVersion:2,stations:{id:{type,machine}},products}`。每站只保存一个 `createMachineState()` 状态，持有产物/ready/remainingDays/remainingMinutes 均由 `applyMachineCommand` 维护。删除旧并行减天数和手写生成产物逻辑。
- 正式start→`load`，休息过日→`advance{days:1,minutes:0,overnight:true}`，收取→`collect`。复用共享ItemQuery/数量修正；真实作物、采集、动物输入由原farm命令选对应库存，额外消耗也只能由运行时返回的真实input inventory扣，未凭空发工具或催熟材料。
- 输入、机器状态及原workshop.products由原farm快照同次写入、同一farm锁和revision检查；卖出/野餐继续使用原产品账本。各站执行顺序累积局部input inventory和products，不拿初始库存反复覆盖。当前目录日更只有时间推进，不会消耗或生成输入材料，farm advanceDay因此只需保存返回workshop；未来自动装填/DayUpdate额外消费需要同时扩正式farm渠道上下文，不能据本次说已完成。
- farm外层schema3–9不降级，不新增存储key，不触碰Grass、巨作物、茶、盆栽、健康数据或评分。工坊schema2让旧validate1客户端拒绝写入，不能静默抹去机器job。

## 旧任务与 UI

只读加载把合法旧schema1 job的真实recipe、剩余天数及已固定产物映射成machine.job。保持“材料已扣、产物未领取”：不重新load、不重扣料、不重新随机、不提前ready。原产品数量与设施ID保留；首次成功farm操作才落schema2，load不写storage。未知旧配方、坏剩余天数或无法用固定真实配方重建的内容拒绝，不重抽补货。

`getWorkshopView()` 只为现有厨房界面派生 `{recipe,remainingDays}` 兼容视图，不保存、不自行推进。正式main首次展示、开始/领取/出售/料理成功、失败重读及取消后的全部厨房render均消费该视图；写入始终用raw save机器状态，不把view存回。未增加HUD按键或新弹窗体系。

## 边界

- 本次实际9条生产规则消费MachineData输入/输出/天数流程；原设施仍为现有小屋工坊的腌制罐、石磨、手作台，没有冒充新增了实体自动化工厂。
- 目录未配置真实精灵粉、工具消耗、附近花/颜色、OutputMethod自定义方法、额外材料或分钟机器；相应runtime分支缺真实provider时仍明确拒绝。没有凭数据字段存在发免费工具、催熟或声称全机器内容均可玩。
- 原产品背包为计数，带品质/recipe/ModData/颜色/价格/保藏实例等高级输出明确拒绝领取，不降品质、不丢metadata。当前真实目录为固定普通产物；持有产物、数量、规则、设施和ready/剩余天数另做一致性验证，防伪造存档提前领奖。
- runtime有灯光/摇摆/声效/统计等effects意图，不等于本次实现专用动画、音效、粒子、孵化器/漏斗/自动装填、多人同步或技能经验发放。

## 必要证明

仅执行一条实际farm持久链：合法旧罐任务剩1天只读迁移、原bytes不变、胡萝卜1不重扣；石磨投南瓜1→0、手作台投采集枯木4→0；未ready拒领且bytes不变；休息1日三站ready；收取香脆胡萝卜1、南瓜粉2、木雕1，清机器job，不留另一份station.job；重复领取拒写。日志 `/tmp/couplefit-machine-proof.log`。未新增测试矩阵，未使用真实私人健康数据。

唯一390×844 Chromium正式启动与领取通过：实际菜单打开厨房→现有“香脆胡萝卜”卡片正确显示可收取→点击收取→workshop schema2、产品+1、原胡萝卜1未重扣、machine.job=null、没有旧station.job；健康合成哨兵不变、pageerror空。截图 `/tmp/couplefit-machine-live.png`，日志同名`.log`。首次只因合成脚本未打开真实折叠菜单而找不到厨房按钮，改为沿正式菜单入口后重跑同例，不改运行规则或降低断言。构建3.99s通过，随后一致性校验小改完成语法和diff检查；没有重复纯守恒链或新增矩阵。
