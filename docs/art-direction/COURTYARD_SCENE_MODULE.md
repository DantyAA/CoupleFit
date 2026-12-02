# 庭院场景加载接口

`game/courtyard-scene.mjs` 是独立 Babylon 加载模块，未改 `world.js` / `main.js`。它使用实际 `assets/third-party/english-cottage/cottage.glb`，不创建替代地面、角色、灯光或相机。素材为 Tom Pauwaert 的 English Cottage Diorama，CC BY 4.0；`COTTAGE_ATTRIBUTION` 含原作链接、作者、许可与纹理转换说明。显示署名和发布时保留许可文件仍由入口负责，返回 attribution 不等于已经展示署名。

```js
import {loadCourtyardScene} from './courtyard-scene.mjs';

// scene.activeCamera 必须已设置。
const courtyard = await loadCourtyardScene(scene, {
  height: 10,
  position: new Vector3(0, 0, 0),
  shadowGenerator: shadows, // 可省略；不传时不注册投影对象
});
const foot = courtyard.projectToGround(new Vector3(-2.6, 0, -5.7));
if (foot) player.root.position.copyFrom(foot);
```

高度是包含底座的整个模型高度；position.y 为底座最低点的世界高度。默认 10 米，对源模型做统一缩放，不改变局部比例。保留源 PBR、透明模式、双面设置和贴图，不把整套住宅改成统一的粗糙度/金属度。模型无每帧矩阵重算回调；初始化完成 ready + 一次 render 后才返回。该初始化 render 会绘制整个 scene，调用方应在开始正常帧循环前加载。

返回字段与方法：

| 接口 | 语义 |
| --- | --- |
| `root` / `meshes` | 本次导入的独立根节点与 593 个有几何网格，不包含调用方已有角色。 |
| `groundMeshes` | 3 个明确地面：草地、石路、主台阶；池水、土壤侧壁、屋顶不当作落脚面。分类复用导航模块，不另建一套命名规则。 |
| `obstacleMeshes` | 导航模块保守白名单的墙、建筑、石头等；不是精确碰撞或完整可行走地图。 |
| `occluderRoots` | 9 个独立 AppleTree / SphericalTree / BigTree 网格；从源节点命名核查，不包含地面、人物或静态猫。树干和树冠在同一网格内，遮挡时整棵树淡出，不声称已拆分树冠。 |
| `groundHit(x,z)` | 向明确地面作垂直射线，返回 `{point:Vector3,normal:Vector3|null,mesh}` 或 null；不会因此判定该点可走。 |
| `groundAt(x,z)` | 同一拾取的高度 number，未命中为 null。不要把 null 当成 0。 |
| `projectToGround(worldPosition,{offsetY:0})` | 新 Vector3 或 null；保留 x/z，不修改输入。适用于角色根的脚底高度；有父变换的角色需调用方转换到局部坐标或使用 setAbsolutePosition。 |
| `getBounds()` | 世界边界 `{min,max}` 的复制值。 |
| `refreshBounds()` | 明确移动/缩放庭院后强制更新一次矩阵和射线高度边界；正常拾取无需调用。移动庭院后导航模块也需自己的 refreshTransforms。 |
| `dispose()` | 清理本次导入的网格、材质、贴图和注册的阴影对象，保留已有场景对象；可重复调用，scene 销毁时也自动调用。释放后拾取方法报错。 |
| `attribution` / `report` | 署名、缩放、分类数量及限制。 |

全部网格可拾取，并带 `courtyardCategory` 元数据；只有地面带 `ground:true`，只有核查树允许前景淡出，其余带 `noOcclusionFade:true`。点击移动仍须使用 groundMeshes 的 predicate，不能直接采用最前面的装饰物命中；房屋交互点也需单独配置。导入中原有静态装饰猫保持为装饰，不能冒充有状态的玩家宠物。

资源独立归本次加载所有。不要把导入材质转交到玩家、猫或其他场景上，再期待释放庭院仍保留这些资源。模块不会写存档或私人健康数据。遮挡控制器需先于庭院 dispose；若外部继续持有已释放网格，应清理其引用。

## 验证范围

`tests/courtyard-scene.spec.cjs` 用实际 GLB 在 Vite + Babylon 浏览器加载，而非模拟加载器。覆盖 10 米高度/底点、593 个网格独立归属、3 个地面、9 棵树与地面不重叠、原材质贴图存在、池外远点无地面、实际庭院点高度及偏移投影、20 次地面拾取不强制重算矩阵、释放只清理自身资源。截图和 JSON 报告由 Playwright 生成。

Android Chromium 和 iPhone WebKit 两个浏览器项目均通过（2/2，11.0 秒）。这是桌面自动化中的移动视口，不是手机硬件性能测试。

不等于完整导航、树干碰撞、角色避让、实机性能或美术验收。点投影会命中墙后草地，因此进入玩法后必须再通过 `createCourtyardNavigation` 校验脚印/步高/障碍；它本身也仍是保守近似模型。
