# Projectile / BasicProjectile 可执行转译：批次 01

完整读取本地两源：

| 源路径 | 行 / bytes | SHA-256 |
| --- | --- | --- |
| `Stardew Valley/StardewValley.Projectiles/Projectile.cs` | 546 / 16439 | `63cc2b4e9b1daed6f82a43a728b2b223d4ce499d9133d423d9728e9006d6481c` |
| `Stardew Valley/StardewValley.Projectiles/BasicProjectile.cs` | 260 / 11040 | `408f9fc7eeb14b7ee32bec5523ef0e9046a1d20516c19ee29a18f35863d8581c` |

合计806行/27479bytes。Projectile：1构造器、10具体方法、5抽象方法契约、43字段（包括静态projectileSheet）、6属性、19常量。BasicProjectile：3构造器、9方法、6字段、1碰撞delegate。全部成员映射如下。来源为本地反编译项目，不称开源；未复制弹药/怪物目录、贴图、声音、人物健康或战斗账本。

只新增 `game/ported/projectiles/projectile.mjs`、`basic-projectile.mjs` 与本文，无共享文件/台账/提交。

## Projectile 成员

| 源行/成员 | 可执行对应 |
| --- | --- |
| 18–52 常量 | `PROJECTILE_CONSTANTS`：碰撞grace100、源sprite0..15、sheet路径依赖、tail50。路径为依赖说明，不安装原图 |
| 54–169 字段组 | `createProjectile`全部默认状态：bounding21/startAlpha1/index0/itemnull/position0/tailLength0/counter50/bounceSoundnull/bounces0/pierces1/travel0/rotationCache null/hostTime−1/startRotation0/rotationVelocity0/alpha1/change0/velocity0/acceleration0/maxVelocity−1/white/tail[]/maxTravel−1/distance0/projectileID−1/uniqueID构造真实随机/height0/damagesMonstersfalse/characterRefnull/各ignorefalse/destroyfalse/scale1/localCache null/grow0/lightfalse/hasLitfalse/lightID0。静态sheet通过真实provider，不作为JSON数据伪复制 |
| 171–229 rotation/IgnoreLocationCollision/modData/modDataForSerialization/NetFields/localScale | lazyrotation与localscale返回state+value，setters保float；Ignore getter/setter；modData纯string字典get/set复制；`projectileNetFields`描述真实31字段与owner/isNetworked:false，不伪造Netcode/XML |
| 233–237 构造 | `createProjectile(p)`调用真实randomNext(0,intmax)产生uniqueID，不给固定重复ID |
| 240–272 InitNetFields | 上述字段逐一保留，位置/射手ref的NetFields只描述，不伪装同步 |
| 278–311 behaviorOnCollision | `dispatchProjectileCollision`按Farmer→NPC可见性→terrain→other派发；不可见NPC为不成功命中；成功且pierce<=0且已亮且实际光源存在才fadeOut3 |
| 313–319 四抽象碰撞 | update callbacks `withPlayer/withTerrainFeature/withOther/withMonster`必须真实结果`{state,intents}`；Basic提供全部实现，不用stub |
| 321–405 update | `updateProjectile`完整暂停/host无敌到期/光源/alpha/rotation/travelTime/grow/位置/tail/距离/射程淡出/碰撞/本机权限/pierce/bounce顺序，下述详细 |
| 411–422 ShouldApplyCollisionLocally | `shouldApplyProjectileCollisionLocally`：非local Farmer发射，client不施加；master只有远端射手已离开此location才接管；其他发射者/本地射手允许。全部读实际身份与location |
| 424–435 updateTail | `projectileUpdateTail`减Elapsed.Milliseconds组件，<=0只enqueue一项并reset50；超过tailLength只dequeue一项，不擅改为while或按总elapsed补帧 |
| 442–481 isColliding | `projectileIsColliding`真实bounding；ignoreCharacter=false才查角色，damagesMonsters时首碰不可见NPC直接false（不再查墙）；非damagesMonsters只查localplayer同location与矩形相交；真实border tiles非passable terrain；最后越界或location碰撞（glider/projectile flags） |
| 483 updatePosition抽象 | 真实callback必需；Basic实现逐帧速度，未假定任意引擎自动移动 |
| 485–492 getBoundingBox | `projectileBoundingBox→{state,box}`：width+(monsters?8:0)，乘localscale向零取整，源中心+32与整数size/2 |
| 494–513 draw | `projectileDrawPlan→{state,plans}`：sprite4×localscale、height偏移/alpha/color/rotation；height>0影；从tail末端向前Lerp、逐项alpha、源整数除法scale公式与深度 |
| 515–523 GetTexture | `projectileTexture`：itemId非null走真实ParsedItemData，否则真实projectileSheet provider |
| 525–545 GetSourceRect | `projectileSourceRect`：无itemId标准16tile；源7材料qualifiedID使用offset1，其余offset0，直接ParsedItemData不自造图集 |

