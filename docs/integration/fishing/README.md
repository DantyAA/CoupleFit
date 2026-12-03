# CoupleFit 钓鱼与鱼塘

## 钓鱼试玩

从仓库根目录运行 `npm ci` 和 `npm run dev -- --host 127.0.0.1 --port 5177`，打开 `/game/ported/fishing/preview.html`。试玩有独立的抛竿、等待咬钩、提竿、收线、鱼逃脱和收起鱼竿流程。按住收线会缩短鱼线并增加张力，松手会降低张力。持续绷紧会断线。触控可按住按钮，键盘可用空格或回车。试玩的捕获仅显示在当页。

`game/ported/fishing/reel-session.mjs` 的 `createFishingSession({random})` 提供 `state()` 和 `dispatch({type, now})`。使用同一个单调毫秒时钟。命令为 `cast`、`tick`、`hook`、`reel-start`、`reel-stop`、`cancel` 和 `reset`。`caught` 的 `result.kind` 是 `caught`，代表当次会话的动作结果，领取由整合端的事务处理。取消和逃脱没有产物，终态保留到下一次显式重置。页面关闭、失焦、后台或指针取消会结束活动会话。

### 本机验证

- `node --test tests/ported-fishing-session.test.cjs tests/fishing-store.test.cjs` 共 13 项通过，覆盖钓获、错过咬钩、断线、重复命令、取消、暂停、原鱼篓和旧存档。
- 在 Android Chromium 模拟触控上完成抛、提、按住收线、松手、钓获及触控取消，在 iPhone WebKit 模拟环境用点按和键盘完成钓获及 Esc 收竿。两个页面均核对三张素材正常加载和本机存储不变。 [Android 试玩实际截图](preview-mobile.webp)

### 整合约定

正式农场已通过 `game/fishing-attempt.mjs` 绑定真实鱼篓。独立试玩继续使用自己的临时会话。两端共用 `reel-session.mjs`。 [正式场景接线](../FISHING_INTEGRATION_01.md) · [兼容接口和跨版本边界](farm-fishing-contract.md)

## 来源文件处理台账

路径及 SHA-256 来自本轮清单。交接归档的第三方商业代码和素材缺少可用于发行的授权。本轮根据 CoupleFit 现有接口独立实现，原目录的路径只用于追踪功能范围。

### 逐方法记录

六份记录均已从归档核对原字节 SHA-256。每个具名方法按源行列出职责、依赖、本项目对应位置、实际接入与验收缺口。只有字段声明的数据文件按字段列出。

独立声明核对共匹配 138 个具名方法或构造函数及对应源行。Tree-sitter 的 C# 解析覆盖六个源码文件，另核对了 11 个匿名回调。访问器和字段规则另列。运行验证保留在各项的证据栏。 [Tree-sitter C# 语法](https://github.com/tree-sitter/tree-sitter-c-sharp)

- [FishingRod](methods/fishing-rod.md) 记录正式抛竿和入账路径、装备、活动及多人缺口。
- [BobberBar](methods/bobber-bar.md) 记录正式收线状态、输入、渲染及结算缺口。
- [FishPond](methods/fish-pond.md)、[FishPondData](methods/fish-pond-data.md) 与 [FishPondReward](methods/fish-pond-reward.md) 记录现有养殖规则和人口分段、请求、每日产物及正式事务缺口。
- [FishTankFurniture](methods/fish-tank-furniture.md) 记录现有槽位和正式家具、分组容量、装饰、水中行为及同步缺口。

整合端可从这些记录审阅更新项目 [总台账](../local-source-inventory.json)。首轮正式操作需要[设施登记与摆放](first-facility-registration.md)、[鱼篓与设施的单次保存补丁](first-live-transfers.patch.md)和[场景挂点](aquaculture-scene-mount.md)。扩容与独立产物沿[管理事务](aquaculture-persistence-plan.md)继续接入。

