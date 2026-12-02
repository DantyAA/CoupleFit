# 美术筛选与已取得样本

2026-12-02，按用户最新纠正更新。以下是素材调查与筛选结果，未经实际游戏近景和用户体验验收的素材不标为最终合格，不把“可下载”与“好看”混为一谈。

## 已明确的美术选择

人物偏向《闪耀暖暖》的精致程度：成人、优雅自然、漂亮，皮肤清透，头发和服装有细节。**不是 Q 版大头娃娃、儿童玩偶或切面方块人**。先前 KayKit 人类与 Fab Cartoon Cute Girl 类型不作为最终人物方案。宠物仍需圆润柔软、有灵气，有自然的面部表情及照护动作；人物与宠物不必采用相同的头身比例，但材质、光照与世界应统一。

免费素材优先，品质不合格继续找。用户表示必要时单套几十元人民币，但没有授权本轮自动购买。参考商业作品的品质与设计思路不授权复制其角色、服装、音乐或场景。现有 KayKit/Quaternius 切面风格不因改光照或加动画就自动满足新目标。

## 当前可比较的方向

| 方向 | 实际证据与现状 | 适配、动画与风险 |
| --- | --- | --- |
| 优先试玩：精致成人角色待筛选 + Smooth Pets 免费宠物 + 手绘植被 | 人物由主开发端继续筛选；本轮**未宣称人物已选定**。Smooth 免费狗/狐/兔已下载并查看作者四视图，轮廓圆润、表面光滑、有腮红和眼睛细节，优于此前明显切面模型，但仍偏简化软胶玩具，不能宣称达到精品手游最终标准。 | GLB 直接兼容 Babylon；每只 31 段实际动画，表情用骨骼切换，不是脸部 morph。三个免费样本 CC BY 4.0 可修改分享，须署名。已结构验证，近景动作、材质和真机效果待验收。 |
| 环境独立候选：ElijahCobden 手绘林地 | 已实际查看作者 v1.1 封面：树叶以有层次的手绘色块和细枝表现，较原先光秃切面树更柔和。提供免费作者包，当前为环境候选，不是完整情侣岛屿或可交付整套游戏。 | Unity URP package，CC BY 4.0；需取出原始网格/纹理并重建风动与叶片 shader，不因素材来自 Unity 就更换引擎。不含宠物或 BMI morph。完整下载与转换状态见下节。 |
| 已淘汰：Quirky 免费八动物、Vinish 英短 | 已查看 Quirky 官方图，仍有明显切面和过度简化眼睛；Vinish 英短预览比例、眼睛与表面不符合目标。不能因前者有表情、后者面数多就推荐为升级。 | Quirky 页面描述表情能力较完整，但视觉不合适，本轮未引入。Vinish 不下载。不是给用户凑数的备选。 |

## Smooth 免费样本：真实文件

