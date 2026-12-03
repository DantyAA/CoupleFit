# 保留当前画面的玩法引擎可行性检查

## 最新核查与路线

2026-12-03 再次通过 GitHub API 检查 `Dannode36/StardewValleyDecompiled` 与 `veywrn/StardewValley`：两者 `license` 均为 `null`，根目录未发现 LICENSE/COPYING，只有 README；未获得可用于本项目整套转换的复用许可。该检查不排除存在未提供的其他授权，如用户提供新的具体授权来源，应重新核查。REA 或反编译工具的 MIT 许可不扩展到所分析游戏。

用户已选择保留网页版，复用适配的开源组件并独立实现完整玩法。当前没有将整套原游戏代码转译接入，也没有声称已完成所有玩法；已有实际本机增量见 [GAMEPLAY_COVERAGE.md](GAMEPLAY_COVERAGE.md) 与 [GARDEN_SYSTEM.md](GARDEN_SYSTEM.md)。支持原版 Mod 仍是另一条路线，不能未经明确选择就把网页项目替换为桌面 Mod。

2026-12-03：用户希望保留当前 CoupleFit 的人物、地图、宠物和界面，并希望复用成熟的《星露谷物语》玩法。用户说明仅两人私下游玩，愿意在必要时购买原游戏。购买正版可以提供正常游玩及对应购买许可覆盖的资源，不自动证明另一个项目有代码复用许可；不可把网上的反编译仓库当成已获授权的开源项目。

## 已核实

