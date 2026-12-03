# FurnitureDataDefinition 与真实室内kind provider，第 1 批

2026-12-04。完整读取 `Stardew Valley/StardewValley.ItemTypeDefinitions/FurnitureDataDefinition.cs`，103行，SHA-256 `2a8e644fe07444ba7908a507a44946742d9886a687b3d748935df9e9cbbc6d37`。来源是本地反编译项目，不是开源授权。复用BaseItemDataDefinition、ParsedItemData、Item序列化/堆叠与实际INTERIOR_CATALOG，不复制原版Data/Furniture、图集或价格。

## 逐成员映射

| 源行号 / 成员 | 可执行目标/范围 |
| --- | --- |
| 14 Identifier | (F)，definition.Identifier及identifier |
| 17 StandardDescriptor | F |
| 20 GetAllIds | 数据provider实际keys |
| 26 Exists | 非null且实际目录自有key |
| 36 GetData | raw source模式解析fields0/7/8/9/10、TokenParser显式注入；Parsed category=-24、description/objectType=null。另独立project metadata模式不编造源斜杠数据 |
| 47 GetSourceRect | 检查data/texture，委托真实getDefaultSourceRect(itemId,texture)；缺provider明确拒绝，不假返回sourceatlas裁切 |
| 61 CreateItem | 委托createFurnitureInstance(itemId,zero位置意图)；项目provider仅返回完整可入库实例，不造已放置世界物体 |
| 71 GetDataSheet | 显式getDataSheet provider，不调用DataLoader或原Game1 |
| 78 GetRawData | raw模式存在key时分割斜杠，否则null；project模式保留自有rawData元数据而不是伪造原表 |
| 90 GetSpriteIndex | furnitureSpriteIndex：字段8合法非负override，否则numeric itemId，否则-1；Int32解析 |

目标 `game/ported/items/furniture-data-definition.mjs`。来源类无其他方法或显式构造器；Base错误数据/方法别名直接复用既有公共实现。另只读 `Objects/Furniture.cs` 1760–1770，确认maximumStackSize=1；未声称读取/转译该巨型类完整逻辑。

## 自有目录provider与注册契约

`game/project-furniture-item-provider.mjs` 默认只投影 INTERIOR_CATALOG 当前13种：8基本家具（含fish_tank）及5厨房工位。尺寸/层/座位/台面槽来自真实catalog，不新建目录；名称优先注入names、现KITCHEN_STATIONS、注入BUILDINGS，缺名称时保留真实kind，未编造中文名。

工厂createProjectFurnitureItemProvider({catalog,names,buildingCatalog,materialRecipes,renderProviders})返回：definition、createItem、listItems、dataForItemId、availabilityForItemId、salePrice/excludeFromRandomSale。root可用registry.addTypeDefinition(provider.definition)正式注册；本批不编辑registry/场景/原catalog。

createItem('(F)chair')产生typeId/qualifiedItemId=(F)、runtimeType=Furniture、objectType=false、count1/quality0/maxStack1/category-24及furnitureKind/projectFurniture（实际width/height/layer/seats/surfaceSlots），共享serializeItemInstance保持持久metadata。没有家具世界id、坐标、旋转、食物或鱼缸ledger，不能把入库实例误当已摆放家具。

注入建筑目录只提供与现室内kind匹配的名称，材料成本仅从注入materialRecipes读；pond/silo不是室内kind，不会自动注册为F。不会反向import building-store造成未来registry循环。未知售价、atlas、sourceFurnitureType/sourceRotationData明确不可用；availability.existingRoomKind=true但instancePlacement=false。salePrice/random-sale策略缺真实provider明确拒绝，不拿0当可出售价格。Parsed纹理null、spriteIndex=-1表明未接sourceatlas，不能当已可画。

root后续需将bank扣一份与room.inventory/放置快照同事务，并校验房间权限、面积/碰撞、门/玩家位置、厨房/盆栽/鱼缸占用，禁止先扣bank后放置失败或生成另一份可用家具。该实体库存到摆放接线尚未实现；现装修原库存继续为现权威，不新增镜像钱包。

## 唯一必要证明

一次现真实F provider→definition→共享Item/bank链PASS：13实际kind、chair类别/类型/尺寸、未知kind=null、无假售价、sprite索引解析、2把椅子按maxStack1分成2槽且project metadata完整。未做实际放置或视觉验收，不跑矩阵。
