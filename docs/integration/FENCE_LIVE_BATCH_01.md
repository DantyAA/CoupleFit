# 围栏正式场景呈现适配：第一批

日期：2026-12-03。本节由围栏呈现 agent 维护，所有权仅 `game/fence-scene.mjs`、`tests/fence-scene.test.cjs` 与本文。主端另行负责建造账本、场景点击及真实移动浏览器验收。**本批已交付可直接调用的呈现代码，不是新独立预览；在主端接线及视觉验收之前，不算正式围栏玩法全部完成。**

## 现有素材调查与选择

- 已检索仓库 assets 中 fence/gate/wood/timber/plank/door 等名称。找到 `assets/third-party/quaternius/farm/Fence.glb` 和 `assets/2d/inventory-wood.webp`；没有已经渲染成与当前地图协调的完整木栏连接/门开关图集。
- Fence.glb 来源 Quaternius Medieval Village Pack，仓库 `assets/SOURCES.md` 第142行记录资源，许可全文和官方页面取证在 `assets/third-party/quaternius/licenses/CC0-1.0.txt`、`medievalvillage.source.html`，下载镜像固定提交 `0128ca510d653bb04d6d1e4885bd8890b5050b4f`。该**静态模型**不能直接提供16邻接、门开闭或前后遮挡，当前模块没有加载它，也不冒称做了Blender渲染。
- inventory-wood.webp 是库存木料图标，不是可平铺/可变方向木纹，用它拉伸当全部围栏会产生错误透视。因此本批复用**现有Phaser及已解析的fenceRenderPlan**，用本项目代码原生绘制临时木构件：暖木受光、侧边暗面、倒角柱帽、细木纹、钉子、门铰链和接触阴影。没有使用原作任何图像/图集、第三方SVG或新增不明授权资源。
- 新视觉由 `game/fence-scene.mjs` 内部几何和Phaser原生绘图命令生成，来源即该文件；不另引入第三方素材许可。本批是**临时木质表现**，不是Lux3D模型、最终高精度门动画或已获用户美术认可的精品素材。后续可用已核许可静态模型经统一Blender管线生成自有图集，替换表现而不改实体状态。

## 主端调用契约

```js
import {createFenceScene} from './fence-scene.mjs';
import {FENCE_CATALOG,FENCE_GATE_ITEM_ID} from './fence-host.mjs';
const layer=createFenceScene(scene,{
  catalog:FENCE_CATALOG,
  gateItemId:FENCE_GATE_ITEM_ID,
  cellSize:48
});
layer.render(buildings.fences?.entities ?? []);
const fence=layer.hitAt(buildings.fences?.entities ?? [],worldX,worldY);
layer.feedback(fence.id,{reducedMotion:reduceMotion.matches});
```

- `render(fences)` 仅接收 ported Fence 原状态数组，不读/写storage、库存、材料、健康或服务器。主端成功提交后再render；渲染不推进维修/耐久/开门状态，不代替事务结果。
- 同一实体快照不重复重建，改变时释放旧图形，场景shutdown自动销毁；返回 `nodes` Map，键为真实实体ID，值 `{parts,plan,bounds}`。每个图形设置 `fenceId/fencePart/temporaryFenceArt` 元数据，便于正式场景定位和验收。
- `hitAt(fences,x,y)` 按48px地面格命中真实实体，数组倒序优先；不自动开门，不添加常驻按钮，不设置交互覆盖层。主端使用现有上下文菜单生成真实可用操作。
- `feedback(id,{reducedMotion})` 仅短促左右2px反馈；减少动态效果时完全跳过。不据动画完成发材料，也不是已经完成了工具挥砍/门旋转角色动画。
- `fenceScenePlan` 与 `fenceNeighbours` 为可测试纯表现几何；调用已交付 ported `fenceRenderPlan`，保持源N1000/E100/S500/W10规则，不以外观推断实际碰撞。

## 已实现的外观范围