- [veywrn/StardewValley](https://github.com/veywrn/StardewValley) 自述基于 Windows Steam 版本，构建需先购买并安装原游戏，复制游戏依赖和 XNA 4.0 库；运行还需要原游戏 Content。仓库未显示独立的代码复用许可，不能据此推断可作为 CoupleFit 代码库使用。
- 上述工程使用 C#/XNA，当前游戏使用浏览器 Phaser/JavaScript；前者的渲染、世界对象、资源、存档和联网逻辑与引擎有耦合，不能作为 JavaScript 库直接替换。买入游戏并不会自动提供能够直接挂载 Phaser 的玩法模块。
- [MonoGame 平台列表](https://docs.monogame.net/articles/getting_started/platforms.html)有桌面和移动原生平台，网页方案需另外评估；[官方网页平台跟踪](https://github.com/MonoGame/MonoGame/issues/9515)仍在推进。不能把 MonoGame/WebAssembly 的一般可行性等同于该反编译游戏及 iOS Safari 已可运行。
- 已在本机标准 Steam 安装位置找到用户安装的 Mac 版，依赖文件标识版本 1.6.15.24356，使用 .NET 6 和 MonoGame DesktopGL；尚未构建或运行反编译工程。对本机游戏 DLL 的隔离检查显示它不能直接作为 JavaScript 模块导入，也不是 WebAssembly 模块；这并未验证其他桥接方案。
- [Dannode36/StardewValleyDecompiled](https://github.com/Dannode36/StardewValleyDecompiled) 描述为 1.6 版反编译代码，GitHub API 未识别出仓库许可证；其具体版本、复用授权和与本机 1.6.15 的一致性尚未确认。支持制作 Mod 本身不等于确认允许将完整代码移植到另一程序。
- 该工程的 `Stardew Valley.csproj` 目标为 `netcoreapp6.0`，列出 MonoGame、xTile、SkiaSharp、Steamworks.NET、GalaxyCSharp、Lidgren.Network、BmFont、TextCopy 和两个哈希 DLL 共 10 个外部程序集；2026-12-03 逐一确认这些文件存在于本机 Mac 游戏目录。仅证明文件存在，未检查版本/API 兼容、构建成功、浏览器可运行或复用授权。现有机器尚未验证构建工具链，不能推断能无修改编译。
- 反编译工程包含农作物、耕地、工具、动物、NPC、位置、存档和多人等类；这些文件与 `Game1`、`Farmer`、地图及游戏数据存在共同依赖，不能仅把一个文件转成 JavaScript 就得到完整规则。需要建立明确的世界状态、时间、物品及命令接口，逐项对照实际行为。
- 本项目 `game/main.js` 与农场规则、UI、坐标和动画调用有耦合；`farm-calendar-store.mjs` 提供现有存档/命令接口。地形、家具、作物和钓鱼有多个存档键；健康积分和跨设备同步还须通过 Supabase 服务端鉴权、幂等与权限测试。独立可运行的玩法层、原游戏数据映射和无损存档迁移均尚未验证。

## 继续验证的次序

1. 确定一个具体来源的使用许可、版本和必要依赖，并核实用户设备上是否已有相应正版；在验证有可行路线之前不要求购买。
2. 在隔离环境验证一项可观察的玩法状态转换，不接触真实健康数据，不改现有 Phaser 画面或生产数据库。
3. 设计清晰的玩法命令和状态接口，检查地图坐标、时间、物品、动作触发与存档之间的映射。用户已允许重置旧农场；健康数据和账号仍须隔离保护，不得将农场重置扩大到这些数据。
4. 再验证 iPhone 网页运行、双人同步和现有健康入口。未完成之前，不宣称已替换玩法、已接入联机或达成完整游戏。

备选路线：在正版 PC 游戏上使用 [SMAPI](https://github.com/Pathoschild/SMAPI) 做私人 Mod，可直接使用原游戏运行环境，但它不等于当前 CoupleFit 网页，iOS 支持也不能假定。另可独立实测有明确许可证的农场项目，例如 [Hollowmere](https://github.com/robintrepte/hollowmere.tretu.de)；作者的功能列表和 MIT 声明并不替代我们对素材许可、可玩性、双人同步和手机体验的验收。

## 运行时路线核查（2026-12-03）

- 本机游戏目录包含 `Stardew Valley.dll`、`StardewValley.GameData.dll` 和 `MonoGame.Framework.dll`；当前 shell 的 `PATH` 中没有找到 `dotnet` 或 `ilspycmd`。这是环境检查，不代表游戏本身无法运行，也未尝试安装工具或编译源码。
- [该反编译仓库 README](https://github.com/Dannode36/StardewValleyDecompiled/blob/main/README.md) 将其目的描述为理解游戏内部实现、辅助制作 Mod，并要求自行提供外部引用；没有看到授予 CoupleFit 复制、改写或重新发布游戏代码的许可。[Mod 作者指南](https://stardewvalleywiki.com/Modding:Modder_Guide/Get_Started)也讲解对已安装游戏反编译以制作 Mod，但这不是另一个项目移植完整源码的授权。依赖库应单独核实，不能因为 MonoGame 可开源使用就推断游戏代码和素材可用。
- [Microsoft 的 .NET WebAssembly 文档](https://learn.microsoft.com/en-us/aspnet/core/client-side/dotnet-interop/)说明浏览器中的 .NET 组件能与 JavaScript 互操作；这只证明一种技术机制，并不证明桌面 DLL 可原样运行。MonoGame 官方平台页列出 DesktopGL、iOS 和 Android，但目前没有列出正式 Web 平台；网页目标的进展见[上游跟踪](https://github.com/MonoGame/MonoGame/issues/9515)。要从原游戏抽离可用于 Phaser 的状态引擎，仍须分别解决桌面依赖、内容加载、渲染、输入、时钟、联网和存档耦合，并先取得所需权利。WebAssembly 或 JS 互操作本身不解决这些问题。
- 三条路线区别：① 通过 SMAPI 在本机原游戏进程内扩展：保有原版运行时，但不是独立网页，画面整体替换的范围和成本待验证；② 将原版源码或组件接到 Phaser：保留现有画面是目标，但授权、构建、依赖和浏览器运行均未证明；③ 独立的 Web 玩法内核接到现有 Phaser：适配成本和内容量大，但不依赖原桌面进程。三者均未完成联机或 iPhone 验证。
- 可执行的下一步：先明确浏览器独立玩法接口（命令、世界状态、时间推进、物品和事件），在合成农场上接通一个完整操作闭环；与现有画面映射，确保重置只触及游戏数据。若要继续探索直接代码复用，先按具体权利人、版本和用途记录授权证据，再在隔离目录验证一个最小依赖切片；不要把用户购买的 DLL、原游戏资源、健康数据或未授权代码提交到仓库。之后逐项覆盖其他系统，不能将单个闭环视为完整转换。
