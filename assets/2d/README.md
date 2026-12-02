# 2D pet candidate

`silver-cat.png` was generated with OpenAI imagegen on 2026-12-02 for the CoupleFit 2D prototype. It is a single static transparent illustration, not an animation or a final-quality in-game sprite. The target is a plump silver shaded British shorthair. It still needs consistent multi-direction map sprites and independently authored idle, movement, grooming, play, sleep and care animations, along with visual and device validation.

`cottage.webp`, `cherry-tree.webp`, `avatar-female.webp`, `avatar-male.webp`, `grass.webp`, `cobble.webp`, `soil.webp`, and `strawberry.webp` were generated with OpenAI imagegen on 2026-12-02 using the approved gameplay concept as an art reference. They are individual sprites or repeating materials, not a single flattened game scene. WebP versions use quality 94 and alpha quality 100. Uncompressed originals are in the local ignored research folder `assets/local-licensed/2d-generated-originals/`. The characters are single still poses, not walking animation; visual seams, source texture consistency, real-device memory and performance remain to be checked.

`silver-cat-blink.webp` was generated with OpenAI imagegen on 2026-12-02 using `silver-cat.png` as its reference. It contains four 543×724 frames for a subtle idle blink, converted to WebP at quality 94 / alpha quality 100. This is only an idle blink; walking, feeding and play animation are not implemented.

`carrot.webp`, `pumpkin.webp` and `seedling.webp` were generated with OpenAI imagegen on 2026-12-02, using the strawberry game asset as a visual reference, then converted to WebP quality 94 / alpha quality 100. They are independent sprites for prototype crop growth; the game still needs full staged crop animation and a real seasonal growth system.

`avatar-male-hoe.webp` is an imagegen-generated four-frame prototype based on `avatar-male.webp` (543×724 per frame, WebP quality 90). It plays only after a successful till. Frame consistency, tool contact and visual quality need further refinement; watering and harvesting do not yet have accepted action animations. Other generated candidates are kept locally in the ignored `assets/local-licensed/2d-generated-originals/action-candidates/` research folder and are not production assets.

`avatar-male-plant.webp` is a four-frame imagegen prototype using the same reference, converted to WebP quality 90; it plays after planting. The pose transition and interaction alignment still need refinement. `garden-bench.webp` is an independently generated imagegen asset converted to WebP quality 90 for the local placement prototype.

`avatar-male-water-v2.webp` is a four-frame imagegen prototype based on `avatar-male.webp`, with the can and droplets to the character's side, converted to WebP quality 90. Frame alignment and the relationship between the droplets and selected plot still require in-game review; it is not a final-quality animation.

`avatar-male-walk.webp` and `avatar-male-harvest.webp` are imagegen-generated four-frame prototypes based on `avatar-male.webp` (543×724 per frame, WebP quality 90). The walking frames face sideways and are mirrored for leftward movement; they are also used for vertical travel. Harvesting is cancellable before the state update. Frame consistency, directional coverage, alignment and real-device visual quality still need refinement; female character movement is not animated.

`resource-stones.webp` is an imagegen-generated decorative stone pickup sprite (2026-12-02, WebP quality 90). It is a local prototype asset, without collision; existing tilled land or furniture hides overlapping pickup points.

`garden-lantern.webp` and `garden-planter.webp` are imagegen-generated 2D prototype props based on `garden-bench.webp` (2026-12-02, WebP quality 90). Their in-game scale, placement silhouettes and lighting remain subject to art review; the lantern's glow is part of the sprite, not dynamic lighting.

`avatar-female-walk.webp` is a four-frame imagegen prototype based on `avatar-female.webp` (543×724 per frame, WebP quality 90). It is a sideways walking cycle mirrored to face left; up/down movement, frame consistency, transitions and final-quality animation remain open work.

`carrot-young.webp`, `strawberry-young.webp` and `pumpkin-young.webp` are imagegen-generated intermediate growth sprites, respectively based on the existing crop sprites (2026-12-02, WebP quality 90). They are static prototype art; further animation, seasonal variants and in-world scale refinement remain open.

`inventory-seed-packet.webp`, `inventory-carrot.webp`, `inventory-strawberry.webp`, `inventory-pumpkin.webp`, and `inventory-wood.webp` were generated with OpenAI imagegen on 2026-12-02 specifically for the 2D inventory. Each was exported to 256px-wide WebP with alpha retained (quality 90, alpha quality 100). They are standalone item illustrations; the seed packet is combined with a produce badge in the interface. They are prototype assets and do not replace the in-world crop sprites.

- `inventory-fish.webp`：使用 OpenAI 图像生成制作的临时通用鱼图标，透明 WebP；当前三种鱼共用，后续需制作各鱼种独立素材。

- `farm-pond.webp`：使用 OpenAI imagegen 参考现有小屋美术风格生成的透明池塘素材，缩放为 768px 宽 WebP；静态原型，岸边与碰撞需继续视觉调校。

- `avatar-male-fishing.webp`：参考现有人物用 OpenAI imagegen 制作的四帧抛竿原型（每帧 543×724），用于钓鱼面板；仍需正式动作制作与多体型、多方向适配。

