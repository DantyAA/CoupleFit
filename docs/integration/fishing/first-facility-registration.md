# 首个正式养殖塘与展示缸的最小接线

正式目录和场景按 `b19ca6c28281d0fa36842a01db1fddd4de41c60b` 核对。下面的行号对应这个提交。第二电脑现有水产模块提供视图、校验和命令提案。以下是整合端补丁顺序，尚未改动正式入口或验证在场游玩。

## 现成美术与首版参数

- 户外沿用 `b19ca6c` 已在正式 `FarmScene.preload()` 载入的 `pond`、`pond-winter`，即原有 CoupleFit 的 `assets/2d/farm-pond.webp` 与 `farm-pond-winter.webp`。两张都是 768 × 427 带透明背景的世界精灵。正式提交 `1b88c36` 已将它用于池塘地景。钓鱼面板插画不适合作为地图摆件。首个养殖塘可以独立复用这两张精灵，并保持原南岸抛竿入口。 [项目素材记录](../../../assets/SOURCES.md)
- 室内复用 `b19ca6c` 已包含的 `assets/2d/fishing/family-aquarium.webp`，尺寸 896 × 297。由 CoupleFit 的 ImageGen 工作生成。`preloadFishTankSceneAssets` 可载入缸体与六鱼种贴图。 [展示缸素材记录](tank-contract.md)
- 建议先登记 `fish_pond`（养殖塘，木 4、石 8）与 `fish_tank`（展示缸，木 5、石 2、室内实地 `2 × 1`）。这些是供整合端选择的首版数值。用原建造材料账本。首版鱼塘随现有家具流程移动和收回，朝向为默认；室内缸跟现有装修命令移动和旋转。

## 户外养殖塘

1. `game/building-store.mjs:26–30` 增一项 `fish_pond: Object.freeze({name:'养殖塘',cost:Object.freeze({wood:4,stone:8})})`。`game/furniture-collision.mjs:17–25` 同时加 `fish_pond: Object.freeze({width:132,height:70,offsetY:0})`。现有 `validFurnitureOrientation` 会接纳其默认朝向。两处都要有该 ID，否则预览、`requirePlacement` 或碰撞重建会拒绝。`building-store.mjs:336–350` 已分配稳定 `object-N`，移动只换 `tileId`。它复用现有草地、农地、道路、资源块与角色占位校验。
2. `game/index.html:32` 的 `#build-kind` 加 `<option value="fish_pond">养殖塘 · 木4 石8</option>`。`game/main.js:448` 的 `drawBuildings` 与 `745–789` 的 `refreshBuildPreview` 均须明确支持该类型，使用同一显示参数。否则一处会用未知纹理或缺失尺寸，另一处会隐藏预览。现有 `adjustFurniture`、`buildCommand` 会在提交后重建碰撞、刷新图层。

   ```js
   // 两个现有绘制点对 fish_pond 使用同一个规格。
   const pondWidth = 144;
   const pondHeight = pondWidth * 427 / 768;
   const pondKey = save.calendar.season === 'winter' ? 'pond-winter' : 'pond';
   // tile 是该设施 tileId 实际解析的中心。预览使用同一个原点和尺寸。
   sprite.setTexture(pondKey).setOrigin(.5,.5).setPosition(tile.x,tile.y)
     .setDisplaySize(pondWidth,pondHeight).setDepth(tile.y);
   ```

3. `main.js:389` 的 `mapTap` 在普通耕地选择前，使用 `furnitureObstacles` 的真实摆放矩形命中 `fish_pond`。点中后把该对象的 `tileId` 传给 `showTargetActions`，保留真实对象 ID 来打开面板。`main.js:233` 的上下文操作中增加「管理养殖塘」。复用现有 `navigateTo` 走到塘岸可达点，靠近并重新核对真实对象后才允许打开。南岸可尝试设施碰撞矩形 `x + width/2, y + height + ACTOR_NAV_RADIUS + 6`；受阻时沿现有寻路显示失败，可换另一边。旧 `pond-fishing` 仍走原抛竿分支，不恢复常驻 HUD。
4. `FarmScene.preload/create`、`sync()`、`update` 使用 `preloadFishPondSceneAssets` 和 `createFishPondSceneLayer`。从两张同尺寸源图的实际水面目测标注保守共同区域，归一值 `x:.31,y:.41,width:.30,height:.24` 可作首版起点，避开边石和大部分荷叶。在上述尺寸及中心原点下，世界范围是 `x = tile.x - pondWidth/2 + pondWidth*.31`、`y = tile.y - pondHeight/2 + pondHeight*.41`、`width = pondWidth*.30`、`height = pondHeight*.24`。将其与 `fishPondView` 一并传给图层，水面前后层按实际摆件深度指定。移动时按新地块重算。普通和冬季都需在场确认这个安全矩形；若视觉有出水则收窄。**这里的水面是摆放精灵的实际内部像素，旧 `farm-geometry.mjs` 的禁耕椭圆和 `worldBlockers()` 均不参与。** [场景挂接细节](aquaculture-scene-mount.md)

