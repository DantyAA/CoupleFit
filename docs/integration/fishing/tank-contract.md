# 室内展示缸规则交接

`game/ported/fishing/fish-tank-rules.mjs` 复用 CoupleFit 现有 `FISH` 的六种鱼和室内家具的稳定编号。每个缸由住所 `homeId` 与家具 `furnitureId` 共同标识，家具移动或旋转后仍使用原编号。Vite 本机预览为 `/game/ported/fishing/tank-preview.html`，用合成的内存鱼篓试玩。正式室内家具目录、场景和持久化由整合端接线。

## 玩法与数据

- 每个展示缸有三个固定位置，编号为 0、1、2。每格陈列一条鱼，各格可以是不同种类，也可以放同种鱼。
- 放入时指定空格和具体鱼种，从真实鱼篓扣一条。取回只指定槽位，规则把该槽原来的鱼归还鱼篓。
- 展示只转移鱼的位置及数量，繁殖、成长与产物属于生产鱼塘。取消尚未确认的操作时，宿主丢弃该意图。

| 接口 | 契约 |
| --- | --- |
| `createFishTank({homeId, furnitureId})` | 创建 schema 1、修订号 0 和三格全空的规则快照 |
| `fishTankView(tank)` | 返回 `{homeId, furnitureId, revision, slots, capacity, occupiedSlots, availableSlots}`。`slots` 是新的三元素数组，其中每格为 `null` 或现有 `FISH` 的键 |
| `applyFishTankCommand({tank, inventory, inventoryRevision}, command, options)` | 验证住所与家具双编号、鱼缸及鱼篓修订、槽位和完整的六鱼种计数。返回新的 `{tank, inventory}`，失败时抛出带错误码的 `FishTankError` |

`command` 为 `{type:'place',slot,fish}` 或 `{type:'take',slot}`。`options` 需要 `{homeId,furnitureId,expectedRevision,expectedInventoryRevision}`，其中 `expectedRevision` 是展示缸修订号。

## 宿主事务和界面

在现有农场写锁内重新读取房间、设施和鱼篓。校验当前玩家对住所的访问与操作权限、家具仍是同编号展示缸、交互目标与界面生命周期仍有效。修订号和编号只校验当前状态，由宿主负责权限判断。

把新鱼篓、新展示缸和递增后的鱼篓修订号一次写入同一原子事务。浏览器本机实现需要把两方状态提交到同一快照。移动和旋转使用稳定家具编号保留展示内容。回收前确认三格为空，剩余鱼由玩家逐格取回。

异步结果携带展示缸双编号和修订号。界面换房间、换展示缸、关闭或收到更新修订后，丢弃先前未完成的返回结果。出现修订冲突时重新读取两方快照，再由玩家确认下一次操作。

`createFishTankPanel({onAction})` 提供 `element`、`render({tank, inventory, inventoryRevision})` 与 `close()`。`onAction` 收到 `{homeId, furnitureId, expectedRevision, expectedInventoryRevision, command}`，返回最新面板快照。鱼缸的 `tank` 使用 `fishTankView` 的结果。

## 复用依据

规则沿用室内家具编号和现有鱼篓。调查的 Riak 是使用自身水族箱存档的 MIT 开源 PWA。当前固定槽交易跟随 CoupleFit 住所与库存，采用纯规则接入项目现有事务。 [Riak 作者页面](https://juw12.github.io/p/riak/)

## 素材与验收

- `assets/2d/fishing/family-aquarium.webp` 用内置 ImageGen 参考项目鱼获插图的水彩纹理。提示要求暖木底座、细黄铜边、浅青水、两侧少量水草、中央留空和外部透明。源图裁剪 `14 142 1790 592` 并缩放为 896 × 297，SHA-256 `1ddae287cf6f3b7161eb20904f0bc44142c82b468559648ce63c9c41bb98af3b`。
- 六鱼种图同样用内置 ImageGen 制作横向透明图集，提示按三列两行排列六条朝左的鱼，分别使用银蓝细条纹、金铜宽鳞、紫灰月纹、苔绿条纹、珠粉斑点和钴蓝星点。使用 libwebp 1.6.0 逐格裁切，按宽 224 像素无损压缩。 [cwebp 参数](https://developers.google.com/speed/webp/docs/cwebp)

| WebP 文件 | 源图裁切 x y 宽 高 | SHA-256 |
| --- | --- | --- |
| `fish-silver-minnow.webp` | `62 182 398 175` | `e57136c016736cdc1cb7b96f0378ccc9a86348d9ce16d0ad28260acb920d9e43` |
| `fish-golden-carp.webp` | `548 128 422 281` | `507530e3669a9d3786ac37860672c5550b796e700fcf89d0ad6477dd56e2f0ec` |
| `fish-moon-goby.webp` | `1062 172 417 205` | `bd87a583784c797261fbb3c072e93bf12563ac954b0045af0871626454ab4e4c` |
| `fish-reed-perch.webp` | `56 650 415 214` | `aeaafb2811e0228ac803261b80184db88b60ec65ac86aa2bc7818ec6cc49e86d` |
| `fish-blossom-dace.webp` | `558 664 405 192` | `45d980f04b9d273e774eeb1d67ccd6bd8a915918446f68cebd107853b7bbf776` |
| `fish-starlight-eel.webp` | `1046 698 463 127` | `5b8963e0167dc8cee8dc459a62930f9e9432a7523ea39b957676c0d7b722ae17` |

整批 Node 检查 24 项通过，其中五项展示缸检查覆盖混养、精确取回、双修订号、跨住所和容量。Android Chromium 和 iPhone WebKit 均逐个验证六张对应的贴图，完成混放、定槽取回与原鱼种数量守恒。两套浏览器存储保持原样。 [Android 试玩实际截图](tank-preview-mobile.webp)