update顺序保持源：暂停立即false；master正hostTime减elapsedSeconds、到期ignoreMelee=false；light首次真实ID、仅当前location添加已有LightSource核心构造（texture4/None/player0），之后Alpha与reposition；alphaChange每帧一次clamp；rotation每帧一次；travelTime加TimeSpan.Milliseconds组件而非TotalMilliseconds；scaleGrow每帧一次；subclass position后tail；累计真实位移距离；达到maxDistance先移光源并remove；超过maxDistance−128才改alpha，源可负值不额外clamp。grace严格travelTime>100或ignore；碰撞先求结果再本地权限；无bounce或有target才真实碰撞派发，否则bounce减1、按真实方向反转x/y并音效。

## BasicProjectile 成员

| 源行/成员 | 可执行对应 |
| --- | --- |
| 14 onCollisionBehavior delegate | 可序列化descriptor，未知行为必须真实`invokeProjectileCollisionBehavior` provider，非函数存档 |
| 17–32 六字段 | damage0/collisionSoundnull/explodefalse/collisionBehaviornull/debuffnull/debuffSound debuffHit |
| 35–37 空构造 | `createBasicProjectile(null,p)→{state,intents}`，仍调用base随机uniqueID |
| 57–78 全参数构造 | `createBasicProjectile(options,p)`全部物理/声音/角色字段；真实makeCharacterReference与qualifyItemId（null fallback原值）；只有非空firingSound且location存在才音效intent |
| 90–93 spell简化构造 | `createMonsterSpellProjectile`真实source默认flameSpellHit/flameSpell/explode=true，未生成怪物或音源 |
| 95–106 updatePosition | `updateBasicProjectilePosition`先加acceleration，maxVelocity非−1且>=上限则撤回本次加速度，再position+=velocity；按帧，不用delta改变源手感 |
| 109–115 InitNetFields | `basicProjectileNetFields`追加damage/collisionSound/explode/debuff/debuffSound；collisionBehavior非网络字段，保provider依赖 |
| 117–137 collision player | `basicProjectileCollisionWithPlayer`：damagesMonsters直接无操作；debuff非null+CanBeDamaged+Next11>=Immunity+无buff28/无BasiliskPaw才本地玩家applybuff并地点声；再一次CanBeDamaged才pierce减；takeDamage意图仍无条件，之后explosion |
| 139–144 terrain | `basicProjectileCollisionWithTerrain`先真实terrain.performUseAction意图、explosion、pierce减1 |
| 146–153 other | `basicProjectileCollisionWithOther` ignoreObject=true完全无效果；否则explosion与pierce减1 |
| 155–182 monster/NPC | `basicProjectileCollisionWithMonster` damagesMonstersfalse不做事；真实射手回退、explosion先于damage；Monster实际bounds/minDamage/maxDamage+1/projectile，index15 rainbow11，非不可见才减pierce；非Monster且itemId非null时NPC受击+真实tokenized多人chat、减pierce |
| 184–247 explosionAnimation | `basicProjectileExplosionAnimation`：projectileID14十二条cyan/white phase VM及随机运动；否则真实rect中心8块/按itemId映射cosmetic resource=false debris；碰撞声；explode时真实sprite broadcast descriptor；collisionBehavior以boundingbox中心调用；最后destroyMe true |
| 249–253 explodeOnImpact | `explodeProjectileOnImpact`像素x/y整数/64向零取整、radius2、只有Farmer角色传真实owner，输出实际world explosion请求 |
| 256–259 GetPlayerWhoFiredMe | `basicProjectilePlayerWhoFired`真实ref为Farmer则其，否则真实localPlayer，绝不构造假玩家 |

