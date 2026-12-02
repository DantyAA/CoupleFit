# 相机前景遮挡模块

2026-12-02：独立模块 `game/foreground-occlusion.mjs`，尚未接入 `world.js`。NullEngine 实际几何/射线测试通过，不代表 GPU 透明排序、手机帧率或最终美术已经验收。

## 当前场景问题

`world.js` 使用 ArcRotateCamera，普通模式跟随玩家，近景切到宠物脸部。环境通过 `instance()` 加载，人物与宠物也使用相同加载路径，不能把所有导入网格一概视为环境。伴侣和宠物根有 `partner`、`companion` 标签，但玩家根未统一标记；所以仅按标签排除不够。

现有 `focusPet()` 在切入时沿镜头到脸部中心做一次射线，把命中网格的 `isVisible` 改为 `false`；退出时一律改回 `true`。这不能随主体/镜头继续更新，也未记录原可见性。普通跟随模式没有同样处理。现有近景还会隐藏两个人类，属于另一个镜头产品决策，本模块不改变人物的隐藏或恢复。

## 集成接口

```js
import {createForegroundOcclusion} from './foreground-occlusion.mjs';

const occlusion = createForegroundOcclusion({
  scene,
  camera,
  // 只传实际需要露出的主体；point 是世界坐标 Vector3。
  getTargets: () => [{root: pet.root, point: petFaceView(pet).target}],
  // 由调用方记录经过审核的树、屋顶、墙等根节点。
  // 不要传 scene.meshes、角色或合并地形作为环境白名单。
  getOccluderRoots: () => occludableSceneryRoots,
  getProtectedRoots: () => [player.root, partner.root, pet.root],
  fadeTo: 0.18,
  fadeOutMs: 180,
  restoreMs: 260,
  probeRadius: 0.12,
  endpointMargin: 0.08,
});
// 自动在 onBeforeRender 更新；场景销毁自动释放，也可主动：
occlusion.dispose();
```

返回 `update(deltaMs)`、`dispose()`、`getState()`。需手动控制时传 `autoUpdate:false`，在相机/角色更新后、绘制前调用 `update(dt * 1000)`。`getState()` 返回受控网格名称、原 visibility、当前 visibility 与 disposed 状态，用于诊断，不应作为持久存档。

每个目标中心和四周各一条射线，截到目标之前；只淡出环境白名单中的实际命中网格。需要更大人体包络时可提供胸部/头部多个目标点，但每个点增加五条射线，应限制到当前镜头关注对象。地面、`noOcclusionFade`、有骨架的网格、人物/宠物标签及所有受保护根后代被排除；白名单误包含人物时仍保护。若没有有效目标则逐渐恢复。

## 保存与恢复边界

- 仅修改每个网格独立的 `visibility`，目标为原值乘以 `fadeTo`；不修改共享材质、材质 alpha、`isVisible`、enabled、碰撞或 pickability。原先半透明物件按原值恢复，隐藏/禁用物件不会被强制显示。阴影设置保持原状。
- 移开镜头/主体、移出白名单、目标清空时渐进恢复；网格成为受保护对象时立即恢复。主动 `dispose()` 或 scene dispose 恢复原值并移除观察者，可重复调用。
- 同一网格的 `visibility` 在生效期间应由此模块独占；其他动画/系统同时写该属性会争抢。旧 `focusHiddenMeshes` 系统必须移除或停用，不能并存。人物近景隐藏策略单独保留原 enabled 状态，不交给本模块。
- 只改变命中网格，不扩展到整栋建筑。一个网格若同时包含屋顶、地面和家具，必须先拆分或明确排除，否则可能整组变淡。透明排序、毛发/植物 alpha 材质、阴影残留需在真实画面验收，不能靠 NullEngine 确认。

## 已验收与待验收

`node --test tests/foreground-occlusion.test.cjs`：6 项通过。实际 Babylon 几何交点覆盖前景/身后区分、多点侧缘探测、非 1 原透明度恢复、共享材质不变、人物宠物保护、隐藏/禁用/地面/骨架排除、镜头移开恢复、受保护根动态变化、网格删除、零 alpha 不闪烁及观察者释放。

接入后另验收：普通行走和宠物近景的完整录屏；树叶/花丛/屋顶各自遮挡；双人及猫仍完整可见；快速进出近景和镜头转动不会闪烁；前景变淡后点击不会误选背后地面；多层半透明物件排序；移动端实际帧耗。该模块不改变交互射线的选择规则，后续需要明确变淡物件是否可点，避免视觉与点击对象不一致。
