# T/F/W 类型正式消费与装备守恒

2026-12-04。复用既有ToolDataHost、ItemRegistry、Parsed/Base、室内目录及真实草场镰刀。标准Map/已有DOM和Phaser即可满足这些适配接口，无需再引入一套引擎或装备账本。本地来源许可证审计沿原台账，未标成开源授权。

## 正式接线

- project-item-registry支持显式typeDefinitions，沿源顺序注册真实provider；默认O/BC保留。不同宿主只注册自己实际拥有的目录，不为了凑13类添加空实现。
- 随身背包每次fresh snapshot从farm.tools及sourceTools重建T provider。四工具的等级、水量、bottomless都来自现真实状态；旧未显式持久化tools的农场沿已有base0规则作只读投影，不写入或赠予另一把工具。背包可拿起锄头/水壶，仍调用原选择/上下文农具动作。
- projectToolProjection和付费镰刀projectScytheProjection不能直接存实例bank，须先实现明确所有权迁移，否则拒绝。展示/查询不重复发物。
- 家具F provider连接当前13室内kind；中文名从现装修控件抽成共用INTERIOR_ITEM_NAMES，制作材料仍读取原INTERIOR_RECIPES。真实装修名称/查询、craftInterior与place类型确认均消费F registry，仍在原building同快照扣材料、增房间收纳、摆放/回收，不把F原型复制进farm实例bank。
- 已购草场镰刀经WeaponDataDefinition→注册器读取真实47元数据，再投影原草场工具合同。未购买返回null。没有新增攻击、伤害、弹弓、其他武器或免费装备。
- Boots只有已核查的可执行provider，实际鞋目录和穿戴仍未接，状态保持adapter-not-integrated。

## 联调发现的缺口与差异

注册F后真实ALL_ITEMS曾拒绝QUERY_FURNITURE_SORT_ADAPTER_REQUIRED。已补Utility.SortAllFurnitures:4248–4281独立核心：特殊1226/1308优先、真实furnitureType分类、Floor Divider分支、最终ID比较。只核查该方法，不声称整份Utility已完成。

当前自有家具未配置原furnitureType，正式查询明确按自有kind ID稳定排序，不猜类别。调用者可提供compareIds；默认代码点排序不是声称跨语言文化排序完全一致。非O注册项的随机出售排除读取真实Parsed记录，缺售价的物品仍不通过@requirePrice。

## 必要证据

- 一条注册器链：真实O/BC/F/T、13家具查询、工具等级2/水量13、禁止复制进bank、无贴图renderable=false、付费镰刀未拥有null/拥有保持原工具值，已记录 tests/item-type-providers.test.cjs。
- 原interior-building-store中“furniture actions preserve materials…”定向1通过，涵盖实际制作→摆放→移动→旋转→收回→重载，约0.13秒；其他11项跳过，没有重复跑整套。
- 一次Chromium正式背包检查 `/tmp/couplefit-owned-tools-live.log`、截图 `/tmp/couplefit-owned-tools-live.png`：真实等级2可见、四工具、点击拿起关闭背包、整个localStorage未变、pageerrors=[]。没有用私人健康数据。
- 构建见 `/tmp/couplefit-type-providers-build.log`；后续新增W注册接线后统一末次构建见同文件。

## 未接范围

通用F实例兑换到房间、工具/装备跨账本迁移、完整武器战斗与鞋类穿戴、原版其余目录/属性/贴图、原式家具旋转与类型内容、网络权威仍未实现。当前物品UI复用已有图标；缺失专属素材不标为最终美术验收。