- `inventory-carrot-soup.webp`、`inventory-strawberry-jam.webp`：OpenAI imagegen 制作的两种料理原型图标，透明 WebP，游戏内食谱与现实健康建议无关。

- `garden-bench-side.webp`：参考现有长椅用 OpenAI imagegen 生成的侧向原型，透明 WebP；仅作长椅第二朝向，尺寸及遮挡仍需真实设备验收。

- `tree-autumn.webp`：使用内置 OpenAI imagegen，以 `cherry-tree.webp` 为编辑参考生成的秋季树木原型，保留透明通道并转换为 WebP。提示词要求保留原树干、根部位置、轮廓、俯视角和精细插画风格，将粉色花朵换为琥珀、金色和红褐色秋叶；现用于游戏秋季。仍需结合四季地面及真实设备做最终美术验收。

- `grass-autumn.webp`：使用内置 OpenAI imagegen，以 `grass.webp` 为编辑参考生成的秋季草地原型。提示词要求保留俯视角、细腻手绘密度和可平铺方形地面，将春花改为少量红金落叶、草色调整为暖橄榄绿和金色；转换为不透明 WebP。游戏内已检查手机尺寸效果，重复感与真实设备性能仍需后续验收。

- `tree-winter.webp`、`grass-winter.webp`：使用内置 OpenAI imagegen 分别以原树和草地为编辑参考生成的冬季场景原型。提示词要求树木保留树干、根部、轮廓和视角并覆盖细雪，地面为可平铺的暖白雪地、少量枯草及霜花；树木保留透明通道，均转换为 WebP。季节建筑、道路及设备性能仍待验收。

- `tree-summer.webp`、`grass-summer.webp`：使用内置 OpenAI imagegen 以原树和草地为参考生成的夏季原型。提示词要求树木保留树干、根部、轮廓及视角，将樱花换为自然绿叶；地面保持俯视细节和可平铺效果，呈绿色草地与少量白黄野花。树木保留透明通道，均转换为 WebP；仍需实机美术及性能验收。

- `avatar-male-walk-back.webp`：使用内置 OpenAI imagegen 参考原男性侧向行走图生成的背向四帧动作原型，要求保留角色发型、服装、体型及画风，四帧以交替脚步表现向远处行走；透明 WebP，每帧 543×724。仅用于向上移动，帧衔接、停下转身及其他方向动作尚需继续打磨。

- `avatar-male-walk-front.webp`、`avatar-female-walk-back.webp`：内置 OpenAI imagegen 分别参考既有男女侧向行走素材生成的四帧原型，提示其保留发型、服装、比例和画风，表现面向镜头或背向镜头的交替步伐；透明 WebP，每帧 543×724。帧间衔接和停步转身仍需完善。

- `avatar-female-walk-front.webp`：内置 OpenAI imagegen 参考女性侧向行走图生成的四帧正向行走原型，提示其保留发型、蝴蝶结、服装、比例与细腻画风，透明 WebP，每帧 543×724。原始候选的左右迈步不完整，播放时镜像后半个循环模拟交替；仍需专业逐帧修整与真实设备验收。

- `avatar-male-idle-back.webp`、`avatar-female-idle-back.webp`：使用内置 OpenAI imagegen 分别参考既有男性站姿和女性背向行走图制作的背向待机原型。提示其保留人物发型、服装、体型和画风，双脚自然站立，透明背景；转换为 WebP，与原站姿具有相同像素尺寸。转身过渡仍未完成。

- `avatar-male-idle-side.webp`、`avatar-female-idle-side.webp`：内置 OpenAI imagegen 参考男女原站姿生成的右侧三分之四视角待机原型，提示保留人物特征与服装、自然站立和透明背景；向左通过镜像显示。转换为 WebP，仍需完善行走到停步、转身与逐帧待机动画。

- `avatar-male-build.webp`：内置 OpenAI imagegen 参考男性收获动作生成的四帧建造原型，提示其保留角色外观、服装和画风，表现手持木槌、蹲下轻敲、起身；透明 WebP，每帧 543×724。用于本机家具摆放与收回，动作接触点、过渡与女性对应动作仍需打磨。

- `avatar-male-adjust.webp`：内置 OpenAI imagegen 参考男性建造动作生成的四帧家具调整原型，提示其保留角色外观、服装和画风，表现弯身、徒手推移、起身；透明 WebP，每帧 543×724。用于本机家具移动和长椅旋转，角色与具体家具的接触、女性动作和过渡仍需继续制作。

- `cottage-winter.webp`、`farm-pond-winter.webp`：内置 OpenAI imagegen 分别参考现有小屋及池塘制作的冬季原型，提示保留建筑结构或池塘轮廓、视角和画风，添加覆雪细节并保留池塘的开放水面；透明 WebP，池塘缩放为 768px 宽。已检查手机尺寸合成，池岸碰撞与雪季其他场景仍需后续完善。
- `pet-room-cottage-v1.webp`：使用内置 OpenAI imagegen 参考本项目 `cottage.webp` 生成的宠物室内背景，提示要求精细手绘田园小屋、窗户与花草、中央留出猫的站位，不包含角色或文字；原图经 WebP 编码用于照护界面。背景为静态场景层，角色和交互另行渲染；仅作为候选素材，真实设备和最终美术仍待验收。
