# CoupleFit 钓鱼与鱼塘

## 钓鱼试玩

从仓库根目录运行 `npm ci` 和 `npm run dev -- --host 127.0.0.1 --port 5177`，打开 `/game/ported/fishing/preview.html`。试玩有独立的抛竿、等待咬钩、提竿、收线、鱼逃脱和收起鱼竿流程。按住收线会缩短鱼线并增加张力，松手会降低张力。持续绷紧会断线。触控可按住按钮，键盘可用空格或回车。试玩的捕获仅显示在当页。

`game/ported/fishing/reel-session.mjs` 的 `createFishingSession({random})` 提供 `state()` 和 `dispatch({type, now})`。使用同一个单调毫秒时钟。命令为 `cast`、`tick`、`hook`、`reel-start`、`reel-stop`、`cancel` 和 `reset`。`caught` 的 `result.kind` 是 `caught`，代表当次会话的动作结果，领取由整合端的事务处理。取消和逃脱没有产物，终态保留到下一次显式重置。页面关闭、失焦、后台或指针取消会结束活动会话。

### 本机验证

- `node --test tests/ported-fishing-session.test.cjs tests/fishing-store.test.cjs` 共 13 项通过，覆盖钓获、错过咬钩、断线、重复命令、取消、暂停、原鱼篓和旧存档。
- 在 Android Chromium 模拟触控上完成抛、提、按住收线、松手、钓获及触控取消，在 iPhone WebKit 模拟环境用点按和键盘完成钓获及 Esc 收竿。两个页面均核对三张素材正常加载和本机存储不变。 [Android 试玩实际截图](preview-mobile.webp)

### 整合约定

正式农场入口暂待整合端接线。沿用现有 `createFishingStore` 的 `pending`、天气和季节概率、背包以及农场写锁。开竿后需要将现有存档返回的咬钩时间接成状态机的同一个咬钩时钟，再由整合端用当次鱼竿标识和期望修订号提交鱼获。现有 `reel` 命令本身不校验试玩动作，接线必须由整合端确认当次状态机达到 `caught` 才调用。取消、断线和未提竿要走现有取消事务。双标签页须竞争同一个 pending 版本。遇到旧版本回读，不能重发鱼获。纯规则和试玩不保存鱼、经验或健康积分。

## 来源文件处理台账

路径及 SHA-256 来自本轮清单。交接归档的第三方商业代码和素材缺少可用于发行的授权。本轮根据 CoupleFit 现有接口独立实现，原目录的路径只用于追踪功能范围。

| 来源路径 | SHA-256 | 当前处理结果 |
| --- | --- | --- |
| `Stardew Valley/StardewValley.Tools/FishingRod.cs` | `497b255f3ae19de01800ea5c48786f2554273e22234c768cff4ff526d0398c98` | 抛、等、提、收、取消由 `reel-session.mjs` 提供，已接到 `preview.mjs`。生产鱼获事务待整合。 |
| `Stardew Valley/StardewValley.Menus/BobberBar.cs` | `28686b3a5bcb639bc3bfc6ca77c9e152d434a025b1f5e569c41f46825043add0` | CoupleFit 采用自己的张力和收线进度交互，预览使用原生量表。 |
| `Stardew Valley/StardewValley.Buildings/FishPond.cs` | `317fbc181deabe5aa1ea39a7fa9e194a84dad4f48022faee8c9ed078699be6d9` | `pond-rules.mjs` 和 `pond-view.mjs` 已接通投放、容量、成长、取回和领取的独立试玩。正式设施建造和库存归整合端。 |
| `Stardew Valley/StardewValley.Objects/FishTankFurniture.cs` | `dd1af59d57bafedd68bed558d37dedae48b3a418a921b84e105c949344433194` | 展示缸待做，依赖住宅布置与实际鱼篓。 |
| `StardewValley.GameData/StardewValley.GameData.FishPonds/FishPondData.cs` | `625496deead08e4907407848ae59da0ea6be5fc2d3948ae4c1e821e83405fd67` | `pond-rules.mjs` 使用项目六种鱼和游戏季节，见 [鱼塘规则](pond-contract.md)。 |
| `StardewValley.GameData/StardewValley.GameData.FishPonds/FishPondReward.cs` | `e048f45789c1d8888d960345877dfd84ac62536e402f5148cc049cf457376775` | 试玩支持一次成熟得到一条同种幼鱼，进入试玩鱼篓。正式鱼篓与其他产物待接线。 |

## 开源复用

- 现有 Phaser 3.90 提供主场景时钟，预览使用浏览器单调时钟和原生 Pointer Events 处理按住、取消和捕获。状态规则可以直接用 Node 跑。 [Phaser 3.90 场景文档](https://docs.phaser.io/api-documentation/3.90.0/class/scene) · [W3C Pointer Events](https://www.w3.org/TR/pointerevents/)
- XState 已覆盖通用状态机，但新增运行时仍需要实现钓鱼的时间和拉力。Tidewater 的开源钓鱼绑定 WebGPU 和完整的 3D 海洋场景。此次沿用现有 Vite/Phaser，使用项目自己的钓鱼状态和素材。 [XState MIT 许可](https://github.com/statelyai/xstate/blob/main/LICENSE) · [Tidewater 源仓库](https://github.com/dgreenheck/tidewater)

## 2D 素材

- 池塘和鱼获沿用项目的 `assets/2d/fishing-pond-illustration-v1.png` 和 `assets/2d/inventory-fish.webp`，来源见 [项目素材清单](../../../assets/SOURCES.md)。浮标下沉、回弹和水面涟漪取自当前会话状态并用 CSS 绘制，减少动态效果设置关闭位移动画。
- `assets/2d/fishing/cork-float.webp` 使用内置 ImageGen，以原鱼获插图的水彩质感为风格参考生成。提示要求微俯视、陶红上半部、旧象牙色下半部、短棕木柄，单件漂浮球、透明背景，省去水面、文字、鱼和场景。用 libwebp 1.6.0 保留透明通道，裁剪后无损保存为 111 × 144 像素。SHA-256 `05418b8e23c2dbb47d354b1a4e0a097a6d7e4d87e887ca129170fe3160f7d242`。 [libwebp cwebp 官方选项](https://developers.google.com/speed/webp/docs/cwebp)