## 主屋展示缸

1. `game/interior-layout.mjs:13–17` 的 `INTERIOR_CATALOG` 加 `fish_tank: definition('fish_tank',2,1)`。`game/building-store.mjs:34–39` 的 `INTERIOR_RECIPES` 加 `fish_tank: Object.freeze({wood:5,stone:2})`。`interior-layout.mjs:101–118` 已支持 `craftInterior` 的收纳后放置、稳定 `interior-N`、移动、旋转、收回及门口/可达性检查。现有 `validate` 用精确库存键，新增加的键要随启用版本一起定义。首版用批准的新测试档验证，请勿让读档失败触发清空现有生产数据。
2. `game/interior-controls.mjs:16` 给 `names` 加 `fish_tank:'展示缸'`。`icon(kind)`（25 行）必须先处理 `fish_tank`，用正式缸体 WebP 的 `<img alt="">` 做 36 像素框内预览。该函数原本直接解构 `atlasCells[kind]`；只改目录会让材料与收纳列表渲染失败。菜单循环 `103–108` 自动列出配方及持有家具。
3. `game/interior-scene.mjs:26、57–67、88–93、135–137`。预载并创建正式缸图层。`renderRoom` 对 `fish_tank` 不走普通家具的 atlas 主体绘制，要用现有 `footprint(item)` 的中心 `x` 和底边 `y`、图层宽度 `Math.min(f.width,128)`、`depth:y`，结合真实 `fishTankView(tank)` 绘制。普通碰撞与家具占位继续走室内系统。装修 `showPreview` 仍需要 `drawFurniture(item,true)` 能返回可设透明度和色调的图像，故 `fish_tank` 的 ghost 分支改用已预载的 `interior-fish-tank` 纹理，保留 896:297 比例。有效的数据身份用当前 `room.homeId` 与家具 `item.id`，旋转只改布局。
4. `interior-scene.mjs:157、163–175` 目前只对 `isKitchenFurniture` 执行特定家具接近操作。增加适用于展示缸的交互判定，沿用邻格与路线抵达验证；在 `emitFurnitureInteraction` 发独立展示缸事件，厨房原事件继续使用原条件。`main.js:962–1022` 的 `enterHomeInterior` / `openInteriorWorld` 继续作为主屋入口，由宿主针对真实双键挂已有 `createFishTankPanel`，离开或换目标时关闭。房间绘制、面板读取与成功写入都使用同一已保存水产投影。

## 必须由整合端接的原子写入

- 两种正式面板来自 `createFishPondPanel` 与 `createFishTankPanel`，只传已保存的塘/缸及库存；不引入试玩入口。使用 `createAquacultureCommands({read,commit,isCurrent,authorize})` 的宿主契约。`read` 在农场写锁下重读真实设施、塘/缸、鱼篓与各修订，鱼塘另需权威游戏日期。`commit` 用一次原子快照同时保存真实鱼篓与对应塘/缸；保留同一鱼篓的待收竿和放生。两个 `localStorage.setItem` 即便能串行执行，写一半失败也无法保证守恒。后台与过期目标不授权，保存成功并回读后才更新面板和世界。 [事务接口与修订](aquaculture-host.md)
- `game/main.js:876–880` 的户外 `remove` 与 `enterHomeInterior` 持锁的室内 `reclaim` 都应先用 `checkAquacultureRemoval` 核实目标与修订。鱼塘须无成鱼、无成熟幼鱼和无待领产物。缸内三类占位必须全空。首次放置需有可验证的空态来源，真实记录无法读取时按未知占用拒绝。首版可保留已拆除设施的空记录，不用另一次写入同步删记录。移动沿用现有稳定编号，与鱼篓无数量交易。
- 首屏可先接最小投放、取回和幼鱼领取。扩容、`pond_roe` 和展示缸底部物品在各自批准的正式目录、库存和事务齐备后开放，展示可用状态来自其已保存投影。

正式验收先走一条路径。用批准的新测试档放一座塘，走近打开正式管理面板；从原南岸钓获一条鱼，放入、移动塘、取回，确认装鱼时拒绝收回。走进主屋，制作、摆放并点开一个缸，将同一条鱼放入再取回。移动或旋转后检查鱼仍归同一缸。最后重载核对鱼篓只存在一条对应的鱼，以及空设施可被安全收回。正式集成验证尚待执行。