| 来源路径 | SHA-256 | 当前处理结果 |
| --- | --- | --- |
| `Stardew Valley/StardewValley.Tools/FishingRod.cs` | `497b255f3ae19de01800ea5c48786f2554273e22234c768cff4ff526d0398c98` | 正式南岸已有抛、等、提、收、取消及实际鱼获写入。蓄力、水面落点和世界抛竿演出已有规则及挂点，正式待接。 |
| `Stardew Valley/StardewValley.Menus/BobberBar.cs` | `28686b3a5bcb639bc3bfc6ca77c9e152d434a025b1f5e569c41f46825043add0` | 原生张力和收线量表正式可操作，六鱼种原创拉力已备，正式鱼种绑定待接。 |
| `Stardew Valley/StardewValley.Buildings/FishPond.cs` | `317fbc181deabe5aa1ea39a7fa9e194a84dad4f48022faee8c9ed078699be6d9` | 投放、容量、成长、取回、幼鱼、扩容和独立产物已有规则与面板。正式设施建造和真实库存待接。 |
| `Stardew Valley/StardewValley.Objects/FishTankFurniture.cs` | `dd1af59d57bafedd68bed558d37dedae48b3a418a921b84e105c949344433194` | 已有三格混养、精确取回、分类底部槽和游鱼图层。正式住宅目录、物品库存与鱼篓接线待做。 |
| `StardewValley.GameData/StardewValley.GameData.FishPonds/FishPondData.cs` | `625496deead08e4907407848ae59da0ea6be5fc2d3948ae4c1e821e83405fd67` | 使用六鱼种、游戏日期、配置优先级与扩容阶段。正式鱼塘的目录和日切待接。 |
| `StardewValley.GameData/StardewValley.GameData.FishPonds/FishPondReward.cs` | `e048f45789c1d8888d960345877dfd84ac62536e402f5148cc049cf457376775` | 原创鱼卵是独立待领产物，有实际素材和合成入库规则。正式物品登记、日产物和真实入库待接。 |

## 开源复用

- 现有 Phaser 3.90 提供主场景时钟，预览使用浏览器单调时钟和原生 Pointer Events 处理按住、取消和捕获。状态规则可以直接用 Node 跑。 [Phaser 3.90 场景文档](https://docs.phaser.io/api-documentation/3.90.0/class/scene) · [W3C Pointer Events](https://www.w3.org/TR/pointerevents/)
- XState 已覆盖通用状态机，但新增运行时仍需要实现钓鱼的时间和拉力。Tidewater 的开源钓鱼绑定 WebGPU 和完整的 3D 海洋场景。此次沿用现有 Vite/Phaser，使用项目自己的钓鱼状态和素材。 [XState MIT 许可](https://github.com/statelyai/xstate/blob/main/LICENSE) · [Tidewater 源仓库](https://github.com/dgreenheck/tidewater)

## 2D 素材

- 池塘和鱼获沿用项目的 `assets/2d/fishing-pond-illustration-v1.png` 和 `assets/2d/inventory-fish.webp`，来源见 [项目素材清单](../../../assets/SOURCES.md)。浮标下沉、回弹和水面涟漪取自当前会话状态并用 CSS 绘制，减少动态效果设置关闭位移动画。
- `assets/2d/fishing/cork-float.webp` 使用内置 ImageGen，以原鱼获插图的水彩质感为风格参考生成。提示要求微俯视、陶红上半部、旧象牙色下半部、短棕木柄，单件漂浮球、透明背景，省去水面、文字、鱼和场景。用 libwebp 1.6.0 保留透明通道，裁剪后无损保存为 111 × 144 像素。SHA-256 `05418b8e23c2dbb47d354b1a4e0a097a6d7e4d87e887ca129170fe3160f7d242`。 [libwebp cwebp 官方选项](https://developers.google.com/speed/webp/docs/cwebp)
