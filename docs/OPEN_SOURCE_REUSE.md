# 开源复用调查记录

本记录落实全局与仓库 `AGENTS.md` 的“先调查、再集成或补缺口”要求。开源代码、第三方美术和游戏业务存档分别核验；调查、安装、实际接入、验收是不同状态，不互相代替。

## 2026-12-03：花卉、树木与蔬菜田分离

用户要求花园与树木拥有独立用途及种植表现，不能把花和树都当成蔬菜耕地。代码事实：`game/tree-planting.mjs` 已有独立的 `TREE_TYPES`、树龄阶段与成熟树干占位；`building-store.mjs` 保存树木，蔬菜属于 `farm-calendar-store.mjs`。树木当前复用 `canTill` 的草地合法性检查，这不等于必须绘制锄过的菜畦。新花园应复用已有网格、占位、日历与事务适配，不建立第二套材料奖励权威。

### 代码与工具候选（实际读源码后比较）

| 候选 / 版本与许可 | 核实的实际能力 | 选择与缺口 |
| --- | --- | --- |
| **Phaser 3.90.0 原生 Tilemap**，MIT；项目现有依赖 | 已读本机 `node_modules/phaser/src/tilemaps/Tilemap.js` 的 `createBlankLayer`、`putTileAt`、`worldToTileXY`，支持运行时独立图层和世界/格坐标转换。[固定版本源码](https://github.com/phaserjs/phaser/blob/v3.90.0/src/tilemaps/Tilemap.js)、[MIT](https://github.com/phaserjs/phaser/blob/v3.90.0/LICENSE.md)。 | **本轮优先复用**。花圃可用独立花卉图层/对象层，树木保留有树干碰撞的对象，蔬菜保留土壤层；不用为已有网格能力再引入整个框架。它不含种子守恒、鲜花采集、花瓶内容或健康账本，业务事务仍需薄适配。这里是接入建议，尚未声称花园已接入。 |
| **REX Board，固定 npm `phaser3-rex-plugins@1.80.20`**，MIT；npm gitHead `6e1b174230b0e3ec97f8b4cbf2f10e5933a8d833` | 实读该提交的 [LogicBoard](https://github.com/rexrainbow/phaser3-rex-notes/blob/6e1b174230b0e3ec97f8b4cbf2f10e5933a8d833/plugins/board/board/LogicBoard.js)、[AddChess](https://github.com/rexrainbow/phaser3-rex-notes/blob/6e1b174230b0e3ec97f8b4cbf2f10e5933a8d833/plugins/board/board/chess/AddChess.js)、[IsEmptyTileXYZ](https://github.com/rexrainbow/phaser3-rex-notes/blob/6e1b174230b0e3ec97f8b4cbf2f10e5933a8d833/plugins/board/board/empty/IsEmptyTileXYZ.js)、[坐标转换](https://github.com/rexrainbow/phaser3-rex-notes/blob/6e1b174230b0e3ec97f8b4cbf2f10e5933a8d833/plugins/board/board/worldposition/TileXYToWorldXY.js)。可做分层棋子、占位和对齐；`AddChess` 对已占位置会移出原棋子，不能直接当物品安全校验。[固定包配置](https://github.com/rexrainbow/phaser3-rex-notes/blob/6e1b174230b0e3ec97f8b4cbf2f10e5933a8d833/package.json) 的开发 Phaser 是 `v3.85.2`，[MIT](https://github.com/rexrainbow/phaser3-rex-notes/blob/6e1b174230b0e3ec97f8b4cbf2f10e5933a8d833/LICENSE)。 | **本轮不新增依赖**：当前已有占位/几何适配，没有需要替换成第二个 Board 的实际收益。以后若需要复杂多层布置，可先做版本固定的隔离适配原型，接入前必须检查空位且只从已验证存档重建 Board。它不是完整花园经济或权威存档。当前 master 包版本是 `4.2.0`、开发 Phaser `^4.2.1`，且[在线文档](https://rexrainbow.github.io/phaser3-rex-notes/docs/site/board/)已为 Phaser 4，禁止照抄 latest 到本项目。未安装到仓库、未通过本项目运行兼容验收。 |
| **Tiled 1.12.2**，官方免费地图编辑器；编辑器 GPL，libtiled 为 BSD-2-Clause | [官方版本](https://github.com/mapeditor/tiled/releases/tag/v1.12.2)、[仓库说明](https://github.com/mapeditor/tiled)、[COPYING 的组件许可划分](https://github.com/mapeditor/tiled/blob/master/COPYING)。可编排花园地形、物体层、自定义属性，导出供 Phaser 解析的地图。 | **适合美术/地图制作工具链，不作为运行时种花模块**。不会因使用它制作地图，就获得玩家自由种植、生长、库存或多人事务；不把 GPL 编辑器代码直接塞进浏览器游戏。导入的 tileset 美术仍须独立授权。 |
| **Quinta Cabaços / Farming-Simulator-Cabacos 1.4.0**，MIT，检查提交 `79e423defc12bd99327cfcc28bf7ec0085996244` | [package](https://github.com/goncalojbsousa/Farming-Simulator-Cabacos/blob/79e423defc12bd99327cfcc28bf7ec0085996244/package.json) 使用 Phaser `3.90.0`、TypeScript、Vite。[FarmingSystem.ts](https://github.com/goncalojbsousa/Farming-Simulator-Cabacos/blob/79e423defc12bd99327cfcc28bf7ec0085996244/src/game/systems/FarmingSystem.ts) 确实实现播种、浇水、生长、采集、状态序列化和邻近检查，但依赖该项目 Player、InventoryService、EnergyService、QuestService、WateringCanService，并将种植绑定 `tilledTiles`。[代码许可](https://github.com/goncalojbsousa/Farming-Simulator-Cabacos/blob/79e423defc12bd99327cfcc28bf7ec0085996244/LICENSE)。 | **不整套替换**。这是真实农场玩法参考，不是低耦合的独立花园插件；原样引入反而把花重新绑在菜畦，且需要替换既有资源与存档。可在具体缺口出现时抽取适配有用的小段代码，保留 MIT 声明；本次没有复制。仓库 MIT 代码许可不能自动证明每个来源美术均可复用。 |

调查方法：阅读项目实际代码；用 GitHub Git Data/contents 取得作者固定版本源码及许可；查询 npm 指定版本元数据。曾在 `/tmp` 尝试 `npm pack`，获知包展开体积约 108 MB 后取消下载，改读固定 gitHead 的相关 Board 文件；没有在本仓库执行 install 或修改锁文件。源码片段临时位于 `/tmp/couplefit-open-source-reuse/`，不能作为另一台电脑所需的持久依赖。

### 本轮选择与必须补齐的薄适配

1. 直接复用已安装的 Phaser 3 图层、Sprite、网格转换和当前地面/路径/家具占位检查。先完成当前场景，花卉绘制不复用蔬菜土壤贴图。
2. 树木保留现有独立规则、树龄与树干占位；花卉需要独立种子/鲜花计数、草地或花箱种植、花期/采摘，以及实际花瓶用途。候选组件没有可直接替换且兼容 CoupleFit 权威存档的这套业务闭环。
3. 新规则尽量扩展现有 building snapshot、共享农场写锁和日历读适配；仅通过真实日历推进花龄，不分写两个 key 假装原子。不要从通用 Board 或演示的 UI 状态发材料/健康奖励。
4. 反向建造校验必须考虑花卉；移动/回收花箱、花瓶应守恒处理内容；涉及宠物礼物时不得先扣建筑 key 再向农场 key 发奖。多人鉴权、同步与服务端幂等不能由本地网格库替代。

以上是研究后的实施建议，不表示花卉玩法、库适配或新美术已完成。

### 免费花卉美术初筛（作者原始页面，实际查看预览）

对照基准是现有 `assets/2d/cottage.webp` 的细腻绘本式材质、柔和自然光、较高像素密度。以下资源授权可明确核对，但不能为了“免费可用”破坏已确认画风。2026-12-03 用独立无账号浏览器查看作者页面与原始预览，未下载素材包、未导入项目。

| 来源 / 免费许可 | 实际预览与本项目适配 | 本轮决定 |
| --- | --- | --- |
| [Kenney Nature Kit](https://kenney.nl/assets/nature-kit)，作者页标注 CC0、330 件，2020-04-29 发布 | 主要为低多边形 3D 树木、地形、植被和小物；轮廓与色块简化明显。可做合法的模型原型和工具测试，但直接渲染不能得到当前小屋的细腻绘本花卉。 | 不作为最终花圃美术；不把 CC0 等同品质适配。 |
| [SpiderDave — Flowers](https://opengameart.org/content/flowers)，作者页 CC0，2015-05-02 发布 | 78 个 DB32 像素植物，12×24 网格，含花、杂草、藤蔓等；预览确为小型像素图，直接放大无法和当前详细小屋同尺度一致。 | 可作物种/模块拆分参考，暂不引入最终画面。 |
| [madmarcel — LPC Flower grow cycle](https://opengameart.org/content/lpc-flower-grow-cycle)，作者页可选 CC-BY 3.0 / GPL 3.0 / GPL 2.0 / OGA-BY 3.0，2015-06-25 发布 | 确有种子到开花的像素阶段条，署名说明要求注明原画师 Lanea Zimmerman（Sharm）；授权选项应按实际采用版本保留。阶段组织有参考价值，但该素材为低分辨率 LPC 像素画，不是当前绘本风格。 | 不当作最终高精细花卉动画，不能靠平滑放大冒充精细资源。 |

作者页面截图证据在本机临时目录 `/tmp/couplefit-open-source-reuse/`（`kenney-source-page.png`、`spiderdave-source-page.png`、`lpc-source-page.png`）；持久来源以上表网页链接为准。网页搜索工具部分页面被 robots 限制，本次通过独立浏览器实际看原始页面，未依赖二次转载的许可证说法。

本次三个免费候选均未通过当前画风适配，因此不强行混搭进正式场景。随后检查本仓库已有合法资源，发现更合适的可复用来源：

- **优先采用已有 Poly Haven CC0 真实模型**：[Flower Gazania](https://polyhaven.com/a/flower_gazania)、[Flower Heliophila](https://polyhaven.com/a/flower_heliophila)。本地完整 glTF/bin/1K PBR 纹理及作者、哈希在 `assets/local-licensed/polyhaven-garden-research/SOURCES.json`；此前下载验证见同目录 `README.md`。本次再次阅读[官方资产许可](https://polyhaven.com/license)，适用于模型/材质的 CC0，不扩大为网站内容许可。
- Gazania 的原作者为 James Ray Cock（模型）、Jenelle van Heerden（摄影）；Heliophila 为 Jenelle van Heerden。复用真实植物几何，统一 Blender 正交视角、暖色柔光、透明背景，渲染后再检查与当前小屋的实际搭配。来源写实、Heliophila 原簇较稀疏，因此尚不能仅凭资源页断言最终效果合格。
- 这一路径优先于重新生成花模型；没有调用新的付费生成任务。需要的新空花箱可采用脚本真实木板几何与程序木材质在 Blender 渲染，避免将既有画死盛开花的花箱贴图当作空生长期容器。

复用或新制渲染素材均须记录来源、阶段和实际验收结果，不能只用一张宣传图代替可玩的种植。
