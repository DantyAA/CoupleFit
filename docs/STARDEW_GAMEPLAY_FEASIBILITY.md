# 保留当前画面的玩法引擎可行性检查

2026-12-03：用户希望保留当前 CoupleFit 的人物、地图、宠物和界面，并希望复用成熟的《星露谷物语》玩法。用户说明仅两人私下游玩，愿意在必要时购买原游戏。购买正版可以提供正常游玩及对应购买许可覆盖的资源，不自动证明另一个项目有代码复用许可；不可把网上的反编译仓库当成已获授权的开源项目。

## 已核实

- [veywrn/StardewValley](https://github.com/veywrn/StardewValley) 自述基于 Windows Steam 版本，构建需先购买并安装原游戏，复制游戏依赖和 XNA 4.0 库；运行还需要原游戏 Content。仓库未显示独立的代码复用许可，不能据此推断可作为 CoupleFit 代码库使用。
- 上述工程使用 C#/XNA，当前游戏使用浏览器 Phaser/JavaScript；前者的渲染、世界对象、资源、存档和联网逻辑与引擎有耦合，不能作为 JavaScript 库直接替换。买入游戏并不会自动提供能够直接挂载 Phaser 的玩法模块。
- [MonoGame 平台列表](https://docs.monogame.net/articles/getting_started/platforms.html)有桌面和移动原生平台，网页方案需另外评估；[官方网页平台跟踪](https://github.com/MonoGame/MonoGame/issues/9515)仍在推进。不能把 MonoGame/WebAssembly 的一般可行性等同于该反编译游戏及 iOS Safari 已可运行。
- 未在本机标准 Steam 安装位置发现原游戏；尚未对用户其他位置的安装情况作结论，也没有安装、构建或运行反编译工程。
- 本项目 `game/main.js` 与农场规则、UI、坐标和动画调用有耦合；`farm-calendar-store.mjs` 提供现有存档/命令接口。地形、家具、作物和钓鱼有多个存档键；健康积分和跨设备同步还须通过 Supabase 服务端鉴权、幂等与权限测试。独立可运行的玩法层、原游戏数据映射和无损存档迁移均尚未验证。

## 继续验证的次序

1. 确定一个具体来源的使用许可、版本和必要依赖，并核实用户设备上是否已有相应正版；在验证有可行路线之前不要求购买。
2. 在隔离环境验证一项可观察的玩法状态转换，不接触真实健康数据，不改现有 Phaser 画面或生产数据库。
3. 设计清晰的玩法命令和状态接口，检查地图坐标、时间、物品、动作触发与存档之间的映射；迁移必须先验证旧存档保留和回滚。
4. 再验证 iPhone 网页运行、双人同步和现有健康入口。未完成之前，不宣称已替换玩法、已接入联机或达成完整游戏。

备选路线：在正版 PC 游戏上使用 [SMAPI](https://github.com/Pathoschild/SMAPI) 做私人 Mod，可直接使用原游戏运行环境，但它不等于当前 CoupleFit 网页，iOS 支持也不能假定。另可独立实测有明确许可证的农场项目，例如 [Hollowmere](https://github.com/robintrepte/hollowmere.tretu.de)；作者的功能列表和 MIT 声明并不替代我们对素材许可、可玩性、双人同步和手机体验的验收。
