# 2D 宠物候选与集成状态

2026-12-03。宠物沿用现有圆润银渐层造型。基础抚摸、喂食和陪玩免费，离开游戏期间保留亲密度。

## 当前预览

- 地图里团团会跟随玩家、短距离闲逛，并朝附近移动的玩家转身。它会在看得见作物的位置停留，有实体遮挡时会尝试别处。它正观察的作物移除后，会在原地回望玩家片刻。户外长椅和花箱也是观察对象，团团在实体外侧可达的位置停留。场景复用既有 `assets/2d/silver-cat-blink.webp` 四帧图集和 Phaser 碰撞寻路。
- 近景复用同一眨眼图集和既有农场背包插图。预览会显示礼物库存与消耗数量。赠送保存成功后，插图留在团团身旁，关闭照护面板时清除。背包扣减和陪伴次数通过现有农场事务持久化。留影保留按快门时团团的眨眼或摆尾画面、已摆好的礼物和可见的小碗，用相同素材生成 PNG，玩家确认后才写入本机小岛相册。
- 本机手记可引导抚摸和寻找成熟作物。可选心愿以已经保存的手记为凭据，完成后留下本机故事。返访时可直接翻到最近亲手保存的手记。没有可显示手记时，问候沿用上次的真实照护。出游偏好只调整下次打开时的顺序。
- 小屋出游提示会区分尚缺食材、已有足够胡萝卜和汤已收入背包。胡萝卜汤野餐会沿用厨房同一张装盘图，留影也裁取同一个图集范围。已在两个移动浏览器用合成存档完成工位制作、上桌和收回，再通过照护房将一份汤用于野餐，核对背包扣减与陪伴次数。 [Canvas 图像裁切规范](https://html.spec.whatwg.org/multipage/canvas.html#drawing-images)
- 团团的呼噜声由玩家点击后播放，关闭照护或切到后台会停止。录音为 Kerzoven 的 CC0 素材，见[出处、改编及校验值](../assets/third-party/kerzoven-cat-audio/README.md)。
- 免费喂食成功后，脚边显示一只新画的陶碗。`assets/2d/pet-food-bowl.webp` 用 OpenAI ImageGen 根据现有小屋暖光与水彩风格制作，提示为浅鼠尾草绿釉碗、奶油色碗沿、少量猫粮和透明背景。仅裁去多余透明边并压缩为 WebP。
- 构建版在断开本地测试服务器后仍能喂食、显示小碗并生成团团留影。已在 Android Chromium 和 iPhone WebKit 核对，离线喂养使用原有本机保存一次，农场背包不扣减。
- 可点按团团或从原画图层上横滑抚摸，也可用键盘照护。拖过空地不会增加照护次数。成功抚摸后，团团用原四帧图集慢眨眼，脸型、身形和毛色在互动中一致。陪玩时团团向布球微微探身，布球滚回脚边后仍可点击或用键盘拨动。再次拨球无需资源，也不会重复记入陪伴次数。照护回应尊重系统的减少动态效果设置。地图四向行走、家具旁独立的嗅闻与休息动作、近景独立逐帧照护动作仍待制作。
- `assets/2d/silver-cat-tail-swish.webp` 是从原银渐层眨眼图集第一帧做的 9 帧轻摆尾，陪玩时播放一次。使用 Blender 5.2.5 LTS 的单张纹理网格，只在尾尖附近变形。静止首尾帧与原帧解码值相同，其他帧只替换尾尖区域内变化的像素，脸、身和脚沿用原帧。用 libwebp 1.6.0 无损打包，逐帧核对透明度与像素。摆尾留影取同一图集，待机和减少动态效果沿用原图。 [Blender 形态键](https://docs.blender.org/manual/en/5.0/animation/shape_keys/introduction.html) [cwebp 无损参数](https://developers.google.com/speed/webp/docs/cwebp)
- 第二台电脑可从仓库根目录运行 `blender -b --factory-startup --python scripts/render_cat_tail_sprites.py -- --webp-bin <工具目录> --output <新图集路径>` 复现摆尾。脚本默认读取仓库原图，验证尾尖以外的像素与无损打包后才写入指定文件。已在本机复现与发布图集相同的 SHA-256。 [libwebp 官方下载](https://developers.google.com/speed/webp/download)

## 可复用动作

- `assets/third-party/kenchoo-cat/cat-runtime.glb` 已通过 Blender 5.2.5 LTS 导入，两个蒙皮共用一个骨架。可导入的动作包括 `idle`、`walk`、`run`、`sit`、`alert`。`sit` 的姿势仍需修整。
- 使用透明背景和约 30° 的正交相机俯角，已在本机试渲染四向各 8 帧的行走循环。取景脚本已排除隐藏渲染的辅助网格，使用四向两帧样本验证可输出透明图集。清单已提供实际采样帧率和各方向的模型底部参考点。导入正式素材时还要核对侧视图朝向。此橘白猫体型用于步态参考，正式团团继续沿用当前银渐层画面，待匹配模型与稳定动作完成后替换。
- 橘白猫依据 CC BY 4.0 授权。署名链包括 guillaume bolis 原作、kenchoo 重建与动画、SuperactiveGames 的运行素材调整，以及 CoupleFit 的预解码。分发试渲染时还需标出渲染改编，见[完整来源与许可](../assets/third-party/kenchoo-cat/README.md)。
- 另已试渲染 Vinish.Dev 的 British Shorthair，保留原有四足骨架与 Walk 动作，仅在本机将毛色调成银灰、虹膜调成绿色。四向能渲染，但腿偏长，脸部与尾巴的轮廓与当前团团差异明显，留作步态和绑定参考。来源和 CC BY 4.0 署名见[作者发布页](https://vinish.dev/free-3d-models/cats)。
- [pixelpets](https://github.com/JOhnsonKC/pixelpets) 和 [tamagochi](https://github.com/ClemPera/tamagochi) 是历史行为参考。采用其中任何代码或素材前，需分别核查许可证和风格适配。

## 与农场及健康端的接口

- 户外导航以同一份家具快照提供稳定 ID、类型、注视点和实体外侧的候选位置。宠物确认路径、距离和障碍后才接近，家具搬动或移除时切换导航快照并结束观察。
- 草地花株可通过 `getPetFlowerInterests({buildings, calendar})` 接入地图。农场端在现有作物兴趣列表里追加返回项，并在建造或花园快照变化、游戏日期推进时重新计算。团团只看已经盛开的花，仍沿用农场碰撞、视线和跟随距离。该接口只读，花箱仍沿用原有家具观察，正式地图等待农场端接线。
- 农场端可在读取到更新存档后，用 `room.refresh(petRoomView(save))` 刷新正在显示的亲密度、礼物和活动。照护或手记正保存时只暂存最新有效版本，确认完成后再更新。低版本替换存档后需重新打开面板。自动跨标签页调用等待场景端接线。
- 玩家主动开启本机成长展示后，照护面板才读取本机健康手帐的小猫名字和经验。照护面板已支持可选的 `healthPetSource`。账号端可用 `createAccountPetSource({client, account})` 创建并由场景传入。账号端的 `account.current()` 返回当前绑定身份及代数，变更时先更新代数，再通知 `account.subscribe(listener)` 的订阅者。用户主动打开云端成长后，数据源才读取绑定账号的 `cf_game_snapshot_bound`，返回银渐层的成长和已确认的配饰。登录状态改变或面板关闭时，使旧请求失效并清空面板中的旧账号数据。
- 健康积分领取与消费须由服务端账本检查资格、账号和幂等键。先在隔离环境验证换号、退出、重试及并发，再验证正式环境的认证和双端同步。当前游戏入口仍展示本机成长，云端数据源待账号和场景端接线。农场赠礼继续使用本地背包事务。
- 室内团团可在地毯空格停留，或在长椅和花箱外侧观察。新版房间若在桌上摆了花瓶或果盘，团团可在可达的桌边停下看看。空屋里它也会在主人附近走一小段，停下来望向主人。原 DOM 组件与新版 Phaser 可接入的控制器共用同一套行为。坐上家具仍需独立动作和占用规则。

### 住宅场景挂载约定

新版住宅可在 Phaser 场景启动时调用 `createPhaserIndoorPet({scene})`。房间重建碰撞后调用 `pet.setGeometry({room, navigator, pointForCell, footprintForItem, cellSize, navigationRadius})`，传入该场景已有的导航器、格心换算、家具轮廓和 `64 × 48` 格尺寸。点位和轮廓使用室内世界像素。

每帧调用 `pet.update({owner: player, time, delta, visiting: !editing && !exiting, reducedMotion})`。适配器用原有 `cat-blink` 图集绘制单个精灵，以四帧共有的脚底位置定位，接触阴影随脚底移动。停下时可播放已有眨眼。装修开始或退出时调用 `pet.pause()`，场景结束时调用 `pet.close()`。团团无需加入装修角色、碰撞体或家具保存逻辑。已在隔离运行的正式住宅场景试装验证，正式入口待住宅端挂载。
