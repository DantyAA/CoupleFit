# 水产图层正式场景挂接建议

本文给整合端标出 `CottageInteriorScene` 与 `FarmScene` 中的实际调用位置。两个图层只负责 Phaser 显示。独立预览、Node 合成和单独的 Phaser Canvas 探针均属于接线前证据，正式入口仍待接入。设施、权限、鱼篓和共享写入沿用[正式事务接线契约](aquaculture-host.md)。

## 展示缸挂到主屋室内

| 现有挂点 | 建议接线 |
| --- | --- |
| `game/interior-scene.mjs` 的 `CottageInteriorScene.preload()` | 和现有家具图集一起调用 `preloadFishTankSceneAssets(this)`。初始化时没有缸也可预载，已缓存的贴图会跳过。 |
| `create()` | 通过 `bridge.isClosed()` 检查后创建 `createFishTankSceneLayer(this)`，放在 `mountInteriorControls(...)` 之前。现有控件初次加载会调用 `scene.renderRoom(next)`。 |
| `game/main.js` 的 `enterHomeInterior()` 内 `readInterior()`，以及 `openInteriorWorld(...)` | 将当前房间和与之匹配的正式缸快照传给场景。房号取 `room.homeId`，摆件号取 `room.furniture` 项的 `id`。用双键查缸，投影为 `fishTankView`；只将这个房间中仍存在、可展示的真实家具加入全量视图。 |
| `renderRoom(view)` | 在当前布局已通过验证、人物和家具位置已确定后同步缸图层。复用该文件已有 `footprint(item)`，它涵盖尺寸和旋转。真实缸由图层绘制一个外观，普通 `drawFurniture` 循环不再为同一对象绘制第二个主体。仍使用正式家具的占格、碰撞和位置校验。 |
| `update(time, delta)` 和现有 `shutdown` | 用 `delta` 调用图层 `update`，活动条件沿用场景是否激活、正在离开及装修状态。关闭时沿用现有桥；图层自行在 `shutdown` / `destroy` 时清理。宿主可在关闭回调中显式 `destroy()` 后清空引用。 |

场景传入的每一项均为世界坐标。下例的 `tank` 已由正式宿主调用 `fishTankView`，`item` 由当前房间布局提供。`width` 可用整合端家具图形目录的宽度规则，缸图层仍保持 896:297。

```js
const f = footprint(item);
const x = f.x + f.width / 2;
const y = f.y + f.height;
const entry = {tank, x, y, width: Math.min(f.width, 128), depth: y,
  flipX: item.rotation === 180 || item.rotation === 270};
// 收集本房间的全部 entry 后调用一次。
this.tankLayer.render(tankViews);
this.tankLayer.update(delta, {active: this.sys.isActive() && !this.exiting && !this.editing});
```

已批准可摆放的底栖和装饰可随同一记录传入 `entry.bottom = {bounds, slots, contents, catalog}`。`bounds` 是未翻转缸体全图内实测的归一水底范围，`slots` 是范围内归一、按类别登记且互不重叠的固定矩形，`contents` 来自该缸保存的 `{slotId,itemId}`。`catalog` 指向批准且已预载的 `textureKey` 及可选 `frame` 和帧尺寸。缸底位置随整缸运动与镜像。缺少已批准纹理的物品保留在实物记录中，场景该帧不绘制。取回、离屋、场景销毁时清理对应显示对象。6 项布局和场景合成测试已通过，真实缸型、水域标注和用图仍待整合端接入并现场验收。

整合端需在 `game/interior-layout.mjs` 的 `INTERIOR_CATALOG` 与现有制作/装修入口登记正式缸型，定义占格、可摆放朝向及装修预览。当前 `showPreview()` 依赖 `drawFurniture(item, true)` 返回可设透明度和色调的图像，需保留独立的空缸预览分支。预览移动原缸不写入持有状态。尚缺正式外观时，由整合端决定是否提供清晰标识的装修占位；图层只使用既有的 `family-aquarium.webp` 和真实鱼种图。

现有 `handleCellTap`、`requestFurnitureInteraction`、`canInteractWithFurniture` 和 `emitFurnitureInteraction` 的家具互动分支受 `isKitchenFurniture` 限制。整合端可复用目前的相邻格和路线抵达判断，并为展示缸引入独立的上下文操作，随后挂 `createFishTankPanel`。应保留桌面与厨房的原事件。真实放入或取回提交后，用同一正式快照刷新缸图层和面板。使用单独的场景快照刷新入口可以避免每次取放都调用会停止移动、清除装修预览的 `renderRoom`。

## 养殖鱼塘挂到正式农场