默认爆炸动画可由真实source subclass的 `planExplosionAnimation` 显式覆盖，必须同样返回state/intents；不以空成功当已渲染。十二sprite动画用实际get2PhaseColor provider，尾影/爆炸图只VM依赖，不含原图像。

## 弹弓正式桥与所有权

`basicProjectileFromSlingshotPlan(plan,p)`接上一批已扣弹的BasicProjectile plan：真实resolveLocation/resolveCharacter→实际constructor→source qualified item ID与ignoreLocationCollision。绝不再扣第二份弹药，也不新建任何战斗库存。ammoDisplay必须count1/inventoryForbidden:true，只作显示metadata投影；原计划不变。主端只添加一次constructor返回state，不能将原plan与新state各加一枚。

弹弓扣料、生成world projectile、uniqueID状态必须同一次真实世界/工具锁/CAS提交；本纯桥不替主端建立网络或存档。碰撞radialDebris带resource:false/cosmeticOnly，不产生可收集弹药；没有回收display副本的路径。

## Provider / 实际世界边界

真实位置与碰撞：`getLocationIdentity/getCurrentLocationIdentity`、`getFirer/getLocalPlayer/isFarmer/isNpc/isMonster/isInvisible/isLocalPlayer/isMasterGame`、`getCharacterLocationIdentity/getCharacterBoundingBox`、`doesPositionCollideWithCharacter`、`borderTilesOfRectangle/getTerrainFeature/isTerrainFeaturePassable/isTileOnMap/isCollidingPosition/horizontalOrVerticalCollisionDirections`。source terrain.Tile由实际feature.tile传入，不以图片可见性判断阻挡。

真实游戏时间输入为 `{isTimePaused,isMasterGame,elapsedSeconds,elapsedMillisecondsComponent}`；component是TimeSpan.Milliseconds（常见0..999），不能用总毫秒偷换。各效果/velocity/alpha/grow保源按帧行为。

Light复用既有`createLightSource/LightContext`，传`p.lightProviders`实际texture；`getOppositeColor/getLightSource`提供真实数据；添加/alpha/reposition/fade/remove为ordered effects，不新建灯账本或假光源。

伤害只发 `gamePlayerTakeDamage/damageLocationMonster/applyGamePlayerBuff`等真实游戏状态意图，`canPlayerBeDamaged/getPlayerImmunity/playerHasBuff/playerHasTrinket/getCharacterIdentity`来自本游戏实际actor provider，不读取或写入真实夫妻健康。主端按源顺序执行terrain-use/buff/damage/explosion callbacks，必要时在一个世界事务中重新校验target状态；不能把pure intent存在当游戏伤害已落地。

纹理复用真实ParsedItemData、`getProjectileSheet/standardTileSourceRect/globalToLocal/getShadowTexture`，RGBA/tail alpha因子交真实renderer逐步Color取整。`projectileSheet`未复制；已有ModData仅纯string字典，无Net/XML实现。partial辅助查看NetString.cs14–20确认无参null，没有将其列为完整转换源。

多人`broadcastLocationSprites/globalChatInfoMessage`、光源、声音、NPC/Monster effects、可见性与ray/rect设施均为明确providers/intents，不假联机。碰撞事件、debris和destroy/remove主端必须只消费一次。`destroyMe`与update返回remove是两个源状态：不擅自将destroyMe当自动remove，也不忽略source piercesLeft返回语义。

## 一次必要综合证明

合成已扣料Slingshot plan→真实ParsedItemData：初始化只产生一枚/qualified ItemId、原plan不变 →位置每帧+2、tail一项、grace50未碰撞 →实际draw VM两条 →time110命中实际Monster，pierce0/remove/destroy、damage与cosmetic debris意图且metadata投影保持禁入库 →远端射手仍同地点时host不代施碰撞 →墙反弹减次数且x反转 →暂停完全不动 →最大射程先remove →impact tile整数转换。通过 `PASS paid Slingshot projectile init/move-tail-render/grace/monster damage intents/pierce/bounce/local authority/pause/range`。两个模块语法检查通过；不扩矩阵，不新预览，不修改共享文件或真实健康评分。
