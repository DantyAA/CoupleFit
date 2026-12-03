# 鱼塘游动、跳跃与回队正式接入

2026-12-04。完整读取两个真实源文件，并接入现 `fish-pond-scene-layer`；使用项目已有6鱼种图像，不引入原版纹理/新资产钱包。

| 源文件 | 行数 | SHA256 | 可调用成员 |
| --- | --- | --- | --- |
| StardewValley.Buildings/PondFishSilhouette.cs | 196 | 778b9e93962a2fe72fe2176088274b3c86561812dbbf408a5f3b88e01915ea00 | 5 |
| StardewValley.Buildings/JumpingFish.cs | 92 | d696101fa62e38c80e8a8294f67a68340e704d4571760489d49d3f5f58ff2c75 | 4 |

## 逐成员映射

| 行/签名 | 行为与依赖 | 正式实现 |
| --- | --- | --- |
| Silhouette:32 PondFishSilhouette(FishPond) | 取鱼对象、fish_upright标签；中心初位、随机相位、dart倒计时 | `createPondSilhouette`；scene注入鱼纹理与池水几何。自有鱼目录无upright标签，默认false；初位用现实际鱼布局分散，避免所有新鱼重合，明确是本项目适配 |
| 46 ResetDartTime() | 下一次冲游20–40秒 | `resetPondDart`，真实视觉update消费注入随机 |
| 51 Draw(SpriteBatch) | 45°/upright基础角、2°摆动、±10°纵向偏角、flip、沉浮/人口缩放、垂直bob和透明度 | `pondSilhouettePose`→scene实际rotation/flip/size/alpha。源黑色15–25%影子改为项目已有彩鱼50%基础透明加源透明度，保持小水域可见；不冒充原纹理 |
| 84 IsMoving() | 速度平方大于0 | `pondSilhouetteMoving`，用于本鱼/邻鱼避让 |
| 89 Update(float) | dart速度x50–100/y±50、阻尼50/20、移动沉浮、邻鱼32像素分离、1.3tile边界反弹 | `updatePondSilhouette`，scene按同一活数组顺序更新；保留源纵向自移±1与邻鱼push30的不对称分支 |
| Jump:32 JumpingFish(pond,start,end) | 角速20–40°、高度75–100、1秒、开始Splash | `createJumpingPondFish`保留随机消费顺序；scene启动水圈与阴影 |
| 48 Splash() | 源声音及临时水花sprite | 实际Phaser ellipse波纹放大淡出0.5秒，自有视觉适配；未伪造源atlas/音效，`dropItemInWater`原声音未接 |
| 61 Update(float) | 线性水面位移、角度累积，1秒落水返回true | `updateJumpingPondFish`；完成立刻建新silhouette于源实际最后position，销毁jump阴影，回游动数组 |
| 76 Draw(SpriteBatch) | sin(age/time×π)跃起、翻转旋转、地面投影 | `jumpingPondFishPose`→实际鱼image及半透明水面阴影；自有鱼跃出尺寸为基础1.25倍 |

## FishPond 调度正式消费

- `AnimateHappyFish:388`：`layer.animateHappyFish(id)`排当前成鱼总数，1秒后第一跳，其后间隔0.15–0.25秒。实际保存后容量增加由render识别，正式调用该路径。
- `JumpFish:681`：`layer.jumpFish(id)`随机从未跳鱼中移出视觉游动状态，创建start→池中心的jump；同一真实image复用，不额外生成鱼或物品。
- `Update:875–932`：每帧更新排队/游动/跳跃/落水回队。新增成鱼的保存投影变化排1条2–5秒后跳。首次加载只恢复现成鱼，不制造已发生交易事件；无持久化“已看过生日动画”网络字段。
- host原坐标单位为64px tile，现实际小池的可游范围仅43×19世界像素。源5tile/边界1.3tile内区83.2–236.8，经同一映射投到真实水域，速度/高度随缩放变化，不能把源100px跳高原样塞到小池。
- reduced-motion停止dart/跃起/水圈并恢复静态位置；打开modal/室内/后台沿现active合同暂停。池移除、鱼减少、场景shutdown/destroy清理image、jump阴影、水圈；不影响鱼账本。

## 现场发现并修复首鱼确认缺陷

此前空塘reader给schema1预测，但成功farm首写会迁pond schema2。严格readback因此报告不一致，阻止publish，导致鱼已入塘却世界不画鱼。修复在 `readFishFacility` 责任层：只读投影使用同一 `migrateSourceFishery`（不落盘），未登记空塘以schema2预测，实际首写与预测一致；原严格确认未放宽。旧幼鱼的只读投影与成功事务迁移也使用同一路径。

## 唯一真实链证明

`/tmp/couplefit-pond-jump-live.log`：Chromium手机viewport真实建塘→首鱼投放严格确认→关闭面板自动跳鱼（alpha1/rotation>0.15）→落水回游（alpha0.65）→真实投入至4鱼→3次实际休息→真实扣3胡萝卜扩容6→至少2条同时轮跳→4条均回游。健康哨兵不变、pageerrors=[]。

截图：`/tmp/couplefit-pond-jump-live.png`、`/tmp/couplefit-pond-upgrade-jump-live.png`。未新增浏览器矩阵。原NetFields/Mutex跨设备动画广播、特殊393/397珊瑚不跳鱼、完整投物抛物线/音效仍为明确未接引擎分支，不把两个运动类宣称等同整个FishPond完成。
