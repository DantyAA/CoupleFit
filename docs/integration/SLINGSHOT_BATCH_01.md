# Slingshot 完整可执行转译：批次 01

完整读取本地 `Stardew Valley/StardewValley.Tools/Slingshot.cs`：554行、15285bytes，SHA-256 `f39f41a2239b96923ca30b2dff079ca21a4d3e07439d64b37bd00454b5671d83`。覆盖2构造器、29方法、8字段、5常量、1属性。输出只有 `game/ported/tools/slingshot.mjs` 与本文；无共享文件/台账修改，无提交。来源为反编译代码，不称开源。

另只读 `Stardew Valley/StardewValley/Utility.cs` 6918–6930 getVelocityTowardPoint及邻接Point重载，不是全文。该文件7756行/246831bytes、SHA `45cf2f8c96db1c23df79001e106bb8db3952f55a1603f4067fd43bc412f9b579`；本模块小型`slingshotVelocityTowardPoint`按实际源码：两轴差均<.1返回零，否则double归一化后float结果。不复制整Utility或任意世界引擎。

## 逐成员映射

| 源行 / 成员 | 可执行 API 与行为 |
| --- | --- |
| 14–22 五常量 | `SLINGSHOT_CONSTANTS`：basicDamage5/basic32/master33/galaxy34/drawBackSoundThreshold8，未生成任何原弹药数据条目 |
| 25–46 八字段 | lastClickX/Y0、mouseDragAmount0、pullStartTime−1(double)、nextAutoFire−1(float)、canPlaySound false、finishEvent真实事件依赖、aimPos整点0/0；不伪造NetEvent/NetPoint插值 |
| 49 TypeDefinitionId | `(W)`，区别于基础Tool `(T)` |
| 52–55 /84–95 两构造器 | `createSlingshot(id='32',p)`复用createSourceTool与真实ParsedItemData；ValidateUnqualifiedItemId、基础名和三个spriteIndex同步、一个attachment slot |
| 58–61 MigrateLegacyItemId | `migrateLegacySlingshotId`从真实initialParentTileIndex设字符串id |
| 64–67 GetOneNew | `getOneSlingshotNew`；`getOneSlingshot`复用sourceItemGetOne+明确baseToolGetOneCopyFrom，不假复制基类附件/附魔规则 |
| 69–77 loadDisplayName/loadDescription | `slingshotDisplayName/slingshotDescription`读取真实registry，未复制文案 |
| 79–82 doesShowTileLocationMarker | `slingshotDoesShowTileMarker` false |
| 97–102 initNetFields | `getSlingshotNetFields`描述finishEvent/aimPos interpolated(wait=true)及finish回调，isNetworked:false |
| 104–115 GetBackArmDistance | `slingshotBackArmDistance`：auto cooldown Lerp20→0；现代charge×20；legacy站位到aim距离整数/20、最多20 |
| 117–125 DoFunction | `slingshotDoFunction`恢复menuIndex；非auto才PerformFire；最后发finish事件 |
| 127–166 PerformFire | `planSlingshotFire`：实际updateAim、BackArm、shootOrigin、速度随机及buff；back>4且canPlaySound=false才同计划扣弹药1与生成唯一projectile；32/33/34倍率1/2/4、damage roll、rotation、现代反向规则、事件/小游戏忽略场景碰撞；无弹药仅redmessage；最后canPlaySound true |
| 170–184 GetAmmoDamage | `slingshotAmmoDamage`完整8个source qualifiedID分支及default1/null1；这只是源逻辑常量，不是原弹药目录或项目解锁表 |
| 188–199 GetAmmoCollisionSound | `slingshotAmmoCollisionSound`：441 explosion、category−5 slimedead、其他hammer；没有假音源 |
| 203–209 GetAmmoCollisionBehavior | `slingshotAmmoCollisionBehavior`：441返回真实BasicProjectile.explodeOnImpact依赖描述，其余null；不伪造爆炸伤害引擎 |
| 212–224 GetShootOrigin/AdjustForHeight | `slingshotShootOrigin/adjustSlingshotForHeight`：非legacy cursor不偏移；实际发射与legacy目标均y−40 |
| 226–246 finish/doFinish | `finishSlingshot`真实事件意图；`doSlingshotFinish`针对实际lastUser设置结束flags/Halt，本地gamepad controllerSafeTime.2 |
| 248–272 canThisBeAttached | `canAttachSlingshotAmmo`：原8ID允许，否则非bigCraftable且category−5/−79/−75；slot与源同样不参与判断；没有猜测物品属性 |
| 274–285 getHoverBoxText | `slingshotHoverText`真实本地化key/显示名，当前合法Object弹药或空hover已有附件两分支 |
| 287–291 onRelease | `releaseSlingshot`完整DoFunction并handled true |
| 293–315 beginUsing | `beginSlingshotUsing`玩家using/canRelease与42+方向frame、drag0；本地才捕获输入/oldmouse+viewport、pullStartTime、auto reset、updateAim；remote直接返回 |
| 317–325 GetAutoFireRate/CanAutoFire | `slingshotAutoFireRate` .3 / `slingshotCanAutoFire` false；真实虚方法可经p.getAutoFireRate/p.canAutoFire覆盖，不强制开启 |
| 327–390 updateAimPos | `updateSlingshotAim`仅实际lastUser且local；鼠标+viewport；gamepad非鼠标时stick deadzone.25/DPad优先/对角归一化、现代无输入按Facing方向fallback、origin+stick×600坐标及整点转换 |
| 392–480 tickUpdate | `tickSlingshot`先lastUser与finishPoll；不用弹弓立即返回；本地更新aim/drag、现代face或legacy opposite generalDirection、充满/legacy拖动threshold播放附近同步声音并清canPlaySound、非auto更新lastClick、legacy隐藏cursor、完整auto首次/倒计时/PerformFire/冷却；最后当前朝向42+frame |
| 483–490 GetAttachmentSlotSprite | `slingshotAttachmentSlotSprite`真实base sprite先执行；无弹药只替换为真实menuTexture标准tile43 rect |
| 492–504 GetSlingshotChargeTime/GetRequiredChargeTime | `slingshotChargeTime`pull<0返回0；否则真实游戏秒数差除float.3后clamp0..1；required .3 |
| 506–526 draw | `slingshotCursorDrawPlan`实际lastUser/local/using，速度256向量/181圆方修正、现代反向、真实cursor tile43，屏幕转换、origin32、depth.999999 |
| 528–553 drawInMenu | `slingshotMenuDrawPlan→{tool,plans}`：配方调整；旧menuIndex0/21或id47时按BaseName恢复32/33/34并更新；真实weaponsTexture与索引，附件digits真实测宽，最后真实Item icons intent |