- 16种四邻组合：每个方向连接两根半跨横梁，接到邻格边界；独立木柱/盖帽；转角/T/十字由同一拓扑计算，不是一张不变栏杆图片。
- 材质、有效耐久、repairQueued、门排除等连接条件直接来自纯核心；损坏态画断柱/落梁，排修态恢复完整显示，与源 `health>1 || repairQueued` 一致。
- 水平、垂直及四单端门有铰链柱/门闩柱、两档门梁和斜撑。闭门占横跨位置，开门叶片折到铰链旁，呈现可通过的开口；孤立非法连接门仍画关闭形态，不自行纠正存档。
- 各梁以地面端点平均Y排深；竖门的前后半梁为**独立Phaser对象**，使人物能夹在前后层之间，非把整个门贴图固定一个depth。木柱/阴影/挂灯也分别排深。
- heldItemId存在时画临时火把/光色标记；没有加载真实灯光资源或实现闪动光照。自有catalog的Texture key仍记录在计划中，本模块不假装已有每种材质的最终图集；当前以同一临时木质风格显示。

## 实际导航的边界

本层**从不创建/删除物理障碍**。主端必须在同一已保存状态上调用核心 `fenceObstacles` 更新Phaser物理和A*，并取消/重规划原路线；开门图像正确不等于实际可通。门状态变化也不由本层tween驱动，所以中断反馈不会制造资源/碰撞状态不一致。人物/宠物占门格时能否关闭由宿主 `canCloseGate` 校验，呈现层不能替代这一权限与安全逻辑。

## 本批验证与待验收

`node --test tests/fence-scene.test.cjs tests/ported-fence.test.cjs`：**56 / 56通过**，其中本层27项、纯核心29项。覆盖16组合、开闭叶片与通行计划、竖门前后深度、损坏与排修外观、只读输入、真实格命中、同快照缓存、减少动态效果、释放图形与shutdown生命周期。

这些是纯几何与呈现接口测试，使用模拟Phaser绘图对象，不冒充浏览器像素/真物理验收。主端仍须在正式游戏运行并截图，检查栏杆与人物比例、接地/遮挡、16连接接缝、双门视觉、开关实际通行、点击范围、工具/声音反馈及手机体验；木栏资产的最终精细度仍待替换与用户确认。没有改main/building-store、没有提交代码、没有改健康或游戏存档。

## 正式截图修正：门外侧连接段

主端实际手机截图发现：核心有意不让普通围栏把门当作连线邻居，两端木栏因此只剩立柱；原呈现门叶仅覆盖门格中间，两侧留下视觉空档。本层现由门实体绘制两档 `gateFixedRail`，从真实同材质有效邻栏中心连接到门框外柱。支持横/纵、四种单端及配对门；只占门口之外的区域，开闭都保留，绝不横跨中央通道。纯核心drawSum、门状态与碰撞规则保持不变。新增7项几何测试证明外段连接、开闭稳定及双门中央不被梁跨过；主端继续重跑手机截图与实际通行验证，纯测试不冒充像素验收。

## 主端实际接入补充

已接建筑 schema11与 supportsFences，摆栏/装门/开关/维修/拆除在同一建筑快照结算材料和回收物品。初次摆栏不自动创建矿石，已有矿石损伤保留。自有初步配方为木栏2木、门4木，优先使用回收的woodFence/gateKit，不宣称来自原作配方。围栏库存显示在既有建造类别中，不新增常驻HUD按钮。

正式地图分开通行碰撞和建造占地：开门只移除物理阻挡，仍拒绝在门格开垦、铺路、盖屋或栽树。人物、伴侣或猫处于门格时禁止关闭，配对门整体判定。储存事件刷新显示与导航。179项相关规则及存储检查通过，构建通过。首轮双手机4例中2条完整建造、装门、开门、刷新和回收通过，2条占门拒写正确，但暴露原错误码未中文化，修复后仅定向重跑失败例。

未接完整时间衰减、火把投放、全部原交互转发及联机权威，临时木构件及通用作业动画不代表最终美术完成。遵照最新优先级，减少重复回归，逐模块推进正式接线，不为通过测试降低原断言。

定向重跑最终结果：双手机原失败的2例均通过（33.1秒），保留占用关闭不写盘、实际开门通行和关门后物理阻挡的原断言。结合首轮另外2个完整建造/刷新/拆回流程，本批4个功能实例均有通过证据。没有重跑完整套件。图形已补两侧木柱与门框之间的固定短横梁，开口中央不跨梁；图像仍为临时美术。