作者[免费样本及许可说明](https://sneznyj.itch.io/smooth-pets-free)，[官方整包预览图与动画入口](https://3d.sneznyj.com/assets/smooth-pets/)。**免费许可仅覆盖下列三只，不覆盖整包其余角色或网站付费预览模型。**

暂存于已忽略的 `assets/local-licensed/sneznyj/smooth-pets-free/`：

- `GLB/BiscuitPuppy.glb`：狗，1,720,948 bytes、29 关节。
- `GLB/EmberFox.glb`：狐，1,738,744 bytes、29 关节。
- `GLB/CottonBunny.glb`：兔，1,582,604 bytes、27 关节。
- `LICENSE.txt`、`README.txt`：下载包内原始许可与说明；`Views/*_4_views.jpg` 为已查看的作者四视图。
- `ASSET-VALIDATION.json`：逐件 SHA-256、关节、动画与 Khronos validator 报告。三个模型均 0 errors、各 1 warning，运行表现仍需实际检查。

31 个实际动画名为小写：`idle, walk, run, jump, fall, roll, crouch, sneak, crawl, climb, swim, fly, sit, lie, wave, cheer, laugh, cry, dance, talk, eat, emote, emote-yes, emote-no, attack, kick, throw, interact, hit, block, die`。不把网页中的动作营销名称当作真实 clip 名；战斗和死亡片段不代表产品要引入相应玩法。

包内许可明确为 CC BY 4.0，允许使用、修改和分享网格、纹理及动画，要求保留署名和许可并说明修改。推荐署名：**Smooth Pets by Sneznyj 3D (sneznyj.com), CC BY 4.0**。暂不改公共资产与构建路径，待整合人核对并实际试用后再决定采用。

## 环境及其他官方调查入口

- ElijahCobden [Stylized Nature Pack 作者页、截图及免费入口](https://elijahcobden.itch.io/stylized-nature-pack)：CC BY 4.0；已下载原始 16MB Unity package，保存于 `assets/local-licensed/elijahcobden/StylisedNatureV1.1.unitypackage`，原始 FBX、纹理、材质及 shader 已安全提取至该目录的 `source/Assets/Stylised Nature/`，清单见 `SOURCE-INVENTORY.json`。使用校验官网 SHA-256 的 Blender 4.5.9 导出六件 GLB，修正轴与基点、映射作者手绘 PNG、将叶色烘进派生纹理并使用 MASK 透明裁切。独立 Babylon 已实际加载 Tree1/3/Bush，纹理、透明叶缘、树冠与灌木阴影可见且无页面错误，证据为 `converted/babylon-studio.png`、`BABYLON-LOAD-REPORT.json`。全六件结构验证 0 errors。仅通过素材小样验证，风动等 Unity shader 未完整移植，尚非完整岛屿升级或真机验收。
- Omabuarts [免费动物作者页](https://omabuarts.itch.io/quirky-series-free-animals)、[实际查看的官方图](https://www.omabuarts.com/wp-content/uploads/2023/04/SS00-53.png)、[作者许可](https://www.omabuarts.com/about/license/)：免费包列表是八种，页面部分数量和总系列文案混杂，不能按总系列数冒算。作者许可禁止裸资产再分发，不是 CC0；即便将来另选该作者其他作品，也不能直接上传公共 GitHub。
- [NatureForge 作者当前页](https://emaceart.itch.io/poly-meadows)虽有 Godot 项目与松散 GLB，旧“免费”入口现已跳转收费且仍是 low-poly 定位，未采购，不能按旧帖子宣称免费可用，更不能仅因完整场景模板而仓促换引擎。

下一步应在同一场景中实际预览“成人角色 + 宠物 + 一小片环境”的近景、行走和情绪，再决定资产路线；本轮没有发现一套已验证、免费、同时包含精致成人夫妻、柔软宠物和完整经营场景的现成正式产品模板。

## 2026-12-03 银渐层行走素材再评估

- [FrolicForge · Cat Animation: High-Res 2d](https://frolicforge.itch.io/cat-animation-high-res)：作者页面列出 12 帧行走，单帧 128/256/512 像素及 512 像素独立 PNG，免费版允许个人和商业项目使用及修改，禁止转售或重新分发素材，建议署名。作者标明 AI 辅助；页面只列行走，待机、坐下等尚在计划中。当前设备无法连接作者下载站，未取得原文件，透明边缘、循环、色彩、猫品种和俯视地图视角均未验收。不能将其原始素材直接提交公开仓库；须先核对作者许可及游戏内分发方式。
- [LuizMelo · Pet Cats Pack](https://luizmelo.itch.io/pet-cat-pack)：作者标明 CC0，6 只猫每只 12 种动作（含行走、睡觉和伸展），但单猫仅约 20×14 像素、侧视像素风。已核对一份 [CC0 灰猫打包图及出处](https://github.com/euuuuuuan/todak-public/blob/main/CREDITS.md)，SHA-256 为 `a7d389fcc1b9010a3eea783e4432633b1710688c61d6ac79a4684dd8b4252c0b`；仅作本机研究，画风和尺寸与用户认可的精细农场不一致，未接入游戏。

目前以上均未通过实际游戏中的视觉与动作验收；应继续寻找风格一致的银渐层、四向行走和多种互动动作。不要用网络预览图代替有授权的原始精灵文件。
