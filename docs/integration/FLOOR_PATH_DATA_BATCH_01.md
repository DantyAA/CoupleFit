# FloorsAndPaths 数据及现有石路消费，第 1 批

2026-12-04。来源是用户本地反编译项目，不是开源授权；本批不引入原版物品数据、图集或音频。沿用 Phaser、已有道路存档、soilEdgeTopology 与现有 cobble 连续纹理，不再造道路核心或库存。

## 完整读取及可执行转译

来源根 `StardewValleyDecompiled/StardewValley.GameData/StardewValley.GameData.FloorsAndPaths/`。实际目录 3 文件、82 行，均全文读取；数据类没有构造器或方法。

| 文件 | 行数 | SHA-256 | 目标/状态 |
| --- | ---: | --- | --- |
| FloorPathConnectType.cs | 14 | e1d7bd70a3f0d4e41473c35123dc5a5dd5bab9b0fadb4c10a2f0f7ee4cf230c1 | floor-path-connect-type.mjs；4 枚举完整 |
| FloorPathShadowType.cs | 12 | 25601b50ffb32c683d9f722e5bc79692ad91a9f2427e73234e4e88d53442a141 | floor-path-shadow-type.mjs；3 枚举完整 |
| FloorPathData.cs | 56 | 0d6100a2a828fcde379b9b7bef8c24d064b4c82379fa7d2aa205116222b258d6 | floor-path-data.mjs；14 字段完整校验 |

`FloorPathData` 保留字段和 CLR 默认值：Id/ItemId/Texture/WinterTexture/PlacementSound/RemovalSound/FootstepSound 均 null；Corner/WinterCorner 均 Point(0,0)；RemovalDebrisType=14，ConnectType=Default(0)，ShadowType=None(0)，CornerSize=4，FarmSpeedBuff=-1。Point 复用既有建筑数据几何校验；通用字段复用既有 schema helper。nullable 字符串不伪造物品 ID，不把源 Id 格式建议变为原代码没有的字段值转换。

额外实际读取 `Stardew Valley/StardewValley.TerrainFeatures/Flooring.cs` 258–317（方法体范围；文件总 493 行，SHA-256 `180f1c4046501392795fc90dfd71b1db7b5a8649fb13951d8b48e4b2f1d9cae0`），未声称全文转译：

- `doCollisionAction`：Farm/IslandWest 才设置速度，负 FarmSpeedBuff 使用 .1 默认。
- `isPassable` 恒 true。
- `getFootstepSound` 空值回退 stoneStep。
- `GetTextureCorner` / `GetTexture` / `ShouldDrawWinterVersion`：非温室、本地冬季、有 WinterTexture 才切换冬图及 WinterCorner；否则用普通图和 Corner。
- RemovalSound 的 `?? PlacementSound` 另由已检索 328 行确认。`floorPathPresentation` 输出对应意图，不实际播放不存在的音频。

## 正式消费与边界

`game/floor-path-data-host.mjs` 读取真实 PLAYER_PATH_STYLES（stone/wood），只映射已有 CoupleFit 资源：stone.Texture=cobble，wood.Texture=null。没有新物品、配方、库存、价格或存储键。`floorPathViewForStyle` 提供规范数据、季节/温室有效纹理、音频/掉落/速度意图及明确能力字段。`renderedPathTileIds` 筛选真实可渲染道路，不写入快照。

`game/player-path-renderer.mjs` 已正式通过上述 host 获取石路纹理和地块列表，继续使用原世界对齐连续纹理和原拓扑圆角蒙版。Default 为已支持的连接策略；wood 没贴图不静默换成石路。现道路免费铺设、道路存档、占地/寻路、移除行为完全沿用现宿主。本批不编辑 main、farm 或 building store。

这不是源 Flooring 完整接入：原版 atlas Corner/CornerSize 像素裁切、Path/CornerDecorated/Random 三种绘制、Square/Contoured 影子、脚步/放置/拆除声音、粒子以及碰撞速度赋值尚未接正式场景。当前 continuous Default 接缝与圆角维持已有美术，不能把 source CornerSize=4 冒充现 Phaser radius=10；`atlasApplied:false`、`speedApplied:false` 明确标注。winter presentation 可执行但正式 renderer 尚无新季节图，因此不声称新增冬路外观。

## 唯一必要验证

一次合成 Node smoke 通过：三 schema 默认/枚举校验、冬季无纹理正常回退、有冬图选择及温室抑制、石路重复 ID 去重、wood 不伪造纹理、原快照未改。未跑测试矩阵/浏览器/全套构建，不将数据层通过标为全部道路玩法验收。下一接线可由现场景显式提供季节/音效/移动上下文；需先准备自有冬路纹理及明确 atlas 或 continuous 绘制布局。
