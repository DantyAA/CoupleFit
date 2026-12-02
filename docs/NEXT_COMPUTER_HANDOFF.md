# 换电脑继续开发：交接记录

更新日期：2026-12-02。完整需求和项目约束分别见 `PRODUCT_REQUIREMENTS.md` 与仓库根目录 `AGENTS.md`。先阅读本文件，再阅读 `CURRENT_STATUS.md` 和 `DEVELOPMENT_PLAN.md`；历史测试数字不代表当前提交已全部通过。

## 最新方向调整

用户希望游戏地图改为类似《星露谷物语》的俯视角 2D 农场经营玩法，覆盖种植、钓鱼、采集、制作、四季、探索等丰富系统，并融入夫妻联机、健康进程和重点宠物养成。宠物在地图中自然活动，近景互动则使用细腻的抚摸、喂食、玩耍、睡眠等动画。参考玩法思路，使用自有或合法授权的地图、美术、角色、故事与代码。用户已认可 `art-direction/2d-farming-gameplay-concept.png` 的画风；该图是 AI 制作的方向稿，不是实际游戏截图。此前 3D 庭院不再作为当前优先画风。

## 本次保存的工作

- 这是开发中的项目快照，不是成品。用户明确要求先确定精致、温暖的游戏画面，再完善交互；已认可的美术方向见 `art-direction/pet-garden-ui-concept.png`，它是概念图，不是游戏截图。现有内部游戏画面和角色、猫、UI 尚未通过用户美术验收。
- `/game/` 默认展示明确标识的概念页；本地 Vite 开发环境可通过 `/game/?playtest=1` 查看旧内部可操作场景。此场景并非认可的最终画面。生产构建不会通过参数开放该内部场景。
- 已加入 English Cottage 庭院模型及来源、CC BY 4.0 许可和 WebP 优化记录（`assets/third-party/english-cottage/`）。优化后的模型约 24 MB；它是真实 3D 模型，但**尚未接入主游戏场景**。它与现有人物、宠物的画风尚不统一，移动端真机性能及最终美术均未验收。
- `game/courtyard-scene.mjs`、`game/courtyard-navigation.mjs` 和 `game/foreground-occlusion.mjs` 是独立模块，尚未集成至主世界。庭院载入已用 Chromium 和 WebKit 检查；导航有单元测试和原始模型的独立场景路线试验，优化模型接入后的完整行走、树干碰撞、动态避碰、寻路和真实手机性能尚未验证。具体接口和限制见 `art-direction/COURTYARD_SCENE_MODULE.md` 与 `art-direction/FOREGROUND_OCCLUSION.md`。
- `game/ui-preview/` 是独立界面方向试验，不是可玩的最终游戏；宠物愿望模块及 SQL 迁移尚未完成线上集成。Supabase 迁移仅在仓库中，未部署；不要清空或替换已有数据库。
- `assets/local-licensed/`、依赖、构建输出和测试报告被 Git 忽略，不会随提交迁移；独立研究截图与原始大型素材在其中。已提交模型及其许可、文档足以继续开发，原始模型如需重新下载请按来源文件核对授权及哈希。

## 新电脑启动

克隆同一个 GitHub 仓库，检出保存本次工作的 `codex/handoff-20261202` 分支，然后执行：

```sh
npm ci
npx playwright install chromium webkit
npm run dev
```

访问终端显示的本地地址，默认一般是 `http://127.0.0.1:5173/game/`。检查 `npm run test:unit`、`npm run test:mobile` 和 `npm run build`，不要使用真实私人健康数据测试。Supabase 登录凭据和环境配置不会随 Git 提交，按现有项目安全方式在新电脑配置；不要提交密码或密钥。

## 合并与后续顺序

此分支基于较早的主分支，远端主分支在本次保存前已有新的提交，且可能仍有其他开发端工作。先 `git fetch origin`、检查差异和在其他开发端确认状态；在隔离分支合并最新 `origin/main` 并人工处理冲突，尤其检查 `index.html`、健康记录、Supabase 和安装入口。不要强推、覆盖主分支或擅自部署数据库。

本次交接前 `npm run test:unit` 为 59 项通过。完整移动测试中 Android Chromium 的 `controls.spec.cjs` 移动响应和 `feed.spec.cjs` 远距离喂食前置步骤出现超时；当时构建和多浏览器测试同时运行，原因未确定，须在新环境单独复测并排查，不能视作已通过。此前文档的测试数字是历史记录。推送因本机缺少 GitHub HTTPS 登录凭据失败，GitHub Actions 尚未触发；可通过本机的 Git bundle 迁移，或在登录 GitHub 后推送该分支。

1. 围绕已认可的方向寻找许可清晰且画风统一的精细人物、宠物和环境素材，保留来源和署名；不要用概念图冒充实际游戏画面。
2. 将庭院加载、贴地导航和遮挡模块接入独立可运行的开发场景，处理地形高差、镜头、碰撞与性能；完成实机截图、交互和浏览器验证后，再决定替换现有预览。
3. 优先迭代真实自然的宠物骨骼动画、照护互动及长期陪伴；人物为两位成人，按双方实际数据安全近似体现体型，BMI 不作为诊断或减重奖励依据。
4. 继续建设健康核心、夫妻账号和共享存档、权威资源账本、实时联机、内容和移动端；先验证权限和数据迁移，再连接既有 Supabase。完整目标见产品需求，未实现或未验证不得标记完成。
5. 跑完整测试和 GitHub Actions；记录失败与限制，不降低测试标准。最终游戏完成前持续进行视觉和真机验收。