## 真实物品 / 弹药所有权

复用现有 `createSourceTool/attachSourceTool`、Item验证/克隆/无损getOne、`canStackItemInstances/addItemToStack`及真实ParsedItemData。`attachSlingshotAmmo(tool,held,p)`返回实际tool与remaining、effects；装入/合并/换出/卸下都沿已转Tool规则。主端应将返回remaining写回原真实持有槽，而不是另外保留原held，否则是调用者复制库存。没有创建第二弹药背包。

弹药必须真实 `(O)` 项目物品，拒绝inventoryForbidden/diagnosticOnly/readOnlyProjection/工具或镰刀投影。`planSlingshotFire`同一次纯计划里扣附件count1（空则null），返回projectile且`requiresAtomicToolWorldCommit:true`。主端必须验证真实玩家拥有该工具与位置，使用同一写锁/CAS一次保存新tool并插入世界projectile；插入失败不得扣弹，不能重试同计划两次生成弹体。函数本身不写world或库存。source同样getOne取一份后外附件扣1，本项目getOne使用无损Item投影保留未知metadata，扣费严格同时出现。

projectile.ammoDisplay保留一份品质/颜色/modData只读展示，`inventoryForbidden:true`，不可取回背包；实际消耗的一份由弹体表示，不另生成可交易弹药。返回intents里的projectile和顶层projectile是同一结果视图，不能各添加一次。remaining附件元数据不改。`canPlaySound=true`会阻止未重新拉弦就重复发射；只有真实后续tick充能/拖动逻辑重置为false才可射下一发。

## 宿主输入与缺口

- 构造/显示/绘制：`getDataOrErrorItem`实际ParsedItemData；`getWeaponsTexture/getMouseCursorsTexture/getMenuTexture/standardTileSourceRect/globalToLocal/getTinyDigitStringWidth`均真实项目资源provider，未复制音效/图集。
- farmer snapshot：真实id/isLocalPlayer/usingSlingshot/facingDirection/standingPosition/weaponSpeedMultiplier/attackMultiplier；`getFarmer(lastUser)`返回同一世界fresh snapshot。源lastUser由Tool/last tick赋值；begin不凭空替代父类设置，首次使用前宿主应正确维护它。
- context：真实useLegacySlingshotFiring/gamepadControls/lastCursorMotionWasMouse、mousePosition/oldMousePosition/viewport、leftStick/dpad、timeSeconds/elapsedSeconds、finishEventReceived、locationId/currentLocationHasEvent/currentMinigameExists。oldMousePosition必须来自本轮实际capture后的输入，不能复用任意旧浏览器事件。纯计划的captureOldMouseState意图由输入宿主在同一输入快照阶段处理。
- 随机`randomNext(min,max)`注入真实世界随机，不提供Math.random默认。legacy generalDirection由真实`getGeneralFacingDirection(who,target,{priority:0,opposite:true})`求实际朝向，避免最终frame和source朝向脱节。
- source virtuals允许p.canAutoFire/getAutoFireRate/getAmmoDamage/getAmmoCollisionSound/getAmmoCollisionBehavior注入；默认source auto false。扩展auto只能完整消费返回tool+弹体同事务，不能单独保存cooldown。
- finishEvent/aimPos广播、附近音效所有玩家、真实Farmer flags/frame、controller安全窗口是显式intents，不伪装联网；host收到真实finish事件后才传finishEventReceived供poll后的doFinish。source remote tick只更新本地表现而不擅自发弹。
- BasicProjectile世界推进、碰撞/爆炸/伤害、怪物系统、实际声音、农场/多人权限、真实工具物品registry、装备持有槽及base Tool copy尚需正式接线。没有这些provider不能声称战斗、联机或音效已上线，不触及真实健康评分。

## 一次必要综合证明

一次合成生命周期复用真实ParsedItemData：3份自有category−75弹药装入且原输入不变 →begin/charge/tick满弓20 →release同时附件3→2及唯一projectile、metadata保留、原tool不变 →ammo展示投影被真实bank validator拒收 →未重新拉弦重复fire consumed0 →finish事件poll后Halt →卸下剩2、不凭空补弹 →空弓redmessage、零向量稳定。通过 `PASS Slingshot real Parsed/attach-charge-fire ammo atomic metadata/duplicate gate/finish/unload`，语法检查通过。按最新要求不扩大矩阵、不重复跑全套、不新增预览。
