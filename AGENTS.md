# CoupleFit 项目指令

## 接管原则
- 维护现有 CoupleFit 项目，不从头重建。继续使用现有 GitHub 仓库和 Supabase 项目。
- 保持现有手机安装入口和已有数据的兼容性；更改数据结构、站点路径或缓存策略前评估迁移影响。
- 不新建替代数据库，不重置数据。用户于 2026-12-02 明确要求继续自主开发、代码提交后触发 GitHub Actions；该授权允许为完成开发提交与推送代码，随后检查 Actions 并修复失败。推送前核实是否会自动部署、检查差异及旧开发端冲突，保护现有数据与安装入口；涉及不可逆数据操作仍需明确授权。
- 不提交个人健康数据、登录凭据、私钥或 Supabase service-role 密钥。
- 接管前确认旧开发端是否仍在修改代码；本地修改可先进行，发布前协调开发端。

## 代码结构
- `game/index.html`、`game/main.js`、`game/world.js`：BabylonJS 真实 3D 游戏入口、UI 交互与场景；`game/save-store.mjs`：本地玩法存档。
- `assets/third-party/`、`assets/SOURCES.md`：实际授权 GLB、许可和来源；原 2D 背景叠图只算废弃视觉草稿，不是最终游戏界面。
- `index.html`：页面、样式、本地记录、趋势、比赛、情侣互动与游戏功能。
- `cloud.js`：Supabase 认证、成员身份、记录和图片存储。
- `manifest.json`、`sw.js`、`icon.svg`：PWA 配置及资源。
- `tests/mobile.spec.cjs`、`playwright.config.cjs`：移动浏览器测试。
- `.github/workflows/`：GitHub Actions 测试工作流。

## 开发与验证
- 开发运行：`npm run dev`。默认 `http://127.0.0.1:5173/game/` 为明确标注“概念图 · 非游戏截图”的制作方向页，用户否定的旧预览已撤下；只有 Vite DEV 的 `/game/?playtest=1` 可开启内部调试场景，生产构建不能靠参数开启。根 `/index.html` 保留旧健康入口，不改原手机安装 start_url。`npm run build` 执行 Vite 双入口生产构建。
- 仅旧静态入口可用 `npm start`（Python 8080）；游戏源模块依赖 Vite 解析包导入，不能用 Python 静态服务器代替游戏开发服务。
- 按现有 CI 和锁文件安装测试依赖：`npm ci`；Playwright 固定为 `1.55.1`，修改依赖时同步 `package.json` 和 `package-lock.json`。
- 安装浏览器：`npx playwright install chromium webkit`；完整测试：`npm test`（先 Node 核心测试，再移动浏览器）；分别运行：`npm run test:unit`、`npm run test:mobile`。
- 行为改动后运行相关测试；仅文档修改不要求安装浏览器或运行 UI 测试。
- 现有测试主要覆盖本地模式，不能据此声称 Supabase 登录、权限及跨设备同步已验证。
- 健康记录与关爱互动不应鼓励极端减重；保留现有不按减重幅度自动增加奖励的原则。
- 测试只使用合成数据，不使用真实私人健康数据。核心规则、权限隔离、幂等奖励和同步须有自动化验证，不得降低测试标准换取通过。
- 自主运行、调试、截图和视觉验收；未实现或未经验证的功能不得标记完成。阶段性原型不等于商业级最终交付。
- 用户要求模块并行开发；分配明确文件所有权，避免多人同时改动 `index.html` 或 `cloud.js`，集成时检查兼容性。

## 上下文
先阅读 `docs/PRODUCT_REQUIREMENTS.md` 和 `docs/DEVELOPMENT_PLAN.md`；用户最新完整目标已于 2026-12-02 持久化。`docs/HANDOFF.md` 是首次接管历史快照，其“需求尚未提供”等描述不代表当前状态。

不得将推测写成已确认需求。用户后续明确奖金规则以代码为准：7 天/300 元、28 天/700 元；奖金不自动结算，待健康审核及双方确认，体重下降不直接决定奖金。目前没有分差实现，不自行编造；未来规则变更单独设计验收。持续沿用原仓库与现有 Supabase，按阶段实现全部目标，不以简单 Emoji、粗糙卡片或占位内容代替最终美术和内容数量验收。

用户希望妻子愿意每天主动回来玩自己喜欢的宠物内容，具体自主选择、陪伴记忆及短中长期循环见 `docs/PET_DESIGN.md`。不承诺上瘾，不以强迫签到、漏签惩罚或付费抽卡实现回访。

夫妻联机共同岛屿是正式目标：可见双方角色，共享宠物、种植、装修和探索。先实现绑定权限、共享存档及异步状态，再实现 Realtime 在线位置和场景动作；必须验收断网恢复、权威资源校验和并发冲突处理。

最新引擎决策见 `docs/ARCHITECTURE.md`：使用 BabylonJS 9.38.1 + loaders、Vite 6.4.6 的真实 3D 场景，不叠加 Phaser/PixiJS/Rive；React + TypeScript UI 尚未落地。用户最新允许不限素材类型、自主推进，但整个游戏必须极精致、协调，保留网页版，不再逐项要求用户确认参考。概念图只作为制作基准，不得当作已实现画面。

当前内部已接入 pixiv/VRoid CC0 HairSample 男女真人分身、Quaternius CC0 Universal Animation Library Standard 的真实骨骼动作、kenchoo 橘白猫（原作 guillaume bolis，SuperactiveGames 改编，CC BY 4.0）与手绘草土地表。当前人物、宠物、环境和 UI 均未通过最终美术验收。旧 KayKit/Quaternius 切面角色与 Smooth Pets 不能继续作为合格视觉方案；狐狸不作为夫妻玩家。两人类仍须自然成人比例、细致脸/发/服装，不能用大头娃娃或低模替代；实时联机未完成。

最新测试记录以 `docs/VERIFICATION.md` 为准：39 项 Node 单元测试、16 项移动浏览器及生产构建已过，未降低断言；游戏 chunk 仍约4.75MB有体积警告。实看场景仍空旷、不精细，美术不通过，默认入口继续撤下内部预览。默认概念页模型请求为空；IAB localhost 仍失败，独立 Playwright 和本地 HTTP 正常，不声称 IAB 已恢复。未验证的功能、画质或性能不得标记完成。
