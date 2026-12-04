# 第三方 3D 素材来源

更新：2026-12-02。以下记录实际文件及授权，不代表最终美术通过。默认 `/game/` 当前只展示明确标注的概念图；模型场景仅供 Vite 开发模式 `/game/?playtest=1` 内部验证，不能把概念图当成真实游戏截图。

## 当前内部集成

### 人物：pixiv / VRoid HairSample（CC0）

`third-party/vrm-samples/HairSample_Male.vrm`、`HairSample_Female.vrm`。原作者 pixiv / VRoid；分发镜像 [madjin/vrm-samples](https://github.com/madjin/vrm-samples)，固定提交 `e16eb187100149a315ad92c3c9968f1d5baa6c7d`；本次具体 HairSample 文件的内嵌 VRM meta 已核为 CC0，不能把这一结论套用于所有 VRM 示例。作者[示例模型条款](https://vroid.pixiv.help/hc/en-us/articles/4402614652569-Do-VRoid-Studio-s-sample-models-come-with-conditions-of-use)、文件哈希和许可全文见该目录 `SOURCES.json`、`CC0-1.0.txt`。

模型保留原皮肤、脸、头发和服装材质；运行时隐藏女性样本猫耳。当前真实待机/行走/交互动作来自下述 UAL；不再使用 KayKit 动作作为当前来源。两位样本接入不等于人物造型、服装体型适配或完整头发次级运动通过验收。

### 人物动作：Quaternius Universal Animation Library（CC0）

作者 Quaternius（Paul Laulhé），官方 [Universal Animation Library](https://quaternius.com/packs/universalanimationlibrary.html) / [itch.io](https://quaternius.itch.io/universal-animation-library)。使用免费 Standard v3 的非 root motion GLB，不含付费 Pro/Source 或 pixiv VRMA 动作。

`third-party/quaternius-ual/AdultLocomotion.glb` 保留 `Idle_Loop`、`Walk_Loop`、`Walk_Formal_Loop`、`Interact`、`Idle_Talking_Loop` 的原始曲线字节及参考骨架。源人偶在游戏中隐藏，骨骼动作重定向到 VRM。许可、源压缩包/原 GLB/派生子集 SHA256、重现脚本及验证结果分别见该目录 `SOURCE-License.txt`、`PROVENANCE.json`、`prepare_subset.py`、`GLTF-VALIDATION.json`。派生是删减未使用曲线与资源，不是自行生成原动作；UAL 许可不能替代 VRM 模型自身许可。

### 宠物：Bicolor Cat（CC BY 4.0）

当前默认橘白猫以 `third-party/kenchoo-cat/cat-runtime.glb` 运行；未修改的下载文件为 `cat.glb`。模型实际 3,998 triangles、两套 40-joint skin、内嵌 WebP、`idle / walk / run / sit / alert` 五段动画。普通公开下载源为 [SuperactiveGames 的猫文件](https://superactivegames.com/games/summit-climb/animals/cat.glb)，网站[署名与修改说明](https://superactivegames.com/legal/lisanslar) 已保存为 `WEBSITE-CREDITS.html`。

完整署名链：原作 **“3d modelling my cat: Fripouille” / guillaume bolis**（[原作品](https://sketchfab.com/3d-models/0ab14bf98e754f8d90fe1bf1c84ca66c)），重建和动画 **“Bicolor Cat” / kenchoo**（[改编作品](https://sketchfab.com/3d-models/e623a618ca344a8393d7ba4d63ec23cf)），以及 **SuperactiveGames** 的单位/方向修正、简化、root motion 处理、动作选择与命名、WebP/meshopt 压缩。两位原作者的 Sketchfab API 均独立确认 CC BY 4.0，证据是 `CAT-ORIGINAL.json` / `CAT-ANIMATOR.json`，全文 `CC-BY-4.0.txt`。采用时保留上述作者、作品链接、许可和修改说明，不能只署名最后下载的网站。

为排查 WebKit Worker/压缩加载问题，已用官方 `meshoptimizer@1.3.0` ESM 解码器离线生成 `cat-runtime.glb`（417,220 bytes），去掉 Meshopt 压缩扩展，原 `cat.glb`（246,128 bytes）不变。30 个 bufferView 已解码，动画、skin、mesh、材质 JSON 语义字段保持不变，WebP 原字节哈希一致；可重现脚本与逐项证据见 `RUNTIME-DECODE-REPORT.json`，派生文件验证 `RUNTIME-GLTF-VALIDATION.json` 为 0 errors / 2 既有蒙皮警告。这是加载兼容处理，不是模型或动画质量升级，接入后的 WebKit/Chromium World 两项回归已通过，未降低断言；这仍不等于最终美术或真机性能通过。

原压缩 GLB 在独立 Babylon 样架中已实际加载并查看猫脸、行走、坐下；静态验证 0 errors / 2 warnings（蒙皮网格非根节点）。运行时已改用离线解压派生版，原压缩版保留来源追溯；最新回归状态见 `docs/VERIFICATION.md`。毛色与胡须细节不等于真实绒毛系统，完整照护动画未实现。

### 环境：ElijahCobden（CC BY 4.0）

`third-party/elijahcobden/` 的 Tree1、Tree3、Bush 及 `textures/StylisedGrassDiffuse.png`、`StylisedDirtDiffused.png` 来自作者 [Stylized Nature Pack](https://elijahcobden.itch.io/stylized-nature-pack)。许可与 FBX→GLB、轴向、叶色和透明裁切修改见该目录 README/许可。草土纹理用于内部混合地表；这不是全岛地形、建筑或最终统一场景交付。

当前人物、宠物、环境与 UI 均未通过用户最终美术验收。下列旧素材保留原始来源及修复历史，用于重现和功能测试；不能将旧默认模型误写成当前画风。

## 历史素材：Quaternius 低模原型

获取日期：2026-12-02。下列 GLB 是此前真实原型使用的模型，用户已否定其作为最终视觉方案。

## 许可与分发链

已核对作者官方页面，各包当前明确标注 **CC0 1.0**：

- [Ultimate Animated Animal Pack](https://quaternius.com/packs/ultimateanimatedanimals.html)
- [Simple Nature Pack](https://quaternius.com/packs/simplenature.html)
- [Ultimate House Interior Pack](https://quaternius.com/packs/ultimatehomeinterior.html)

许可文本保存于 `third-party/quaternius/licenses/CC0-1.0.txt`；对应官方页面取证分别保存在同目录 `ultimateanimatedanimals.source.html`、`simplenature.source.html`、`ultimatehomeinterior.source.html`。CC0 允许复制、改编与商业使用，不要求署名；保留作者来源便于审查。未使用动物森友会或星露谷物语的资产。

本次为便于逐个获取 GLB，使用公开转换分发镜像 [trebeljahr/quaternius-showcase](https://github.com/trebeljahr/quaternius-showcase)，固定提交 `0128ca510d653bb04d6d1e4885bd8890b5050b4f`。镜像说明 GLB 模型归 Quaternius，遵循各包 CC0，不是将镜像代码 MIT 许可套在模型上。镜像许可表已保存为 `third-party/quaternius/licenses/MIRROR-LICENSES.md`。

文件下载基址：`https://raw.githubusercontent.com/trebeljahr/quaternius-showcase/0128ca510d653bb04d6d1e4885bd8890b5050b4f/public/glb/`。下表“镜像原路径”接于该基址即为固定下载地址；逐文件 SHA-256 与结构检查见 `third-party/quaternius/ASSET-VALIDATION.json`。

| 本地路径（相对 assets/） | 镜像原路径 | 用途 |
| --- | --- | --- |
| `third-party/quaternius/animals/ShibaInu.glb` | `animals_pack/ShibaInu.glb` | 绑定骨骼、12 段动画的柴犬 |
| `third-party/quaternius/animals/Fox.glb` | `animals_pack/Fox.glb` | 绑定骨骼、12 段动画的狐狸 |
| `third-party/quaternius/nature/Tree1.glb` | `simple_nature_pack/Tree1.glb` | 树木 |
| `third-party/quaternius/nature/Tree2.glb` | `simple_nature_pack/Tree2.glb` | 第二种树木 |
| `third-party/quaternius/nature/Bush1.glb` | `simple_nature_pack/Bush1.glb` | 灌木 |
| `third-party/quaternius/nature/Rock1.glb` | `simple_nature_pack/Rock1.glb` | 岩石 |
| `third-party/quaternius/nature/Grass1.glb` | `simple_nature_pack/Grass1.glb` | 草簇 |
| `third-party/quaternius/furniture/Chair_1.glb` | `house_interior_pack/Chair_1.glb` | 椅子 |
| `third-party/quaternius/furniture/Table_RoundSmall.glb` | `house_interior_pack/Table_RoundSmall.glb` | 小圆桌 |
| `third-party/quaternius/furniture/Houseplant_1.glb` | `house_interior_pack/Houseplant_1.glb` | 盆栽 |

家具和自然模型为静态模型，无骨骼动画。当前未下载完整岛屿地形、房屋与农场套装；这些不能标为素材交付完成。上述模型尺度、根节点变换及角色朝向须在引擎实际加载后按包围盒适配，不凭文件名假定比例。

## 动物动画与修复记录

两只动物各有一个 skin、实际 JOINTS_0/WEIGHTS_0 绑定及以下完整动画名：

```text
AnimalArmature|Attack
AnimalArmature|Death
AnimalArmature|Eating
AnimalArmature|Gallop
AnimalArmature|Gallop_Jump
AnimalArmature|Idle
AnimalArmature|Idle_2
AnimalArmature|Idle_2_HeadLow
AnimalArmature|Idle_HitReact_Left
AnimalArmature|Idle_HitReact_Right
AnimalArmature|Jump_ToIdle
AnimalArmature|Walk
```

早期原型使用 Idle、Idle_2、Eating、Walk、Gallop 和 Jump_ToIdle；原包的 Attack/Death 动画不代表设计会引入攻击或宠物死亡。未发现抚摸、洗澡、梳毛专用动画，不能将现有片段冒称覆盖全部照护动作。

下载动物原文件的 `skins[0].skeleton` 指向节点 2（Body），并非所有关节共同父节点，Khronos 验证报 `SKIN_SKELETON_INVALID`。本地可用动物文件仅将该字段修正为节点 1（AnimalArmature），不修改几何、骨骼关系、权重和动画数据。未经修改的下载文件保存于 `third-party/quaternius/originals/{ShibaInu,Fox}.glb`，便于重现；运行时应加载 `animals/` 下修正版。

## 已执行验证及限制

- 校验每个 GLB 的 magic、版本和声明长度，JSON/BIN 可解析；buffer 与图片无外部 URI 依赖，无必需扩展。
- 检查动物 skin、JOINTS 属性、动画 channel/sampler 及非空时间采样；确认实际动画，不根据网页描述臆测。
- 使用 Khronos `gltf-validator@2.0.0-dev.3.10` 对 10 个运行时 GLB 检查：全部 **0 errors**；8 个静态模型 **0 warnings**。
- 两只动物各保留 **2 warnings**：`NODE_SKINNED_MESH_NON_ROOT` 和 `NODE_SKINNED_MESH_LOCAL_TRANSFORMS`。需在实际引擎验证整体父容器缩放与动画；不能忽略警告后宣称渲染已验证。完整报告包含警告、信息和 SHA-256。
- 尚未完成本轮素材的游戏内动画录屏、接触动作、碰撞、光照风格、移动端内存与帧率验收。GLB 结构验证不等于最终美术质量验收。

## 历史人类原型：KayKit Adventurers

2026-12-02 根据用户明确要求新增人类模型。作者 Kay Lousberg，官方 [Characters: Adventurers](https://kaylousberg.com/game-assets/characters-adventurers) 与[作者官方 GitHub 仓库](https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0)均标注 CC0；本次使用官方仓库免费 1.0 版本，固定提交 `672074b73ba276876a19e8816ecdc5241817ab47`，不是下载付费 EXTRA/SOURCE 内容。

| 本地路径（相对 assets/） | 官方仓库固定提交下原路径 | 内容 |
| --- | --- | --- |
| `third-party/kaykit-adventurers/models/Mage.glb` | `addons/kaykit_character_pack_adventures/Characters/gltf/Mage.glb` | 圆润大头人类法师造型，3,589,240 bytes |
| `third-party/kaykit-adventurers/models/Rogue.glb` | `addons/kaykit_character_pack_adventures/Characters/gltf/Rogue.glb` | 圆润大头人类短发造型，3,616,284 bytes |

下载基址为 `https://raw.githubusercontent.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0/672074b73ba276876a19e8816ecdc5241817ab47/`，接上原路径即可复现。原始 GLB 未修改，PNG 纹理嵌入文件，无外部纹理依赖。许可文本与官方来源证据保存在 `third-party/kaykit-adventurers/licenses/` 的 `LICENSE.txt`、`UPSTREAM-README.md`、`OFFICIAL-PAGE.html`。

两款均具有一个 41 关节 skin 和 **76 段实际动画**；完整节点、骨骼、动画、每个 mesh POSITION 边界及 SHA-256 记录在 `third-party/kaykit-adventurers/ASSET-VALIDATION.json`。可直接使用的片段包括 `Idle`、`Walking_A`、`Walking_B`、`Walking_C`、`Running_A`、`Running_B`、`Interact`、`PickUp`、`Cheer`、`Sit_Chair_Idle`、`Sit_Floor_Idle`、`Use_Item`。战斗动画仅为原包内容，不代表产品需要战斗。

### 骨骼和可隐藏配件

精确骨骼名：`root`、`hips`、`spine`、`chest`、`head`，以及左右 `.l`/`.r` 后缀的 `upperarm`、`lowerarm`、`wrist`、`hand`、`handslot`、`upperleg`、`lowerleg`、`foot`、`toes`；另有 IK/control 节点，完整名称以 JSON 为准。顶层 `Rig` 是模型节点。腰腹可考虑 `hips`、`spine`、`chest` 的局部变形，四肢单独处理；避免整体 X 轴拉伸及头部随躯干放大。**原模型没有已验证的胖瘦 morph target**，用骨骼表现体型是后续开发工作，须检查动作、服装与头部补偿；BMI 本身不能准确推断真实脂肪分布，不应把视觉形态冒称真实身体扫描。

- Mage 独立身体节点：`Mage_Body`、`Mage_Head`、`Mage_ArmLeft`、`Mage_ArmRight`、`Mage_LegLeft`、`Mage_LegRight`。可选隐藏配件：`Mage_Hat`、`Mage_Cape`、`Spellbook`、`Spellbook_open`、`1H_Wand`、`2H_Staff`。
- Rogue 独立身体节点：对应 `Rogue_Body`、`Rogue_Head`、`Rogue_ArmLeft`、`Rogue_ArmRight`、`Rogue_LegLeft`、`Rogue_LegRight`。可隐藏配件：`Rogue_Cape`、`Knife_Offhand`、`1H_Crossbow`、`2H_Crossbow`、`Knife`、`Throwable`。

### 比例与验证

原始 POSITION 边界（身体 mesh，未应用运行时姿态）显示 Rogue 身体与头腿高度约 **2.187** 单位，Mage 约 **2.203**；两款 T-pose 双臂总宽约 **1.943** 单位，躯干宽约 **0.873 / 0.852**。配件可能额外扩大包围盒，运行时先隐藏武器和不需要的配件，再按完整层级世界包围盒归一；上述数值不是最终站姿碰撞体。

Khronos validator 结果：两款 **0 errors，各 6 warnings**，报告已保存。警告涉及 skinned mesh 父级结构，需在 Babylon 中实际验证整组变换和动画。尚未完成两个人类的角色外观适配、体型变形与真机验收；模型有两种外观，不等于已经完成夫妻双方的最终人物设计。

## 真实农场模型：Quaternius

2026-12-02 新增 9 件真实 3D GLB，支撑可见的幼苗、生长、成熟、收获与农场布置。优先调查 KayKit，但当次官方 GitHub 仓库列表没有 Farm pack，未将未知或付费素材冒称免费 CC0。继续选择与环境同作者 Quaternius 的低多边形素材。

作者官方来源均标注 CC0：[Ultimate Crops Pack](https://quaternius.com/packs/ultimatecrops.html)、[Platformer Game Kit](https://quaternius.com/packs/ultimateplatformer.html)、[Medieval Village Pack](https://quaternius.com/packs/medievalvillage.html)、[Survival Pack](https://quaternius.com/packs/survival.html)。页面证据分别保存在 `third-party/quaternius/licenses/` 对应 `*.source.html`，CC0 文本复用该目录已有 `CC0-1.0.txt`。

下载分发链与前述 Quaternius 模型一致，固定镜像提交 `0128ca510d653bb04d6d1e4885bd8890b5050b4f`，基址 `https://raw.githubusercontent.com/trebeljahr/quaternius-showcase/0128ca510d653bb04d6d1e4885bd8890b5050b4f/public/glb/`。

| 本地路径（相对 assets/） | 镜像原路径 | 用途 |
| --- | --- | --- |
| `third-party/quaternius/farm/BushBerries_1.glb` | `crops_pack/BushBerries_1.glb` | 莓果幼苗 |
| `third-party/quaternius/farm/BushBerries_2.glb` | `crops_pack/BushBerries_2.glb` | 生长中的莓果 |
| `third-party/quaternius/farm/BushBerries_4.glb` | `crops_pack/BushBerries_4.glb` | 成熟莓果植株 |
| `third-party/quaternius/farm/BushBerries_Harvested.glb` | `crops_pack/BushBerries_Harvested.glb` | 收获后的莓果灌木 |
| `third-party/quaternius/farm/Carrot_4.glb` | `crops_pack/Carrot_4.glb` | 成熟胡萝卜 |
| `third-party/quaternius/farm/Pumpkin_4.glb` | `crops_pack/Pumpkin_4.glb` | 成熟南瓜 |
| `third-party/quaternius/farm/Soil.glb` | `platformer_game_pack/Cube_Dirt_Single.glb` | 土壤单块；需按地块比例适配 |
| `third-party/quaternius/farm/Fence.glb` | `medieval_village_pack/Fence.glb` | 小栅栏段 |
| `third-party/quaternius/farm/Shovel.glb` | `survival_pack/Shovel.glb` | 铲子工具 |

全部为静态模型，原始 GLB 未修改，无必需外部依赖。原模型可能具有根节点坐标转换及很小的原始坐标，运行时以加载后的世界包围盒统一地面、尺寸与方向，不能只按 accessor 局部坐标猜比例。成熟作物不能靠把幼苗整体放大代替，应切换真实生长期模型；小种苗可以在整体地块固定尺寸下呈现实际生长差异。

验证：9 件均经 Khronos `gltf-validator@2.0.0-dev.3.10` 检查，**0 errors、0 warnings**，逐件大小、SHA-256 与报告见 `third-party/quaternius/farm/ASSET-VALIDATION.json`。未取得已核实许可的浇水壶或专门木框 planter，本次不声称这两项已提供。场景中的缩放、落地、可点击状态和种植到收获的整条游戏链路仍需实际验收。

## 历史宠物验证：Smooth Pets（2026-12-02）

官方免费包来源：https://sneznyj.itch.io/smooth-pets-free 。作者 Sneznyj 3D，以 CC BY 4.0 提供三只免费宠物；本项目收录原文件 BiscuitPuppy.glb 与 CottonBunny.glb（未修改），当时默认切换为奶油色小狗；当前内部默认已换为上述 Bicolor Cat，Smooth Pets 未通过用户美术验收。许可证、文件 SHA-256 与验证报告位于 `third-party/smooth-pets/`。游戏操作说明显示作者要求署名：Smooth Pets by Sneznyj 3D (sneznyj.com), CC BY 4.0。两模型各有31个骨骼动画；真实 Chromium/WebKit 中验证吃食、表情和近景。该宠物替换是局部改进，整岛美术尚未通过用户验收。

## 手绘植被：ElijahCobden（2026-12-02）

原作：[Stylized Nature Pack by ElijahCobden](https://elijahcobden.itch.io/stylized-nature-pack)，CC BY 4.0。作者页面证据、完整许可与衍生说明收录在 `third-party/elijahcobden/`；游戏操作说明署名。收录转换后的 Tree1、Tree3 和 Bush，替换原切面树冠。使用官方 Blender 4.5.9 导入作者 FBX，纠正轴向和基点，将 Unity 材质映射为标准 glTF，并派生绿色叶片纹理、使用 MASK 透明裁切。原 Unity 风动与特殊光照着色器未迁移。独立 Babylon 材质样架已查看叶片镂空、纹理与阴影，主游戏整体及移动性能仍待验收；不把素材样架当成完整岛屿。

## 2D 农田状态图标（2026-12-02）

`2d/crop-thirsty.svg` 和 `2d/crop-ready.svg` 为本项目绘制的原创矢量图，分别用于提示待浇水和可收获。它们不包含第三方素材。

## 女性角色正面行走候选帧（2026-12-03）

`2d/avatar-female-walk-front-v2.png` 使用内置 imagegen 参考项目既有 `2d/avatar-female-walk-front.webp` 编辑生成，四帧透明图用于替代正面行走时整张人物镜像；保留旧素材以便比对。此素材为过渡候选，不代表最终动画验收。

`2d/fishing-pond-illustration-v1.png` 为 2026-12-03 使用内置 imagegen 参考项目已有 `2d/farm-pond.webp` 生成的钓鱼面板背景；`2d/fishing-pond-winter-v1.png` 以该候选图为参考编辑生成冬季版本。两张为过渡美术素材；夏、秋及雨天专属面板背景尚未制作，非最终美术验收。


## 主屋室内家具图集（2026-12-03）

`2d/interiors/cottage-furniture-atlas-v1.webp` 使用内置 imagegen 为本项目生成，提示要求统一三分之四俯视、手绘乡村木质家具与透明背景，不使用参考游戏素材。由原始 PNG 仅编码转换为 WebP（cwebp，质量 90），不切图；运行时以 4×2 图集映射 7 类家具，第 8 格床头柜尚未接入。原生成文件保留在本机 imagegen 输出。此为生成的 2D 位图，不是 Lux3D 模型或 Blender 渲染；与现有游戏画风的实际一致性仍需用户验收。

## 可独立取放的桌面小物（2026-12-03）

`2d/interiors/cottage-tabletop-atlas-v1.webp` 使用内置 imagegen，以本项目上述室内家具图集为画风参考生成：木杯、花瓶、装饰果盘与没有杯子的净餐桌。仅以 cwebp 质量 90 编码转换为 WebP，原 PNG 保留在本机 imagegen 输出；运行时通过 `game/interior-decoration-art.mjs` 中实际 alpha 包围框采样，不修改图像像素。HUD 和场景共用同一素材，桌面物独立于家具，可以取放和随家具移动。原始生成尺寸为 2172×724，实际对象并非严格等宽四格，不能直接均分裁切。净餐桌用于替换原图中画死杯子的桌子，避免将不可取走的装饰误认作物品。

完整生成提示词在 `docs/art-direction/tabletop-atlas-v1-prompt.txt`。这些是生成的 2D 位图，不是 Lux3D 模型或 Blender 渲染，也不代表完整厨房、美术或动画目标已经完成。果盘是木制装饰，不产生或消耗真实食物。


## 自由装修厨房工位及食材（2026-12-03）

`2d/interiors/cottage-kitchen-atlas-v1.webp` 使用内置 imagegen，以本项目室内家具图集作为画风参考生成清洗台、备菜台、炉灶、装盘台、传菜台及四个食材阶段。原始 PNG 为 1283×1226，仅以 cwebp 质量 90 编码转换为 WebP；运行时通过 `game/cooperative-kitchen-art.mjs` 的实际透明包围框采样，各物品并非等宽九宫格。完整提示在 `docs/art-direction/kitchen-atlas-v1-prompt.txt`。原料沿用本项目已有胡萝卜图。没有使用《胡闹厨房》的代码或素材。这些为生成的 2D 位图，不是 Lux3D 模型、Blender 渲染或专属烹饪动画；视觉质量仍待用户验收。

## 独立园艺：CC0 实体花卉与空木花箱（2026-12-03）

`2d/garden/gazania.png` 和 `2d/garden/heliophila.png` 是真实 glTF 网格经 Blender 5.3 / Cycles 渲染的透明 PNG，不是生成图或原游戏素材。来源分别为 [Poly Haven Flower Gazania](https://polyhaven.com/a/flower_gazania)（James Ray Cock 建模、Jenelle van Heerden 摄影）和 [Flower Heliophila](https://polyhaven.com/a/flower_heliophila)（Jenelle van Heerden）。模型、贴图使用 [CC0 1.0](https://polyhaven.com/license)，许可适用于资产，不涵盖网站截图/标志。已有本机源包、作者与下载校验见 `local-licensed/polyhaven-garden-research/SOURCES.json`；未将大模型重复提交。

保留原贴图与花色，以原网格三个变体重新组合为一丛，统一约 43° 正交镜头及暖色柔光。勋章菊采用实际带橙色花朵的变体；Heliophila 源模型实际为白色小花，界面称“白野花”，不改染成蓝色、不称玫瑰。此为静态盛开/鲜花图，幼苗阶段沿用已有 seedling，不能代表逐帧生长或植物动作已完成。

`2d/garden/empty-planter.png` 为本项目 Blender 程序化木板几何、圆角、黄铜钉、凹入的无植物土壤与噪声木纹材质，不使用额外第三方纹理或已有满花花箱冒充空箱。脚本 `scripts/render_garden_flower_assets.py` 可复现三张 768×768 RGBA 图：`/Applications/Blender.app/Contents/MacOS/Blender -b --python scripts/render_garden_flower_assets.py`。源 glTF 未改写，未进行位图修绘或后期切图；`game/garden-art.mjs` 仅在运行时使用透明边界矩形采样，场景/物品栏共用原像素；花束图标是同一花卉图的 UI 组合。

最终 PNG SHA-256：gazania `084b3d7c9ba38207a05028a96429b2d9d0f0e933a0111939a64eaf140bf0e74d`；heliophila `37c5b7bbab18c6d8aa74f00629c23dac3ccaee3cbabb4d7d8c77c8a0574d7ea8`；empty-planter `2f3f05ba1748dc8e60d8f3d5d756c33a5a8359957e9c0bf49ebb0685a2fb2fc2`。已检查透明背景、真实花朵与花箱接缝；最终场景尺度/美术一致性仍以实际游戏验收为准。

## 双电脑钓鱼增量：陶红软木浮标（2026-12-03）

`2d/fishing/cork-float.webp` 由钓鱼开发端通过 ImageGen 新生成；提示和加工记录见 `docs/integration/fishing/README.md`，来源提交 `c37213ec0db6b72c0c7bcc96b7715f0f5f8714a6`。透明水彩质感浮标，111×144，SHA256 `05418b8e23c2dbb47d354b1a4e0a097a6d7e4d87e887ca129170fe3160f7d242`。本机已核对文件哈希；主钓鱼界面接入该图片，水面/鱼获沿用已有来源记录的本项目资源。它不是 Aholo 模型或 Blender 骨骼动画，不代表所有钓鱼人物动作和鱼种美术已完成。预览截图只证明预览，不作为完整游戏或美术验收。
# Fishing branch aquarium illustrations, integrated 2026-12-03

`assets/2d/fishing/family-aquarium.webp` and `fish-*.webp` originate from the second computer's ImageGen artwork, commit `3f6fcba252968395357456482b8e1b9cd0cb6aad`. Prompt descriptions, crop coordinates and per-file SHA-256 are recorded in `docs/integration/fishing/tank-contract.md`. These are generated illustrations, not Stardew Valley extracted textures and not Lux3D/Blender output. The aquarium remains a standalone preview; adding artwork to the repository does not certify formal scene integration or visual acceptance.


## Oak chest atlas (2026-12-04)

`2d/storage/oak-chest-atlas-v1.png`: built-in imagegen output, original 1774x887 RGBA copied unchanged. Two cells closed/open empty; runtime reads alpha bounds and creates Phaser frames. Prompt: `docs/art-direction/storage-chest-atlas-v1-prompt.txt`. SHA-256 `5636478c3f03f5ea4bdb9867984f007340b3bae111a8e9b3797592371b5b5a83`. New generated 2D art, not original game art, a Lux3D model or Blender render. Actual map consumes it. 130ms crossfade is only two-frame presentation, not original five-frame lid animation.

## Placed workbench reuse (2026-12-04)

Workbench uses the existing generated `2d/interiors/cottage-kitchen-atlas-v1.webp` kitchen_counter frame (406,515,453,296), same original source/prompt above. It is a project-art reuse with actual placed collision and contextual interaction; no new original-game texture, 3D model or animation is claimed. Storage chest kit icons sample the closed half of the unchanged oak-chest atlas using CSS.

### Original world sign, 2026-12-04

`2d/signs/oak-sign-v1.png`: original built-in imagegen output, copied unchanged (1312×1199 RGBA). Prompt: `docs/art-direction/world-sign-v1-prompt.txt`. Runtime samples alpha bounds without editing the source bitmap. Board and displayed item are independent scene objects; item icons reuse the project's existing generated inventory art. No Stardew textures/catalog illustrations included. This is a generated 2D sprite, not a Lux3D model.

### Original willow fish trap, 2026-12-04

`2d/fishing/willow-trap-v1.png`: original built-in imagegen output with a subsequent built-in cutout edit, copied unchanged. Prompt/history: `docs/art-direction/willow-trap-v1-prompt.txt`. Actual browser canvas verified corner alpha0. Independent sprite with runtime bob/ripples; no original-game water/trap atlas. Generated 2D bitmap, not a Lux3D model.

### Original seated avatar, 2026-12-04

`2d/avatar-male-seated-v1.png`: built-in imagegen output using the project's existing `2d/avatar-male.webp` as the identity/style reference; copied unchanged. Four directional seated poses, 1254×1254 with alpha, sampled as 627×627 frames by Phaser. Full prompt and generation details: `docs/art-direction/seated-avatar-v1-prompt.txt`. No chair, original-game character or third-party illustration included. This is generated 2D art, not a new Lux3D model or complete skeletal sit/stand animation.
