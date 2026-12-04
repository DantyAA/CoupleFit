# Ring / CombinedRing 对象第一批

状态：完整可执行物品规则、聚合效果及世界/渲染意图适配；**adapter-only，未给当前角色授予戒指、装备能力或真实光源**。仅新增 `game/ported/objects/ring.mjs`、`combined-ring.mjs`、本文，不改共享宿主/台账、不提交。

|本地源（Stardew Valley/StardewValley.Objects下）|行|字节|SHA-256|显式行为|
|---|---:|---:|---|---:|
|Ring.cs|542|15638|008437795d86498bc0249ccd0b4fb35c2ff0c4cb8f2f2006a357f7bb3bb1d617|26（含2构造器）|
|CombinedRing.cs|221|7257|f1815f4ab96ce9f82308cca1c0c6a13bab8ed6b336f24dbd4be72b7d70f91a29|16（含1构造器）|

合计763行/22895字节/42行为方法。Ring另2属性、6字段、30个ID常量；Combined另1列表字段和2个列表事件delegate，均覆盖。**实际没有 RingDataDefinition.cs**，Ring.TypeDefinitionId是`(O)`，复用实际ObjectData/ParsedItemData与已有Item API；未新造`(R)`目录或以源ID常量当作已拥有物品。原图集/原物品表/本地化文本未复制；反编译参考可读不等于开源或再分发授权。

## 稳定 API / 宿主边界

- `createRing(itemId=null,p)` / `createCombinedRing(p)` → snapshot；空Ring仅对应源空构造，itemId=null，不能入拥有物品银行。
- `combineAnyRings(a,b,p)` / `getOneAnyRing(state,p)`：正确普通/组合虚分派；源Combine不消费输入、不自动调用CanCombine，不是锻造事务。主端必须先核验拥有权、配方与扣费并同快照保存，不得把返回新对象当免费发放。
- `ringEquipPlan / ringUnequipPlan / ringNewLocationPlan / ringLeaveLocationPlan / ringMonsterSlayPlan / updateRingPlan` → `{state,intents}`。
- Combined对应具名`combinedRing...Plan` / `updateCombinedRingPlan`，保存所有子状态并保持子→base顺序；装备效果唯独base→子顺序。
- `addRingEquipmentEffects(state,effects)` / `addCombinedRingEquipmentEffects`复用现`normalizeBuffEffects`、float32相加；返回BuffEffects，不写角色或健康数据。
- `ringMenuDrawPlan / combinedRingMenuDrawPlan` → `{state,draws,intents}`；真实texture不可用明确拒绝，绝不假出截图。
- `getRingDisplayName/getRingDescription` / Combined对应getter返回缓存更新state与value；tooltip plan返回更新x/y与明确绘制意图。

所有实际世界动作都是待执行的意图（没有applied=true）：`createSharedLight/removeSharedLight/repositionSharedLight/setSharedLightRadius/applyPlayerBuff/setPlayerHealth/setPlayerStamina/appendMonsterDrop/explode/playSound`。宿主必须绑定实际actor/location与光源/战斗/音效provider并在真实权限事务中执行，才能认为生效。游戏虚构角色health与夫妻真实健康评分完全不同，本模块不访问或修改后者。

实际provider：`getObjectData(id)`必须真实条目，`getDataOrErrorItem(qualifiedId)`必须现ParsedItemData，`getCreationContext()`提供year/dayOfMonth/timeOfDay/tileX/monstersKilled/itemsCrafted，源uniqueID公式按int32保留；不会猜价格/名称/sprite。Item前缀校验、sprite index重置、GetOne/base复制、recipe draw调节直接复用Item。

世界读取provider按分支显式要求：`getCurrentLocation/getPlayerId/getPlayerPosition/getSharedLightIds`；玩家id安全number或lossless整数string/bigint，源转int32低位；`isLocalPlayer/getLuckLevel/getHealth/getStamina`；`getMonsterTile/isFarm/isSlimeHutch`；`shouldShadowBeOffset/getDrawOffset/isOutdoors/isMineShaft/isVolcanoDungeon/getLightSource`。`getHealth/getStamina`返回`{current,max}`；RNG用`nextBool(probability)`，不能静默用Math.random。

