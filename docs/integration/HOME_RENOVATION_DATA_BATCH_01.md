# HomeRenovations 数据及既有房型面积消费，第 1 批

2026-12-04。复用当前 house-design 矩形房型、既有材料支付/装修/布局校验和现 schema helper；不引入另一房屋核心/钱包/库存。来源为用户本地反编译项目，不是开源授权；没有原版装修目录、房间、剧情或素材。

## 完整来源目录

根 `StardewValley.GameData/StardewValley.GameData.HomeRenovations/`，实际 4 文件、103 行，均全文读取：

| 源文件 | 行数 | SHA-256 | 字段/目标 |
| --- | ---: | --- | --- |
| HomeRenovation.cs | 43 | 62586011f2a0040b80e50b7b65583dbc0f4cd859e678559707ead7c3a4126bcb | 10 / home-renovation.mjs |
| Rect.cs | 17 | 0df25784d7c2dd9cb849815d4a4dabf8ebc65c9c18582e9bb8936c64ddf68c7e | 4 / rect.mjs |
| RectGroup.cs | 10 | 0fd9741724915d61c40b844538cd7b54eaed1c0b4259758d9b7377d5f6712c64 | 1 / rect-group.mjs |
| RenovationValue.cs | 33 | 9f29a5cb7059d9db8dc7ecfca130813e0d8c42745c6c8c96bc3a7d77391fbb5d | 3 / renovation-value.mjs |

所有目标位于 `game/ported/data/home-renovations/`。完整保留 CLR 默认及 nullable：HomeRenovation TextStrings/AnimationType/RoomId/Requirements/RenovateActions/RectGroups/SpecialRect/CustomFields=null，CheckForObstructions=false，Price=0；Rect.X/Y/Width/Height=0；RectGroup.Rects=null；RenovationValue.Type/Key/Value=null。列表未填不自动变空；Int32、bool、nullable string/map 使用现 helper。允许负 Price（源允许退款），但本批不消费其付款。

额外全文读取 `Stardew Valley/StardewValley/HouseRenovation.cs`，491 行，SHA-256 `8f47bd8c06c0fa7522c377843b460f50cdd6a0aeb79fafb26caa7fc306130be1`。本批只转译 GetAvailableRenovations 的条件计算及动作计划；不是此完整运行类：

- Value 条件支持首字符 `!`，Int32 比较；实际字段值由 readValue 注入，缺适配拒绝。
- Mail 条件由 hasOrWillReceiveMail 注入，Value=="1" 才要求存在；缺适配拒绝。
- Value 动作支持 `selected` 选择索引或 Int32；Mail 动作 Value=="0" 为删除，其余为加入。
- 产生纯计划，不在计划中修改世界；源未知 Type 会忽略，本适配明确拒绝 unsupported，防止将未知条件当成功。这是有意差异。

## 正式薄接与契约

`game/home-renovation-data-host.mjs` 将现 house-design 目标矩形投影为 RectGroups 的 Rect(0,0,width,depth)，CheckForObstructions=true，空 requirements/actions；此空列表只是现房型没有源 Mail/C#字段操作，并非将未知源列表变空。

`game/house-design.mjs` 的 houseConstructionCost 已从规范 Rect 读取面积，现 legacy/snug/family 所有模板、自由宽深范围、屋顶/墙面、正面积差材料公式及缩建不返还保持原样。source Price=0 只为字段默认，CustomFields.materialCostExternal=true，绝不据此免费施工。正式付款仍由原 building 宿主与原材料库存同事务；本批没有改变入口、房间大小契约、门或布局校验。

checkRenovationRequirements / renovationActionPlan 可供未来明确注入 Mail/Value 世界适配；后者只输出 setValue/addMail/removeMail，不写存档。调用者必须以真实房屋快照验证 selected/RectGroup、人物/家具占用，再与既有付款及全部动作一次保存，不能直接把纯计划视为完成施工。

尚未正式接入：源 renovation shop、TextStrings 翻译三段、RoomId 对应增删、SpecialRect=crib/婴儿床资格、动画 build/destroy、source EnsureNoObstructions 的64px/XNA世界检查、具体邮件/NetInt字段、UpdateForRenovation、负Price退款。现在只正式消费既有房型的规范矩形面积，不宣称原版全部装修玩法接入。

## 唯一必要验证

一次合成 Node smoke 通过：10字段默认及 null列表、嵌套Rect、现3模板×previous/null成本与原公式一致、Value否定/Mail条件、selected和removeMail动作计划、缺世界适配明确拒绝。未跑完整矩阵/浏览器或全套构建。
