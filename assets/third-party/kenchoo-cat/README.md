# CoupleFit 内部候选：Bicolor Cat

本目录只分发猫；狗的验证记录留在忽略的本地研究目录，未接入游戏。

- `cat.glb`：下载原件，246,128 bytes，保留原作者元数据及原始压缩。
- `cat-runtime.glb`：417,220 bytes，官方 meshoptimizer decoder 预解码，避免 WebKit 运行时 Blob worker 加载问题。
- 重建：仓库根执行 `node assets/third-party/kenchoo-cat/decode-runtime.mjs`；原文件不变，纹理、骨骼、动画数据保留。
- 详细 SHA256、解码前后字段与纹理校验见 `RUNTIME-DECODE-REPORT.json`。Khronos 验证 0 errors、2 个继承的蒙皮父级警告。
- 3,998 triangles；两个 skin，各 40 joints；一张内嵌 WebP。动画 `idle`, `walk`, `run`, `sit`, `alert`。内部运行仅采用已核对的 idle/walk/run/alert；sit 动作不自然，暂回退 idle。
- 本资产没有真绒毛 groom，也没有完整照护动作，未通过最终美术验收。不能将技术加载成功称为精品宠物完成。

## 来源与署名

1. “3d modelling my cat: Fripouille” by **guillaume bolis**，https://sketchfab.com/3d-models/0ab14bf98e754f8d90fe1bf1c84ca66c ，CC BY 4.0。
2. “Bicolor Cat” rebuilt and animated by **kenchoo**，https://sketchfab.com/3d-models/e623a618ca344a8393d7ba4d63ec23cf ，CC BY 4.0。作者明确署名上述原作。
3. **SuperactiveGames**：单位/朝向调整、root motion 移除、动画选择命名、网格简化、WebP 和 meshopt 压缩。公开改编版下载 https://superactivegames.com/games/summit-climb/animals/cat.glb ，署名证据 https://superactivegames.com/legal/lisanslar ，快照 `WEBSITE-CREDITS.html`。
4. **CoupleFit**：仅预解码 meshopt 并重新封装 bufferView；运行时缩放、动作选择与相机朝向适配。未修改原作者纹理。

原作品官方 Sketchfab API 许可证据保存于 `CAT-ORIGINAL.json`、`CAT-ANIMATOR.json`。许可 https://creativecommons.org/licenses/by/4.0/ ，全文 `CC-BY-4.0.txt` 随目录保留。公开说明面板保留作者、来源、许可链接与改编说明。