绘制/本地化provider：Parsed实例`getTexture/getSourceRect`、`loadString/measureText/parseDescriptionText`，描述宽度可`getDescriptionWidth`或现Item.measureTextWidth规则；Combined额外实际`getDyeColor/get2PhaseColor/getObjectSpriteSheet`，这些颜色/图集无实际provider则拒绝，而不是虚构可见素材。可选基类`createItemBase/baseInitNetFields/baseGetOneCopyFrom`；NetFields缺实际engine时输出明确注册意图，非联机成功。

## Ring 全成员

|源行/成员|目标/真实分支|
|---|---|
|常量19..77（每2行一项）|RING_IDS导出全部30ID：516/517/518/519/520/521/522/523/524/525/526/527/529/530/531/532/533/534/801/810/811/839/859/860/861/862/863/880/887/888；仅规则键，无目录发放|
|80/84/87/90/93/96 price/obsolete_indexInTileSheet/uniqueID/description/displayName/_lightSourceID|snapshot完整保留：0/null/0/null/null/null。obsolete不网络同步；light ID仅本地缓存|
|99 TypeDefinitionId|ringTypeDefinitionId恒(O)，非(R)|
|104 DisplayName|getRingDisplayName，null才load；Combined需对应虚getter|
|117 MigrateLegacyItemId|migrateLegacyRingItemId，obsolete优先否则ParentSheetIndex，再清obsolete和派生qualified ID|
|123 Ring()|createRing()默认不完整对象，无原目录假设|
|127 Ring(string)|createRing(id,p)，实际ObjectData必需，Category=-96，Name或实际Parsed.InternalName，真实Price，ResetParentSheetIndex；int.TryParse失败seed0；uniqueID为源year/day/time/seed/tileX/两项stats求和的int32；加载显示字段|
|146 initNetFields|initRingNetFields，base后price/uniqueID注册意图|
|153 CanBeLostOnDeath|ringCanBeLostOnDeath恒false，不替代真实死亡丢物宿主|
|159 onEquip|ringEquipPlan；先移除旧光，516半径5蓝(0,50,170)，517半径10蓝(0,30,150)，888/527半径10绿(0,80,0)；key从uniqueID+actor低32位开始递增避冲突，Light.identifier保持未递增原seed。先移旧光后选key的可见语义保留|
|206 onUnequip|四发光ID有缓存光则移除并清；其他ID无特殊动作；基类Item.onEquip/onUnequip本为空|
|224 AddEquipmentEffects|addRingEquipmentEffects：518+磁64；519/888+磁128；527磁128+攻.1；529击退.1；530防1；531暴率.1；532暴伤.1；533攻速.1；534攻.1；810防5；859幸运1；887免疫4。BuffEffects实际字段复用，未直接grant角色|
|273 getCategoryName|实际类别provider(-96)|
|278 onNewLocation|ringNewLocationPlan；先在新环境清缓存光；516/517临时切location→onEquip→恢复的明确意图；888/527新光蓝色(0,30,150)、半径10，保留不同LightSource重载（无显式identifier）|
|308 onLeaveLocation|ringLeaveLocationPlan；无缓存且who非null，从seed扫描连续占用key，若found退回最后占用，再移除；不是简单重算seed，清缓存|
|340 salePrice|ringSalePrice真实price，不猜售价|
|349 onMonsterSlay|HotJava先.25给395，失败再.1给253（即便monster=null仍按源消费RNG）；Napalm有monster/location才explode半径2，不伤农夫、damage=-1，Farm/SlimeHutch禁毁物。之后非local返回；521按.1+Luck/100触发buff20+warrior声音；522生命+2封顶；523buff22；862体力+4封顶。均明确待执行意图|
|395 drawInMenu|ringMenuDrawPlan：Parsed真实图块，位置+32×scale、origin8×scale、图缩放4×scale、source recipe调整，DrawMenuIcons意图|
|403 update|updateRingPlan；仅有光时重定位到pos+(21,0)+可选drawOffset（注意不同于equip的+64）；非户外且非矿井/火山、实际光存在时半径3|
|425 maximumStackSize|ringMaximumStackSize=1，实例maxStack同值|
|430 getExtraSpaceNeededForTooltipSpecialIcons|ringTooltipSpace；810一行、887或530一行、859一行；宽度实际量度DefenseBonus(9999)+buffer；行高max(TT整型高度,48)|
|451 GetsEffectOfRing|ringGetsEffect按本ID相等|
|456 GetEffectsOfRingMultiplier|ringEffectMultiplier为0/1|
|465 drawTooltip|ringTooltipPlan：真实描述换行测量，y按源逐行推进；810或530防御行优先810倍率×5，887免疫×4，859幸运前缀+；三个源图标rect仅计划依赖，文字alpha=.9×传入alpha，icon白色无额外alpha，保留源差异|
|493 getDescription|getRingDescription懒load后实际smallFont换行/宽度provider|
|502 isPlaceable|false|
|508 GetOneNew|createRingOneNew按现真实目录重构；getOneRing额外复用Item复制，未发物|
|513 loadDisplayFields|loadRingDisplayFields读取Parsed.DisplayName/Description，返回true|
|521 CanCombine|canCombineRings拒任何Combined与同qualifiedId，其他true；不发放组合物|
|534 Combine|combineRings需明确createCombinedRing factory（或用combineAnyRings直接集成），加入两份GetOne，uniqueID取首环；保留源本方法不调用CanCombine、不扣输入事实|

