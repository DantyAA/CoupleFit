# 风味果酱正式生产、标签、索引和出售

2026-12-04。沿当前机器、对象目录、同农场快照、实例bank与背包接入，复用已有工厂和标签/索引模块，不另建第二条产物计数链。

## 实际玩法

正式主场景启用实例能力时，现有草莓蜜饯配方使用 OutputMethod → createFlavoredJelly。实际扣2草莓，保留现2天加工；产物含源 Jelly 风味/parent、名字、颜色、价格和可食值，收取进入同一farm.itemInstances。旧计数草莓蜜饯库存继续可用，不把旧库存复制成实例；未支持实例的兼容调用保持原有普通配方。

价格沿源 `ingredient.price*2+50`；项目现草莓价18，因此86经营币。没有使用原版Data/Objects数据或假称拥有原版鱼价。WORKSHOP_INGREDIENT_ATTRIBUTES 明确新增项目游戏参数 strawberry.edibility=12，源正值×2使果酱24；这是自有游戏平衡值，不是营养学建议，也不是原版数据。它通过现对象目录公开，其他缺失类别/可食值不补假值。

标签宿主使用现Object/BC/WORKSHOP目录，机器按真实已有配方推导标签；果酱颜色调用源tag调色。当前草莓没有color_*标签时，沿源果酱默认Red，不为美观猜造鱼类色表。

实例bank入库按真实qualified ID查询managed Inventory的懒建InventoryIndex，再执行完整元数据兼容堆叠；不会只按ID吞掉不同品质、风味、颜色或modData。索引是本次事务草稿的只读候选投影；bank仍只保存同farm实际slots，不另存索引或复制实体。

背包选中实例后才展开出售操作，按实际实例price扣一件并给经营币，bank revision+farm revision防止旧按钮重放。当前出售仅已登记工坊产品、品质0且有明确非负实例价的物品；其他品质的原版售价倍率、BC与未知物品出售仍未接，不能称通用商店完成。出售不增加健康积分。

## 证据与限制

真实farm-store链：实际配方扣料→两日推进→风味草莓实例→出售86→空槽→重复请求拒绝，健康哨兵不变。该必要链已保存到 tests/item-instance-farm.test.cjs，未增加测试矩阵。

Chromium正式背包一次链 `/tmp/couplefit-jelly-live.log`：实际工厂生成实例，打开背包、选中、点击真实86经营币按钮后该实例消失；pageerrors=[]、健康哨兵不变。截图 `/tmp/couplefit-jelly-live.png`。构建结果 `/tmp/couplefit-jelly-build.log`。

其他9类工厂只交付可执行核心，尚无对应实际设施/原料价格/模板/加工入口；Roe仍缺真实自有鱼价与生产实例接线。实例投入、装备、跨设备权威、全部专属图标仍未实现。并未将本批视作整文件全部玩法完成。