| 现有挂点 | 建议接线 |
| --- | --- |
| `game/main.js` 的 `FarmScene.preload()` | 在 `preloadGardenAssets(this)` 附近调用 `preloadFishPondSceneAssets(this)`。它包含展示缸的预载内容，并额外缓存鱼卵。两类图层同处一场景时调用鱼塘预载器。 |
| `FarmScene.create()` | 参考已有独立渲染层，在末尾 `sync()` 前构建 `createFishPondSceneLayer(this)`。鱼层不画塘体或碰撞。 |
| `drawBuildings()` 与 `sync()` | 整合端先从已保存的鱼塘设施登记生成塘体、岸边交互和真实水域位置。`sync()` 在建筑或布局、鱼篓或持有鱼、已保存日期变化时导出全量鱼塘视图，供独立鱼层渲染方法调用。日期成熟计算读取 `save.calendar`，不能用 `tickClock(delta)` 或系统时间代替。 |
| `FarmScene.update(time, delta)` 与现有 `shutdown` | 传入 `delta`，参考 `outdoorLife` 暂停条件处理弹层和离开农场；进屋时 `openInteriorWorld` 会让农场睡眠。图层自行处理后台和减少动态效果，并在 `shutdown` 或 `destroy` 清理。醒来后以最新已保存快照重新同步水域。 |

每条 `{pond, water, clip?, center?, depth}` 使用当前真实建造设施的 ID，`pond.id` 必须等于该设施的稳定编号。`pond` 来自 `fishPondView(state, {calendar: save.calendar, capacity: habitat.capacity})`，容量取同一塘当前确认的栖息地。若正式宿主允许空设施首次操作时才建鱼塘记录，可投影同 ID 的纯空快照，读取时不入账。移动设施使用旧 ID 和新像素位置。

场景记录可另传 `production`，使用宿主同一塘的 `pondProductionView` 只读投影。已登记且可领取的鱼卵会在岸边显示。该图标和水中的同种幼鱼分别刷新。正式领取或库存满后移除标记，退出或拆除时清理。合成场景用例通过，正式入口仍待接。

`water` 与可选 `clip` 都是左上角世界像素矩形。整合端从正式鱼塘显示用美术的实际可绘制水面标注，按该设施位置、缩放和朝向映射到场景像素。若水面为不规则形状，选完全落在水内的矩形或由更窄 `clip` 限制，矩形要避开岸、栈桥和会盖住鱼的装饰。`center` 可选，省略时取有效矩形中心。`depth` 由整合端按塘体与岸边前景层级指定。图层使用 `water` 与 `clip` 的交集约束整张鱼图，范围空或缺失则不画鱼。

```js
// placedPondViews 由正式设施、已保存养殖状态和日期派生。
this.pondLayer.render(placedPondViews);
this.pondLayer.update(delta, {active: this.sys.isActive() && !room &&
  !profileEditorOpen && !$('dialog').open});
```

**现有大池塘的禁耕椭圆不能当作养殖设施的水面。** `game/farm-geometry.mjs` 的 `canTill` 椭圆只用于禁耕，`worldBlockers()` 的矩形用于导航，`FarmScene` 的 `pondSprite` 及 `plotById('pond-fishing')` 分别用于旧池塘地景和南岸垂钓。三个范围都未绑定养殖设施。`game/building-store.mjs` 的 `BUILDINGS`、`FarmScene.drawBuildings()` 及 `showTargetActions(...)` 由整合端接上经过批准的真实设施、外观与交互；缺正式外观时，由整合端提供可识别的设施占位和有效水面标注。若没有合适的水面，不用地景尺寸代填，也不放假鱼。

建议复用农场 `mapTap` 与 `showTargetActions` 的实际目标和走近后操作模式，为养殖设施单设上下文入口，保留 `pond-fishing` 的抛竿入口。事务成功后，把同一份鱼篓与鱼塘快照交给 `createFishPondPanel` 和场景同步。跨标签页刷新须在 `refreshLocalState()` 或经批准的同一重读通道处理正式水产快照，在监听集合及实际变化比较中纳入其存档键。旧读失败按现有保护流程暂停写入。视图刷新本身不调用交易，也不重写快照。

## 正式可观察验收

1. 从官方 `/game/` 的当前农场进入，经建造入口放置两座可分辨的养殖设施，并从主屋门口进入、经室内装修放置两个展示缸。检查塘岸操作可达、缸体遮挡随人物深度变化，旧大池塘仍可单独抛竿，未出现新常驻按钮。
2. 用正式钓鱼获得鱼，从同一已保存鱼篓投放到指定设施。鱼塘只显示实际成鱼，正常游戏日推进成熟时多显示一条更小的待领幼鱼；领取或取回后准确消失。展示缸混养后逐格取回，核对另一缸和另一塘内容未变化。
3. 移动鱼塘与移动或旋转缸体，验证稳定 ID、实际水面与可互动位置一起更新，鱼不游上岸或穿过玻璃。切换镜头、手机横竖布局和不同朝向后复测。装鱼的设施回收须走事务保护。
4. 切后台或启用减少动态效果，检查游动暂停或回到静止。进屋出屋检查场景层和事件无残留，关闭管理面板后正式场景继续展示已提交的鱼。再次打开及重载后比对两边保存数量，模拟过期修订和写入失败时不得出现提前显示的鱼或误发库存。