## CombinedRing 全成员

|源行/成员|目标/真实分支|
|---|---|
|15 combinedRings|数组snapshot，非假NetList网络连接|
|17 CombinedRing()|createCombinedRing调用真实Ring880构造，空子列表、描述空串；880没有实际ObjectData则明确拒绝|
|22 initNetFields +2 delegates|initCombinedRingNetFields先Ring注册再combinedRings；明确绑定OnElementChanged/OnArrayReplaced→OnCombinedRingsChanged意图。宿主setCombinedRings提供对应纯变更事件，不假称监听已装在网络上|
|36 loadDisplayFields|loadCombinedRingDisplayFields先base，逐子getDescription懒载但用子原始description（非换行结果）拼双换行，最终trim；缓存子状态|
|49 GetsEffectOfRing|combinedRingGetsEffect，任一子递归命中true，否则base880自身匹配|
|62 GetOneNew|createCombinedRingOneNew重新构造空Combined|
|68 GetOneCopyFrom|copyCombinedRingFrom先Item基类复制；只有source Combined才逐子GetOne深复制并触发描述失效，不共享孩子对象|
|83 GetEffectsOfRingMultiplier|combinedRingEffectMultiplier只求子倍率和（不额外算base880），保留与GetsEffectOfRing对880不同的源行为|
|94 onEquip|combinedRingEquipPlan：每子→base，计划中的光源key占用在子间逐项传递，不让两个相同seed子光重叠覆盖|
|104 onUnequip|combinedRingUnequipPlan：每子→base|
|113 AddEquipmentEffects|addCombinedRingEquipmentEffects：base→每子递归相加（顺序与世界hooks不同）|
|122 onLeaveLocation|combinedRingLeaveLocationPlan：每子→base|
|132 onMonsterSlay|combinedRingMonsterSlayPlan：每子→base，RNG消费/声音和buff顺序不合并去重|
|141 onNewLocation|combinedRingNewLocationPlan：每子→base|
|150 drawInMenu|combinedRingMenuDrawPlan：<2子回Ring；否则recipe调整后强制scale1并按旧scale移动Y；首两子真实Parsed图块切4片，原点6,8/4倍；染色缺色默认红/蓝，真实2Phase provider；再base混色Ring与三片objectSpriteSheet亮点(延迟参数1125/375/750与旋转-π/2,+π/2,π)。保留base DrawMenuIcons与最终DrawMenuIcons两次意图，不擅自去重；未复制原亮点图|
|207 update|updateCombinedRingPlan：每子→base|
|217 OnCombinedRingsChanged|onCombinedRingsChanged清description=null；setCombinedRings使用它|

Combined额外getter/tooltip wrapper为继承虚分派桥，使用combined倍率/描述，防止把组合当纯880遗漏子效果。两个模块无循环import：Combined消费Ring，Ring.Combine的Combined工厂显式provider或由combineAnyRings补齐。

## 唯一必要综合证明

`node /tmp/couplefit-rings-proof.mjs` PASS：合成实际ParsedItemData、Ring516/518/880真实provider目录；组合两GetOne不改输入；BuffEffects磁力64；深复制子不共享；光源计划一盏半径5且重装复用已移除key；子原始描述双换行拼接；组合8个可执行draw计划；Vampire只计划生命封顶、不修改actor。证明只用了合成目录/图片句柄，**不是原服装/戒指目录导入，不是角色能力已生效**。

两个模块 `node --check`通过。未跑矩阵，不访问夫妻健康数据。实际戒指获取/装备/锻造材料消耗、战斗、光源渲染执行、多人同步与原目录资产都仍需相应正式宿主接入，本批不标记完成这些系统。
